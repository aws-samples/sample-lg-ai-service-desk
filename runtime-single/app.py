"""FastAPI application for Single Agent Core Runtime with Strands Agent."""

import json
import logging
import traceback
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from src.agent import SingleAgentManager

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

# Initialize FastAPI app
app = FastAPI(
    title="Single Agent Core Runtime",
    description="Single Agent AWS Bedrock Agent Core Runtime with Strands Agent",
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

# Initialize agent manager
agent_manager = SingleAgentManager()


@app.get("/ping")
async def ping():
    """Health check endpoint required by Agent Core"""
    return {"status": "healthy", "service": "single-agent-core-runtime"}


@app.post("/invocations")
async def invocations(request: Request):
    """Main invocation endpoint required by Agent Core"""
    # Get session info from headers
    headers = dict(request.headers)
    session_id = headers.get("x-amzn-bedrock-agentcore-runtime-session-id")
    trace_id = headers.get("x-amzn-trace-id")
    logger.info(f"New invocation: session={session_id}, trace={trace_id}")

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

        logger.info(f"Processing request with {len(messages)} messages")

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