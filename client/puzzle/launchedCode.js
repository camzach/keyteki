const STORAGE_KEY = 'puzzle-launched-code';

// Storage can throw (blocked cookies, private mode); losing the code only costs the "Edit this puzzle" prefill.
export const rememberLaunchedCode = (code) => {
    try {
        window.sessionStorage.setItem(STORAGE_KEY, code);
    } catch {
        // ignored
    }
};

export const getLaunchedCode = () => {
    try {
        return window.sessionStorage.getItem(STORAGE_KEY) || '';
    } catch {
        return '';
    }
};
