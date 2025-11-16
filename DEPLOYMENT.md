# デプロイメントガイド

このドキュメントでは、Word Neuronアプリケーションを本番環境にデプロイする手順を説明します。

## 前提条件

- GitHubアカウント
- Vercelアカウント（無料プランで利用可能）
- Firebaseプロジェクト
- Gemini APIキー

## ステップ1: GitHubリポジトリの準備

### 1.1 Gitリポジトリの初期化（まだの場合）

```bash
git init
git add .
git commit -m "Initial commit"
```

### 1.2 GitHubリポジトリの作成とプッシュ

1. [GitHub](https://github.com)で新しいリポジトリを作成
2. リモートリポジトリを追加してプッシュ：

```bash
git remote add origin https://github.com/your-username/word-neuron.git
git branch -M main
git push -u origin main
```

## ステップ2: GitHub Secretsの設定

GitHubリポジトリの Settings > Secrets and variables > Actions で以下のシークレットを追加：

### Firebase設定
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

### Gemini API設定
- `NEXT_PUBLIC_GEMINI_API_KEY`

### Vercel設定
1. [Vercel Settings](https://vercel.com/account/tokens)でアクセストークンを生成
2. プロジェクトをVercelにインポート後、プロジェクト設定から以下を取得：
   - `VERCEL_TOKEN`: 生成したアクセストークン
   - `VERCEL_ORG_ID`: 組織ID
   - `VERCEL_PROJECT_ID`: プロジェクトID

## ステップ3: Vercelプロジェクトのセットアップ

### 3.1 Vercel CLIを使用する場合

```bash
# Vercel CLIのインストール
npm install -g vercel

# ログイン
vercel login

# プロジェクトのリンク
vercel link

# 環境変数の設定（各環境変数を対話的に設定）
vercel env add NEXT_PUBLIC_FIREBASE_API_KEY production
vercel env add NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN production
vercel env add NEXT_PUBLIC_FIREBASE_PROJECT_ID production
vercel env add NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET production
vercel env add NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID production
vercel env add NEXT_PUBLIC_FIREBASE_APP_ID production
vercel env add NEXT_PUBLIC_GEMINI_API_KEY production
```

### 3.2 Vercelダッシュボードを使用する場合

1. [Vercel](https://vercel.com)にログイン
2. 「Add New Project」をクリック
3. GitHubリポジトリを選択
4. プロジェクト設定：
   - Framework Preset: Next.js
   - Root Directory: `./`
   - Build Command: `npm run build`（自動検出されるはず）
   - Output Directory: `.next`（自動検出されるはず）
5. 環境変数を追加（上記のすべての環境変数）
6. 「Deploy」をクリック

## ステップ4: デプロイの確認

### 自動デプロイ

`main`ブランチにプッシュすると、GitHub Actionsが自動的に：
1. ビルドとリントを実行
2. 成功した場合、Vercelにデプロイ

### 手動デプロイ

```bash
vercel --prod
```

## ステップ5: カスタムドメインの設定（オプション）

1. Vercelダッシュボードでプロジェクトを開く
2. Settings > Domains に移動
3. カスタムドメインを追加
4. DNS設定を更新（Vercelの指示に従う）

## トラブルシューティング

### ビルドエラー

- 環境変数が正しく設定されているか確認
- ローカルで `npm run build` が成功するか確認
- GitHub Actionsのログを確認

### デプロイエラー

- Vercelのアクセストークンが有効か確認
- VERCEL_ORG_IDとVERCEL_PROJECT_IDが正しいか確認
- Vercelダッシュボードでエラーログを確認

### 環境変数の問題

- すべての環境変数が `NEXT_PUBLIC_` プレフィックスを持っているか確認
- VercelとGitHub Secretsの両方に設定されているか確認

## 継続的なデプロイ

- `main`ブランチへのマージ/プッシュで自動デプロイ
- プルリクエストにはプレビューデプロイが作成される
- デプロイ履歴はVercelダッシュボードで確認可能

