import React from 'react';

interface StructuredChatLayoutProps {
    leftColumn: React.ReactNode;
    centerColumn: React.ReactNode;
    rightColumn: React.ReactNode;
    showRightColumn: boolean;
}

export const StructuredChatLayout: React.FC<StructuredChatLayoutProps> = ({
    leftColumn,
    centerColumn,
    rightColumn,
    showRightColumn,
}) => {
    return (
        <div className="flex h-screen w-full overflow-hidden bg-white dark:bg-[#191919]">
            {/* Left Column: Structure Map */}
            <aside className="flex-shrink-0 z-10">
                {leftColumn}
            </aside>

            {/* Center Column: Main Stream */}
            <main className="flex-1 min-w-0 relative z-0">
                {centerColumn}
            </main>

            {/* Right Column: Focus Thread */}
            <aside
                className={`flex-shrink-0 transition-all duration-300 ease-in-out ${showRightColumn ? 'w-96 translate-x-0' : 'w-0 translate-x-full opacity-0'
                    }`}
            >
                {rightColumn}
            </aside>
        </div>
    );
};
