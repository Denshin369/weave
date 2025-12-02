import { getStorageKey } from '@/src/utils/storage';

export const MAX_DAILY_USAGE = 30; // Limit for free users
export const STORAGE_KEY = 'daily_usage_count';
export const DATE_KEY = 'daily_usage_date';

export const checkUsageLimit = (userId: string): boolean => {
    // カスタムキーがあれば無制限
    if (localStorage.getItem(getStorageKey(userId))) return true;

    const today = new Date().toDateString();
    const lastDate = localStorage.getItem(DATE_KEY);

    if (lastDate !== today) {
        // Reset if new day
        localStorage.setItem(DATE_KEY, today);
        localStorage.setItem(STORAGE_KEY, '0');
        return true;
    }

    const count = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
    return count < MAX_DAILY_USAGE;
};

export const incrementUsageCount = () => {
    const count = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
    localStorage.setItem(STORAGE_KEY, (count + 1).toString());
};
