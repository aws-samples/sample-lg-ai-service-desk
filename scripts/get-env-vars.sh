#!/bin/bash

# CDKスタックから環境変数を取得して.env.localファイルを生成
# Usage: ./scripts/get-env-vars.sh [--stack-name STACK_NAME] [--region REGION]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

STACK_NAME="ServiceDeskStack"
REGION="us-east-1"
MODEL_REGION="us-east-1"

# 引数解析
while [[ $# -gt 0 ]]; do
    case $1 in
        --stack-name)
            STACK_NAME="$2"
            shift 2
            ;;
        --region)
            REGION="$2"
            shift 2
            ;;
        *)
            echo "Unknown option: $1"
            echo "Usage: $0 [--stack-name STACK_NAME] [--region REGION]"
            exit 1
            ;;
    esac
done

echo "🔍 CDKスタックから環境変数を取得中..."
echo "   Stack: $STACK_NAME"
echo "   Region: $REGION"
echo ""

# jqがインストールされているか確認
if ! command -v jq &> /dev/null; then
    echo "❌ エラー: jqがインストールされていません"
    echo "   macOS: brew install jq"
    echo "   Linux: sudo apt-get install jq"
    exit 1
fi

# AWS CLIがインストールされているか確認
if ! command -v aws &> /dev/null; then
    echo "❌ エラー: AWS CLIがインストールされていません"
    echo "   https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html"
    exit 1
fi

# CDK出力を取得
OUTPUTS=$(aws cloudformation describe-stacks --stack-name "$STACK_NAME" --region "$REGION" --query 'Stacks[0].Outputs' --output json 2>&1)

if [ $? -ne 0 ]; then
    echo "❌ エラー: スタック '$STACK_NAME' が見つかりません"
    echo ""
    echo "利用可能なスタック一覧:"
    aws cloudformation list-stacks --region "$REGION" --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE --query 'StackSummaries[].StackName' --output table
    exit 1
fi

# 各値を抽出（キー名の変動に対応）
IDENTITY_POOL_ID=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("IdentityPoolId"; "i")) | .OutputValue' | head -n 1)
USER_POOL_ID=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("UserPoolId"; "i")) | select(.OutputKey | test("Client"; "i") | not) | .OutputValue' | head -n 1)
USER_POOL_CLIENT_ID=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("UserPoolClientId"; "i")) | .OutputValue' | head -n 1)
AGENT_CORE_RUNTIME_ARN=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("AgentCoreRuntimeArn"; "i")) | .OutputValue' | head -n 1)
FILE_BUCKET_NAME=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("FileBucketName"; "i")) | .OutputValue' | head -n 1)
DOCUMENTS_TABLE_NAME=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("DocumentsTableName"; "i")) | .OutputValue' | head -n 1)
KNOWLEDGE_BASE_ID=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("KnowledgeBaseId"; "i")) | .OutputValue' | head -n 1)
APPSYNC_EVENTS_HTTP_ENDPOINT=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("AppSyncEventsHttpEndpoint"; "i")) | .OutputValue' | head -n 1)
APPSYNC_EVENTS_REALTIME_ENDPOINT=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("AppSyncEventsRealtimeEndpoint"; "i")) | .OutputValue' | head -n 1)
APPSYNC_EVENTS_API_ID=$(echo "$OUTPUTS" | jq -r '.[] | select(.OutputKey | test("AppSyncEventsApiId"; "i")) | .OutputValue' | head -n 1)


# 値の検証
MISSING_VARS=()
[ -z "$IDENTITY_POOL_ID" ] && MISSING_VARS+=("IDENTITY_POOL_ID")
[ -z "$USER_POOL_ID" ] && MISSING_VARS+=("USER_POOL_ID")
[ -z "$USER_POOL_CLIENT_ID" ] && MISSING_VARS+=("USER_POOL_CLIENT_ID")
[ -z "$AGENT_CORE_RUNTIME_ARN" ] && MISSING_VARS+=("AGENT_CORE_RUNTIME_ARN")
[ -z "$FILE_BUCKET_NAME" ] && MISSING_VARS+=("FILE_BUCKET_NAME")
[ -z "$DOCUMENTS_TABLE_NAME" ] && MISSING_VARS+=("DOCUMENTS_TABLE_NAME")
[ -z "$KNOWLEDGE_BASE_ID" ] && MISSING_VARS+=("KNOWLEDGE_BASE_ID")
[ -z "$APPSYNC_EVENTS_HTTP_ENDPOINT" ] && MISSING_VARS+=("APPSYNC_EVENTS_HTTP_ENDPOINT")
[ -z "$APPSYNC_EVENTS_REALTIME_ENDPOINT" ] && MISSING_VARS+=("APPSYNC_EVENTS_REALTIME_ENDPOINT")
[ -z "$APPSYNC_EVENTS_API_ID" ] && MISSING_VARS+=("APPSYNC_EVENTS_API_ID")

if [ ${#MISSING_VARS[@]} -gt 0 ]; then
    echo "⚠️  警告: 以下の環境変数が取得できませんでした:"
    for var in "${MISSING_VARS[@]}"; do
        echo "   - $var"
    done
    echo ""
    echo "取得された出力:"
    echo "$OUTPUTS" | jq '.'
    echo ""
    echo "💡 AppSync Events API関連の変数が空の場合:"
    echo "   → CDKスタックを再デプロイしてください: cd cdk && npx cdk deploy"
    echo ""
fi

# ========================================
# Runtime .envファイルを生成
# ========================================
RUNTIME_ENV_FILE="$PROJECT_ROOT/runtime/.env"

cat > "$RUNTIME_ENV_FILE" << EOF
# AWS Configuration
AWS_REGION=$REGION

# DynamoDB Table Name (for document storage)
DOCUMENTS_TABLE_NAME=$DOCUMENTS_TABLE_NAME

# File Bucket Name (for S3 file storage)
FILE_BUCKET=$FILE_BUCKET_NAME

# Bedrock Knowledge Base ID
KNOWLEDGE_BASE_ID=$KNOWLEDGE_BASE_ID

# AppSync Events API設定（デバッグパネル用）
APPSYNC_EVENTS_HTTP_ENDPOINT=$APPSYNC_EVENTS_HTTP_ENDPOINT
APPSYNC_EVENTS_REALTIME_ENDPOINT=$APPSYNC_EVENTS_REALTIME_ENDPOINT
APPSYNC_EVENTS_API_ID=$APPSYNC_EVENTS_API_ID
EOF

echo "✅ Runtime環境変数ファイルが生成されました: runtime/.env"
echo ""

# ========================================
# Web .env.localファイルを生成
# ========================================
WEB_ENV_FILE="$PROJECT_ROOT/web/.env.local"

cat > "$WEB_ENV_FILE" << EOF
# リモート開発用環境変数 (自動生成: $(date))
# Stack: $STACK_NAME
# Region: $REGION

# ローカルAPIモード（falseでリモートAgent Coreを使用）
VITE_APP_USE_LOCAL_API=false

# AWS設定
VITE_APP_REGION=$REGION
VITE_APP_MODEL_REGION=$MODEL_REGION

# Cognito設定
VITE_APP_IDENTITY_POOL_ID=$IDENTITY_POOL_ID
VITE_APP_USER_POOL_ID=$USER_POOL_ID
VITE_APP_USER_POOL_CLIENT_ID=$USER_POOL_CLIENT_ID

# Agent Core設定
VITE_APP_AGENT_CORE_RUNTIME_ARN=$AGENT_CORE_RUNTIME_ARN

# DynamoDB設定
VITE_APP_DOCUMENTS_TABLE_NAME=$DOCUMENTS_TABLE_NAME

# S3設定
VITE_APP_FILE_BUCKET_NAME=$FILE_BUCKET_NAME

# AppSync Events API設定
VITE_APP_APPSYNC_EVENTS_HTTP_ENDPOINT=$APPSYNC_EVENTS_HTTP_ENDPOINT
VITE_APP_APPSYNC_EVENTS_REALTIME_ENDPOINT=$APPSYNC_EVENTS_REALTIME_ENDPOINT
VITE_APP_APPSYNC_EVENTS_API_ID=$APPSYNC_EVENTS_API_ID


# デバッグモード
VITE_APP_DEBUG=false
EOF

echo "✅ Web環境変数ファイルが生成されました: web/.env.local"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📋 生成された環境変数"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "🔧 Runtime (.env):"
cat "$RUNTIME_ENV_FILE"
echo ""
echo "🌐 Web (.env.local):"
cat "$WEB_ENV_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "次のステップ:"
echo "  1. バックエンドの依存関係をインストール（初回のみ）:"
echo "     cd runtime && uv sync"
echo ""
echo "  2. バックエンドを起動:"
echo "     cd runtime && uv run python app.py"
echo ""
echo "  3. フロントエンドの依存関係をインストール（初回のみ、別のターミナルで）:"
echo "     cd web && npm install"
echo ""
echo "  4. フロントエンドを起動（別のターミナルで）:"
echo "     cd web && npm run dev"
echo ""
echo "💡 Tip: ローカルモードに戻す場合は ./scripts/setup-local-env.sh を実行"
echo ""
