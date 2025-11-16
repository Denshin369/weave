#!/bin/bash

# GitHubリポジトリのセットアップスクリプト

echo "🚀 GitHubリポジトリのセットアップを開始します..."

# リポジトリ名を取得
REPO_NAME=$(basename "$(pwd)")

echo ""
echo "現在のディレクトリ: $(pwd)"
echo "リポジトリ名: $REPO_NAME"
echo ""

# GitHubリポジトリのURLを入力
read -p "GitHubリポジトリのURLを入力してください (例: https://github.com/username/word-neuron.git): " REPO_URL

if [ -z "$REPO_URL" ]; then
    echo "❌ リポジトリURLが入力されていません"
    exit 1
fi

# リモートリポジトリを追加
echo ""
echo "📦 リモートリポジトリを追加しています..."
git remote add origin "$REPO_URL" 2>/dev/null || git remote set-url origin "$REPO_URL"

# 現在のブランチ名を確認
CURRENT_BRANCH=$(git branch --show-current)

# プッシュ
echo ""
echo "📤 コードをプッシュしています..."
git push -u origin "$CURRENT_BRANCH"

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ GitHubリポジトリへのプッシュが完了しました！"
    echo ""
    echo "次のステップ:"
    echo "1. GitHubリポジトリの Settings > Secrets and variables > Actions で環境変数を設定"
    echo "2. Vercelでプロジェクトを作成して環境変数を設定"
    echo "3. VERCEL_TOKEN、VERCEL_ORG_ID、VERCEL_PROJECT_IDをGitHub Secretsに追加"
else
    echo ""
    echo "❌ プッシュに失敗しました。GitHubリポジトリが存在することを確認してください。"
    echo ""
    echo "GitHubリポジトリを作成するには:"
    echo "1. https://github.com/new にアクセス"
    echo "2. リポジトリ名を入力して作成"
    echo "3. このスクリプトを再度実行"
fi

