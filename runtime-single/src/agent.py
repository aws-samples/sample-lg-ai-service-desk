"""Single Agent management for the agent core runtime."""

import json
import logging
import os
from collections.abc import AsyncGenerator

import boto3
from strands import Agent as StrandsAgent
from strands import tool
from strands.models import BedrockModel

from .config import INQUIRY_SYSTEM_PROMPT, get_next_model_config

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


class SingleAgentManager:
    """Manages single Strands agent creation and execution."""

    def __init__(self):
        self.session_id = None
        self.conversation_history = {}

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
        """Process a request and yield streaming responses as raw events."""
        try:
            # Store session ID
            self.session_id = session_id

            # モデルプールから取得
            config = get_next_model_config()
            model_id = config["model_id"]
            region = config["region"]
            logger.info(f"Using model from pool: {model_id} in region: {region}")

            # Debug: Log incoming messages
            logger.info(f"Incoming messages: {len(messages)}")
            for i, msg in enumerate(messages):
                logger.info(f"Message {i}: {msg}")

            # Use all incoming messages as the complete conversation history
            all_messages = messages.copy()

            # Add current prompt as the latest user message
            if prompt:
                processed_prompt = self.process_prompt(prompt)
                user_message = {"role": "user", "content": processed_prompt}
                all_messages.append(user_message)
                logger.info(f"Added current prompt: {user_message}")

            processed_messages = self.process_messages(all_messages)
            logger.info(f"Total processed messages: {len(processed_messages)}")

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

            logger.info("Created single inquiry agent")


            # Execute agent and stream response
            logger.info("Starting agent execution with streaming")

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
            async for chunk in agent.stream_async(prompt):
                if 'data' in chunk:
                    # Send contentBlockDelta event
                    yield (
                        json.dumps(
                            {"event": {"contentBlockDelta": {"delta": {"text": chunk["data"]}}}}, 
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