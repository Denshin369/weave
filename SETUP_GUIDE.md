# 環境変数設定ガイド

このガイドでは、Word Neuronアプリを動作させるために必要な環境変数の設定方法を詳しく説明します。

## 1. `.env.local`ファイルの作成

プロジェクトのルートディレクトリ（`package.json`がある場所）に`.env.local`ファイルを作成します。

### 方法1: コマンドラインで作成

```bash
cd "/Users/aritashin/Projects/Word Neuron"
touch .env.local
```

### 方法2: エディタで作成

プロジェクトルートに`.env.local`という名前の新しいファイルを作成してください。

## 2. Firebaseの設定

### ステップ1: Firebaseプロジェクトの作成

1. [Firebase Console](https://console.firebase.google.com/)にアクセス
2. Googleアカウントでログイン
3. 「プロジェクトを追加」をクリック
4. プロジェクト名を入力（例: `word-neuron`）
5. Google Analyticsの設定は任意（無効でも可）
6. 「プロジェクトを作成」をクリック

### ステップ2: Firestore Databaseの作成

1. Firebase Consoleの左メニューから「Firestore Database」を選択
2. 「データベースを作成」をクリック
3. **セキュリティルール**: 「テストモードで開始」を選択（開発中はこれでOK）
4. ロケーションを選択（例: `asia-northeast1` - 東京）
5. 「有効にする」をクリック

### ステップ3: Webアプリの追加と設定値の取得

1. Firebase Consoleの左メニューから「プロジェクトの設定」（⚙️アイコン）を選択
2. 下にスクロールして「マイアプリ」セクションを表示
3. 「</>」（Web）アイコンをクリックしてWebアプリを追加
4. アプリのニックネームを入力（例: `Word Neuron Web`）
5. 「このアプリのFirebase Hostingも設定します」はチェックを外してOK
6. 「アプリを登録」をクリック

### ステップ4: 設定値をコピー

以下のような設定値が表示されます：

```javascript
const firebaseConfig = {
  apiKey: "AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
  authDomain: "word-neuron.firebaseapp.com",
  projectId: "word-neuron",
  storageBucket: "word-neuron.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdefghijklmnop"
};
```

これらの値を`.env.local`ファイルに以下の形式で記述します：

```env
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=word-neuron.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=word-neuron
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=word-neuron.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789012
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789012:web:abcdefghijklmnop
```

## 3. Gemini APIの設定

### ステップ1: APIキーの取得

1. [Google AI Studio](https://makersuite.google.com/app/apikey)にアクセス
2. Googleアカウントでログイン
3. 「Create API Key」または「API キーを作成」をクリック
4. プロジェクトを選択（新規作成も可能）
5. APIキーが生成されます

### ステップ2: APIキーを`.env.local`に追加

取得したAPIキーを`.env.local`ファイルに追加します：

```env
NEXT_PUBLIC_GEMINI_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

## 4. 完成した`.env.local`ファイルの例

```env
# Firebase設定
NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=word-neuron.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=word-neuron
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=word-neuron.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789012
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789012:web:abcdefghijklmnop

# Gemini API設定
NEXT_PUBLIC_GEMINI_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

## 5. 設定の確認

### ファイルの場所を確認

`.env.local`ファイルは以下の場所にあることを確認してください：

```
/Users/aritashin/Projects/Word Neuron/.env.local
```

### 開発サーバーの再起動

環境変数を変更した後は、開発サーバーを再起動する必要があります：

```bash
# サーバーを停止（Ctrl+C）
# 再度起動
npm run dev
```

## 6. トラブルシューティング

### エラー: "Firebase: Error (auth/configuration-not-found)"

- `.env.local`ファイルが正しい場所にあるか確認
- 環境変数名が`NEXT_PUBLIC_`で始まっているか確認
- 開発サーバーを再起動したか確認

### エラー: "API key not valid"

- Gemini APIキーが正しくコピーされているか確認
- APIキーに余分なスペースや改行が含まれていないか確認

### 環境変数が読み込まれない

- ファイル名が`.env.local`（先頭にドット）であることを確認
- プロジェクトルート（`package.json`がある場所）にファイルがあることを確認
- Next.jsの開発サーバーを再起動

## 7. セキュリティに関する注意

⚠️ **重要**: `.env.local`ファイルには機密情報が含まれています。

- **Gitにコミットしないでください**（`.gitignore`に既に含まれています）
- このファイルを他人と共有しないでください
- 本番環境では、環境変数を適切な方法で管理してください（Vercel、Netlifyなどのプラットフォームの環境変数設定を使用）

## 8. 次のステップ

環境変数の設定が完了したら：

1. 開発サーバーを起動: `npm run dev`
2. ブラウザで http://localhost:3000 を開く
3. 単語を検索して動作を確認

