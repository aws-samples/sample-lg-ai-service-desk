# スクリプト一覧

このディレクトリには、プロジェクトのセットアップとデプロイを支援するスクリプトが含まれています。

## 📋 スクリプト概要

| スクリプト | 用途 | 使用タイミング |
|-----------|------|--------------|
| `setup-local-env.sh` | ローカル開発環境のセットアップ | 初回セットアップ時、ローカル開発に戻す時 |
| `deploy.sh` | AWSへのデプロイ | 本番環境・ステージング環境へのデプロイ時 |
| `get-env-vars.sh` | デプロイ済みスタックから環境変数を取得 | デプロイ後、リモート開発モードに切り替える時 |
| `upload-knowledge-base-docs.sh` | Knowledge Base用ドキュメントをアップロード | デプロイ後、Knowledge Baseを使用する前 |

## 🚀 使い方

### 1. ローカル開発環境のセットアップ

初めてプロジェクトをセットアップする場合、またはローカル開発モードに戻す場合：

```bash
./scripts/setup-local-env.sh
```

**実行内容:**
- `runtime/.env` ファイルを作成（AWS設定、DynamoDB設定）
- `web/.env.local` ファイルを作成（ローカルAPIモード有効）

**生成されるファイル:**
- `runtime/.env` - バックエンドの環境変数
- `web/.env.local` - フロントエンドの環境変数（ローカルモード）

### 2. AWSへのデプロイ

AWS環境にアプリケーションをデプロイする場合：

```bash
# 基本的なデプロイ
./scripts/deploy.sh

# デプロイ後に自動で環境変数を取得
./scripts/deploy.sh --auto-setup
```

**実行内容:**
- CDKの依存関係をインストール
- CDKブートストラップの確認（必要に応じて実行）
- CDKスタックをデプロイ
- （`--auto-setup`オプション使用時）環境変数を自動取得

**オプション:**
- `--auto-setup` - デプロイ後に自動で`get-env-vars.sh`を実行

### 3. Knowledge Base用ドキュメントのアップロード

デプロイ後、Knowledge Baseにドキュメントをアップロードする場合：

```bash
# デフォルト設定でアップロード
./scripts/upload-knowledge-base-docs.sh

# カスタムスタック名を指定
./scripts/upload-knowledge-base-docs.sh MyStack
```

**実行内容:**
- `docs/aoba-city-knowledge/` 配下のドキュメントをS3にアップロード
- Knowledge Baseのデータソースを同期
- ベクトルインデックスの作成を待機

**引数:**
- 第1引数: スタック名（デフォルト: ServiceDeskStack）

**注意:**
- 同期完了後、出力された `KNOWLEDGE_BASE_ID` を `runtime/.env` に設定してください

### 4. デプロイ済み環境から環境変数を取得

既にデプロイされているスタックから環境変数を取得する場合：

```bash
# デフォルト設定で取得
./scripts/get-env-vars.sh

# カスタムスタック名・リージョンを指定
./scripts/get-env-vars.sh --stack-name MyStack --region ap-northeast-1
```

**実行内容:**
- CloudFormationスタックから出力値を取得
- `web/.env.local` ファイルを生成（リモートモード）

**オプション:**
- `--stack-name STACK_NAME` - スタック名を指定（デフォルト: ServiceDeskStack）
- `--region REGION` - AWSリージョンを指定（デフォルト: us-east-1）

**生成されるファイル:**
- `web/.env.local` - フロントエンドの環境変数（リモートモード）

## 🔄 開発フロー

### パターンA: ローカル開発のみ

```bash
# 1. 初回セットアップ
./scripts/setup-local-env.sh

# 2. バックエンド起動
cd runtime
uv sync
uv run python app.py

# 3. フロントエンド起動（別ターミナル）
cd web
npm install
npm run dev
```

### パターンB: AWS環境へのデプロイ

```bash
# 1. デプロイと環境変数取得を一度に実行
./scripts/deploy.sh --auto-setup

# 2. Knowledge Base用ドキュメントをアップロード
./scripts/upload-knowledge-base-docs.sh

# 3. Knowledge Base IDをruntime/.envに設定
# スクリプトの出力からKNOWLEDGE_BASE_IDをコピーして設定

# 4. フロントエンド起動
cd web
npm install
npm run dev
```

### パターンC: デプロイ済み環境を使用

```bash
# 1. 既存スタックから環境変数を取得
./scripts/get-env-vars.sh

# 2. Knowledge Base IDをruntime/.envに設定（まだの場合）
# CloudFormationのOutputsから取得

# 3. フロントエンド起動
cd web
npm install
npm run dev
```

### パターンD: Knowledge Baseドキュメントの更新

```bash
# 1. docs/aoba-city-knowledge/配下のドキュメントを編集

# 2. S3にアップロードして同期
./scripts/upload-knowledge-base-docs.sh

# 3. 同期完了を待つ（スクリプトが自動で待機）
```

## 📝 環境変数ファイル

### runtime/.env

バックエンド（Python）の環境変数:

```bash
AWS_REGION=us-east-1
DOCUMENTS_TABLE_NAME=local-dev-documents
FILE_BUCKET=
```

### web/.env.local

フロントエンド（React）の環境変数:

**ローカルモード:**
```bash
VITE_APP_USE_LOCAL_API=true
VITE_APP_LOCAL_API_URL=http://localhost:8080
...
```

**リモートモード:**
```bash
VITE_APP_USE_LOCAL_API=false
VITE_APP_AGENT_CORE_RUNTIME_ARN=arn:aws:...
VITE_APP_IDENTITY_POOL_ID=us-east-1:...
...
```

## 🛠️ トラブルシューティング

### jqがインストールされていない

```bash
# macOS
brew install jq

# Linux (Ubuntu/Debian)
sudo apt-get install jq
```

### AWS CLIがインストールされていない

[AWS CLI インストールガイド](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)を参照してください。

### CDKブートストラップが必要

```bash
cd cdk
npx cdk bootstrap
```

### スタックが見つからない

利用可能なスタック一覧を確認:

```bash
aws cloudformation list-stacks --region us-east-1 --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE
```

### DOCUMENTS_TABLE_NAMEエラー

ローカル開発では、`save_document`ツールを使用しない限り、このエラーは無視できます。

DynamoDBを使用する場合は、`runtime/.env`に適切なテーブル名を設定してください。

## 🔐 セキュリティ

- `.env`ファイルと`.env.local`ファイルは`.gitignore`に含まれています
- 機密情報（認証情報、ARNなど）をGitにコミットしないでください
- 本番環境の認証情報は適切に管理してください

## 📚 関連ドキュメント

- [ローカル開発ガイド](../docs/README_LOCAL_DEV.md)
- [プロジェクト構造](../.kiro/steering/structure.md)
- [技術スタック](../.kiro/steering/tech.md)
