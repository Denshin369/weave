#!/bin/bash

# Vercelプロジェクトのセットアップスクリプト

echo "🚀 Vercelプロジェクトのセットアップを開始します..."

# Vercel CLIがインストールされているか確認
if ! command -v vercel &> /dev/null; then
    echo "❌ Vercel CLIがインストールされていません"
    echo "インストール中..."
    npm install -g vercel
fi

echo ""
echo "📝 Vercelにログインします（ブラウザが開きます）..."
vercel login

echo ""
echo "🔗 プロジェクトをVercelにリンクします..."
vercel link

echo ""
echo "📋 環境変数を設定します..."
echo "以下の環境変数を順番に入力してください："
echo ""

# 環境変数のリスト
ENV_VARS=(
    "NEXT_PUBLIC_FIREBASE_API_KEY"
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID"
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID"
    "NEXT_PUBLIC_FIREBASE_APP_ID"
    "NEXT_PUBLIC_GEMINI_API_KEY"
)

for env_var in "${ENV_VARS[@]}"; do
    echo "環境変数: $env_var"
    read -p "値を入力してください: " env_value
    if [ ! -z "$env_value" ]; then
        echo "$env_value" | vercel env add "$env_var" production
    fi
done

echo ""
echo "✅ 環境変数の設定が完了しました！"
echo ""
echo "次のステップ:"
echo "1. Vercelダッシュボードでプロジェクト設定を開く"
echo "2. Settings > General から VERCEL_ORG_ID と VERCEL_PROJECT_ID を取得"
echo "3. Settings > Tokens から VERCEL_TOKEN を生成"
echo "4. これらをGitHub Secretsに追加"

