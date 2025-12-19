export const formatDate = (date) => {
    return new Date(date).toLocaleDateString();
};

export const generateUniqueId = () => {
    return '_' + Math.random().toString(36).substr(2, 9);
};

export const debounce = (func, delay) => {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
            func.apply(this, args);
        }, delay);
    };
};