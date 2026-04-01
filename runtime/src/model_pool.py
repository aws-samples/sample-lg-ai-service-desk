"""モデルとリージョンのプール管理"""

import itertools
import logging
import threading

logger = logging.getLogger(__name__)


class ModelPool:
    """複数のモデルとリージョンをラウンドロビンで管理"""

    # 使用可能なモデルとリージョンの組み合わせ
    MODELS = [
        "us.anthropic.claude-haiku-4-5-20251001-v1:0",
        # "global.anthropic.claude-sonnet-4-5-20250929-v1:0",
    ]

    REGIONS = ["us-east-1", "us-west-2"]

    def __init__(self):
        # すべての組み合わせを生成
        self.pool = [{"model_id": model, "region": region} for model in self.MODELS for region in self.REGIONS]
        # ラウンドロビン用のイテレータ
        self.iterator = itertools.cycle(self.pool)
        self.lock = threading.Lock()
        logger.info(f"ModelPool initialized with {len(self.pool)} combinations")

    def get_next(self) -> dict:
        """次のモデル・リージョンの組み合わせを取得"""
        with self.lock:
            config = next(self.iterator)
            logger.info(f"Selected model: {config['model_id']} in region: {config['region']}")
            return config

    def get_all(self) -> list[dict]:
        """すべての組み合わせを取得（リトライ用）"""
        return self.pool.copy()


# グローバルインスタンス
_model_pool = ModelPool()


def get_model_pool() -> ModelPool:
    """モデルプールのシングルトンインスタンスを取得"""
    return _model_pool
