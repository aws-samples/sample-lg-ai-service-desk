# Web フロントエンド

min-agent-core プロジェクトのWebフロントエンドアプリケーションです。React + TypeScript + Viteで構築された、AWS Bedrock Agent Coreと連携するチャットインターフェースを提供します。

## 概要

このWebアプリケーションは以下の機能を提供します：

- **リアルタイムチャット**: AWS Bedrock Agent Coreとのストリーミング会話
- **音声入力**: Amazon Transcribeを使用したリアルタイム音声認識
- **多言語対応**: 日本語、韓国語、ベトナム語、中国語（簡体字）、英語をサポート
- **3Dアバター**: Babylon.jsを使用したインタラクティブな3Dアバター表示
- **認証**: AWS Cognitoを使用したユーザー認証
- **エージェント切り替え**: 複数のエージェント間でのルーティング機能

## 技術スタック

### フレームワーク・ライブラリ
- **React 18**: UIフレームワーク
- **TypeScript**: 型安全な開発
- **Vite**: 高速ビルドツール
- **Tailwind CSS**: ユーティリティファーストCSSフレームワーク

### AWS統合
- **AWS Amplify**: 認証とAWS統合
- **AWS SDK for JavaScript v3**: AWS サービスとの連携
  - Bedrock Agent Core Client
  - Cognito Identity Client
  - Lambda Client
  - Transcribe Streaming Client

### 3D・UI
- **Babylon.js**: 3Dレンダリングエンジン
- **react-babylonjs**: React用Babylon.jsラッパー
- **Headless UI**: アクセシブルなUIコンポーネント
- **React Icons**: アイコンライブラリ

### 状態管理・ユーティリティ
- **Zustand**: 軽量状態管理
- **i18next**: 国際化対応
- **Immer**: イミュータブル状態更新

## ディレクトリ構成

```
web/
├── public/                 # 静的ファイル
│   └── vite.svg           # Viteロゴ
├── src/
│   ├── @types/            # TypeScript型定義
│   │   ├── agentcore.d.ts # Agent Core関連の型
│   │   ├── common.d.ts    # 共通型定義
│   │   └── react-i18next.d.ts # i18next型拡張
│   ├── assets/            # アセットファイル
│   │   └── react.svg      # Reactロゴ
│   ├── components/        # Reactコンポーネント
│   │   ├── Auth.tsx       # 認証コンポーネント
│   │   ├── Avatar.tsx     # 3Dアバターコンポーネント
│   │   ├── ButtonIcon.tsx # アイコンボタンコンポーネント
│   │   ├── InputQuestion.tsx # 質問入力コンポーネント
│   │   └── Select.tsx     # セレクトボックスコンポーネント
│   ├── config/            # 設定ファイル
│   │   └── amplify.ts     # Amplify設定
│   ├── hooks/             # カスタムReactフック
│   │   ├── useAgentCore.ts # Agent Core連携フック
│   │   ├── useAvatar.ts   # アバター制御フック
│   │   ├── useHttp.ts     # HTTP通信フック
│   │   ├── useQuestion.ts # 質問処理フック
│   │   ├── useQuestionApi.ts # 質問API呼び出しフック
│   │   └── useTranscribeStreaming.ts # 音声認識フック
│   ├── i18n/              # 国際化リソース
│   │   ├── en/            # 英語翻訳
│   │   ├── ja/            # 日本語翻訳
│   │   ├── ko/            # 韓国語翻訳
│   │   ├── vi/            # ベトナム語翻訳
│   │   ├── zh/            # 中国語翻訳
│   │   └── index.ts       # i18n設定
│   ├── models/            # 3Dモデル
│   │   └── sample-avatar.glb # サンプルアバター3Dモデル
│   ├── utils/             # ユーティリティ関数
│   │   ├── arnUtils.ts    # ARN解析ユーティリティ
│   │   └── strandsUtils.ts # Strandsストリーム処理
│   ├── App.tsx            # メインアプリケーションコンポーネント
│   ├── index.css          # グローバルCSS
│   ├── main.tsx           # アプリケーションエントリーポイント
│   └── vite-env.d.ts      # Vite環境変数型定義
├── .env.local.example     # 環境変数テンプレート
├── .eslintrc.cjs          # ESLint設定
├── index.html             # HTMLテンプレート
├── package.json           # プロジェクト設定と依存関係
├── postcss.config.js      # PostCSS設定
├── tailwind.config.js     # Tailwind CSS設定
├── tsconfig.json          # TypeScript設定
├── tsconfig.node.json     # Node.js用TypeScript設定
└── vite.config.ts         # Vite設定
```

## セットアップ

### 1. 依存関係のインストール

```bash
cd web
npm install
```

### 2. 環境変数の設定

`.env.local.example`をコピーして`.env.local`を作成し、実際の値を設定：

```bash
cp .env.local.example .env.local
```

必要な環境変数：
- `VITE_APP_REGION`: AWSリージョン
- `VITE_APP_MODEL_REGION`: Bedrockモデルのリージョン
- `VITE_APP_IDENTITY_POOL_ID`: Cognito Identity Pool ID
- `VITE_APP_USER_POOL_ID`: Cognito User Pool ID
- `VITE_APP_USER_POOL_CLIENT_ID`: Cognito User Pool Client ID
- `VITE_APP_AGENT_CORE_RUNTIME_ARN`: Agent Core Runtime ARN（オプション）
- `VITE_APP_QUESTION_STREAM_FUNCTION_ARN`: Lambda Function ARN（Agent Core未使用時）

### 3. 開発サーバーの起動

```bash
npm run dev
```

アプリケーションは `http://localhost:5173` でアクセス可能になります。

## 主要機能

### 認証システム
- AWS Cognitoを使用したユーザー認証
- Identity Poolを通じたAWSリソースへのアクセス
- 自動的な認証状態管理

### チャット機能
- リアルタイムストリーミングレスポンス
- Agent Core または Lambda Function経由での質問処理
- セッション管理による会話の継続
- エージェント間のルーティング機能

### 音声入力
- Amazon Transcribeを使用したリアルタイム音声認識
- 複数言語での音声入力サポート
- 音声認識結果の自動送信

### 3Dアバター
- Babylon.jsによる3Dアバターレンダリング
- アニメーション制御（思考中、発話中など）
- インタラクティブなカメラ制御

### 多言語対応
- 5言語のサポート（日本語、韓国語、ベトナム語、中国語、英語）
- 動的言語切り替え
- 言語に応じた音声認識設定

## 開発コマンド

```bash
# 開発サーバー起動
npm run dev

# プロダクションビルド
npm run build

# ESLintによるコード検証
npm run lint

# ビルド結果のプレビュー
npm run preview
```

## 設定ファイル

### Vite設定 (`vite.config.ts`)
- React プラグインの設定
- グローバル変数の定義

### Tailwind CSS設定 (`tailwind.config.js`)
- カスタムカラーパレット
- コンテンツパスの指定

### TypeScript設定 (`tsconfig.json`)
- 厳密な型チェック
- モダンJavaScript機能のサポート

## 主要なカスタムフック

### `useAgentCore`
- AWS Bedrock Agent Coreとの直接連携
- ストリーミングレスポンスの処理
- 認証情報の自動管理

### `useQuestion`
- 質問処理の統合管理
- Agent CoreとLambda Functionの切り替え
- エージェント状態の管理

### `useTranscribeStreaming`
- リアルタイム音声認識
- マイクロフォンアクセス管理
- 音声データのストリーミング処理

### `useAvatar`
- 3Dアバターの状態制御
- アニメーション管理
- 発話タイミングの制御

## トラブルシューティング

### よくある問題

1. **認証エラー**
   - Cognito設定の確認
   - Identity Pool権限の確認
   - 環境変数の値を再確認

2. **音声認識が動作しない**
   - マイクロフォン権限の確認
   - 対応言語コードの確認
   - ネットワーク接続の確認

3. **3Dアバターが表示されない**
   - WebGL対応ブラウザの使用
   - 3Dモデルファイルの存在確認
   - ブラウザのハードウェアアクセラレーション設定

### デバッグ方法

- ブラウザの開発者ツールでコンソールログを確認
- ネットワークタブでAPI呼び出しを監視
- React Developer Toolsで状態を確認

## セキュリティ考慮事項

- 環境変数に機密情報を含めない
- Cognito Identity Poolの最小権限設定
- HTTPS通信の使用
- CSP（Content Security Policy）の適用検討

## パフォーマンス最適化

- コンポーネントの適切なメモ化
- 大きな3Dモデルの最適化
- 不要なリレンダリングの防止
- バンドルサイズの最適化
