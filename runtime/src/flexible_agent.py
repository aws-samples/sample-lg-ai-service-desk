"""Flexible Agent management supporting both single and swarm modes."""

import json
import logging
import os
from collections.abc import AsyncGenerator

import boto3
from strands import Agent as StrandsAgent
from strands import tool
from strands.models import BedrockModel

from .config import INQUIRY_SYSTEM_PROMPT, get_next_model_config

# Import swarm components only if available
try:
    from .factory import create_swarm
    from .swarm_event_publisher import SwarmEventPublisher
    from .swarm_hooks import SwarmEventHook
    SWARM_AVAILABLE = True
except ImportError:
    SWARM_AVAILABLE = False
    logger.warning("Swarm components not available, single agent mode only")

logger = logging.getLogger(__name__)


@tool
def search_knowledge_base(query: str) -> str:
    """
    自治体の手続き情報をBedrock Knowledge Baseから検索します。

    Args:
        query: 検索クエリ

    Returns:
        関連する情報
    """
    try:
        logger.info(f"Executing search_knowledge_base tool with query: {query}")

        knowledge_base_id = os.environ.get("KNOWLEDGE_BASE_ID")
        if not knowledge_base_id:
            logger.error("KNOWLEDGE_BASE_ID environment variable not set")
            return "申し訳ございません。現在、情報検索システムが利用できません。"

        region = os.environ.get("AWS_REGION", "us-east-1")
        bedrock_agent_runtime = boto3.client("bedrock-agent-runtime", region_name=region)

        # Bedrock Knowledge Baseから検索
        response = bedrock_agent_runtime.retrieve(
            knowledgeBaseId=knowledge_base_id,
            retrievalQuery={"text": query},
            retrievalConfiguration={
                "vectorSearchConfiguration": {
                    "numberOfResults": 5,
                }
            },
        )

        # 検索結果を整形
        results = response.get("retrievalResults", [])

        if not results:
            logger.info(f"No results found for query: {query}")
            return "該当する情報が見つかりませんでした。"

        # 結果をテキストに変換
        formatted_results = []
        for idx, result in enumerate(results, 1):
            content = result.get("content", {}).get("text", "")
            score = result.get("score", 0)

            # スコアが低すぎる結果は除外
            if score < 0.3:
                continue

            formatted_results.append(f"\n【検索結果 {idx}】\n{content}\n")

        if not formatted_results:
            logger.info(f"No relevant results found for query: {query}")
            return "該当する情報が見つかりませんでした。"

        logger.info(f"Found {len(formatted_results)} relevant results for query: {query}")
        return "".join(formatted_results)

    except Exception as e:
        logger.error(f"Error in search_knowledge_base tool: {e}")
        return f"検索中にエラーが発生しました: {str(e)}"


class FlexibleAgentManager:
    """Manages agent creation and execution with support for both single and swarm modes."""

    def __init__(self):
        self.session_id = None
        self.conversation_history = {}
        self.session_states = {}  # セッションごとの状態を保存
        
        # Get deployment mode from environment
        self.agent_mode = os.getenv("AGENT_MODE", "swarm_multi").lower()
        self.appsync_mode = os.getenv("APPSYNC_MODE", "enabled").lower()
        
        logger.info(f"Agent mode: {self.agent_mode}, AppSync mode: {self.appsync_mode}")
        
        # Initialize event publisher only if AppSync is enabled and swarm mode
        if self.appsync_mode == "enabled" and self.agent_mode == "swarm_multi" and SWARM_AVAILABLE:
            try:
                self.event_publisher = SwarmEventPublisher()
            except Exception as e:
                logger.warning(f"Failed to initialize SwarmEventPublisher: {e}")
                self.event_publisher = None
        else:
            self.event_publisher = None

    def process_messages(self, messages: list[dict]) -> list[dict]:
        """Process and convert messages to Strands format."""
        processed_messages = []

        for msg in messages:
            role = msg.get("role", "user")
            content = msg.get("content", [])

            # Convert content to Strands format
            if isinstance(content, str):
                # Simple string content
                processed_content = [{"text": content}]
            elif isinstance(content, list):
                # Already in content block format
                processed_content = content
            else:
                # Fallback
                processed_content = [{"text": str(content)}]

            processed_messages.append({"role": role, "content": processed_content})

        return processed_messages

    def process_prompt(self, prompt: str | list[dict]) -> list[dict]:
        """Process and convert prompt to Strands format."""
        if isinstance(prompt, str):
            return [{"text": prompt}]
        elif isinstance(prompt, list):
            return prompt
        else:
            return [{"text": str(prompt)}]

    async def process_request_streaming(
        self,
        messages: list[dict],
        system_prompt: str,
        prompt: str | list[dict],
        model_info: dict,
        session_id: str = None,
    ) -> AsyncGenerator:
        """Process a request and yield streaming responses based on deployment mode."""
        if self.agent_mode == "inquiry_only":
            async for chunk in self._process_single_agent(
                messages, system_prompt, prompt, model_info, session_id
            ):
                yield chunk
        elif self.agent_mode == "swarm_multi" and SWARM_AVAILABLE:
            async for chunk in self._process_swarm_agents(
                messages, system_prompt, prompt, model_info, session_id
            ):
                yield chunk
        else:
            # Fallback to single agent if swarm is not available
            logger.warning("Swarm mode requested but not available, falling back to single agent")
            async for chunk in self._process_single_agent(
                messages, system_prompt, prompt, model_info, session_id
            ):
                yield chunk

    async def _process_single_agent(
        self,
        messages: list[dict],
        system_prompt: str,
        prompt: str | list[dict],
        model_info: dict,
        session_id: str = None,
    ) -> AsyncGenerator:
        """Process request with single inquiry agent."""
        try:
            # Store session ID
            self.session_id = session_id

            # モデルプールから取得
            config = get_next_model_config()
            model_id = config["model_id"]
            region = config["region"]
            logger.info(f"Using single agent with model: {model_id} in region: {region}")

            # Process messages
            all_messages = messages.copy()
            if prompt:
                processed_prompt = self.process_prompt(prompt)
                user_message = {"role": "user", "content": processed_prompt}
                all_messages.append(user_message)

            processed_messages = self.process_messages(all_messages)

            # Create single agent
            session = boto3.Session(region_name=region)
            bedrock_model = BedrockModel(
                model_id=model_id,
                boto_session=session,
            )

            agent = StrandsAgent(
                name="inquiry",
                description="問い合わせ担当：窓口営業時間、必要書類などの質問に回答する",
                system_prompt=INQUIRY_SYSTEM_PROMPT,
                messages=processed_messages,
                model=bedrock_model,
                tools=[search_knowledge_base],
            )

            # Send messageStart event
            yield (
                json.dumps(
                    {
                        "event": {
                            "messageStart": {
                                "role": "assistant",
                                "metadata": {"currentAgent": "inquiry"},
                            }
                        }
                    },
                    ensure_ascii=False,
                )
                + "\n"
            )

            # Send contentBlockStart event
            yield json.dumps({"event": {"contentBlockStart": {"start": {"text": ""}}}}, ensure_ascii=False) + "\n"

            # Execute agent with streaming
            if prompt:
                from strands.types.content import ContentBlock
                processed_prompt = self.process_prompt(prompt)
                prompt_content = [ContentBlock(text=item["text"]) for item in processed_prompt if "text" in item]
            else:
                prompt_content = []

            async for chunk in agent.invoke_async_streaming(prompt_content):
                if hasattr(chunk, 'content') and chunk.content:
                    # Send contentBlockDelta event
                    yield (
                        json.dumps(
                            {"event": {"contentBlockDelta": {"delta": {"text": chunk.content}}}}, 
                            ensure_ascii=False
                        ) + "\n"
                    )

            # Send contentBlockStop event
            yield json.dumps({"event": {"contentBlockStop": {}}}, ensure_ascii=False) + "\n"

            # Send messageStop event
            yield json.dumps({"event": {"messageStop": {"stopReason": "end_turn"}}}, ensure_ascii=False) + "\n"

            # Send metadata event
            yield (
                json.dumps(
                    {
                        "event": {
                            "metadata": {
                                "usage": {
                                    "inputTokens": 0,
                                    "outputTokens": 0,
                                    "totalTokens": 0,
                                }
                            }
                        }
                    },
                    ensure_ascii=False,
                )
                + "\n"
            )

        except Exception as e:
            logger.error(f"Error processing single agent request: {e}")
            error_event = {
                "event": {
                    "internalServerException": {
                        "message": f"Single agent processing error: {str(e)}",
                    }
                }
            }
            yield json.dumps(error_event, ensure_ascii=False) + "\n"

    async def _process_swarm_agents(
        self,
        messages: list[dict],
        system_prompt: str,
        prompt: str | list[dict],
        model_info: dict,
        session_id: str = None,
    ) -> AsyncGenerator:
        """Process request with swarm multi-agent system."""
        try:
            # Store session ID (do not override userId set by app.py)
            self.session_id = session_id

            # モデルプールから取得（model_infoは無視してプールから自動選択）
            config = get_next_model_config()
            model_id = config["model_id"]
            region = config["region"]
            logger.info(f"Using swarm with model from pool: {model_id} in region: {region}")

            # Process messages
            all_messages = messages.copy()
            if prompt:
                processed_prompt = self.process_prompt(prompt)
                user_message = {"role": "user", "content": processed_prompt}
                all_messages.append(user_message)

            processed_messages = self.process_messages(all_messages)

            # セッション状態を取得
            if session_id not in self.session_states:
                self.session_states[session_id] = {"last_active_agent": None}

            last_active_agent = self.session_states[session_id].get("last_active_agent")

            # SwarmEventHookを作成（AppSyncが有効な場合のみ）
            hooks = []
            if session_id and self.event_publisher and SWARM_AVAILABLE:
                event_hook = SwarmEventHook(session_id=session_id, event_publisher=self.event_publisher)
                hooks.append(event_hook)

            # Create Swarm with 3 agents
            swarm = create_swarm(
                messages=processed_messages,
                last_active_agent=last_active_agent,
                hooks=hooks,
            )

            # Execute Swarm (non-streaming)
            if prompt:
                from strands.types.content import ContentBlock
                processed_prompt = self.process_prompt(prompt)
                prompt_content = [ContentBlock(text=item["text"]) for item in processed_prompt if "text" in item]
            else:
                prompt_content = []

            result = await swarm.invoke_async(prompt_content)

            # セッション状態を更新
            if result.node_history:
                last_node = result.node_history[-1]
                self.session_states[session_id]["last_active_agent"] = last_node.node_id

            # Convert result to streaming format
            last_agent = result.node_history[-1].node_id if result.node_history else "reception"
            yield (
                json.dumps(
                    {
                        "event": {
                            "messageStart": {
                                "role": "assistant",
                                "metadata": {"currentAgent": last_agent},
                            }
                        }
                    },
                    ensure_ascii=False,
                )
                + "\n"
            )

            yield json.dumps({"event": {"contentBlockStart": {"start": {"text": ""}}}}, ensure_ascii=False) + "\n"

            # Get result text
            result_text = ""
            if result.node_history:
                last_node = result.node_history[-1]
                if last_node.node_id in result.results:
                    node_result = result.results[last_node.node_id]
                    if hasattr(node_result.result, "__str__"):
                        result_text = str(node_result.result)

            # Send result in chunks
            chunk_size = 50
            for i in range(0, len(result_text), chunk_size):
                chunk = result_text[i : i + chunk_size]
                yield (
                    json.dumps({"event": {"contentBlockDelta": {"delta": {"text": chunk}}}}, ensure_ascii=False) + "\n"
                )

            yield json.dumps({"event": {"contentBlockStop": {}}}, ensure_ascii=False) + "\n"
            yield json.dumps({"event": {"messageStop": {"stopReason": "end_turn"}}}, ensure_ascii=False) + "\n"

            # Send metadata event
            yield (
                json.dumps(
                    {
                        "event": {
                            "metadata": {
                                "usage": {
                                    "inputTokens": result.accumulated_usage.get("inputTokens", 0),
                                    "outputTokens": result.accumulated_usage.get("outputTokens", 0),
                                    "totalTokens": result.accumulated_usage.get("totalTokens", 0),
                                }
                            }
                        }
                    },
                    ensure_ascii=False,
                )
                + "\n"
            )

        except Exception as e:
            logger.error(f"Error processing swarm request: {e}")
            error_event = {
                "event": {
                    "internalServerException": {
                        "message": f"Swarm processing error: {str(e)}",
                    }
                }
            }
            yield json.dumps(error_event, ensure_ascii=False) + "\n"