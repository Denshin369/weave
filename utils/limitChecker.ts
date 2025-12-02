// Simple usage limit checker
// In a real app, this might check against a database or local storage with expiration

const MAX_DAILY_USAGE = 50; // Example limit
const STORAGE_KEY = 'daily_usage_count';
const DATE_KEY = 'daily_usage_date';

export const checkUsageLimit = (): boolean => {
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
