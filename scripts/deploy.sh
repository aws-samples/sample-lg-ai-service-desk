#!/bin/bash

# 自治体向け証明書発行AIエージェントのデプロイスクリプト
# Usage: ./scripts/deploy.sh [--auto-setup]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
AUTO_SETUP=false

# 引数解析
while [[ $# -gt 0 ]]; do
    case $1 in
        --auto-setup)
            AUTO_SETUP=true
            shift
            ;;
        *)
            echo "Unknown option: $1"
            echo "Usage: $0 [--auto-setup]"
            exit 1
            ;;
    esac
done

echo "🚀 自治体向け証明書発行AIエージェントをデプロイ中..."
echo ""

# CDKディレクトリに移動
cd "$PROJECT_ROOT/cdk"

# 依存関係をインストール
echo "📦 依存関係をインストール中..."
if ! npm install; then
    echo "❌ npm installに失敗しました"
    exit 1
fi

# CDKブートストラップ確認
echo ""
echo "🔍 CDKブートストラップを確認中..."
if ! aws cloudformation describe-stacks --stack-name CDKToolkit --region us-east-1 &>/dev/null; then
    echo "⚠️  CDKブートストラップが必要です"
    read -p "CDKブートストラップを実行しますか？ (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        npx cdk bootstrap
    else
        echo "❌ CDKブートストラップが必要です。手動で実行してください: npx cdk bootstrap"
        exit 1
    fi
fi

# CDKスタックをデプロイ
echo ""
echo "🏗️ CDKスタックをデプロイ中..."
if ! npx cdk deploy --require-approval never; then
    echo "❌ デプロイに失敗しました"
    exit 1
fi

echo ""
echo "✅ デプロイが完了しました！"
echo ""

# 自動セットアップ
if [ "$AUTO_SETUP" = true ]; then
    echo "🔧 環境変数を自動取得中..."
    cd "$PROJECT_ROOT"
    ./scripts/get-env-vars.sh
else
    echo "次のステップ:"
    echo "  1. 環境変数を取得:"
    echo "     ./scripts/get-env-vars.sh"
    echo ""
    echo "  2. フロントエンドの依存関係をインストール:"
    echo "     cd web && npm install"
    echo ""
    echo "  3. フロントエンドを起動:"
    echo "     cd web && npm run dev"
    echo ""
    echo "💡 Tip: ./scripts/deploy.sh --auto-setup で環境変数を自動取得できます"
fi
echo ""