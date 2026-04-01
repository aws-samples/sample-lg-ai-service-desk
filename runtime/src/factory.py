"""Factory for creating and configuring Strands agents."""

import logging
import os
import uuid
from datetime import datetime

import boto3
from strands import Agent as StrandsAgent
from strands import tool
from strands.models import BedrockModel
from strands.multiagent import Swarm
from strands_tools import handoff_to_user

from .config import CERTIFICATE_SYSTEM_PROMPT, INQUIRY_SYSTEM_PROMPT, RECEPTION_SYSTEM_PROMPT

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


# Thread-local storage for current session context
_current_session_id: str | None = None


def set_current_session_id(session_id: str | None):
    global _current_session_id
    _current_session_id = session_id


@tool
def save_document(name: str, type: str, personal_info: dict) -> str:
    """
    証明書データをDynamoDBに保存します。

    Args:
        name: 帳票名
        type: 証明書の種類
        personal_info: 申請者の個人情報（name, birthDateなど）

    Returns:
        保存されたドキュメントID
    """
    try:
        logger.info(f"Executing save_document tool - name: {name}, type: {type}")

        dynamodb = boto3.resource("dynamodb", region_name=os.environ.get("AWS_REGION", "us-east-1"))
        table_name = os.environ.get("DOCUMENTS_TABLE_NAME")

        if not table_name:
            raise ValueError("DOCUMENTS_TABLE_NAME environment variable not set")

        table = dynamodb.Table(table_name)

        document_id = str(uuid.uuid4())
        user_id = _current_session_id or "unknown"

        document_item = {
            "userId": user_id,
            "id": document_id,
            "name": name,
            "type": type,
            "personalInfo": personal_info,
            "createdAt": datetime.now().isoformat(),
        }

        table.put_item(Item=document_item)
        logger.info(f"Document saved for user={user_id} with ID: {document_id}")

        return f"証明書を発行しました。ドキュメントID: {document_id}"
    except Exception as e:
        logger.error(f"Error in save_document tool: {e}")
        return f"エラーが発生しました: {str(e)}"


def determine_starting_agent(
    user_message: str,
    last_agent: str | None,
    conversation_length: int,
) -> str:
    """
    開始エージェントを決定します。

    Args:
        user_message: ユーザーの最新メッセージ
        last_agent: 前回最後に対応したエージェント名
        conversation_length: 会話履歴の長さ

    Returns:
        開始すべきエージェント名
    """
    # 初回の会話は必ずreceptionから
    if conversation_length == 0 or not last_agent:
        logger.info("First conversation - starting with reception agent")
        return "reception"

    # 話題転換を示すキーワード
    topic_change_keywords = ["別の", "次は", "他に", "ところで", "あと", "それと", "それから"]

    # 明示的な話題転換があればreceptionから
    if any(keyword in user_message for keyword in topic_change_keywords):
        logger.info(f"Topic change detected - starting with reception agent")
        return "reception"

    # 継続的な会話は前回のエージェントから
    logger.info(f"Continuing conversation - starting with {last_agent} agent")
    return last_agent


def create_swarm(
    messages: list[dict],
    last_active_agent: str | None = None,
    hooks: list | None = None,
) -> Swarm:
    """
    Swarmを作成します。

    各エージェントは自動的にモデルプールから異なるモデル・リージョンの組み合わせを使用します。

    Args:
        messages: 会話履歴
        last_active_agent: 前回最後に対応したエージェント名
        hooks: エージェントに追加するHookのリスト

    Returns:
        設定済みのSwarmインスタンス
    """
    from .config import get_next_model_config

    # 各エージェント用に異なるモデル・リージョンを取得
    reception_config = get_next_model_config()
    reception_session = boto3.Session(region_name=reception_config["region"])
    reception_model = BedrockModel(
        model_id=reception_config["model_id"],
        boto_session=reception_session,
    )
    logger.info(f"Reception agent: {reception_config['model_id']} in {reception_config['region']}")

    certificate_config = get_next_model_config()
    certificate_session = boto3.Session(region_name=certificate_config["region"])
    certificate_model = BedrockModel(
        model_id=certificate_config["model_id"],
        boto_session=certificate_session,
    )
    logger.info(f"Certificate agent: {certificate_config['model_id']} in {certificate_config['region']}")

    inquiry_config = get_next_model_config()
    inquiry_session = boto3.Session(region_name=inquiry_config["region"])
    inquiry_model = BedrockModel(
        model_id=inquiry_config["model_id"],
        boto_session=inquiry_session,
    )
    logger.info(f"Inquiry agent: {inquiry_config['model_id']} in {inquiry_config['region']}")

    # 3つのエージェントを作成（それぞれ異なるモデル・リージョン）
    reception_agent = StrandsAgent(
        name="reception",
        description="総合窓口担当：住民の用件を聞いて適切な担当者に案内する",
        system_prompt=RECEPTION_SYSTEM_PROMPT,
        messages=messages,
        model=reception_model,
        tools=[handoff_to_user],
        hooks=hooks or [],
    )

    certificate_agent = StrandsAgent(
        name="certificate",
        description="証明書発行担当：住民票、戸籍謄本、印鑑証明書などの発行を行う",
        system_prompt=CERTIFICATE_SYSTEM_PROMPT,
        messages=messages,
        model=certificate_model,
        tools=[save_document],
        hooks=hooks or [],
    )

    inquiry_agent = StrandsAgent(
        name="inquiry",
        description="問い合わせ担当：窓口営業時間、必要書類などの質問に回答する",
        system_prompt=INQUIRY_SYSTEM_PROMPT,
        messages=messages,
        model=inquiry_model,
        tools=[search_knowledge_base],
        hooks=hooks or [],
    )

    # エージェントマップ
    agent_map = {
        "reception": reception_agent,
        "certificate": certificate_agent,
        "inquiry": inquiry_agent,
    }

    # 最新のユーザーメッセージを取得
    user_message = ""
    if messages:
        for msg in reversed(messages):
            if msg.get("role") == "user":
                content = msg.get("content", [])
                if isinstance(content, list) and content:
                    user_message = content[0].get("text", "")
                elif isinstance(content, str):
                    user_message = content
                break

    # 開始エージェントを決定
    starting_agent_name = determine_starting_agent(
        user_message=user_message,
        last_agent=last_active_agent,
        conversation_length=len(messages),
    )

    # 開始エージェントを取得
    entry_point_agent = agent_map.get(starting_agent_name, reception_agent)

    logger.info(f"Creating Swarm with entry_point: {starting_agent_name}")

    # Swarmを作成
    swarm = Swarm(
        [reception_agent, certificate_agent, inquiry_agent],
        entry_point=entry_point_agent,
        max_handoffs=20,
        max_iterations=20,
        execution_timeout=900.0,
        node_timeout=300.0,
        repetitive_handoff_detection_window=5,
        repetitive_handoff_min_unique_agents=3,
    )

    return swarm


def create_strands_agent(
    system_prompt: str,
    messages: list[dict],
) -> StrandsAgent:
    """
    Strands Agentを作成します。

    モデルとリージョンは自動的にプールから選択されます。

    Args:
        system_prompt: システムプロンプト
        messages: 会話履歴

    Returns:
        設定済みのStrandsAgentインスタンス
    """
    from .config import get_next_model_config

    config = get_next_model_config()
    session = boto3.Session(region_name=config["region"])
    bedrock_model = BedrockModel(
        model_id=config["model_id"],
        boto_session=session,
    )
    logger.info(f"Created agent with {config['model_id']} in {config['region']}")

    agent = StrandsAgent(
        system_prompt=system_prompt,
        messages=messages,
        model=bedrock_model,
        tools=[save_document],
    )

    return agent
