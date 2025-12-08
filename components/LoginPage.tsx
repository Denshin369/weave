import { ArrowRight, Brain, GitBranch, Layout, MessageSquare } from 'lucide-react';

interface LoginPageProps {
    onLogin: () => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
    return (
        <div className="min-h-screen w-full flex bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 relative overflow-hidden font-sans">
            {/* Background Decoration */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-1/2 -left-1/4 w-[1000px] h-[1000px] bg-blue-500/10 dark:bg-blue-500/20 rounded-full blur-3xl" />
                <div className="absolute top-1/2 -right-1/4 w-[800px] h-[800px] bg-purple-500/10 dark:bg-purple-500/20 rounded-full blur-3xl" />
            </div>

            <div className="container mx-auto px-4 z-10 flex flex-col items-center justify-center min-h-screen lg:flex-row lg:gap-16">

                {/* Left Side: Branding & Info */}
                <div className="w-full lg:w-1/2 max-w-2xl text-center lg:text-left mb-12 lg:mb-0 space-y-8">
                    <div className="space-y-4">
                        <div className="inline-flex items-center justify-center lg:justify-start gap-3 mb-2">
                            <div className="p-2 bg-blue-600 rounded-lg text-white">
                                <Brain size={32} />
                            </div>
                            <h1 className="text-4xl lg:text-6xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400">
                                Weave
                            </h1>
                        </div>
                        <h2 className="text-2xl lg:text-3xl font-semibold text-gray-700 dark:text-gray-200">
                            思考を紡ぎ、構造化する AIパートナー
                        </h2>
                        <p className="text-lg text-gray-600 dark:text-gray-400 max-w-lg mx-auto lg:mx-0 leading-relaxed">
                            複雑なアイデアを整理し、議論を可視化。
                            <br />
                            あなたの創造性を加速させる、新しい対話体験。
                        </p>
                    </div>

                    {/* Features Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
                        <FeatureCard
                            icon={<GitBranch className="text-blue-500" />}
                            title="マルチスレッド会話"
                            description="話題ごとにスレッドを分岐し、文脈を整理"
                        />
                        <FeatureCard
                            icon={<Layout className="text-purple-500" />}
                            title="議論のマッピング"
                            description="会話の全体像を視覚的に把握"
                        />
                        <FeatureCard
                            icon={<MessageSquare className="text-green-500" />}
                            title="ディープダイブ"
                            description="気になる点を深く掘り下げて探求"
                        />
                        <FeatureCard
                            icon={<Brain className="text-orange-500" />}
                            title="知識の構造化"
                            description="断片的な情報を体系的な知識へ"
                        />
                    </div>
                </div>

                {/* Right Side: Login Action */}
                <div className="w-full lg:w-auto flex-shrink-0">
                    <div className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl p-8 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-full max-w-md mx-auto">
                        <div className="text-center mb-8">
                            <h3 className="text-xl font-bold mb-2">さあ、始めましょう</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400">アカウントにログインして、思考の旅へ</p>
                        </div>

                        <button
                            onClick={onLogin}
                            className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 hover:bg-gray-50 dark:hover:bg-gray-750 text-gray-800 dark:text-white rounded-xl transition-all duration-200 shadow-sm group"
                        >
                            {/* Google Icon */}
                            <svg className="w-6 h-6" viewBox="0 0 24 24">
                                <path
                                    fill="currentColor"
                                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                    className="text-blue-600 dark:text-white group-hover:text-blue-600 transform transition-colors"
                                />
                                <path
                                    fill="currentColor"
                                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                    className="text-green-600 dark:text-white group-hover:text-green-600 transform transition-colors"
                                />
                                <path
                                    fill="currentColor"
                                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                    className="text-yellow-500 dark:text-white group-hover:text-yellow-500 transform transition-colors"
                                />
                                <path
                                    fill="currentColor"
                                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                    className="text-red-500 dark:text-white group-hover:text-red-500 transform transition-colors"
                                />
                            </svg>
                            <span className="font-semibold text-lg">Sign in with Google</span>
                            <ArrowRight className="ml-auto w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity text-blue-500" />
                        </button>
                        <p className="mt-6 text-xs text-center text-gray-400 dark:text-gray-500">
                            By clicking continue, you agree to our <a href="#" className="underline hover:text-gray-600 dark:hover:text-gray-300">Terms of Service</a> and <a href="#" className="underline hover:text-gray-600 dark:hover:text-gray-300">Privacy Policy</a>.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
    return (
        <div className="flex items-start gap-3 p-4 bg-white/50 dark:bg-gray-900/50 rounded-xl border border-gray-100 dark:border-gray-800 backdrop-blur-sm transition-all hover:bg-white/80 dark:hover:bg-gray-800/80">
            <div className="mt-1 flex-shrink-0">
                {icon}
            </div>
            <div>
                <h4 className="font-bold text-gray-800 dark:text-gray-200 text-sm">{title}</h4>
                <p className="text-xs text-gray-600 dark:text-gray-400 leading-snug mt-1">{description}</p>
            </div>
        </div>
    )
}
