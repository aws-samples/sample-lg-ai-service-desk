# Local Development Guide

This guide explains how to verify frontend functionality using locally running `app.py` before deploying AgentCore.

> **📌 Main Documentation**: For project overview, see [../README.md](../README.md).

## What is Local Development Mode

Local development mode offers the following benefits:

- ✅ **No AWS Authentication Required**: Development possible without Cognito setup
- ✅ **Fast Iteration**: Immediate verification after code changes
- ✅ **Pre-deployment Verification**: Functionality confirmation before infrastructure setup
- ✅ **Cost Reduction**: Development without using AWS resources

## Setup

### Prerequisites

- Python 3.13+
- Node.js 18+
- uv (Python package manager)
- AWS CLI (only when using DynamoDB)

### 1. Python Environment Setup

```bash
cd runtime

# Install dependencies using uv (recommended)
uv sync

# Or traditional method
# python -m venv venv
# source venv/bin/activate  # macOS/Linux
# pip install -r requirements.txt
```

### 2. Environment Variable Configuration

#### Backend Environment Variables

Create `runtime/.env` file (optional):

```bash
# AWS configuration (only required when using DynamoDB)
AWS_REGION=us-east-1
AWS_PROFILE=your-profile  # if needed

# DynamoDB configuration (only required when using save_document tool)
DOCUMENTS_TABLE_NAME=your-documents-table-name
```

> **Note**: Environment variable configuration is not required if not using DynamoDB. You can also disable the `save_document` tool (described later).

### 3. Start Local API Server

```bash
cd runtime
uv run python app.py
```

Server starts at `http://0.0.0.0:8080`.

Example startup log:
```
INFO:     Started server process [60920]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://0.0.0.0:8080 (Press CTRL+C to quit)
```

### 4. Frontend Configuration

Create `web/.env.local` file (or edit existing one):

```env
# Enable local API development mode
VITE_APP_USE_LOCAL_API=true
VITE_APP_LOCAL_API_URL=http://localhost:8080

# The following are not required in local mode but keep for switching
VITE_APP_REGION=us-east-1
VITE_APP_MODEL_REGION=us-east-1
VITE_APP_IDENTITY_POOL_ID=
VITE_APP_USER_POOL_ID=
VITE_APP_USER_POOL_CLIENT_ID=
VITE_APP_AGENT_CORE_RUNTIME_ARN=
```

> **Point**: If `VITE_APP_USE_LOCAL_API=true` is set, AWS authentication-related environment variables are not required.

### 5. Start Frontend

```bash
cd web
npm install  # first time only
npm run dev
```

Open `http://localhost:5173` in browser.

## Verification

### Basic Operation Verification

1. Open `http://localhost:5173` in browser
2. Send message in chat screen (e.g., "Hello")
3. Local `app.py` processes the request
4. Streaming response is displayed

### Browser Console Verification

In Developer Tools (F12) Console tab, you can verify the following logs:

```
[AgentCore] Using local API mode
[Local API] Sending request to: http://localhost:8080/invocations
[Local API] Request payload: {...}
[Local API] Response status: 200
```

### Backend Log Verification

In the terminal running `app.py`, logs like the following will be displayed:

```
INFO: New invocation: session=test-session-123, trace=None
INFO: Processing request with 0 messages
INFO: Using model: us.anthropic.claude-3-7-sonnet-20250219-v1:0 in region: us-east-1
```

## Troubleshooting

### CORS Errors

Check CORS configuration in `runtime/app.py`. By default, the following origins are allowed:
- `http://localhost:5173`
- `http://localhost:3000`
- `http://127.0.0.1:5173`
- `http://127.0.0.1:3000`

If using a different port, add it to the `allow_origins` list in `app.py`.

### Module Not Found Error

```bash
cd runtime
pip install -r requirements.txt
```

### Strands Import Error

Check if Strands library is installed:

```bash
pip list | grep strands
```

If not installed:

```bash
pip install strands-agents
```

### DynamoDB Error

Local development requires an actual DynamoDB table. If the table doesn't exist, errors will occur when calling the `save_document` tool.

**Solution 1: Disable Tool (Recommended)**

Edit `runtime/src/factory.py`:

```python
agent = StrandsAgent(
    system_prompt=system_prompt,
    messages=messages,
    model=bedrock_model,
    tools=[],  # Disable save_document
)
```

**Solution 2: Create DynamoDB Table**

```bash
aws dynamodb create-table \
    --table-name local-documents-table \
    --attribute-definitions AttributeName=id,AttributeType=S \
    --key-schema AttributeName=id,KeyType=HASH \
    --billing-mode PAY_PER_REQUEST
```

Set environment variable:
```bash
export DOCUMENTS_TABLE_NAME=local-documents-table
```

## Switching to Remote AgentCore

After deployment, to use remote AgentCore:

### Method 1: Auto-retrieval Script (Recommended)

```bash
cd scripts
./get-env-vars.sh
```

This script automatically retrieves environment variables from deployed stack and updates `web/.env.local`.

### Method 2: Manual Configuration

1. Edit `web/.env.local`:

```env
# Disable local mode
VITE_APP_USE_LOCAL_API=false

# Add remote configuration (obtained from CDK deployment output)
VITE_APP_REGION=us-east-1
VITE_APP_MODEL_REGION=us-east-1
VITE_APP_IDENTITY_POOL_ID=us-east-1:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
VITE_APP_USER_POOL_ID=us-east-1_xxxxxxxxx
VITE_APP_USER_POOL_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
VITE_APP_AGENT_CORE_RUNTIME_ARN=arn:aws:bedrock-agentcore:us-east-1:123456789012:runtime/RuntimeName
VITE_APP_FILE_BUCKET_NAME=your-file-bucket-name
VITE_APP_DOCUMENTS_TABLE_NAME=your-documents-table-name
```

2. Restart frontend

```bash
cd web
npm run dev
```

3. Login with Cognito authentication

In remote mode, Cognito authentication is required.

## Architecture (Local Development Mode)

```
┌─────────────────┐
│   Browser       │
│  localhost:5173 │
└────────┬────────┘
         │ HTTP POST
         │ (No Auth)
         ▼
┌─────────────────┐
│  FastAPI        │
│  localhost:8080 │
│  (app.py)       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Strands Agent   │
│ (factory.py)    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Amazon Bedrock  │
│ Claude 3.5      │
└─────────────────┘
```

Differences from remote mode:
- ❌ No Cognito authentication
- ❌ No AgentCore routing
- ✅ Direct FastAPI endpoint calls
- ✅ Simple HTTP communication

## Development Workflow

### Recommended Development Flow

1. **Local Feature Development**
   - `VITE_APP_USE_LOCAL_API=true`
   - Start backend and frontend simultaneously
   - Fast iteration

2. **Local Operation Verification**
   - Test basic conversation functionality
   - Verify streaming responses
   - Confirm error handling

3. **Remote Testing**
   - Deploy with CDK
   - Switch to `VITE_APP_USE_LOCAL_API=false`
   - Test with same configuration as production

4. **Production Deployment**
   - Deploy to production after final verification

### Verification Points for Code Changes

#### Backend Changes
- [ ] Restart `app.py`
- [ ] Check logs for errors
- [ ] Test endpoints with curl

#### Frontend Changes
- [ ] Auto-reflection with Vite hot reload
- [ ] Check browser console for errors
- [ ] Verify requests in Network tab

#### Strands Agent Changes
- [ ] Changes to `factory.py` or `config.py`
- [ ] Restart `app.py`
- [ ] Verify system prompt and tool behavior

## Pre-production Deployment Checklist

- [ ] Message sending/receiving works normally locally
- [ ] Streaming responses display correctly
- [ ] Conversation history is properly maintained
- [ ] Error handling works appropriately
- [ ] System prompt works as intended
- [ ] Custom tools are called correctly (if applicable)
- [ ] Multi-language support works correctly (if applicable)

## Next Steps

After completing local verification:

1. **Deploy AgentCore with CDK**
   ```bash
   cd cdk
   npx cdk deploy
   ```

2. **Retrieve Environment Variables**
   ```bash
   cd scripts
   ./get-env-vars.sh
   ```

3. **Switch to Remote Mode**
   - Set `VITE_APP_USE_LOCAL_API=false` in `web/.env.local`
   - Restart frontend

4. **Production Environment Verification**
   - Login with Cognito authentication
   - Test all functionality
   - Performance verification

## Reference Links

- [Main README](../README.md) - Project overview
- [Strands Agents Documentation](https://strandsagents.com/) - Official Strands Agent documentation
- [AWS Bedrock Agent Core](https://docs.aws.amazon.com/bedrock/latest/userguide/agents.html) - Official Agent Core documentation
- [FastAPI Documentation](https://fastapi.tiangolo.com/) - Official FastAPI documentation