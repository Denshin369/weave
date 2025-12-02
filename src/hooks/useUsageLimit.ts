import { useState, useEffect } from 'react';
import { MAX_DAILY_USAGE, STORAGE_KEY, DATE_KEY } from '@/utils/limitChecker';
import { getStorageKey } from '@/src/utils/storage';
import { User } from '@supabase/supabase-js';

export const useUsageLimit = (trigger: number, user: User | null) => {
    // trigger: この数字が変わるたびに再読込する（送信完了時などに使う）

    const [usage, setUsage] = useState(0);
    const [remaining, setRemaining] = useState(MAX_DAILY_USAGE);
    const [isUnlimited, setIsUnlimited] = useState(false);

    useEffect(() => {
        if (!user) return;

        const checkLimit = () => {
            // 1. カスタムキーがあるか確認
            const hasKey = !!localStorage.getItem(getStorageKey(user.id));
            setIsUnlimited(hasKey);

            if (hasKey) return; // 無制限ならカウント不要

            // 2. カウントの読み込み
            const today = new Date().toDateString(); // limitChecker.tsと合わせる
            const lastDate = localStorage.getItem(DATE_KEY);

            // 日付が変わっていたらリセットされているはず（limitChecker側のロジック）
            // ここでは単純に読み込む
            let count = 0;
            if (lastDate === today) {
                count = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
            }

            setUsage(count);
            setRemaining(Math.max(0, MAX_DAILY_USAGE - count));
        };

        checkLimit();

        // Listen for storage changes (cross-tab) and custom events (same-tab)
        window.addEventListener('storage', checkLimit);
        window.addEventListener('local-storage-update', checkLimit);

        return () => {
            window.removeEventListener('storage', checkLimit);
            window.removeEventListener('local-storage-update', checkLimit);
        };
    }, [trigger, user]); // triggerが変わるたびに更新

    return { usage, remaining, isUnlimited, max: MAX_DAILY_USAGE };
};
