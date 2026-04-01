# Municipal Service Desk Agent

A municipal service desk support system that runs Strands Agent on AWS Bedrock Agent Core. It responds to citizen inquiries while automatically generating certificate issuance application forms.

[日本語のREADMEはこちら](./README.ja.md)

![answer question](./docs/images/question.png)
![issue certificate](./docs/images/certificate-issue.png)
![certificate](./docs/images/certificate.png)

## Overview

This is a sample implementation of the **Aoba City Service Desk Agent**. An AI agent supports municipal service desk operations and provides the following features:

### Key Features
- **Multi-Agent System**: Three specialized agents using Swarm architecture
  - **General Service Agent**: Listens to citizen requests and guides them to appropriate staff
  - **Certificate Issuance Agent**: Handles issuance of resident certificates, family register copies, seal certificates, etc.
  - **Inquiry Agent**: Answers questions about service hours, required documents, etc.
- **AI Conversation Agent**: Responds to citizen inquiries through natural dialogue
- **Automatic Certificate Application Form Generation**: Creates certificate issuance application forms from conversation content
- **Document Management System**: List display and detailed confirmation of generated application forms
- **3D Avatar**: Friendly service desk staff avatar
- **Voice Input Support**: Voice inquiries using Amazon Transcribe
- **Multi-language Support**: Supports 5 languages - Japanese, Korean, Vietnamese, Chinese, and English

### Technical Features
- **Swarm Architecture**: Multi-agent coordination using Strands Agent Swarm
- AWS Bedrock model connection
- Streaming response processing
- Session management for multi-turn conversations
- Docker containerization for Agent Core deployment
- Application form data management using DynamoDB
- Web frontend using React + TypeScript

## Architecture

```
lg-service-desk/
├── cdk/                    # CDK infrastructure code
│   ├── lib/
│   │   ├── constructs/
│   │   │   ├── agent-core-construct.ts    # Agent Core Construct
│   │   │   ├── auth.ts                    # Cognito authentication configuration
│   │   │   └── frontend.ts                # Frontend configuration
│   │   └── min-agent-core-stack.ts        # Main CDK stack
│   ├── bin/
│   │   └── app.ts                         # CDK app entry point
│   ├── custom-resource/
│   │   └── index.ts                       # Agent Core runtime lifecycle management
│   ├── package.json
│   └── cdk.json
├── runtime/                # Strands Agent runtime
│   ├── src/
│   │   ├── __init__.py
│   │   ├── agent.py                       # Agent management and processing
│   │   └── config.py                      # Configuration utilities
│   ├── app.py                             # FastAPI application
│   ├── Dockerfile                         # ARM64 container definition
│   ├── pyproject.toml                     # Python dependencies
│   └── .python-version                    # Python version specification
├── web/                    # React frontend application
│   ├── src/
│   │   ├── components/                    # React components
│   │   │   ├── Auth.tsx                   # Authentication component
│   │   │   ├── Avatar.tsx                 # 3D avatar component
│   │   │   ├── ButtonIcon.tsx             # Icon button
│   │   │   ├── InputQuestion.tsx          # Question input component
│   │   │   └── Select.tsx                 # Select box
│   │   ├── hooks/                         # Custom React hooks
│   │   │   ├── useAgentCore.ts            # Agent Core integration
│   │   │   ├── useAvatar.ts               # Avatar control
│   │   │   ├── useQuestion.ts             # Question processing
│   │   │   ├── useQuestionApi.ts          # Question API calls
│   │   │   └── useTranscribeStreaming.ts  # Speech recognition
│   │   ├── i18n/                          # Internationalization resources
│   │   │   ├── en/                        # English translations
│   │   │   ├── ja/                        # Japanese translations
│   │   │   ├── ko/                        # Korean translations
│   │   │   ├── vi/                        # Vietnamese translations
│   │   │   └── zh/                        # Chinese translations
│   │   ├── models/
│   │   │   └── sample-avatar.glb          # 3D avatar model
│   │   ├── utils/
│   │   │   ├── arnUtils.ts                # ARN parsing utilities
│   │   │   └── strandsUtils.ts            # Strands stream processing
│   │   ├── App.tsx                        # Main application
│   │   └── main.tsx                       # Entry point
│   ├── package.json
│   └── vite.config.ts
└── scripts/                # Utility scripts
    └── get-env-vars.sh                    # Environment variable auto-retrieval script
```

## Key Components

### CDK Infrastructure (`cdk/`)

- **ServiceDeskStack**: Creates all necessary AWS resources
- **AgentCoreConstruct**: Manages Agent Core runtime and resources
- **AuthConstruct**: Authentication system using Cognito User Pool and Identity Pool
- **DocumentsConstruct**: Certificate application form data management using DynamoDB
- **FrontendConstruct**: Web frontend distribution using CloudFront + S3
- **Custom Resource Handler**: Agent Core runtime lifecycle management using AWS SDK
- **IAM Roles**: Appropriate permissions for Agent Core and Lambda functions
- **S3 Buckets**: File storage with encryption and proper access control
- **ECR Repository**: Container image storage with security scanning capabilities

### Python Runtime (`runtime/`)

- **FastAPI Application**: HTTP server with required Agent Core endpoints (`/ping`, `/invocations`)
- **Strands Agent Integration**: Request processing using Strands Agent framework
- **Streaming Support**: Real-time response streaming for better user experience
- **Session Management**: Multi-turn conversation handling with session tracking
- **Error Handling**: Comprehensive error handling and logging
- **Configuration Management**: Integrated management of environment variables and model settings

### Web Frontend (`web/`)

- **React + TypeScript**: Modern web application development
- **Vite**: Fast build tool with hot reload
- **AWS Amplify**: Cognito authentication and AWS service integration
- **Babylon.js**: 3D avatar rendering and animation
- **Amazon Transcribe**: Real-time speech recognition
- **Amazon Polly**: AWS-native multilingual speech synthesis
- **Multi-language Support**: 5-language support using i18next
- **Tailwind CSS**: Utility-first CSS framework
- **Zustand**: Lightweight state management library
- **Document Management System**: List display and detailed confirmation of certificate application forms

## Deployment

### Prerequisites

- AWS CLI configured with appropriate credentials
- Node.js and npm installed
- Docker installed and running (for container builds)
- Python 3.13+ (for local development)

### Deployment Patterns

This project supports three different deployment patterns. Choose according to your use case:

#### 1. INQUIRY Agent Only (No AppSync) - Fastest
**Use Case**: When highest response speed is required
**Features**: 
- Uses only a single INQUIRY agent
- No AppSync event transmission
- Simplest and fastest
- Streaming response support

```bash
cd scripts
bash ./deploy-inquiry-only.sh
```

#### 2. Swarm Multi-Agent (No AppSync) - Fast
**Use Case**: When multi-agent functionality is needed but event transmission is not required
**Features**:
- Three agents (reception, certificate, inquiry)
- No AppSync event transmission
- Feature-rich but fast

```bash
cd scripts
bash ./deploy-swarm-no-appsync.sh
```

#### 3. Swarm Multi-Agent (With AppSync) - Standard (Default)
**Use Case**: When full functionality is required
**Features**:
- Three agents (reception, certificate, inquiry)
- AppSync event transmission enabled
- Most feature-rich but heaviest

```bash
cd scripts
bash ./deploy-swarm-full.sh
```

### Basic Deployment Steps

1. Navigate to CDK directory:
```bash
cd lg-service-desk/cdk
```

2. Install dependencies:
```bash
npm install
```

3. Bootstrap CDK (first time only):
```bash
npx cdk bootstrap
```

4. Deploy with desired pattern:
```bash
# For highest speed requirements
cd ../scripts
bash ./deploy-inquiry-only.sh

# Or standard configuration
npx cdk deploy
```

### Performance Comparison

| Pattern | Response Speed | Features | Complexity | Streaming | Recommended Use |
|---------|---------------|----------|------------|-----------|-----------------|
| INQUIRY Only (No AppSync) | ★★★★★ | ★★☆☆☆ | ★☆☆☆☆ | Yes | High-speed response priority |
| Swarm (No AppSync) | ★★★★☆ | ★★★★★ | ★★★☆☆ | No | Full features (no logging) |
| Swarm (With AppSync) | ★★☆☆☆ | ★★★★★ | ★★★★★ | No | Full features |

Deployment creates the following:
- Agent Core Runtime using Strands Agent
- S3 bucket for file storage (`AgentCoreFileBucket`)
- DynamoDB table for certificate application form data (`DocumentsTable`)
- ECR repository for container images
- IAM roles with minimal required permissions
- Custom resource for runtime lifecycle management

### Deployment Output

Upon successful deployment, the following will be output:
- **AgentCoreRuntimeArn**: ARN of the created Agent Core Runtime
- **FileBucketName**: S3 bucket name for file storage
- **DocumentsTableName**: DynamoDB table name for certificate application form data
- **KnowledgeBaseId**: Bedrock Knowledge Base ID
- **DocumentBucketName**: S3 bucket for Knowledge Base document storage
- **IdentityPoolId**: Cognito Identity Pool ID
- **UserPoolId**: Cognito User Pool ID
- **UserPoolClientId**: Cognito User Pool Client ID
- **CloudFrontDistributionDomainName**: Web frontend distribution domain

### Uploading Documents to Knowledge Base

After deployment, upload documents for the Knowledge Base:

```bash
cd scripts
./upload-knowledge-base-docs.sh
```

This script performs the following:
1. Uploads documents from `docs/aoba-city-knowledge/` to S3
2. Synchronizes Knowledge Base data source
3. Creates vector index

Once synchronization is complete, set the output `KNOWLEDGE_BASE_ID` in `runtime/.env`.

## Customization

### Adding Custom Logic

Modify `runtime/src/agent.py` to add custom processing logic:

```python
async def process_request_streaming(self, ...):
    # Add custom logic here
    # Example: custom preprocessing, model selection, etc.
    pass
```

### Environment Variables

The runtime supports the following environment variables:
- `FILE_BUCKET`: S3 bucket name for file storage
- `DOCUMENTS_TABLE_NAME`: DynamoDB table name for certificate application form data
- `AWS_REGION`: AWS region for service calls
- `KNOWLEDGE_BASE_ID`: Bedrock Knowledge Base ID (for inquiry agent)

### Model Configuration

Default model configuration in `runtime/src/config.py`:
- Default model: `us.anthropic.claude-3-7-sonnet-20250219-v1:0`
- Default region: `us-east-1`

Can be customized by modifying the `extract_model_info()` function.

## Development

### Local Development

**📖 For detailed local development guide, see [docs/README_LOCAL_DEV.md](docs/README_LOCAL_DEV.md).**

In local development, you can verify frontend functionality using locally running `app.py` before deploying AgentCore.

#### Quick Start

**Backend (Agent Core Runtime)**

```bash
cd runtime
uv sync
uv run python app.py
```

**Frontend (Web) - Local API Mode**

```bash
cd web
npm install
# Set VITE_APP_USE_LOCAL_API=true in .env.local
npm run dev
```

#### Development Using Remote AgentCore

When using deployed AgentCore:

1. Set environment variables:

**Method 1: Auto-retrieval (Recommended)**
```bash
cd scripts
./get-env-vars.sh
```

**Method 2: Manual Setup**
```bash
cd web
cp .env.local.example .env.local
# Edit .env.local file to set actual values
```

Required environment variables:
- `VITE_APP_USE_LOCAL_API`: `false` (remote mode)
- `VITE_APP_REGION`: AWS region
- `VITE_APP_IDENTITY_POOL_ID`: Cognito Identity Pool ID
- `VITE_APP_USER_POOL_ID`: Cognito User Pool ID
- `VITE_APP_USER_POOL_CLIENT_ID`: Cognito User Pool Client ID
- `VITE_APP_AGENT_CORE_RUNTIME_ARN`: Agent Core Runtime ARN
- `VITE_APP_FILE_BUCKET_NAME`: S3 file bucket name
- `VITE_APP_DOCUMENTS_TABLE_NAME`: DynamoDB table name (certificate application form data)

2. Start development server:
```bash
npm run dev
```

The application will be available at `http://localhost:5173`.

### Web Application Features

#### Key Features
- **Real-time Chat**: Streaming conversation with Agent Core
- **Voice Input**: Speech recognition using Amazon Transcribe (5 languages supported)
- **Voice Output**: High-quality speech synthesis using Amazon Polly (5 languages supported)
- **3D Avatar**: Friendly service desk staff avatar using Babylon.js
- **Multi-language Support**: Japanese, Korean, Vietnamese, Chinese (Simplified), English
- **Authentication**: Secure user authentication using AWS Cognito
- **Certificate Application Form Generation**: Automatic creation of certificate issuance application forms from conversation content
- **Document Management System**: List display and detailed confirmation of generated application forms
- **Document Links**: Direct access to application forms from chat screen

#### Technology Stack
- **Frontend**: React 18 + TypeScript + Vite
- **UI**: Tailwind CSS + Headless UI
- **3D**: Babylon.js + react-babylonjs
- **State Management**: Zustand
- **Internationalization**: i18next + react-i18next
- **AWS Integration**: AWS Amplify + AWS SDK v3

#### Development Commands
```bash
# Start development server
npm run dev

# Production build
npm run build

# Code verification with ESLint
npm run lint

# Preview build results
npm run preview
```

### Testing

#### Backend Testing

Test health endpoint:
```bash
curl http://localhost:8080/ping
```

Test invocation endpoint:
```bash
curl -X POST http://localhost:8080/invocations \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": [{"text": "Hello!"}]}]}'
```

#### Frontend Testing

1. Access `http://localhost:5173` in browser
2. Log in with Cognito authentication
3. Test service desk interaction with voice or text input
4. Verify automatic certificate application form generation
5. Check document list and detail display in admin screen
6. Test language switching functionality
7. Verify 3D avatar animation behavior

## Development Modes

This project supports two development modes:

### 1. Local API Mode (Recommended)

Allows functionality verification locally before deploying AgentCore.

- **Benefits**: 
  - Development possible without AWS authentication
  - Fast iteration
  - Pre-deployment functionality verification
- **Configuration**: Set `VITE_APP_USE_LOCAL_API=true` in `web/.env.local`
- **Details**: [docs/README_LOCAL_DEV.md](docs/README_LOCAL_DEV.md)

### 2. Remote AgentCore Mode

Uses deployed AgentCore.

- **Benefits**: 
  - Same configuration as production environment
  - Complete testing of AWS integration features
  - Multi-user support
- **Configuration**: Set `VITE_APP_USE_LOCAL_API=false` in `web/.env.local`
- **Required**: Cognito authentication setup

## Project Structure Details

### CDK Configuration (`cdk/`)

#### Dependencies (`package.json`)
- **aws-cdk-lib**: AWS CDK v2 library
- **@aws-sdk/client-bedrock-agentcore-control**: SDK for Agent Core control
- **deploy-time-build**: Deploy-time build functionality
- **constructs**: CDK Constructs library

#### Key Files
- `bin/app.ts`: CDK application entry point
- `lib/min-agent-core-stack.ts`: Main stack definition
- `lib/constructs/agent-core-construct.ts`: Agent Core resource management
- `lib/constructs/auth.ts`: Cognito authentication system
- `lib/constructs/frontend.ts`: CloudFront + S3 frontend distribution
- `custom-resource/index.ts`: Agent Core lifecycle management

### Runtime Configuration (`runtime/`)

#### Python Dependencies (`pyproject.toml`)
- **strands-agents**: Strands Agent framework (>=1.0)
- **boto3**: AWS SDK for Python
- **fastapi**: High-performance web framework
- **uvicorn**: ASGI server
- **pydantic**: Data validation

#### Key Files
- `app.py`: FastAPI application main
- `src/agent.py`: Agent processing logic
- `src/config.py`: Configuration management utilities
- `Dockerfile`: ARM64 container definition
- `.python-version`: Python 3.13 specification

### Web Configuration (`web/`)

#### Key Dependencies (`package.json`)
- **React 18**: UI framework
- **TypeScript**: Type-safe development
- **Vite**: Fast build tool
- **AWS Amplify**: AWS integration library
- **Babylon.js**: 3D rendering engine
- **Tailwind CSS**: Utility-first CSS
- **Zustand**: Lightweight state management
- **i18next**: Internationalization library

#### Directory Structure
```
web/src/
├── @types/           # TypeScript type definitions
├── assets/           # Static assets
├── components/       # React components
├── config/           # Configuration files
├── hooks/            # Custom hooks
├── i18n/             # Internationalization resources
├── models/           # 3D models
├── types/            # Type definitions
└── utils/            # Utility functions
```

## Security Considerations

### Infrastructure Security
- **IAM Least Privilege**: Grant only minimum required permissions to each component
- **S3 Encryption**: Encryption settings for file storage
- **ECR Security Scanning**: Container image vulnerability scanning
- **VPC Endpoints**: Private network communication (optional)

### Application Security
- **Cognito Authentication**: AWS managed authentication service
- **HTTPS Communication**: SSL/TLS termination via CloudFront
- **CORS Configuration**: Proper cross-origin settings
- **Environment Variable Management**: Proper handling of sensitive information

### Development Security
- **Environment Variable Separation**: Separation of production and development environments
- **ESLint Configuration**: Application of security rules
- **TypeScript Strict Mode**: Ensuring type safety

## Performance Optimization

### Frontend Optimization
- **Component Memoization**: Utilization of React.memo and useMemo
- **Bundle Optimization**: Efficient bundling with Vite
- **3D Model Optimization**: Lightweight GLB format
- **CDN Distribution**: High-speed distribution via CloudFront

### Backend Optimization
- **Streaming Response**: Improved real-time responsiveness
- **Session Management**: Efficient conversation state management
- **Container Optimization**: ARM64 architecture support

## Troubleshooting

### Common Issues

#### Deployment Related
1. **CDK Bootstrap Error**
   - Check AWS CLI credentials
   - Verify appropriate IAM permissions
   - Check region settings

2. **Docker Build Error**
   - Verify Docker daemon is running
   - Check ARM64 architecture support
   - Verify network connectivity

3. **Deployment Pattern Selection**
   - Choose appropriate pattern for use case
   - Check performance requirements
   - Verify required functionality

#### Frontend Related
1. **Authentication Error**
   - Check Cognito configuration
   - Verify environment variable values
   - Check Identity Pool permissions

2. **Speech Recognition Error**
   - Check microphone permissions
   - Verify supported language codes
   - Check network connectivity

3. **3D Avatar Display Error**
   - Use WebGL-compatible browser
   - Check hardware acceleration settings
   - Verify 3D model file existence

#### Backend Related
1. **Agent Core Connection Error**
   - Check Runtime ARN
   - Verify IAM permissions
   - Check network settings

2. **Strands Agent Error**
   - Check dependency versions
   - Verify environment variable settings
   - Check log files

3. **No Response Issue**
   - Check deployment pattern (INQUIRY-only mode recommended)
   - Verify model availability
   - Check CloudWatch logs
   - Verify streaming configuration

#### Performance Issues
1. **Slow Response**
   - Consider switching to lighter deployment pattern
   - Use INQUIRY-only mode (no AppSync)
   - Check CloudWatch logs for bottlenecks

2. **Timeout Error**
   - Check Lambda function timeout settings
   - Check Agent Core response time
   - Check network latency

### Debugging Methods

#### Frontend
- Check browser developer tools console
- Monitor API calls in Network tab
- Check state with React Developer Tools

#### Backend
- Check execution logs in CloudWatch Logs
- Track processing with X-Ray tracing
- Debug with local execution

## Future Extensibility

### Feature Extensions
- **Certificate Type Expansion**: Addition of seal registration certificates, tax certificates, etc.
- **My Number Card Integration**: Automation of identity verification
- **Electronic Application Support**: Integration with online application systems
- **Existing System Integration**: Integration with resident registration systems
- **Multimodal Support**: Addition of image/video input
- **API Integration**: Addition of external service integration

### Infrastructure Extensions
- **Multi-region Support**: Global deployment
- **Auto Scaling**: Automatic scaling based on load
- **Enhanced Monitoring**: Detailed metrics collection
- **CI/CD Pipeline**: Automated deployment

### Security Enhancements
- **WAF Implementation**: Web Application Firewall
- **VPC Isolation**: Enhanced network security
- **Enhanced Encryption**: End-to-end encryption
- **Audit Logs**: Detailed access logging

## License

This project is released under the MIT License.

## Contributing

We welcome contributions to the project. Please report issues or submit pull requests.

### Development Guidelines
1. Maintain strict TypeScript type checking
2. Maintain code quality following ESLint rules
3. Follow security best practices
4. Maintain appropriate test coverage
5. Update documentation

## Support

For technical questions or issues, please use GitHub Issues.