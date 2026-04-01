"""Minimal FastAPI application for Agent Core Runtime with Strands Agent."""

import json
import logging
import traceback
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from src.factory import set_current_session_id
from src.flexible_agent import FlexibleAgentManager
from src.guardrails import apply_guardrail
from src.session_security import bind_session, cleanup_expired_sessions, validate_session

# Load .env file if it exists
env_path = Path(__file__).parent / ".env"
if env_path.exists():
    load_dotenv(env_path)
    logging.info(f"Loaded environment variables from {env_path}")

# Configure logging
import os

log_level = os.getenv("LOG_LEVEL", "INFO").upper()
logging.basicConfig(
    level=getattr(logging, log_level, logging.INFO),
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

# Enable Swarm debug logs
logging.getLogger("strands.multiagent").setLevel(logging.DEBUG)

# Initialize FastAPI app
app = FastAPI(
    title="Minimal Agent Core Runtime",
    description="Minimal AWS Bedrock Agent Core Runtime with Strands Agent",
    version="1.0.0",
)

# Add CORS middleware for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for local development
    allow_credentials=False,  # Set to False when using wildcard origins
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize flexible agent manager
agent_manager = FlexibleAgentManager()

# Log deployment configuration
logger.info(f"Deployment Configuration = Agent Mode: {agent_manager.agent_mode}, AppSync Mode: {agent_manager.appsync_mode}")


@app.get("/ping")
async def ping():
    """Health check endpoint required by Agent Core"""
    return {"status": "healthy", "service": "min-agent-core-runtime"}


@app.post("/invocations")
async def invocations(request: Request):
    """Main invocation endpoint required by Agent Core"""
    # Get session info from headers
    headers = dict(request.headers)
    session_id = headers.get("x-amzn-bedrock-agentcore-runtime-session-id")
    trace_id = headers.get("x-amzn-trace-id")
    # Identity hint for session binding (use trace-id or source IP as fallback)
    identity_hint = headers.get("x-amzn-trace-id", request.client.host if request.client else "unknown")
    logger.info(f"New invocation: session={session_id}, trace={trace_id}")

    # Session isolation check
    if session_id and not validate_session(session_id, identity_hint):
        logger.warning(f"Session validation failed for session={session_id}")
        error_event = {
            "event": {
                "internalServerException": {
                    "message": "Session validation failed. Please start a new session.",
                }
            }
        }
        async def session_error():
            yield json.dumps(error_event, ensure_ascii=False) + "\n"
        return StreamingResponse(session_error(), media_type="text/event-stream")

    # Bind session to identity
    if session_id:
        bind_session(session_id, identity_hint)

    # Periodic cleanup of expired sessions
    cleanup_expired_sessions()

    try:
        # Read and parse request body
        body = await request.body()
        body_str = body.decode()
        request_data = json.loads(body_str)

        # Handle input field if present (AWS Lambda integration format)
        if "input" in request_data and isinstance(request_data["input"], dict):
            request_data = request_data["input"]

        # Extract required fields
        messages = request_data.get("messages", [])
        system_prompt = request_data.get("systemPrompt", "You are a helpful assistant.")
        prompt = request_data.get("prompt", [])
        model_info = request_data.get("model", {})
        user_id = request_data.get("userId", session_id or "unknown")

        # Set userId for DynamoDB document isolation
        set_current_session_id(user_id)

        logger.info(f"Processing request with {len(messages)} messages, userId={user_id[:8]}...")

        # Apply Guardrail to user input
        if prompt:
            prompt_text = prompt if isinstance(prompt, str) else " ".join(
                item.get("text", "") for item in prompt if isinstance(item, dict)
            )
            guardrail_result = apply_guardrail(prompt_text, "INPUT")
            if guardrail_result["action"] == "GUARDRAIL_INTERVENED":
                blocked_msg = guardrail_result["output"]
                async def guardrail_blocked():
                    yield json.dumps({"event": {"messageStart": {"role": "assistant"}}}, ensure_ascii=False) + "\n"
                    yield json.dumps({"event": {"contentBlockStart": {"start": {"text": ""}}}}, ensure_ascii=False) + "\n"
                    yield json.dumps({"event": {"contentBlockDelta": {"delta": {"text": blocked_msg}}}}, ensure_ascii=False) + "\n"
                    yield json.dumps({"event": {"contentBlockStop": {}}}, ensure_ascii=False) + "\n"
                    yield json.dumps({"event": {"messageStop": {"stopReason": "end_turn"}}}, ensure_ascii=False) + "\n"
                return StreamingResponse(guardrail_blocked(), media_type="text/event-stream")

        # Return streaming response
        async def generate():
            try:
                async for chunk in agent_manager.process_request_streaming(
                    messages=messages,
                    system_prompt=system_prompt,
                    prompt=prompt,
                    model_info=model_info,
                    session_id=session_id,
                ):
                    yield chunk
            except Exception as e:
                logger.error(f"Error in streaming: {e}")
                error_event = {
                    "event": {
                        "internalServerException": {
                            "message": f"Streaming error: {str(e)}",
                        }
                    }
                }
                yield json.dumps(error_event, ensure_ascii=False) + "\n"

        return StreamingResponse(generate(), media_type="text/event-stream")

    except Exception as e:
        logger.error(f"Error processing request: {e}")
        logger.error(traceback.format_exc())

        error_event = {
            "event": {
                "internalServerException": {
                    "message": f"Request processing error: {str(e)}",
                }
            }
        }

        async def error_generator():
            yield json.dumps(error_event, ensure_ascii=False) + "\n"

        return StreamingResponse(error_generator(), media_type="text/event-stream")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8080, log_level="info")
