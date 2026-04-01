"""Swarm用のHook実装."""

import logging
import time
from typing import Any

from strands.hooks import HookProvider, HookRegistry
from strands.hooks.events import (
    AfterInvocationEvent,
    AfterToolCallEvent,
    BeforeInvocationEvent,
    BeforeToolCallEvent,
)

from .swarm_event_publisher import SwarmEventPublisher

logger = logging.getLogger(__name__)


class SwarmEventHook(HookProvider):
    """SwarmイベントをAppSync Events APIに発行するHook."""

    def __init__(self, session_id: str, event_publisher: SwarmEventPublisher):
        """
        SwarmEventHookを初期化する.

        Args:
            session_id: セッションID
            event_publisher: SwarmEventPublisherインスタンス
        """
        self.session_id = session_id
        self.event_publisher = event_publisher
        self.previous_node = None

    def register_hooks(self, registry: HookRegistry, **kwargs: Any) -> None:
        """Hookを登録する."""
        registry.add_callback(BeforeInvocationEvent, self.on_agent_start)
        registry.add_callback(AfterInvocationEvent, self.on_agent_complete)
        registry.add_callback(BeforeToolCallEvent, self.on_tool_start)
        registry.add_callback(AfterToolCallEvent, self.on_tool_complete)

    def on_agent_start(self, event: BeforeInvocationEvent) -> None:
        """
        エージェント開始時のコールバック.

        Args:
            event: BeforeInvocationEvent
        """
        agent_name = event.agent.name if hasattr(event.agent, "name") else "unknown"
        logger.info(f"Agent started: {agent_name}")

        # ノード遷移イベントを発行（バックグラウンドタスクとして実行）
        if self.session_id and self.event_publisher.enabled:
            import asyncio

            try:
                loop = asyncio.get_running_loop()
                # 既存のイベントループ内でタスクを作成
                asyncio.create_task(
                    self.event_publisher.publish_node_transition(
                        session_id=self.session_id,
                        from_node=self.previous_node,
                        to_node=agent_name,
                        timestamp=time.time(),
                    )
                )
            except RuntimeError:
                # イベントループが実行されていない場合はスキップ
                logger.warning("No running event loop, skipping node transition event")

        self.previous_node = agent_name

    def on_agent_complete(self, event: AfterInvocationEvent) -> None:
        """
        エージェント完了時のコールバック.

        Args:
            event: AfterInvocationEvent
        """
        agent_name = event.agent.name if hasattr(event.agent, "name") else "unknown"
        logger.info(f"Agent completed: {agent_name}")

        # 結果をテキストに変換
        output_text = ""
        if hasattr(event, "result") and event.result:
            if hasattr(event.result, "__str__"):
                output_text = str(event.result)

        # エージェント出力イベントを発行（バックグラウンドタスクとして実行）
        if self.session_id and self.event_publisher.enabled and output_text:
            import asyncio

            try:
                loop = asyncio.get_running_loop()
                # 既存のイベントループ内でタスクを作成
                asyncio.create_task(
                    self.event_publisher.publish_agent_output(
                        session_id=self.session_id,
                        node_name=agent_name,
                        output_text=output_text,
                        timestamp=time.time(),
                    )
                )
            except RuntimeError:
                # イベントループが実行されていない場合はスキップ
                logger.warning("No running event loop, skipping agent output event")

    def on_tool_start(self, event: BeforeToolCallEvent) -> None:
        """
        Tool実行開始時のコールバック.

        Args:
            event: BeforeToolCallEvent
        """
        agent_name = event.agent.name if hasattr(event.agent, "name") else "unknown"
        tool_name = event.tool_use.get("name", "unknown")
        tool_input = event.tool_use.get("input", {})

        logger.info(f"Tool started: {tool_name} on agent {agent_name}")

        # Tool使用イベントを発行（バックグラウンドタスクとして実行）
        if self.session_id and self.event_publisher.enabled:
            import asyncio

            try:
                loop = asyncio.get_running_loop()
                asyncio.create_task(
                    self.event_publisher.publish_tool_use(
                        session_id=self.session_id,
                        node_name=agent_name,
                        tool_name=tool_name,
                        tool_input=tool_input,
                        timestamp=time.time(),
                    )
                )
            except RuntimeError:
                logger.warning("No running event loop, skipping tool use event")

    def on_tool_complete(self, event: AfterToolCallEvent) -> None:
        """
        Tool実行完了時のコールバック.

        Args:
            event: AfterToolCallEvent
        """
        agent_name = event.agent.name if hasattr(event.agent, "name") else "unknown"
        tool_name = event.tool_use.get("name", "unknown")

        # resultから結果テキストを抽出
        tool_result = ""
        if event.result and "content" in event.result:
            content = event.result["content"]
            if isinstance(content, list) and len(content) > 0:
                tool_result = content[0].get("text", "")

        logger.info(f"Tool completed: {tool_name} on agent {agent_name}")

        # Tool結果イベントを発行（バックグラウンドタスクとして実行）
        if self.session_id and self.event_publisher.enabled:
            import asyncio

            try:
                loop = asyncio.get_running_loop()
                asyncio.create_task(
                    self.event_publisher.publish_tool_result(
                        session_id=self.session_id,
                        node_name=agent_name,
                        tool_name=tool_name,
                        tool_result=tool_result,
                        timestamp=time.time(),
                    )
                )
            except RuntimeError:
                logger.warning("No running event loop, skipping tool result event")
