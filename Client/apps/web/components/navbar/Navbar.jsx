'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ensureAccessToken, getAccessToken } from '@/api/client';
import { getSession } from '@/api/auth';
import { getWalletSummary } from '@/api/payments';
import { getSessionUser, submitLogout } from '@/lib/auth/client';
import BikiaLogo from '@/components/brand/BikiaLogo';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import { useUserNotificationsState } from '@/components/providers/UserNotificationsProvider';
import RoleBadge from '../../../Dashboard/components/shared/RoleBadge/RoleBadge';
import { Icon } from './Icons';
import LanguageSwitch from './LanguageSwitch';
import { NotificationsBody, NotificationsMenu, PROFILE_ITEMS, ProfileMenu, ProfileRow } from './NavMenus';
import { formatNotificationDate, getNotificationHref, isSupportNotification } from './notification-view';
import { getUnreadNotificationTargets } from './notification-targets';
import ThemeToggle from './ThemeToggle';
import SupportChatWidget from '@/components/support/SupportChatWidget';
import { useChatUnread } from '@/components/chat/useChatUnread';
import styles from './Navbar.module.css';

const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email'];

const PUBLIC_ITEMS = [
  { id: 'home', href: '/', labelKey: 'nav.home', fallback: 'Home', icon: 'home' },
  { id: 'listings', href: '/listings', labelKey: 'nav.listings', fallback: 'Marketplace', icon: 'listings' },
  { id: 'auctions', href: '/auctions', labelKey: 'nav.auctions', fallback: 'Auctions', icon: 'auctions' },
  { id: 'about', href: '/about', labelKey: 'nav.about', fallback: 'About', icon: 'about' },
];

const MEMBER_ITEMS = [
  { id: 'dashboard', href: '/dashboard?section=home', section: 'home', labelKey: 'nav.dashboard', fallback: 'Dashboard', icon: 'dashboard' },
  { id: 'orders', href: '/dashboard?section=orders', section: 'orders', labelKey: 'ord.title', fallback: 'Orders', icon: 'package' },
  { id: 'wallet', href: '/dashboard?section=wallet', section: 'wallet', labelKey: 'wallet.title', fallback: 'Wallet', icon: 'money' },
];

function resolveLabel(t, item, lang) {
  if (item.id === 'listings') return lang === 'ar' ? 'السوق' : 'Marketplace';
  if (item.id === 'orders') return lang === 'ar' ? 'الطلبات' : 'Orders';
  if (item.id === 'wallet') return lang === 'ar' ? 'المحفظة' : 'Wallet';
  const val = t(item.labelKey);
  return val && val !== item.labelKey ? val : item.fallback;
}

function resolveNavbarRole(roles = []) {
  const list = Array.isArray(roles) ? roles : [roles];
  const normalized = list.map((item) => String(item ?? '').trim().toUpperCase()).filter(Boolean);
  if (normalized.some((r) => ['OWNER', 'OWNER_COMPANY', 'COMPANY_OWNER'].includes(r))) return 'COMPANY_OWNER';
  if (normalized.some((r) => ['ADMIN', 'ADMIN_COMPANY', 'COMPANY_ADMIN'].includes(r))) return 'COMPANY_ADMIN';
  if (normalized.some((r) => ['SITE_ADMIN', 'PLATFORM_ADMIN', 'ADMIN_WEBSITE'].includes(r))) return 'PLATFORM_ADMIN';
  if (normalized.some((r) => ['SUPPORT_TEAM', 'SUPPORT'].includes(r))) return 'SUPPORT';
  if (normalized.includes('SELLER') && normalized.includes('BUYER')) return 'SELLER_BUYER';
  if (normalized.includes('BUYER')) return 'BUYER';
  if (normalized.includes('DRIVER')) return 'DRIVER';
  if (normalized.includes('SELLER')) return 'SELLER';
  return normalized[0] ?? '';
}

export default function Navbar({ authenticated: initialAuthenticated = false, userName = '', role = '' }) {
  const [clientAuthed, setClientAuthed] = useState(false);
  const [sessionUser, setSessionUser] = useState(null);
  const [spxBalance, setSpxBalance] = useState(null);
  const notifications = useUserNotificationsState();

  useEffect(() => {
    let alive = true;
    const loadBalance = () => {
      getWalletSummary()
        .then((res) => {
          if (!alive) return;
          const bal = res?.data?.availableBalance;
          if (bal != null && Number.isFinite(Number(bal))) setSpxBalance(Number(bal));
        })
        .catch(() => {});
    };
    const sync = async () => {
      const token = (await ensureAccessToken()) || getAccessToken();
      if (!alive) return;
      setClientAuthed(Boolean(token));
      if (!token) {
        setSessionUser(null);
        setSpxBalance(null);
        return;
      }
      const jwtUser = getSessionUser();
      const jwtRole = resolveNavbarRole(jwtUser?.roles);
      if (jwtRole) {
        setSessionUser((current) => current ?? { name: '', companyName: '', role: jwtRole, avatarUrl: '' });
      }
      getSession()
        .then((res) => {
          if (!alive) return;
          const user = res?.data?.user ?? res?.data ?? null;
          if (!user) return;
          const resolved = resolveNavbarRole(user.roles) || jwtRole;
          setSessionUser({
            name: user.name ?? '',
            companyName: user.company?.name ?? user.companyName ?? '',
            role: resolved,
            avatarUrl: user.avatarUrl ?? '',
          });
          if (resolved !== 'SUPPORT') loadBalance();
        })
        .catch(() => {});
    };
    sync();
    window.addEventListener('bikia-auth-change', sync);
    window.addEventListener('bikia:profile-updated', sync);
    window.addEventListener('bikia:data-refresh', loadBalance);
    window.addEventListener('storage', sync);
    return () => {
      alive = false;
      window.removeEventListener('bikia-auth-change', sync);
      window.removeEventListener('bikia:profile-updated', sync);
      window.removeEventListener('bikia:data-refresh', loadBalance);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const resolvedUserName = sessionUser?.name || userName;
  const resolvedCompanyName = sessionUser?.companyName || '';
  const resolvedRole = sessionUser?.role || role;
  const resolvedAvatar = sessionUser?.avatarUrl || '';

  const authenticated = initialAuthenticated || clientAuthed;
  const { t, lang } = usePreferences();
  const isSupportOnly = resolvedRole === 'SUPPORT';

  const notifItems = notifications.items.slice(0, 8).map((n) => {
    const isSupportNotif = isSupportNotification(n);
    const support = isSupportNotif && !isSupportOnly;
    const ticketQs = n.resourceId ? `&ticket=${encodeURIComponent(n.resourceId)}` : '';
    const fallbackHref = isSupportNotif
      ? `/dashboard?section=messages${ticketQs}`
      : getNotificationHref(n) ?? '/dashboard?section=notifications';
    return {
      id: n.id,
      title: n.localizedTitle || '',
      text: n.localizedMessage ?? n.message ?? '',
      time: formatNotificationDate(n.createdAt, lang),
      unread: !n.readAt,
      href: support ? null : fallbackHref,
      support,
      type: n.type ?? '',
      resourceType: n.resourceType ?? '',
    };
  });

  const markAllNotifications = () => notifications.markAllRead?.();
  const selectNotification = (item) => {
    if (item?.unread && item?.id) notifications.markRead?.(item.id);
  };

  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeSection = searchParams.get('section') || 'home';
  const activeProfileHref = pathname.startsWith('/dashboard') ? `/dashboard?section=${activeSection}` : '';
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const burgerRef = useRef(null);
  const chatUnread = useChatUnread(authenticated);

  const { pages: unreadPages } = getUnreadNotificationTargets(notifications.items);

  useEffect(() => {
    setOpen(false);
    setMenu(null);
    setNotifOpen(false);
  }, [pathname, activeSection]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        burgerRef.current?.focus();
      }
    };
    const mq = window.matchMedia('(min-width: 1024px)');
    const onMq = () => {
      if (mq.matches) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    mq.addEventListener('change', onMq);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onMq);
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    if (!menu) return undefined;
    const onDown = (e) => {
      if (!e.target.closest?.('[data-dropdown]')) setMenu(null);
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      document.getElementById(`${menu}-trigger`)?.focus();
      setMenu(null);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  const navItems = authenticated && !isSupportOnly
    ? [PUBLIC_ITEMS[0], PUBLIC_ITEMS[1], PUBLIC_ITEMS[2], ...MEMBER_ITEMS, PUBLIC_ITEMS[3]]
    : PUBLIC_ITEMS;

  const isActive = (item) => {
    if (item.section) return pathname.startsWith('/dashboard') && activeSection === item.section;
    if (item.id === 'home') return pathname === '/';
    if (item.id === 'about') return pathname === '/about' || pathname.startsWith('/about/');
    return pathname === `/${item.id}` || pathname.startsWith(`/${item.id}/`);
  };

  const close = () => setOpen(false);

  if (AUTH_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`))) return null;

  const formattedSpx = spxBalance != null
    ? `${spxBalance.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SPX`
    : 'SPX';

  const notifAria = notifications.unreadCount
    ? `${t('nav.notifications')}: ${notifications.unreadCount} ${t('ntf.unread')}`
    : t('nav.notifications');

  return (
    <>
      <header className={styles.bar} data-open={open || undefined}>
        <div className={styles.row}>
          <div className={styles.brandCluster}>
            <Link href="/" className={styles.logo} aria-label={t('nav.logoLabel')} onClick={close}>
              <BikiaLogo />
            </Link>

            <nav className={styles.nav} aria-label={t('nav.main')}>
              <ul>
                {navItems.map((it) => {
                  const active = isActive(it);
                  return (
                    <li key={it.id}>
                      <Link href={it.href} data-tour={`nav-${it.id}`} className={styles.navLink} data-active={active || undefined} aria-current={active ? 'page' : undefined}>
                        <span>{resolveLabel(t, it, lang)}</span>
                        {unreadPages.has(it.id) && <span className={styles.navDot} aria-hidden="true" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          <div className={styles.actions}>
            {authenticated && !isSupportOnly && (
              <Link href="/dashboard?section=wallet" className={styles.walletPill} title={lang === 'ar' ? 'محفظة SPX' : 'SPX Wallet'}>
                <Icon name="money" size={16} className={styles.walletIcon} />
                <span className={styles.walletAmount}>{formattedSpx}</span>
              </Link>
            )}

            <span data-tour="nav-controls" className={styles.controlsCluster}>
              <LanguageSwitch />
              <ThemeToggle />
            </span>

            {authenticated && (
              <div className={styles.wideOnly}>
                <NotificationsMenu open={menu === 'notifications-menu'} onToggle={setMenu} items={notifItems} unreadCount={notifications.unreadCount} onSelect={selectNotification} onMarkAll={markAllNotifications} markAllPending={notifications.isPending?.('read-all')} />
              </div>
            )}

            {isSupportOnly && authenticated && (
              <div className={styles.wideOnly} data-tour="nav-account">
                <Link href="/dashboard" className={styles.iconBtn} aria-label={t('dash.title') || 'Dashboard'}>
                  <Icon name="headset" size={18} />
                </Link>
              </div>
            )}

            {!isSupportOnly && (
              <>
                {authenticated && (
                  <Link href="/dashboard/chats" className={`${styles.iconBtn} ${styles.smUp}`} aria-label={t('chat.title')}>
                    <Icon name="chat" size={18} />
                    {chatUnread > 0 && <span className={styles.numBadge}>{chatUnread > 9 ? '9+' : chatUnread}</span>}
                  </Link>
                )}
                <SupportChatWidget className={styles.iconBtn} />
                <div className={styles.wideOnly} data-tour="nav-account">
                  {authenticated ? (
                    <ProfileMenu open={menu === 'profile-menu'} onToggle={setMenu} activeHref={activeProfileHref} onNavigate={() => setMenu(null)} userName={resolvedUserName} companyName={resolvedCompanyName} role={resolvedRole} avatarUrl={resolvedAvatar} />
                  ) : (
                    <Link href="/login" className={styles.loginBtn}>
                      {t('nav.login') || 'Sign in'}
                    </Link>
                  )}
                </div>
              </>
            )}

            <button ref={burgerRef} type="button" className={`${styles.iconBtn} ${styles.burger}`} aria-expanded={open} aria-controls="site-menu" aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')} onClick={() => setOpen((v) => !v)}>
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>

        <div id="site-menu" className={styles.sheet} data-open={open || undefined}>
          <nav aria-label={t('nav.main')}>
            <ul>
              {navItems.map((it) => {
                const active = isActive(it);
                return (
                  <li key={it.id}>
                    <Link href={it.href} className={styles.sheetLink} data-active={active || undefined} aria-current={active ? 'page' : undefined} onClick={close}>
                      <span className={styles.sheetIcon}>
                        <Icon name={it.icon} size={18} />
                      </span>
                      <span>{resolveLabel(t, it, lang)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className={styles.sheetAccount}>
            {authenticated && (
              <>
                <button type="button" className={styles.sheetLink} aria-label={notifAria} aria-expanded={notifOpen} aria-controls="sheet-notifications" onClick={() => setNotifOpen((v) => !v)}>
                  <span className={styles.sheetIcon}>
                    <Icon name="bell" size={18} />
                  </span>
                  <span>{t('nav.notifications')}</span>
                  {notifications.unreadCount > 0 && <span className={styles.sheetNotifCount}>{notifications.unreadCount > 9 ? '9+' : notifications.unreadCount}</span>}
                  <Icon name="chevron" size={16} className={styles.sheetChevron} />
                </button>
                <div id="sheet-notifications" className={styles.sheetNotif} data-open={notifOpen || undefined}>
                  <NotificationsBody items={notifItems} onSelect={selectNotification} onMarkAll={markAllNotifications} markAllPending={notifications.isPending?.('read-all')} unreadCount={notifications.unreadCount} />
                </div>
              </>
            )}

            {authenticated && !isSupportOnly && (
              <>
                {(resolvedCompanyName || resolvedUserName || resolvedRole) && (
                  <div className={styles.sheetProfileHead}>
                    <b className={styles.headName}>{resolvedCompanyName || resolvedUserName}</b>
                    {resolvedRole && (
                      <span className={styles.headRole}>
                        <RoleBadge t={t} role={resolvedRole} />
                      </span>
                    )}
                  </div>
                )}
                {PROFILE_ITEMS.map((it) => (
                  <ProfileRow key={it.id} item={it} active={it.href === activeProfileHref} onNavigate={close} className={styles.sheetLink} iconClass={styles.sheetIcon} />
                ))}
              </>
            )}

            {authenticated ? (
              <form action="/api/auth/logout" method="post" className={styles.formReset} onSubmit={submitLogout}>
                <button type="submit" className={styles.ghostPill}>
                  <Icon name="logout" size={17} className={styles.flip} />
                  <span>{t('nav.signOut')}</span>
                </button>
              </form>
            ) : (
              <Link href="/login" className={styles.sheetPrimaryBtn} onClick={close}>
                {t('nav.login') || 'Sign in'}
              </Link>
            )}
          </div>
        </div>
      </header>
      <div className={styles.scrim} data-open={open || undefined} onClick={close} aria-hidden="true" />
    </>
  );
}
