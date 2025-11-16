import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Word Neuron",
  description: "好奇心に従って知識がつながっていく単語学習アプリ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}

