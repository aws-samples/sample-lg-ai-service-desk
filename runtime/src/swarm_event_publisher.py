"""AppSync Events APIにSwarmイベントをPublishするモジュール."""

import json
import logging
import os
import re
import time
import urllib.request
from typing import Optional
from urllib.error import HTTPError, URLError

import boto3
from botocore.auth import SigV4Auth
from botocore.awsrequest import AWSRequest

logger = logging.getLogger(__name__)


def sanitize_channel_segment(segment: str) -> str:
    """
    チャネルセグメントをサニタイズする（英数字、ハイフン、アンダースコアのみ許可）.

    Args:
        segment: サニタイズするセグメント

    Returns:
        サニタイズされたセグメント
    """
    # 英数字、ハイフン、アンダースコア以外を削除
    sanitized = re.sub(r"[^a-zA-Z0-9\-_]", "", segment)
    return sanitized if sanitized else "default"


class SwarmEventPublisher:
    """AppSync Events APIにSwarmイベントをPublishするクラス."""

    def __init__(
        self,
        http_endpoint: Optional[str] = None,
        api_id: Optional[str] = None,
        channel_namespace: str = "logs",
        region: Optional[str] = None,
    ):
        """
        SwarmEventPublisherを初期化する.

        Args:
            http_endpoint: AppSync Events APIのHTTPエンドポイント
            api_id: AppSync Events APIのID
            channel_namespace: チャネルネームスペース（デフォルト: "logs"）
            region: AWSリージョン
        """
        self.http_endpoint = http_endpoint or os.environ.get("APPSYNC_EVENTS_HTTP_ENDPOINT", "")
        self.api_id = api_id or os.environ.get("APPSYNC_EVENTS_API_ID", "")
        self.channel_namespace = channel_namespace or os.environ.get("APPSYNC_CHANNEL_NAMESPACE", "logs")
        self.region = region or os.environ.get("AWS_REGION", "us-east-1")

        # エンドポイントまたはAPI IDが未設定の場合は無効化
        if not self.http_endpoint or not self.api_id:
            logger.warning("APPSYNC_EVENTS_HTTP_ENDPOINT or APPSYNC_EVENTS_API_ID not set, event publishing disabled")
            self.enabled = False
            self.session = None
        else:
            self.enabled = True
            try:
                # Agent Core Runtime内ではデフォルトのセッションを使用（IAMロールの認証情報を自動取得）
                self.session = boto3.Session(region_name=self.region)
                logger.info(
                    f"SwarmEventPublisher initialized: endpoint={self.http_endpoint}, api_id={self.api_id}, region={self.region}, namespace={self.channel_namespace}"
                )
            except Exception as e:
                logger.error(f"Failed to initialize boto3 session: {e}")
                self.enabled = False
                self.session = None

    def _sign_and_send_request(self, channel: str, events: list) -> dict:
        """
        AppSync Events APIにSigV4署名付きリクエストを送信する.

        Args:
            channel: チャネル名
            events: イベントデータのリスト（JSON文字列のリスト）

        Returns:
            レスポンスデータ
        """
        # チャネル名のバリデーション
        if not channel or channel.startswith("/") or channel.endswith("/"):
            raise ValueError(f"Invalid channel format: {channel}")

        # http_endpointにすでに /event が含まれている
        url = self.http_endpoint
        payload = {"channel": channel, "events": events}
        body_str = json.dumps(payload, ensure_ascii=False)

        logger.debug(f"Sending request to {url}")
        logger.debug(f"Channel: {channel}")
        logger.debug(f"Request body: {body_str}")

        # AWSRequestを作成
        aws_request = AWSRequest(
            method="POST",
            url=url,
            data=body_str,
            headers={
                "Content-Type": "application/json",
            },
        )

        # SigV4署名を追加
        credentials = self.session.get_credentials()
        logger.debug(f"Using credentials: access_key={credentials.access_key[:10]}... region={self.region}")
        SigV4Auth(credentials, "appsync", self.region).add_auth(aws_request)

        logger.debug(f"Signed headers: {dict(aws_request.headers)}")

        # urllibを使って送信（aws_request.bodyを使用）
        req = urllib.request.Request(
            url,
            data=aws_request.body,
            headers=dict(aws_request.headers),
            method="POST",
        )

        with urllib.request.urlopen(req) as response:
            response_body = response.read().decode("utf-8")
            logger.debug(f"Response status: {response.status}")
            logger.debug(f"Response body: {response_body}")
            return json.loads(response_body) if response_body else {}

    async def publish_node_transition(
        self,
        session_id: str,
        from_node: Optional[str],
        to_node: str,
        timestamp: Optional[float] = None,
    ) -> None:
        """
        ノード遷移イベントをPublishする.

        Args:
            session_id: セッションID
            from_node: 遷移元ノード名（初回はNone）
            to_node: 遷移先ノード名
            timestamp: タイムスタンプ（Unix時間、省略時は現在時刻）
        """
        if not self.enabled or not self.session:
            logger.debug("Event publishing is disabled, skipping node_transition event")
            return

        if timestamp is None:
            timestamp = time.time()

        # 単一のチャネルにPublish
        channel = f"{self.channel_namespace}/channel"
        logger.debug(f"Publishing to channel: {channel}")
        event_data = {
            "eventType": "node_transition",
            "sessionId": session_id,
            "fromNode": from_node,
            "toNode": to_node,
            "timestamp": timestamp,
        }

        try:
            # eventsはJSON文字列のリストとして送信
            response = self._sign_and_send_request(
                channel=channel,
                events=[json.dumps(event_data, ensure_ascii=False)],
            )
            logger.info(f"Published node_transition event: {session_id} ({from_node} -> {to_node})")
            logger.debug(f"AppSync publish response: {response}")
        except HTTPError as e:
            logger.error(f"Failed to publish node_transition event: HTTP {e.code} - {e.reason}")
            logger.error(f"Channel was: {channel}")
            try:
                error_body = e.read().decode("utf-8")
                logger.error(f"Error response body: {error_body}")
            except Exception as read_err:
                logger.error(f"Could not read error body: {read_err}")
        except URLError as e:
            logger.error(f"Failed to publish node_transition event: URL error - {e.reason}")
        except Exception as e:
            logger.error(f"Unexpected error in publish_node_transition: {e}")

    async def publish_agent_output(
        self,
        session_id: str,
        node_name: str,
        output_text: str,
        timestamp: Optional[float] = None,
    ) -> None:
        """
        エージェント出力イベントをPublishする.

        Args:
            session_id: セッションID
            node_name: エージェント（ノード）名
            output_text: エージェントの出力テキスト
            timestamp: タイムスタンプ（Unix時間、省略時は現在時刻）
        """
        if not self.enabled or not self.session:
            logger.debug("Event publishing is disabled, skipping agent_output event")
            return

        if timestamp is None:
            timestamp = time.time()

        # 単一のチャネルにPublish
        channel = f"{self.channel_namespace}/channel"
        event_data = {
            "eventType": "agent_output",
            "sessionId": session_id,
            "nodeName": node_name,
            "outputText": output_text,
            "timestamp": timestamp,
        }

        try:
            # eventsはJSON文字列のリストとして送信
            response = self._sign_and_send_request(
                channel=channel,
                events=[json.dumps(event_data, ensure_ascii=False)],
            )
            logger.info(f"Published agent_output event: {session_id} (node={node_name})")
            logger.debug(f"AppSync publish response: {response}")
        except HTTPError as e:
            logger.error(f"Failed to publish agent_output event: HTTP {e.code} - {e.reason}")
            try:
                error_body = e.read().decode("utf-8")
                logger.error(f"Error response body: {error_body}")
            except Exception:
                pass
        except URLError as e:
            logger.error(f"Failed to publish agent_output event: URL error - {e.reason}")
        except Exception as e:
            logger.error(f"Unexpected error in publish_agent_output: {e}")

    async def publish_tool_use(
        self,
        session_id: str,
        node_name: str,
        tool_name: str,
        tool_input: dict,
        timestamp: Optional[float] = None,
    ) -> None:
        """
        Tool使用イベントをPublishする.

        Args:
            session_id: セッションID
            node_name: エージェント（ノード）名
            tool_name: 使用したToolの名前
            tool_input: Toolへの入力パラメータ
            timestamp: タイムスタンプ（Unix時間、省略時は現在時刻）
        """
        if not self.enabled or not self.session:
            logger.debug("Event publishing is disabled, skipping tool_use event")
            return

        if timestamp is None:
            timestamp = time.time()

        # 単一のチャネルにPublish
        channel = f"{self.channel_namespace}/channel"
        event_data = {
            "eventType": "tool_use",
            "sessionId": session_id,
            "nodeName": node_name,
            "toolName": tool_name,
            "toolInput": tool_input,
            "timestamp": timestamp,
        }

        try:
            # eventsはJSON文字列のリストとして送信
            response = self._sign_and_send_request(
                channel=channel,
                events=[json.dumps(event_data, ensure_ascii=False)],
            )
            logger.info(f"Published tool_use event: {session_id} (node={node_name}, tool={tool_name})")
            logger.debug(f"AppSync publish response: {response}")
        except HTTPError as e:
            logger.error(f"Failed to publish tool_use event: HTTP {e.code} - {e.reason}")
            try:
                error_body = e.read().decode("utf-8")
                logger.error(f"Error response body: {error_body}")
            except Exception:
                pass
        except URLError as e:
            logger.error(f"Failed to publish tool_use event: URL error - {e.reason}")
        except Exception as e:
            logger.error(f"Unexpected error in publish_tool_use: {e}")

    async def publish_tool_result(
        self,
        session_id: str,
        node_name: str,
        tool_name: str,
        tool_result: str,
        timestamp: Optional[float] = None,
    ) -> None:
        """
        Tool実行結果イベントをPublishする.

        Args:
            session_id: セッションID
            node_name: エージェント（ノード）名
            tool_name: 使用したToolの名前
            tool_result: Toolの実行結果
            timestamp: タイムスタンプ（Unix時間、省略時は現在時刻）
        """
        if not self.enabled or not self.session:
            logger.debug("Event publishing is disabled, skipping tool_result event")
            return

        if timestamp is None:
            timestamp = time.time()

        # 単一のチャネルにPublish
        channel = f"{self.channel_namespace}/channel"
        event_data = {
            "eventType": "tool_result",
            "sessionId": session_id,
            "nodeName": node_name,
            "toolName": tool_name,
            "toolResult": tool_result,
            "timestamp": timestamp,
        }

        try:
            # eventsはJSON文字列のリストとして送信
            response = self._sign_and_send_request(
                channel=channel,
                events=[json.dumps(event_data, ensure_ascii=False)],
            )
            logger.info(f"Published tool_result event: {session_id} (node={node_name}, tool={tool_name})")
            logger.debug(f"AppSync publish response: {response}")
        except HTTPError as e:
            logger.error(f"Failed to publish tool_result event: HTTP {e.code} - {e.reason}")
            try:
                error_body = e.read().decode("utf-8")
                logger.error(f"Error response body: {error_body}")
            except Exception:
                pass
        except URLError as e:
            logger.error(f"Failed to publish tool_result event: URL error - {e.reason}")
        except Exception as e:
            logger.error(f"Unexpected error in publish_tool_result: {e}")
