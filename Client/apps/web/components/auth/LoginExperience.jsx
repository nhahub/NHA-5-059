'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { getAccessToken } from '@/api/client';
import LoginForm from './LoginForm';
import BikiaLogo from '@/components/brand/BikiaLogo';
import LanguageSwitch from '@/components/navbar/LanguageSwitch';
import ThemeToggle from '@/components/navbar/ThemeToggle';
import RegisterForm from '@/components/auth/RegisterForm';
import ForgotPasswordForm from '@/components/auth/ForgotPasswordForm';
import ResetPasswordForm from '@/components/auth/ResetPasswordForm';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import './auth.css';

const PATH = { login: '/login', register: '/register', forgot: '/forgot-password', reset: '/reset-password' };
const TITLE_KEY = {
  login: 'login.docTitle',
  register: 'register.docTitle',
  forgot: 'forgot.docTitle',
  reset: 'reset.docTitle',
};

const viewFromPath = (path) => {
  if (path.startsWith('/login')) return 'login';
  if (path.startsWith('/register')) return 'register';
  if (path.startsWith('/forgot-password')) return 'forgot';
  if (path.startsWith('/reset-password')) return 'reset';
  return null;
};

export default function LoginExperience({ initialView = 'login', nextPath = '/dashboard' }) {
  const router = useRouter();
  const { lang, dir, t } = usePreferences();
  const isAr = lang === 'ar';
  const [view, setView] = useState(initialView);

  useEffect(() => {
    if (initialView === 'login' && getAccessToken()) {
      router.replace(nextPath);
    }
    router.prefetch(nextPath);
  }, [initialView, nextPath, router]);

  const request = useCallback(
    (target, push) => {
      setView(target);
      if (push && window.location.pathname !== PATH[target]) {
        window.history.pushState({ bikia: target }, '', PATH[target]);
      }
      document.title = t(TITLE_KEY[target]);
    },
    [t],
  );

  useEffect(() => {
    const onPop = () => {
      const target = viewFromPath(window.location.pathname);
      if (target) request(target, false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape' && view !== 'login') request('login', true);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, [request, view]);

  const onAuthenticated = useCallback(() => {
    router.push(nextPath);
  }, [router, nextPath]);

  const isWideForm = view === 'register';

  return (
    <main lang={lang} dir={dir} className="b2b-auth-shell">
      <aside className="b2b-auth-brand">
        <div className="b2b-auth-brand-bg" aria-hidden="true" />
        <div className="b2b-auth-brand-inner">
          <Link href="/" className="b2b-auth-logo">
            <BikiaLogo tagline={t('login.tagline')} />
          </Link>

          <div className="b2b-auth-pitch">
            <span className="b2b-auth-kicker">
              {isAr ? 'منصة التداول الصناعي B2B' : 'Industrial B2B Surplus Exchange'}
            </span>
            <h1>
              <span>{t('login.hl1')}</span> <em>{t('login.hl2')}</em>
            </h1>
            <p>
              {isAr
                ? 'تداول الفوائض الصناعية والخامات الموثقة بين المصانع والشركات في مصر بنظام الضمان المالي (Escrow) والمزادات الحية.'
                : 'Source and liquidate verified industrial surplus materials across Egypt with escrow-backed SPX settlement, dynamic MOQ lots, and live auctions.'}
            </p>
          </div>

          <ul className="b2b-auth-pillars">
            <li>
              <strong>{isAr ? 'شركات صناعية موثقة' : 'KYB Verified Enterprises'}</strong>
              <span>{isAr ? 'مراجعة السجل التجاري والبطاقة الضريبية لكل مورد ومشتري' : 'Commercial register and tax documentation verified for trade counterparties'}</span>
            </li>
            <li>
              <strong>1 EGP = 1 SPX Escrow</strong>
              <span>{isAr ? 'حماية كاملة للمدفوعات حتى الفحص والاستلام' : 'Protected B2B settlement released upon verified inspection and delivery'}</span>
            </li>
          </ul>
        </div>
      </aside>

      <section className="b2b-auth-main">
        <header className="b2b-auth-top">
          <Link href="/" className="b2b-auth-back">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
            <span>{t('login.home')}</span>
          </Link>
          <div className="b2b-auth-controls">
            <LanguageSwitch />
            <ThemeToggle />
          </div>
        </header>

        <div className="b2b-auth-center">
          <div className={`b2b-auth-card${isWideForm ? ' is-wide' : ''}`}>
            {view === 'register' ? (
              <RegisterForm lang={lang} onBack={() => request('login', true)} />
            ) : view === 'reset' ? (
              <ResetPasswordForm lang={lang} onBack={() => request('login', true)} />
            ) : view === 'forgot' ? (
              <ForgotPasswordForm lang={lang} onBack={() => request('login', true)} />
            ) : (
              <LoginForm lang={lang} onAuthenticated={onAuthenticated} onNavigate={(to) => request(to, true)} />
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
