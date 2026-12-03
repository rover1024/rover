import { atom } from 'nanostores';

export type Theme = 'light' | 'dark' | 'system';

const THEME_STORAGE_KEY = 'rover-theme';

function getInitialTheme(): Theme {
    const saved = typeof window !== 'undefined' && localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
}

export const themeStore = atom<Theme>(getInitialTheme());

export function setTheme(theme: Theme) {
    const resolved: Theme = theme === 'dark' ? 'dark' : 'light';
    themeStore.set(resolved);
    if (typeof window !== 'undefined') {
        localStorage.setItem(THEME_STORAGE_KEY, resolved);
        applyTheme(resolved);
    }
}

export function applyTheme(theme: Theme) {
    const root = document.documentElement;
    const isDark = theme === 'dark';
    root.classList.toggle('dark', isDark);
    root.classList.toggle('light', !isDark);
}
