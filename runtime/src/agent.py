"""Minimal Agent management for the agent core runtime."""

import json
import logging
from collections.abc import AsyncGenerator

from .config import get_next_model_config
from .factory import create_swarm, set_current_session_id
from .swarm_event_publisher import SwarmEventPublisher
from .swarm_hooks import SwarmEventHook

logger = logging.getLogger(__name__)


class AgentManager:
    """Manages Strands agent creation and execution."""

    def __init__(self):
        self.session_id = None
        self.conversation_history = {}
        self.session_states = {}  # セッションごとの状態を保存
        self.event_publisher = SwarmEventPublisher()  # SwarmEventPublisherのインスタンス化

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
            set_current_session_id(session_id)

            # モデルプールから取得（model_infoは無視してプールから自動選択）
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
            processed_prompt = self.process_prompt(prompt) if prompt else []
            logger.info(f"Total processed messages: {len(processed_messages)}")

            # セッション状態を取得
            if session_id not in self.session_states:
                self.session_states[session_id] = {"last_active_agent": None}

            last_active_agent = self.session_states[session_id].get("last_active_agent")
            logger.info(f"Session {session_id}: last_active_agent = {last_active_agent}")

            # SwarmEventHookを作成
            hooks = []
            if session_id:
                event_hook = SwarmEventHook(session_id=session_id, event_publisher=self.event_publisher)
                hooks.append(event_hook)

            # Create Swarm with 3 agents (各エージェントは自動的に異なるモデル・リージョンを使用)
            swarm = create_swarm(
                messages=processed_messages,
                last_active_agent=last_active_agent,
                hooks=hooks,
            )
            logger.info("Created Swarm with 3 agents (reception, certificate, inquiry)")

            # Execute Swarm (non-streaming)
            logger.info("Starting Swarm execution")

            # Convert prompt to ContentBlock format for Swarm
            if processed_prompt:
                from strands.types.content import ContentBlock

                prompt_content = [ContentBlock(text=item["text"]) for item in processed_prompt if "text" in item]
            else:
                prompt_content = []

            # Execute swarm and get result
            result = await swarm.invoke_async(prompt_content)

            # セッション状態を更新：最後に実行されたエージェントを保存
            if result.node_history:
                last_node = result.node_history[-1]
                self.session_states[session_id]["last_active_agent"] = last_node.node_id
                logger.info(f"Session {session_id}: Updated last_active_agent to {last_node.node_id}")
                logger.info(f"Node history: {[node.node_id for node in result.node_history]}")

            # Convert result to streaming format
            # Send messageStart event with current agent info (use the last agent in history)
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

            # Send contentBlockStart event
            yield json.dumps({"event": {"contentBlockStart": {"start": {"text": ""}}}}, ensure_ascii=False) + "\n"

            # Get the final result text from the last agent
            result_text = ""
            if result.node_history:
                last_node = result.node_history[-1]
                if last_node.node_id in result.results:
                    node_result = result.results[last_node.node_id]
                    if hasattr(node_result.result, "__str__"):
                        result_text = str(node_result.result)

            # Send contentBlockDelta events (chunk the text for streaming effect)
            chunk_size = 50
            for i in range(0, len(result_text), chunk_size):
                chunk = result_text[i : i + chunk_size]
                yield (
                    json.dumps({"event": {"contentBlockDelta": {"delta": {"text": chunk}}}}, ensure_ascii=False) + "\n"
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
            logger.error(f"Error processing Swarm request: {e}")
            error_event = {
                "event": {
                    "internalServerException": {
                        "message": f"Swarm processing error: {str(e)}",
                    }
                }
            }
            yield json.dumps(error_event, ensure_ascii=False) + "\n"
