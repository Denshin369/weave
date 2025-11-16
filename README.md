# Word Neuron

好奇心に従って知識がつながっていく単語学習アプリ

## セットアップ

1. 依存関係のインストール
```bash
npm install
```

2. 環境変数の設定

プロジェクトルートに`.env.local`ファイルを作成し、以下の環境変数を設定してください：

```env
# Firebase設定
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key_here
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id

# Gemini API設定
NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_api_key_here
```

### Firebaseのセットアップ

1. [Firebase Console](https://console.firebase.google.com/)でプロジェクトを作成
2. Firestore Databaseを作成（テストモードで開始可能）
3. プロジェクト設定からWebアプリを追加し、設定値を取得

### Gemini APIのセットアップ

1. [Google AI Studio](https://makersuite.google.com/app/apikey)でAPIキーを取得
2. `.env.local`に`NEXT_PUBLIC_GEMINI_API_KEY`として設定

3. 開発サーバーの起動
```bash
npm run dev
```

ブラウザで http://localhost:3000 を開いてアプリを確認できます。

## CI/CDとデプロイ

このプロジェクトはGitHub Actionsを使用したCI/CDパイプラインとVercelへの自動デプロイが設定されています。

### GitHub Actionsの設定

1. **GitHubリポジトリの作成**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/your-username/word-neuron.git
   git push -u origin main
   ```

2. **GitHub Secretsの設定**

   GitHubリポジトリの Settings > Secrets and variables > Actions で以下のシークレットを追加してください：

   **Firebase設定:**
   - `NEXT_PUBLIC_FIREBASE_API_KEY`
   - `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
   - `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
   - `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
   - `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
   - `NEXT_PUBLIC_FIREBASE_APP_ID`

   **Gemini API設定:**
   - `NEXT_PUBLIC_GEMINI_API_KEY`

   **Vercel設定（デプロイ用）:**
   - `VERCEL_TOKEN`: Vercelのアクセストークン（[Vercel Settings](https://vercel.com/account/tokens)で取得）
   - `VERCEL_ORG_ID`: Vercelの組織ID（プロジェクト設定から取得）
   - `VERCEL_PROJECT_ID`: VercelのプロジェクトID（プロジェクト設定から取得）

### Vercelへのデプロイ

#### 方法1: Vercel CLIを使用（推奨）

1. **Vercel CLIのインストール**
   ```bash
   npm install -g vercel
   ```

2. **Vercelにログイン**
   ```bash
   vercel login
   ```

3. **プロジェクトのリンク**
   ```bash
   vercel link
   ```

4. **環境変数の設定**
   ```bash
   vercel env add NEXT_PUBLIC_FIREBASE_API_KEY
   vercel env add NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
   vercel env add NEXT_PUBLIC_FIREBASE_PROJECT_ID
   vercel env add NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
   vercel env add NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
   vercel env add NEXT_PUBLIC_FIREBASE_APP_ID
   vercel env add NEXT_PUBLIC_GEMINI_API_KEY
   ```

5. **デプロイ**
   ```bash
   vercel --prod
   ```

#### 方法2: GitHub連携を使用

1. [Vercel](https://vercel.com)にログイン
2. 「Add New Project」をクリック
3. GitHubリポジトリを選択
4. 環境変数を設定（上記の環境変数すべて）
5. 「Deploy」をクリック

これで、`main`ブランチへのプッシュ時に自動的にデプロイされます。

### CI/CDパイプラインの動作

- **プルリクエスト時**: ビルドとリントが実行されます
- **mainブランチへのプッシュ時**: ビルド、リント、Vercelへの自動デプロイが実行されます

## 技術スタック

- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- Firebase Firestore
- Google Gemini API
- react-force-graph-2d (可視化)
- GitHub Actions (CI/CD)
- Vercel (デプロイ)

## MVP機能

1. **探索機能**: Gemini APIを使って単語の関連語を取得し、ニューロンマップで可視化
2. **収集機能**: 単語をキャプチャしてキラキラエフェクトを表示
3. **リストビュー**: キャプチャした単語の一覧表示

