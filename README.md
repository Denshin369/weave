# Weave (formerly Word Neuron)

> **"Weaving Contexts, Structuring Thoughts."**
>
> **「文脈を織りなし、思考を構造化する」**

Weave is a structured chat application designed to visualize and organize the flow of conversation. Unlike traditional linear chatbots, Weave allows you to branch out discussions, visualize them as a map, and "weave" together complex threads of thought into a coherent knowledge structure.

Weaveは、会話の流れを可視化し整理するために設計された構造化チャットアプリケーションです。従来のリニアなチャットボットとは異なり、議論を分岐させたり、マップとして可視化したりすることで、複雑な思考の糸を「織り上げ」、一貫した知識構造を作り出すことができます。

## 🌟 Key Features / 主な機能

*   **Structured Chat Interface**: Messages are not just a wall of text. User inputs and AI responses are clearly separated, with AI responses broken down into interactive blocks.
    *   **構造化されたチャット**: メッセージは単なるテキストの羅列ではありません。ユーザーの入力とAIの応答が明確に区別され、AIの応答はインタラクティブなブロックに分割されます。
*   **Threaded Deep Dives**: Click "Ask" on any specific part of an AI response to start a dedicated thread. This allows for focused exploration without losing the main context.
    *   **スレッド形式の深掘り**: AI応答の特定部分にある「Ask」をクリックすると、専用のスレッドが立ち上がります。メインの文脈を見失うことなく、気になった点を集中的に掘り下げることができます。
*   **Discussion Map**: A visual graph representation of your conversation. See how topics branch out and connect, just like neurons in a brain.
    *   **ディスカッションマップ**: 会話の構造をグラフで可視化します。脳内のニューロンのように、トピックがどのように分岐し、つながっているかを確認できます。
*   **Message List Architecture**: A robust data model that treats messages as structured objects, enabling rich interactions and state management.
    *   **メッセージリストアーキテクチャ**: メッセージを構造化されたオブジェクトとして扱う堅牢なデータモデルを採用し、リッチなインタラクションと状態管理を実現しています。
*   **Multi-Model Support**: Seamlessly switch between Google's Gemini Flash and Pro models for different needs.
    *   **マルチモデル対応**: 用途に合わせて、GoogleのGemini FlashモデルとProモデルをシームレスに切り替えることができます。

## 🚀 Evolution: From "Word Neuron" to "Weave" / 進化の物語

This project began as **Word Neuron**, an experimental app designed to visualize word associations in a 3D space. The initial goal was to mimic the human brain's way of connecting concepts—one word triggering another in a vast network of meaning.

このプロジェクトは当初、単語の連想を3D空間で可視化する実験的なアプリ **Word Neuron** として始まりました。当初の目標は、ある単語が別の単語を想起させるような、人間の脳内にある概念のつながりを模倣することでした。

However, as development progressed, the focus shifted from simple *word associations* to the *structure of dialogue* itself. We realized that true understanding comes not just from connecting words, but from how we structure our questions and answers.

しかし開発が進むにつれ、焦点は単純な「単語の連想」から「対話の構造」そのものへと移行しました。真の理解とは、単語をつなげることだけでなく、問いと答えをどのように構造化するかによって生まれることに気づいたのです。

Thus, **Weave** was born.

こうして **Weave** が誕生しました。

*   **Word Neuron Era**: Focused on 3D visualization of single words and their synonyms. A "concept map" approach.
    *   **Word Neuron 時代**: 単語とその類語の3D可視化に焦点を当てた「コンセプトマップ」アプローチ。
*   **Weave Era**: Focuses on the "thread" of conversation. It weaves together linear chat with non-linear exploration (threads and maps), creating a fabric of context that is easier to navigate and understand.
    *   **Weave 時代**: 会話の「糸（スレッド）」に焦点を当てたアプローチ。リニアなチャットとノンリニアな探索（スレッドやマップ）を織り交ぜ、ナビゲートしやすく理解しやすい「文脈の織物」を作り出します。

This evolution represents a pivot from "Data Visualization" to "Knowledge Structuring."

この進化は、「データの可視化」から「知識の構造化」へのピボット（方向転換）を表しています。

## 🛠️ Tech Stack / 技術スタック

*   **Framework**: [Next.js 14](https://nextjs.org/) (App Router)
*   **Language**: [TypeScript](https://www.typescriptlang.org/)
*   **Styling**: [Tailwind CSS](https://tailwindcss.com/)
*   **Database & Auth**: [Supabase](https://supabase.com/)
*   **AI Model**: [Google Gemini API](https://ai.google.dev/) (Flash & Pro)
*   **Visualization**: `react-force-graph-2d`
*   **Markdown**: `react-markdown`, `remark-gfm`

## 🏁 Getting Started / 始め方

### Prerequisites / 前提条件

*   Node.js 18+
*   npm or yarn
*   Supabase account
*   Google AI Studio account (for Gemini API key)

### Installation / インストール

1.  **Clone the repository**
    ```bash
    git clone https://github.com/Denshin369/weave.git
    cd weave
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Environment Setup**
    Create a `.env.local` file in the root directory and add your keys:
    ルートディレクトリに `.env.local` ファイルを作成し、以下のキーを設定してください：
    ```env
    NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
    NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
    NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_api_key
    ```

4.  **Run the development server**
    ```bash
    npm run dev
    ```

    Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## 📜 License

This project is open source and available under the [MIT License](LICENSE).
