# 自治体向け窓口エージェント

AWS Bedrock Agent Core 上で Strands Agent を実行する自治体窓口業務支援システムです。住民からの問い合わせに対応しながら、証明書交付申請書を自動生成します。

[English README is here.](./README.md)

![質問応答](./docs/images/question.png)
![証明書の発行](./docs/images/certificate-issue.png)
![証明書](./docs/images/certificate.png)

## 概要

**あおば市窓口エージェント**のサンプル実装です。AIエージェントが自治体の窓口業務を支援し、以下の機能を提供します：

### 主要機能
- **マルチエージェントシステム**: Swarmアーキテクチャによる3つの専門エージェント
  - **総合窓口エージェント**: 住民の用件を聞いて適切な担当者に案内
  - **証明書発行エージェント**: 住民票、戸籍謄本、印鑑証明書などの発行業務
  - **問い合わせエージェント**: 窓口営業時間、必要書類などの質問に回答
- **AI会話エージェント**: 住民からの問い合わせに自然な対話で対応
- **証明書申請書自動生成**: 会話内容から証明交付申請書を作成
- **帳票管理システム**: 生成された申請書の一覧表示・詳細確認
- **3D アバター**: 親しみやすい窓口職員アバター
- **音声入力対応**: Amazon Transcribe による音声での問い合わせ
- **多言語対応**: 日本語、韓国語、ベトナム語、中国語、英語の5言語サポート

### 技術的特徴
- **Swarmアーキテクチャ**: Strands Agent Swarmによるマルチエージェント連携
- AWS Bedrock モデル接続
- ストリーミングレスポンス処理
- マルチターン会話のセッション管理
- Agent Core デプロイ用の Docker コンテナ化
- DynamoDB による申請書データ管理
- React + TypeScript による Web フロントエンド

## アーキテクチャ

```
lg-service-desk/
├── cdk/                    # CDK インフラストラクチャコード
│   ├── lib/
│   │   ├── constructs/
│   │   │   ├── agent-core-construct.ts    # Agent Core Construct
│   │   │   ├── auth.ts                    # Cognito認証構成
│   │   │   └── frontend.ts                # フロントエンド構成
│   │   └── min-agent-core-stack.ts        # メイン CDK スタック
│   ├── bin/
│   │   └── app.ts                         # CDK アプリエントリーポイント
│   ├── custom-resource/
│   │   └── index.ts                       # Agent Core ランタイムライフサイクル管理
│   ├── package.json
│   └── cdk.json
├── runtime/                # Strands Agent ランタイム
│   ├── src/
│   │   ├── __init__.py
│   │   ├── agent.py                       # エージェント管理と処理
│   │   └── config.py                      # 設定ユーティリティ
│   ├── app.py                             # FastAPI アプリケーション
│   ├── Dockerfile                         # ARM64 コンテナ定義
│   ├── pyproject.toml                     # Python 依存関係
│   └── .python-version                    # Python バージョン指定
├── web/                    # React フロントエンドアプリケーション
│   ├── src/
│   │   ├── components/                    # React コンポーネント
│   │   │   ├── Auth.tsx                   # 認証コンポーネント
│   │   │   ├── Avatar.tsx                 # 3D アバターコンポーネント
│   │   │   ├── ButtonIcon.tsx             # アイコンボタン
│   │   │   ├── InputQuestion.tsx          # 質問入力コンポーネント
│   │   │   └── Select.tsx                 # セレクトボックス
│   │   ├── hooks/                         # カスタム React フック
│   │   │   ├── useAgentCore.ts            # Agent Core 連携
│   │   │   ├── useAvatar.ts               # アバター制御
│   │   │   ├── useQuestion.ts             # 質問処理
│   │   │   ├── useQuestionApi.ts          # 質問 API 呼び出し
│   │   │   └── useTranscribeStreaming.ts  # 音声認識
│   │   ├── i18n/                          # 国際化リソース
│   │   │   ├── en/                        # 英語翻訳
│   │   │   ├── ja/                        # 日本語翻訳
│   │   │   ├── ko/                        # 韓国語翻訳
│   │   │   ├── vi/                        # ベトナム語翻訳
│   │   │   └── zh/                        # 中国語翻訳
│   │   ├── models/
│   │   │   └── sample-avatar.glb          # 3D アバターモデル
│   │   ├── utils/
│   │   │   ├── arnUtils.ts                # ARN 解析ユーティリティ
│   │   │   └── strandsUtils.ts            # Strands ストリーム処理
│   │   ├── App.tsx                        # メインアプリケーション
│   │   └── main.tsx                       # エントリーポイント
│   ├── package.json
│   └── vite.config.ts
└── scripts/                # ユーティリティスクリプト
    └── get-env-vars.sh                    # 環境変数自動取得スクリプト
```

## 主要コンポーネント

### CDK インフラストラクチャ (`cdk/`)

- **ServiceDeskStack**: 必要な AWS リソースをすべて作成
- **AgentCoreConstruct**: Agent Core ランタイムとリソースを管理
- **AuthConstruct**: Cognito User Pool と Identity Pool による認証システム
- **DocumentsConstruct**: DynamoDB による証明書申請書データ管理
- **FrontendConstruct**: CloudFront + S3 による Web フロントエンド配信
- **カスタムリソースハンドラー**: AWS SDK を使用した Agent Core ランタイムライフサイクル管理
- **IAM ロール**: Agent Core と Lambda 関数の適切な権限
- **S3 バケット**: 暗号化と適切なアクセス制御を備えたファイルストレージ
- **ECR リポジトリ**: セキュリティスキャン機能付きコンテナイメージストレージ

### Python ランタイム (`runtime/`)

- **FastAPI アプリケーション**: 必要な Agent Core エンドポイント（`/ping`、`/invocations`）を持つ HTTP サーバー
- **Strands Agent 統合**: Strands Agent フレームワークを使用したリクエスト処理
- **ストリーミングサポート**: より良いユーザーエクスペリエンスのためのリアルタイムレスポンスストリーミング
- **セッション管理**: セッション追跡によるマルチターン会話の処理
- **エラーハンドリング**: 包括的なエラーハンドリングとログ記録
- **設定管理**: 環境変数とモデル設定の統合管理

### Web フロントエンド (`web/`)

- **React + TypeScript**: モダンな Web アプリケーション開発
- **Vite**: 高速ビルドツールとホットリロード
- **AWS Amplify**: Cognito 認証と AWS サービス統合
- **Babylon.js**: 3D アバターレンダリングとアニメーション
- **Amazon Transcribe**: リアルタイム音声認識
- **Amazon Polly**: AWSネイティブな多言語音声合成
- **多言語対応**: i18next による 5 言語サポート
- **Tailwind CSS**: ユーティリティファーストな CSS フレームワーク
- **Zustand**: 軽量状態管理ライブラリ
- **帳票管理システム**: 証明書申請書の一覧表示・詳細確認機能

## デプロイ

### 前提条件

- 適切な認証情報で設定された AWS CLI
- Node.js と npm がインストール済み
- Docker がインストールされ実行中（コンテナビルド用）
- Python 3.13+（ローカル開発用）

### デプロイメントパターン

このプロジェクトは3つの異なるデプロイメントパターンをサポートしています。用途に応じて選択してください：

#### 1. INQUIRY エージェントのみ（AppSync なし）- 最高速
**用途**: 最高の応答速度が必要な場合
**特徴**: 
- 単一のINQUIRYエージェントのみ使用
- AppSyncイベント送信なし
- 最もシンプルで高速
- ストリーミングレスポンス対応

```bash
cd scripts
bash ./deploy-inquiry-only.sh
```

#### 2. Swarm マルチエージェント（AppSync なし）- 高速
**用途**: マルチエージェント機能が必要だが、イベント送信は不要な場合
**特徴**:
- 3つのエージェント（reception, certificate, inquiry）
- AppSyncイベント送信なし
- 機能豊富だが高速

```bash
cd scripts
bash ./deploy-swarm-no-appsync.sh
```

#### 3. Swarm マルチエージェント（AppSync あり）- 標準（デフォルト）
**用途**: 全機能が必要な場合
**特徴**:
- 3つのエージェント（reception, certificate, inquiry）
- AppSyncイベント送信あり
- 最も機能豊富だが最も重い

```bash
cd scripts
bash ./deploy-swarm-full.sh
```

### 基本デプロイ手順

1. CDK ディレクトリに移動：
```bash
cd lg-service-desk/cdk
```

2. 依存関係をインストール：
```bash
npm install
```

3. CDK をブートストラップ（初回のみ）：
```bash
npx cdk bootstrap
```

4. 希望するパターンでデプロイ：
```bash
# 最高速度が必要な場合
cd ../scripts
bash ./deploy-inquiry-only.sh

# または標準設定
npx cdk deploy
```

### パフォーマンス比較

| パターン | 応答速度 | 機能 | 複雑さ | ストリーミング | 推奨用途 |
|---------|---------|------|--------|-------------|----------|
| INQUIRY のみ（AppSync なし） | ★★★★★ | ★★☆☆☆ | ★☆☆☆☆ | あり | 高速応答が最優先 |
| Swarm（AppSync なし） | ★★★★☆ | ★★★★★ | ★★★☆☆ | なし | フル機能（ログなし） |
| Swarm（AppSync あり） | ★★☆☆☆ | ★★★★★ | ★★★★★ | なし | フル機能 |

デプロイにより以下が作成されます：
- Strands Agent を使用した Agent Core Runtime
- ファイルストレージ用 S3 バケット（`AgentCoreFileBucket`）
- 証明書申請書データ用 DynamoDB テーブル（`DocumentsTable`）
- コンテナイメージ用 ECR リポジトリ
- 最小限の必要権限を持つ IAM ロール
- ランタイムライフサイクル管理用カスタムリソース

### デプロイ出力

デプロイが成功すると、以下が出力されます：
- **AgentCoreRuntimeArn**: 作成された Agent Core Runtime の ARN
- **FileBucketName**: ファイルストレージ用 S3 バケット名
- **DocumentsTableName**: 証明書申請書データ用 DynamoDB テーブル名
- **KnowledgeBaseId**: Bedrock Knowledge Base ID
- **DocumentBucketName**: Knowledge Base用ドキュメントストレージ S3 バケット名
- **IdentityPoolId**: Cognito Identity Pool ID
- **UserPoolId**: Cognito User Pool ID
- **UserPoolClientId**: Cognito User Pool Client ID
- **CloudFrontDistributionDomainName**: Web フロントエンドの配信ドメイン

### Knowledge Baseへのドキュメントアップロード

デプロイ後、Knowledge Base用のドキュメントをアップロードします：

```bash
cd scripts
./upload-knowledge-base-docs.sh
```

このスクリプトは以下を実行します：
1. `docs/aoba-city-knowledge/` 配下のドキュメントをS3にアップロード
2. Knowledge Baseのデータソースを同期
3. ベクトルインデックスの作成

同期が完了したら、出力された `KNOWLEDGE_BASE_ID` を `runtime/.env` に設定してください。



## カスタマイズ

### カスタムロジックの追加

`runtime/src/agent.py` を変更してカスタム処理ロジックを追加：

```python
async def process_request_streaming(self, ...):
    # ここにカスタムロジックを追加
    # 例：カスタム前処理、モデル選択など
    pass
```

### 環境変数

ランタイムは以下の環境変数をサポート：
- `FILE_BUCKET`: ファイルストレージ用 S3 バケット名
- `DOCUMENTS_TABLE_NAME`: 証明書申請書データ用 DynamoDB テーブル名
- `AWS_REGION`: サービス呼び出し用 AWS リージョン
- `KNOWLEDGE_BASE_ID`: Bedrock Knowledge Base ID（問い合わせエージェント用）

### モデル設定

`runtime/src/config.py` のデフォルトモデル設定：
- デフォルトモデル: `us.anthropic.claude-3-7-sonnet-20250219-v1:0`
- デフォルトリージョン: `us-east-1`

`extract_model_info()` 関数を変更してカスタマイズ可能。

## 開発

### ローカル開発

**📖 ローカル開発の詳細ガイドは [docs/README_LOCAL_DEV.md](docs/README_LOCAL_DEV.md) を参照してください。**

ローカル開発では、AgentCoreをデプロイする前に、ローカルで立てた`app.py`を使ってフロントエンドの動作検証を行うことができます。

#### クイックスタート

**バックエンド (Agent Core Runtime)**

```bash
cd runtime
uv sync
uv run python app.py
```

**フロントエンド (Web) - ローカルAPIモード**

```bash
cd web
npm install
# .env.localでVITE_APP_USE_LOCAL_API=trueに設定
npm run dev
```

#### リモートAgentCoreを使用した開発

デプロイ済みのAgentCoreを使用する場合：

1. 環境変数を設定：

**方法1: 自動取得（推奨）**
```bash
cd scripts
./get-env-vars.sh
```

**方法2: 手動設定**
```bash
cd web
cp .env.local.example .env.local
# .env.localファイルを編集して実際の値を設定
```

必要な環境変数：
- `VITE_APP_USE_LOCAL_API`: `false`（リモートモード）
- `VITE_APP_REGION`: AWS リージョン
- `VITE_APP_IDENTITY_POOL_ID`: Cognito Identity Pool ID
- `VITE_APP_USER_POOL_ID`: Cognito User Pool ID
- `VITE_APP_USER_POOL_CLIENT_ID`: Cognito User Pool Client ID
- `VITE_APP_AGENT_CORE_RUNTIME_ARN`: Agent Core Runtime ARN
- `VITE_APP_FILE_BUCKET_NAME`: S3 ファイルバケット名
- `VITE_APP_DOCUMENTS_TABLE_NAME`: DynamoDB テーブル名（証明書申請書データ）


2. 開発サーバーを起動：
```bash
npm run dev
```

アプリケーションは `http://localhost:5173` で利用可能になります。

### Web アプリケーションの機能

#### 主要機能
- **リアルタイムチャット**: Agent Core とのストリーミング会話
- **音声入力**: Amazon Transcribe による音声認識（5言語対応）
- **音声出力**: Amazon Polly による高品質な音声合成（5言語対応）
- **3D アバター**: Babylon.js による親しみやすい窓口職員アバター
- **多言語対応**: 日本語、韓国語、ベトナム語、中国語（簡体字）、英語
- **認証**: AWS Cognito による安全なユーザー認証
- **証明書申請書生成**: 会話内容から証明交付申請書を自動作成
- **帳票管理システム**: 生成された申請書の一覧表示・詳細確認
- **ドキュメントリンク**: チャット画面から申請書への直接アクセス

#### 技術スタック
- **フロントエンド**: React 18 + TypeScript + Vite
- **UI**: Tailwind CSS + Headless UI
- **3D**: Babylon.js + react-babylonjs
- **状態管理**: Zustand
- **国際化**: i18next + react-i18next
- **AWS 統合**: AWS Amplify + AWS SDK v3

#### 開発コマンド
```bash
# 開発サーバー起動
npm run dev

# プロダクションビルド
npm run build

# ESLint によるコード検証
npm run lint

# ビルド結果のプレビュー
npm run preview
```

### テスト

#### バックエンドテスト

ヘルスエンドポイントをテスト：
```bash
curl http://localhost:8080/ping
```

呼び出しエンドポイントをテスト：
```bash
curl -X POST http://localhost:8080/invocations \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": [{"text": "こんにちは！"}]}]}'
```

#### フロントエンドテスト

1. ブラウザで `http://localhost:5173` にアクセス
2. Cognito 認証でログイン
3. 音声入力またはテキスト入力で窓口対応をテスト
4. 証明書申請書の自動生成を確認
5. 管理画面で帳票一覧・詳細表示を確認
6. 言語切り替え機能をテスト
7. 3D アバターのアニメーション動作を確認

## 開発モード

このプロジェクトは2つの開発モードをサポートしています：

### 1. ローカルAPIモード（推奨）

AgentCoreをデプロイする前に、ローカルで動作確認できます。

- **メリット**: 
  - AWS認証不要で開発可能
  - 高速なイテレーション
  - デプロイ前の動作確認
- **設定**: `web/.env.local`で`VITE_APP_USE_LOCAL_API=true`
- **詳細**: [docs/README_LOCAL_DEV.md](docs/README_LOCAL_DEV.md)

### 2. リモートAgentCoreモード

デプロイ済みのAgentCoreを使用します。

- **メリット**: 
  - 本番環境と同じ構成
  - AWS統合機能の完全テスト
  - マルチユーザー対応
- **設定**: `web/.env.local`で`VITE_APP_USE_LOCAL_API=false`
- **必要**: Cognito認証設定

## プロジェクト構成詳細

### CDK 構成 (`cdk/`)

#### 依存関係 (`package.json`)
- **aws-cdk-lib**: AWS CDK v2 ライブラリ
- **@aws-sdk/client-bedrock-agentcore-control**: Agent Core 制御用 SDK
- **deploy-time-build**: デプロイ時ビルド機能
- **constructs**: CDK Constructs ライブラリ

#### 主要ファイル
- `bin/app.ts`: CDK アプリケーションのエントリーポイント
- `lib/min-agent-core-stack.ts`: メインスタック定義
- `lib/constructs/agent-core-construct.ts`: Agent Core リソース管理
- `lib/constructs/auth.ts`: Cognito 認証システム
- `lib/constructs/frontend.ts`: CloudFront + S3 フロントエンド配信
- `custom-resource/index.ts`: Agent Core ライフサイクル管理

### Runtime 構成 (`runtime/`)

#### Python 依存関係 (`pyproject.toml`)
- **strands-agents**: Strands Agent フレームワーク (>=1.0)
- **boto3**: AWS SDK for Python
- **fastapi**: 高性能 Web フレームワーク
- **uvicorn**: ASGI サーバー
- **pydantic**: データバリデーション

#### 主要ファイル
- `app.py`: FastAPI アプリケーションメイン
- `src/agent.py`: エージェント処理ロジック
- `src/config.py`: 設定管理ユーティリティ
- `Dockerfile`: ARM64 コンテナ定義
- `.python-version`: Python 3.13 指定

### Web 構成 (`web/`)

#### 主要依存関係 (`package.json`)
- **React 18**: UI フレームワーク
- **TypeScript**: 型安全な開発
- **Vite**: 高速ビルドツール
- **AWS Amplify**: AWS 統合ライブラリ
- **Babylon.js**: 3D レンダリングエンジン
- **Tailwind CSS**: ユーティリティファースト CSS
- **Zustand**: 軽量状態管理
- **i18next**: 国際化ライブラリ

#### ディレクトリ構成
```
web/src/
├── @types/           # TypeScript 型定義
├── assets/           # 静的アセット
├── components/       # React コンポーネント
├── config/           # 設定ファイル
├── hooks/            # カスタムフック
├── i18n/             # 国際化リソース
├── models/           # 3D モデル
├── types/            # 型定義
└── utils/            # ユーティリティ関数
```

## セキュリティ考慮事項

### インフラストラクチャセキュリティ
- **IAM 最小権限**: 各コンポーネントに必要最小限の権限のみ付与
- **S3 暗号化**: ファイルストレージの暗号化設定
- **ECR セキュリティスキャン**: コンテナイメージの脆弱性スキャン
- **VPC エンドポイント**: プライベートネットワーク通信（オプション）

### アプリケーションセキュリティ
- **Cognito 認証**: AWS マネージド認証サービス
- **HTTPS 通信**: CloudFront による SSL/TLS 終端
- **CORS 設定**: 適切なクロスオリジン設定
- **環境変数管理**: 機密情報の適切な管理

### 開発時セキュリティ
- **環境変数分離**: 本番環境と開発環境の分離
- **ESLint 設定**: セキュリティルールの適用
- **TypeScript 厳密モード**: 型安全性の確保

## パフォーマンス最適化

### フロントエンド最適化
- **コンポーネントメモ化**: React.memo と useMemo の活用
- **バンドル最適化**: Vite による効率的なバンドリング
- **3D モデル最適化**: GLB 形式による軽量化
- **CDN 配信**: CloudFront による高速配信

### バックエンド最適化
- **ストリーミングレスポンス**: リアルタイム応答性の向上
- **セッション管理**: 効率的な会話状態管理
- **コンテナ最適化**: ARM64 アーキテクチャ対応

## トラブルシューティング

### よくある問題

#### デプロイ関連
1. **CDK ブートストラップエラー**
   - AWS CLI 認証情報の確認
   - 適切な IAM 権限の確認
   - リージョン設定の確認

2. **Docker ビルドエラー**
   - Docker デーモンの起動確認
   - ARM64 アーキテクチャ対応の確認
   - ネットワーク接続の確認

3. **デプロイメントパターン選択**
   - 用途に応じた適切なパターンの選択
   - パフォーマンス要件の確認
   - 必要機能の確認

#### フロントエンド関連
1. **認証エラー**
   - Cognito 設定の確認
   - 環境変数の値確認
   - Identity Pool 権限の確認

2. **音声認識エラー**
   - マイクロフォン権限の確認
   - 対応言語コードの確認
   - ネットワーク接続の確認

3. **3D アバター表示エラー**
   - WebGL 対応ブラウザの使用
   - ハードウェアアクセラレーション設定
   - 3D モデルファイルの存在確認

#### バックエンド関連
1. **Agent Core 接続エラー**
   - Runtime ARN の確認
   - IAM 権限の確認
   - ネットワーク設定の確認

2. **Strands Agent エラー**
   - 依存関係のバージョン確認
   - 環境変数設定の確認
   - ログファイルの確認

3. **応答が返ってこない問題**
   - デプロイメントパターンの確認（INQUIRY のみモードを推奨）
   - モデル利用可能性の確認
   - CloudWatch ログの確認
   - ストリーミング設定の確認

#### パフォーマンス問題
1. **応答速度が遅い**
   - より軽量なデプロイメントパターンへの変更を検討
   - INQUIRY のみモード（AppSync なし）の使用
   - CloudWatch ログでボトルネックを確認

2. **タイムアウトエラー**
   - Lambda 関数のタイムアウト設定確認
   - Agent Core の応答時間確認
   - ネットワーク遅延の確認

### デバッグ方法

#### フロントエンド
- ブラウザ開発者ツールのコンソール確認
- ネットワークタブでの API 呼び出し監視
- React Developer Tools での状態確認

#### バックエンド
- CloudWatch Logs での実行ログ確認
- X-Ray トレーシングでの処理追跡
- ローカル実行でのデバッグ

## 今後の拡張可能性

### 機能拡張
- **証明書種類の拡充**: 印鑑登録証明書、税証明書などの追加
- **マイナンバーカード連携**: 本人確認の自動化
- **電子申請対応**: オンライン申請システムとの統合
- **既存システム連携**: 住民基本台帳システムとの連携
- **マルチモーダル対応**: 画像・動画入力の追加
- **API 統合**: 外部サービス連携の追加

### インフラ拡張
- **マルチリージョン対応**: グローバル展開
- **オートスケーリング**: 負荷に応じた自動スケーリング
- **モニタリング強化**: 詳細なメトリクス収集
- **CI/CD パイプライン**: 自動デプロイメント

### セキュリティ強化
- **WAF 導入**: Web Application Firewall
- **VPC 分離**: ネットワークセキュリティ強化
- **暗号化強化**: エンドツーエンド暗号化
- **監査ログ**: 詳細なアクセスログ

## ライセンス

このプロジェクトは MIT ライセンスの下で公開されています。

## 貢献

プロジェクトへの貢献を歓迎します。Issue の報告や Pull Request の提出をお待ちしています。

### 開発ガイドライン
1. TypeScript の厳密な型チェックを維持
2. ESLint ルールに従ったコード品質の維持
3. セキュリティベストプラクティスの遵守
4. 適切なテストカバレッジの維持
5. ドキュメントの更新

## サポート

技術的な質問や問題については、GitHub Issues をご利用ください。