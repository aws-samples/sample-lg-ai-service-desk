#!/bin/bash

# ローカル開発環境のセットアップスクリプト
# Usage: ./scripts/setup-local-env.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "🚀 ローカル開発環境のセットアップを開始します..."
echo ""

# ========================================
# 1. Runtime環境変数のセットアップ
# ========================================
echo "📝 Runtime環境変数をセットアップしています..."

RUNTIME_ENV_FILE="$PROJECT_ROOT/runtime/.env"

if [ -f "$RUNTIME_ENV_FILE" ]; then
    echo "⚠️  $RUNTIME_ENV_FILE は既に存在します。"
    read -p "上書きしますか？ (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "スキップしました。"
    else
        cp "$PROJECT_ROOT/runtime/.env.example" "$RUNTIME_ENV_FILE"
        echo "✅ $RUNTIME_ENV_FILE を作成しました。"
    fi
else
    cp "$PROJECT_ROOT/runtime/.env.example" "$RUNTIME_ENV_FILE"
    echo "✅ $RUNTIME_ENV_FILE を作成しました。"
fi

echo ""

# ========================================
# 2. Web環境変数のセットアップ
# ========================================
echo "📝 Web環境変数をセットアップしています..."

WEB_ENV_FILE="$PROJECT_ROOT/web/.env.local"

if [ -f "$WEB_ENV_FILE" ]; then
    echo "⚠️  $WEB_ENV_FILE は既に存在します。"
    read -p "上書きしますか？ (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "スキップしました。"
    else
        cat > "$WEB_ENV_FILE" << 'EOF'
# ローカルAPIモード（バックエンドをローカルで実行）
VITE_APP_USE_LOCAL_API=true
VITE_APP_LOCAL_API_URL=http://localhost:8080

# AWS設定（ローカルモードでは不要ですが、リモートモードに切り替える場合に使用）
VITE_APP_REGION=us-east-1
VITE_APP_MODEL_REGION=us-east-1

# Cognito設定（リモートモード用）
VITE_APP_IDENTITY_POOL_ID=
VITE_APP_USER_POOL_ID=
VITE_APP_USER_POOL_CLIENT_ID=

# Agent Core設定（リモートモード用）
VITE_APP_AGENT_CORE_RUNTIME_ARN=

# DynamoDB設定（リモートモード用）
VITE_APP_DOCUMENTS_TABLE_NAME=

# S3設定（リモートモード用）
VITE_APP_FILE_BUCKET_NAME=

# AppSync Events API設定（リモートモード用）
VITE_APP_APPSYNC_EVENTS_HTTP_ENDPOINT=
VITE_APP_APPSYNC_EVENTS_REALTIME_ENDPOINT=
VITE_APP_APPSYNC_EVENTS_API_ID=

# デバッグモード
VITE_APP_DEBUG=false
EOF
        echo "✅ $WEB_ENV_FILE を作成しました。"
    fi
else
    cat > "$WEB_ENV_FILE" << 'EOF'
# ローカルAPIモード（バックエンドをローカルで実行）
VITE_APP_USE_LOCAL_API=true
VITE_APP_LOCAL_API_URL=http://localhost:8080

# AWS設定（ローカルモードでは不要ですが、リモートモードに切り替える場合に使用）
VITE_APP_REGION=us-east-1
VITE_APP_MODEL_REGION=us-east-1

# Cognito設定（リモートモード用）
VITE_APP_IDENTITY_POOL_ID=
VITE_APP_USER_POOL_ID=
VITE_APP_USER_POOL_CLIENT_ID=

# Agent Core設定（リモートモード用）
VITE_APP_AGENT_CORE_RUNTIME_ARN=

# DynamoDB設定（リモートモード用）
VITE_APP_DOCUMENTS_TABLE_NAME=

# S3設定（リモートモード用）
VITE_APP_FILE_BUCKET_NAME=

# AppSync Events API設定（リモートモード用）
VITE_APP_APPSYNC_EVENTS_HTTP_ENDPOINT=
VITE_APP_APPSYNC_EVENTS_REALTIME_ENDPOINT=
VITE_APP_APPSYNC_EVENTS_API_ID=

# デバッグモード
VITE_APP_DEBUG=false
EOF
    echo "✅ $WEB_ENV_FILE を作成しました。"
fi

echo ""

# ========================================
# 3. 環境変数の読み込み確認
# ========================================
echo "✅ セットアップ完了！"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📋 次のステップ"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "1️⃣  バックエンドの依存関係をインストール（初回のみ）:"
echo "   cd runtime"
echo "   uv sync"
echo ""
echo "2️⃣  バックエンドを起動:"
echo "   cd runtime"
echo "   uv run python app.py"
echo ""
echo "3️⃣  フロントエンドの依存関係をインストール（初回のみ、別のターミナルで）:"
echo "   cd web"
echo "   npm install"
echo ""
echo "4️⃣  フロントエンドを起動（別のターミナルで）:"
echo "   cd web"
echo "   npm run dev"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "⚠️  注意事項"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "• DOCUMENTS_TABLE_NAMEが未設定の場合:"
echo "  → save_documentツールはエラーを返しますが、他の機能は動作します"
echo ""
echo "• ローカル開発では:"
echo "  → DynamoDBの代わりにモックデータを使用することを推奨"
echo ""
echo "• リモートモードに切り替える場合:"
echo "  → ./scripts/get-env-vars.sh を実行してください"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
