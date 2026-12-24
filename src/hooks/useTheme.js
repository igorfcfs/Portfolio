import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'theme';

const useTheme = () => {
  const [theme, setTheme] = useState('dark');

  useEffect(() => {
    setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  }, []);

  const toggleTheme = useCallback(() => {
    // The page is the source of truth: more than one toggle can be mounted.
    const root = document.documentElement;
    const nextTheme = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', nextTheme);
    window.localStorage.setItem(STORAGE_KEY, nextTheme);
    setTheme(nextTheme);
  }, []);

  return [theme, toggleTheme];
};

export default useTheme;
