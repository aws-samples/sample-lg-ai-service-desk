#!/bin/bash

# Knowledge Base用のドキュメントをS3にアップロードするスクリプト

set -e

# スタック名を取得
STACK_NAME=${1:-ServiceDeskStack}

echo "📚 Knowledge Base用ドキュメントをアップロード中..."
echo "スタック名: $STACK_NAME"

# DocumentBucketNameを取得
DOCUMENT_BUCKET=$(aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --query "Stacks[0].Outputs[?OutputKey=='DocumentBucketName'].OutputValue" \
  --output text)

if [ -z "$DOCUMENT_BUCKET" ]; then
  echo "❌ エラー: DocumentBucketNameが見つかりません"
  echo "スタックがデプロイされているか確認してください"
  exit 1
fi

echo "📦 バケット名: $DOCUMENT_BUCKET"

# ドキュメントをアップロード
echo "📤 ドキュメントをアップロード中..."

# docs/aoba-city-knowledge/配下のファイルをS3の documents/ プレフィックスにアップロード
aws s3 sync ../docs/aoba-city-knowledge/ "s3://$DOCUMENT_BUCKET/documents/" \
  --exclude ".*" \
  --exclude "*.md"

echo "✅ アップロード完了"

# Knowledge Base IDを取得
KNOWLEDGE_BASE_ID=$(aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --query "Stacks[0].Outputs[?OutputKey=='KnowledgeBaseId'].OutputValue" \
  --output text)

if [ -z "$KNOWLEDGE_BASE_ID" ]; then
  echo "❌ エラー: KnowledgeBaseIdが見つかりません"
  exit 1
fi

echo "🔍 Knowledge Base ID: $KNOWLEDGE_BASE_ID"

# Data Sourceの同期を開始
echo "🔄 Knowledge Baseのデータソースを同期中..."

# Data Source IDを取得
DATA_SOURCE_ID=$(aws bedrock-agent list-data-sources \
  --knowledge-base-id "$KNOWLEDGE_BASE_ID" \
  --query "dataSourceSummaries[0].dataSourceId" \
  --output text)

if [ -z "$DATA_SOURCE_ID" ] || [ "$DATA_SOURCE_ID" = "None" ]; then
  echo "❌ エラー: Data Sourceが見つかりません"
  exit 1
fi

echo "📊 Data Source ID: $DATA_SOURCE_ID"

# 同期ジョブを開始
INGESTION_JOB_ID=$(aws bedrock-agent start-ingestion-job \
  --knowledge-base-id "$KNOWLEDGE_BASE_ID" \
  --data-source-id "$DATA_SOURCE_ID" \
  --query "ingestionJob.ingestionJobId" \
  --output text)

echo "⏳ 同期ジョブを開始しました: $INGESTION_JOB_ID"
echo "同期が完了するまで数分かかる場合があります..."

# 同期ジョブの状態を確認
while true; do
  STATUS=$(aws bedrock-agent get-ingestion-job \
    --knowledge-base-id "$KNOWLEDGE_BASE_ID" \
    --data-source-id "$DATA_SOURCE_ID" \
    --ingestion-job-id "$INGESTION_JOB_ID" \
    --query "ingestionJob.status" \
    --output text)
  
  echo "現在の状態: $STATUS"
  
  if [ "$STATUS" = "COMPLETE" ]; then
    echo "✅ 同期が完了しました！"
    break
  elif [ "$STATUS" = "FAILED" ]; then
    echo "❌ 同期に失敗しました"
    exit 1
  fi
  
  sleep 10
done

echo ""
echo "🎉 すべての処理が完了しました！"
echo ""
echo "Knowledge Base ID: $KNOWLEDGE_BASE_ID"
echo "この値を runtime/.env の KNOWLEDGE_BASE_ID に設定してください"
