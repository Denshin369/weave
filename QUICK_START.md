# クイックスタートガイド - リリース準備

このガイドに従って、Word Neuronアプリを本番環境にリリースできます。

## 🚀 5分で始める

### ステップ1: GitHubリポジトリの作成とプッシュ

#### オプションA: スクリプトを使用（推奨）

```bash
./scripts/setup-github.sh
```

スクリプトがGitHubリポジトリのURLを尋ねます。まだリポジトリを作成していない場合は、先に作成してください：

1. https://github.com/new にアクセス
2. リポジトリ名を入力（例: `word-neuron`）
3. 「Create repository」をクリック
4. スクリプトを実行

#### オプションB: 手動で実行

```bash
# GitHubリポジトリを作成後
git remote add origin https://github.com/your-username/word-neuron.git
git push -u origin main
```

### ステップ2: GitHub Secretsの設定

1. GitHubリポジトリの **Settings** > **Secrets and variables** > **Actions** に移動
2. **New repository secret** をクリック
3. 以下のシークレットを追加：

**必須の環境変数:**
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_GEMINI_API_KEY`

### ステップ3: Vercelプロジェクトのセットアップ

#### オプションA: スクリプトを使用

```bash
./scripts/setup-vercel.sh
```

#### オプションB: Vercelダッシュボードを使用

1. https://vercel.com にログイン
2. **Add New Project** をクリック
3. GitHubリポジトリを選択
4. 環境変数を設定（ステップ2と同じ値）
5. **Deploy** をクリック

### ステップ4: Vercel情報をGitHub Secretsに追加

Vercelプロジェクトを作成後、以下をGitHub Secretsに追加：

1. **VERCEL_TOKEN** の取得:
   - https://vercel.com/account/tokens にアクセス
   - **Create Token** をクリック
   - トークンをコピーしてGitHub Secretsに追加

2. **VERCEL_ORG_ID** と **VERCEL_PROJECT_ID** の取得:
   - Vercelダッシュボードでプロジェクトを開く
   - **Settings** > **General** に移動
   - **Project ID** と **Team ID** をコピー
   - GitHub Secretsに追加:
     - `VERCEL_ORG_ID` = Team ID
     - `VERCEL_PROJECT_ID` = Project ID

### ステップ5: デプロイの確認

`main`ブランチにプッシュすると、自動的にデプロイが開始されます：

```bash
git add .
git commit -m "Update code"
git push
```

GitHub Actionsのワークフローが実行され、成功するとVercelに自動デプロイされます。

## 📊 デプロイ状況の確認

- **GitHub Actions**: リポジトリの **Actions** タブで確認
- **Vercel**: https://vercel.com/dashboard で確認

## 🔧 トラブルシューティング

### ビルドエラーが発生する場合

1. ローカルでビルドが成功するか確認:
   ```bash
   npm run build
   ```

2. 環境変数が正しく設定されているか確認

3. GitHub Actionsのログを確認

### デプロイエラーが発生する場合

1. VERCEL_TOKEN、VERCEL_ORG_ID、VERCEL_PROJECT_IDが正しく設定されているか確認
2. Vercelダッシュボードでエラーログを確認

## 📚 詳細情報

- 詳細なデプロイ手順: [DEPLOYMENT.md](./DEPLOYMENT.md)
- セットアップガイド: [SETUP_GUIDE.md](./SETUP_GUIDE.md)

