'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { COOKIE_MAX_AGE, DIRS, LANG_COOKIE, THEME_COOKIE, normalizeLang } from '@bikia/i18n/config';
import { translate } from '@bikia/i18n/dictionaries';

const Ctx = createContext(null);

const writeCookie = (name, value) => {
  document.cookie = `${name}=${value}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
};
const hasCookie = (name) => document.cookie.split('; ').some((c) => c.startsWith(`${name}=`));
const systemTheme = () => (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

export function PreferencesProvider({ initialLang, initialTheme, children }) {
  const router = useRouter();
  const [lang, setLangState] = useState(initialLang);
  const [theme, setThemeState] = useState(initialTheme);

  useEffect(() => {
    setThemeState(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => {
      if (hasCookie(THEME_COOKIE)) return;
      const next = systemTheme();
      document.documentElement.dataset.theme = next;
      setThemeState(next);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const setTheme = useCallback((next, origin) => {
    const value = next === 'light' ? 'light' : 'dark';
    const apply = () => {
      document.documentElement.dataset.theme = value;
      writeCookie(THEME_COOKIE, value);
      setThemeState(value);
    };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof document.startViewTransition !== 'function' || reduce) {
      apply();
      return;
    }
    try {
      const transition = document.startViewTransition(apply);
      const point =
        origin && Number.isFinite(origin.x) && Number.isFinite(origin.y)
          ? origin
          : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      const { x, y } = point;
      const reach = Math.max(
          Math.hypot(x, y),
          Math.hypot(window.innerWidth - x, y),
          Math.hypot(x, window.innerHeight - y),
          Math.hypot(window.innerWidth - x, window.innerHeight - y),
        );
        transition.ready
          .then(() =>
            document.documentElement.animate(
              {
                clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`],
              },
              { duration: 700, easing: 'cubic-bezier(.22, .61, .36, 1)', pseudoElement: '::view-transition-new(root)' },
            ),
          )
          .catch(() => {});
    } catch {
      apply();
    }
  }, []);

  const setLang = useCallback(
    (next) => {
      const value = normalizeLang(next);
      if (value === document.documentElement.lang) return;
      const root = document.documentElement;
      root.lang = value;
      root.dir = DIRS[value];
      writeCookie(LANG_COOKIE, value);
      setLangState(value);
      router.refresh();
    },
    [router],
  );

  const value = useMemo(
    () => ({
      lang,
      dir: DIRS[lang],
      theme,
      setTheme,
      toggleTheme: () => setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'),
      setLang,
      t: (key) => translate(lang, key),
    }),
    [lang, theme, setTheme, setLang],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePreferences() {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePreferences must be used inside <PreferencesProvider>.');
  return v;
}
