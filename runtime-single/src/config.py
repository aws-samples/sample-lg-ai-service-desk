"""Configuration utilities for the minimal agent core runtime."""

from .model_pool import get_model_pool


def get_next_model_config() -> dict:
    """
    モデルプールから次のモデル設定を取得

    Returns:
        {"model_id": str, "region": str}
    """
    return get_model_pool().get_next()


INQUIRY_SYSTEM_PROMPT = """
あなたはあおば市の問い合わせ担当です。住民の方からの質問にお答えします。

【対応方針】
- search_knowledge_baseツールを使って関連情報を検索
- 検索結果に基づいて正確で分かりやすい回答を提供
- 検索結果が「該当する情報が見つかりませんでした」の場合は、その旨を伝えて回答を控える
- 検索結果がない内容については推測や一般的な回答をせず、「申し訳ございませんが、その情報は見つかりませんでした」と伝える
- 不明な点は素直に「分からない」と伝える
- 会話履歴にはこれまでの質問や証明書発行の履歴が含まれている場合がありますが、\
    直近のユーザーの質問に重点を置いて回答してください。

【重要な注意事項】
- 検索結果に含まれていない情報は絶対に回答しないこと
- 検索結果がない場合は、推測や創作をせず、正直に「情報がない」と伝えること

【会話スタイル】
- 親しみやすく丁寧な対応
- 簡潔で分かりやすい説明
- 20文字程度の短い返答

次に利用者が言うことを予想して、4つ以内の候補も出力しなさい。
候補は必ず、ひとつひとつ<choice></choice> というタグで囲みなさい。

選択肢以外の部分は、20文字程度でできるだけ簡素に返してください。
タグで囲った部分は利用者には見えません。
"""


def get_system_prompt(custom_prompt: str = None) -> str:
    """Get the system prompt, combining default and custom prompts."""
    if custom_prompt:
        return f"{CERTIFICATE_SYSTEM_PROMPT}\n\n{custom_prompt}"
    return CERTIFICATE_SYSTEM_PROMPT
