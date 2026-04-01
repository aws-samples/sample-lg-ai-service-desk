"""Bedrock Guardrails integration for input/output validation."""

import logging
import os

import boto3

logger = logging.getLogger(__name__)

_client = None


def _get_client():
    global _client
    if _client is None:
        region = os.environ.get("AWS_REGION", "us-east-1")
        _client = boto3.client("bedrock-runtime", region_name=region)
    return _client


def apply_guardrail(text: str, source: str = "INPUT") -> dict:
    """
    Apply Bedrock Guardrail to text.

    Args:
        text: Text to validate
        source: "INPUT" or "OUTPUT"

    Returns:
        {"action": "NONE"|"GUARDRAIL_INTERVENED", "output": str}
    """
    guardrail_id = os.environ.get("GUARDRAIL_ID")
    guardrail_version = os.environ.get("GUARDRAIL_VERSION")

    if not guardrail_id or not guardrail_version:
        return {"action": "NONE", "output": text}

    try:
        response = _get_client().apply_guardrail(
            guardrailIdentifier=guardrail_id,
            guardrailVersion=guardrail_version,
            source=source,
            content=[{"text": {"text": text}}],
        )

        action = response.get("action", "NONE")
        if action == "GUARDRAIL_INTERVENED":
            outputs = response.get("outputs", [])
            blocked_text = outputs[0]["text"] if outputs else "リクエストがブロックされました。"
            logger.warning(f"Guardrail intervened on {source}: {action}")
            return {"action": action, "output": blocked_text}

        return {"action": "NONE", "output": text}

    except Exception as e:
        logger.error(f"Guardrail apply error: {e}")
        return {"action": "NONE", "output": text}
