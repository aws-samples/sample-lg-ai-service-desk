# ローカル開発ガイド

このガイドでは、AgentCoreをデプロイする前に、ローカルで立てた`app.py`を使ってフロントエンドの動作検証を行う方法を説明します。

> **📌 メインドキュメント**: プロジェクト全体の概要は [../README.md](../README.md) を参照してください。

## ローカル開発モードとは

ローカル開発モードでは、以下の利点があります：

- ✅ **AWS認証不要**: Cognito設定なしで開発可能
- ✅ **高速イテレーション**: コード変更後すぐに確認
- ✅ **デプロイ前検証**: インフラ構築前に動作確認
- ✅ **コスト削減**: AWS リソースを使用せずに開発

## セットアップ

### 前提条件

- Python 3.13+
- Node.js 18+
- uv（Python パッケージマネージャー）
- AWS CLI（DynamoDB使用時のみ）

### 1. Python環境のセットアップ

```bash
cd runtime

# uvを使用した依存関係のインストール（推奨）
uv sync

# または、従来の方法
# python -m venv venv
# source venv/bin/activate  # macOS/Linux
# pip install -r requirements.txt
```

### 2. 環境変数の設定

#### バックエンド環境変数

`runtime/.env`ファイルを作成（オプション）:

```bash
# AWS設定（DynamoDB使用時のみ必要）
AWS_REGION=us-east-1
AWS_PROFILE=your-profile  # 必要に応じて

# DynamoDB設定（save_documentツール使用時のみ必要）
DOCUMENTS_TABLE_NAME=your-documents-table-name
```

> **注意**: DynamoDBを使用しない場合、環境変数の設定は不要です。`save_document`ツールを無効化することもできます（後述）。

### 3. ローカルAPIサーバーの起動

```bash
cd runtime
uv run python app.py
```

サーバーが `http://0.0.0.0:8080` で起動します。

起動ログの例：
```
INFO:     Started server process [60920]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://0.0.0.0:8080 (Press CTRL+C to quit)
```

### 4. フロントエンドの設定

`web/.env.local`ファイルを作成（または既存のものを編集）:

```env
# ローカルAPI開発モードを有効化
VITE_APP_USE_LOCAL_API=true
VITE_APP_LOCAL_API_URL=http://localhost:8080

# 以下はローカルモードでは不要ですが、切り替え時のために残しておく
VITE_APP_REGION=us-east-1
VITE_APP_MODEL_REGION=us-east-1
VITE_APP_IDENTITY_POOL_ID=
VITE_APP_USER_POOL_ID=
VITE_APP_USER_POOL_CLIENT_ID=
VITE_APP_AGENT_CORE_RUNTIME_ARN=
```

> **ポイント**: `VITE_APP_USE_LOCAL_API=true` が設定されていれば、AWS認証関連の環境変数は不要です。

### 5. フロントエンドの起動

```bash
cd web
npm install  # 初回のみ
npm run dev
```

ブラウザで `http://localhost:5173` を開きます。

## 動作確認

### 基本的な動作確認

1. ブラウザで `http://localhost:5173` を開く
2. チャット画面でメッセージを送信（例: "こんにちは"）
3. ローカルの`app.py`がリクエストを処理
4. ストリーミングレスポンスが表示される

### ブラウザコンソールでの確認

開発者ツール（F12）のConsoleタブで以下のログが確認できます：

```
[AgentCore] Using local API mode
[Local API] Sending request to: http://localhost:8080/invocations
[Local API] Request payload: {...}
[Local API] Response status: 200
```

### バックエンドログの確認

`app.py`を実行しているターミナルで以下のようなログが表示されます：

```
INFO: New invocation: session=test-session-123, trace=None
INFO: Processing request with 0 messages
INFO: Using model: us.anthropic.claude-3-7-sonnet-20250219-v1:0 in region: us-east-1
```

## トラブルシューティング

### CORSエラーが出る場合

`runtime/app.py`のCORS設定を確認してください。デフォルトでは以下のオリジンが許可されています：
- `http://localhost:5173`
- `http://localhost:3000`
- `http://127.0.0.1:5173`
- `http://127.0.0.1:3000`

別のポートを使用している場合は、`app.py`の`allow_origins`リストに追加してください。

### モジュールが見つからないエラー

```bash
cd runtime
pip install -r requirements.txt
```

### Strandsのインポートエラー

Strandsライブラリがインストールされているか確認：

```bash
pip list | grep strands
```

インストールされていない場合：

```bash
pip install strands-agents
```

### DynamoDBエラー

ローカル開発では、実際のDynamoDBテーブルが必要です。テーブルが存在しない場合、`save_document`ツールの呼び出し時にエラーが発生します。

**解決方法1: ツールを無効化（推奨）**

`runtime/src/factory.py`を編集：

```python
agent = StrandsAgent(
    system_prompt=system_prompt,
    messages=messages,
    model=bedrock_model,
    tools=[],  # save_documentを無効化
)
```

**解決方法2: DynamoDBテーブルを作成**

```bash
aws dynamodb create-table \
    --table-name local-documents-table \
    --attribute-definitions AttributeName=id,AttributeType=S \
    --key-schema AttributeName=id,KeyType=HASH \
    --billing-mode PAY_PER_REQUEST
```

環境変数を設定：
```bash
export DOCUMENTS_TABLE_NAME=local-documents-table
```

## リモートAgentCoreへの切り替え

デプロイ後、リモートのAgentCoreを使用する場合：

### 方法1: 自動取得スクリプト（推奨）

```bash
cd scripts
./get-env-vars.sh
```

このスクリプトは、デプロイ済みのスタックから環境変数を自動取得し、`web/.env.local`を更新します。

### 方法2: 手動設定

1. `web/.env.local`を編集：

```env
# ローカルモードを無効化
VITE_APP_USE_LOCAL_API=false

# リモート設定を追加（CDKデプロイ出力から取得）
VITE_APP_REGION=us-east-1
VITE_APP_MODEL_REGION=us-east-1
VITE_APP_IDENTITY_POOL_ID=us-east-1:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
VITE_APP_USER_POOL_ID=us-east-1_xxxxxxxxx
VITE_APP_USER_POOL_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
VITE_APP_AGENT_CORE_RUNTIME_ARN=arn:aws:bedrock-agentcore:us-east-1:123456789012:runtime/RuntimeName
VITE_APP_FILE_BUCKET_NAME=your-file-bucket-name
VITE_APP_DOCUMENTS_TABLE_NAME=your-documents-table-name
```

2. フロントエンドを再起動

```bash
cd web
npm run dev
```

3. Cognito認証でログイン

リモートモードでは、Cognito認証が必要になります。

## アーキテクチャ（ローカル開発モード）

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

リモートモードとの違い：
- ❌ Cognito認証なし
- ❌ AgentCore経由なし
- ✅ 直接FastAPIエンドポイント呼び出し
- ✅ シンプルなHTTP通信

## 開発ワークフロー

### 推奨される開発フロー

1. **ローカルで機能開発**
   - `VITE_APP_USE_LOCAL_API=true`
   - バックエンドとフロントエンドを同時に起動
   - 高速にイテレーション

2. **ローカルで動作確認**
   - 基本的な会話機能のテスト
   - ストリーミングレスポンスの確認
   - エラーハンドリングの確認

3. **リモートでテスト**
   - CDKでデプロイ
   - `VITE_APP_USE_LOCAL_API=false`に切り替え
   - 本番環境と同じ構成でテスト

4. **本番デプロイ**
   - 最終確認後、本番環境へデプロイ

### コード変更時の確認ポイント

#### バックエンド変更時
- [ ] `app.py`を再起動
- [ ] ログでエラーがないか確認
- [ ] curlでエンドポイントをテスト

#### フロントエンド変更時
- [ ] Viteのホットリロードで自動反映
- [ ] ブラウザコンソールでエラー確認
- [ ] ネットワークタブでリクエスト確認

#### Strands Agent変更時
- [ ] `factory.py`や`config.py`の変更
- [ ] `app.py`を再起動
- [ ] システムプロンプトやツールの動作確認

## 本番デプロイ前のチェックリスト

- [ ] ローカルでメッセージの送受信が正常に動作する
- [ ] ストリーミングレスポンスが正しく表示される
- [ ] 会話履歴が正しく保持される
- [ ] エラーハンドリングが適切に動作する
- [ ] システムプロンプトが意図通りに動作する
- [ ] カスタムツールが正しく呼び出される（該当する場合）
- [ ] 多言語対応が正しく動作する（該当する場合）

## 次のステップ

ローカルでの動作確認が完了したら：

1. **CDKでAgentCoreをデプロイ**
   ```bash
   cd cdk
   npx cdk deploy
   ```

2. **環境変数を取得**
   ```bash
   cd scripts
   ./get-env-vars.sh
   ```

3. **リモートモードに切り替え**
   - `web/.env.local`で`VITE_APP_USE_LOCAL_API=false`
   - フロントエンドを再起動

4. **本番環境での動作確認**
   - Cognito認証でログイン
   - 全機能のテスト
   - パフォーマンス確認

## 参考リンク

- [メインREADME](../README.md) - プロジェクト全体の概要
- [Strands Agents ドキュメント](https://strandsagents.com/) - Strands Agentの公式ドキュメント
- [AWS Bedrock Agent Core](https://docs.aws.amazon.com/bedrock/latest/userguide/agents.html) - Agent Coreの公式ドキュメント
- [FastAPI ドキュメント](https://fastapi.tiangolo.com/) - FastAPIの公式ドキュメント
