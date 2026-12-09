'use client';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import styles from './Navbar.module.css';

export default function LanguageSwitch() {
  const { lang, setLang, t } = usePreferences();
  const next = lang === 'en' ? 'ar' : 'en';
  const label = lang === 'en' ? 'AR' : 'EN';
  const aria = lang === 'en' ? t('nav.langAr') : t('nav.langEn');

  return (
    <button type="button" className={styles.langToggle} aria-label={aria} onClick={() => setLang(next)}>
      <span>{label}</span>
    </button>
  );
}
