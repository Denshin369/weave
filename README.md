# Weave (formerly Word Neuron)

> **"Weaving Contexts, Structuring Thoughts."**

Weave is a structured chat application designed to visualize and organize the flow of conversation. Unlike traditional linear chatbots, Weave allows you to branch out discussions, visualize them as a map, and "weave" together complex threads of thought into a coherent knowledge structure.

## 🌟 Key Features

*   **Structured Chat Interface**: Messages are not just a wall of text. User inputs and AI responses are clearly separated, with AI responses broken down into interactive blocks.
*   **Threaded Deep Dives**: Click "Ask" on any specific part of an AI response to start a dedicated thread. This allows for focused exploration without losing the main context.
*   **Discussion Map**: A visual graph representation of your conversation. See how topics branch out and connect, just like neurons in a brain.
*   **Message List Architecture**: A robust data model that treats messages as structured objects, enabling rich interactions and state management.
*   **Multi-Model Support**: Seamlessly switch between Google's Gemini Flash and Pro models for different needs.

## 🚀 Evolution: From "Word Neuron" to "Weave"

This project began as **Word Neuron**, an experimental app designed to visualize word associations in a 3D space. The initial goal was to mimic the human brain's way of connecting concepts—one word triggering another in a vast network of meaning.

However, as development progressed, the focus shifted from simple *word associations* to the *structure of dialogue* itself. We realized that true understanding comes not just from connecting words, but from how we structure our questions and answers.

Thus, **Weave** was born.

*   **Word Neuron Era**: Focused on 3D visualization of single words and their synonyms. A "concept map" approach.
*   **Weave Era**: Focuses on the "thread" of conversation. It weaves together linear chat with non-linear exploration (threads and maps), creating a fabric of context that is easier to navigate and understand.

This evolution represents a pivot from "Data Visualization" to "Knowledge Structuring."

## 🛠️ Tech Stack

*   **Framework**: [Next.js 14](https://nextjs.org/) (App Router)
*   **Language**: [TypeScript](https://www.typescriptlang.org/)
*   **Styling**: [Tailwind CSS](https://tailwindcss.com/)
*   **Database & Auth**: [Supabase](https://supabase.com/)
*   **AI Model**: [Google Gemini API](https://ai.google.dev/) (Flash & Pro)
*   **Visualization**: `react-force-graph-2d`
*   **Markdown**: `react-markdown`, `remark-gfm`

## 🏁 Getting Started

### Prerequisites

*   Node.js 18+
*   npm or yarn
*   Supabase account
*   Google AI Studio account (for Gemini API key)

### Installation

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
