'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import { submitLogout } from '@/lib/auth/client';
import { PROFILE_EVENT, reloadProfileUpdate } from '@/lib/profile-update';
import { Icon } from './Icons';
import RoleBadge, { roleText } from '../../../Dashboard/components/shared/RoleBadge/RoleBadge';
import styles from './Navbar.module.css';

export const PROFILE_ITEMS = [
  { id: 'dashboard', href: '/dashboard?section=home', labelKey: 'nav.dashboard', icon: 'dashboard' },
  { id: 'orders', href: '/dashboard?section=orders', labelKey: 'ord.title', fallback: 'Orders', icon: 'package' },
  { id: 'wallet', href: '/dashboard?section=wallet', labelKey: 'wallet.title', fallback: 'Wallet', icon: 'money' },
  { id: 'profile', href: '/dashboard?section=profile', labelKey: 'nav.myProfile', icon: 'user' },
  { id: 'settings', href: '/dashboard?section=settings', labelKey: 'nav.settings', icon: 'settings' },
];

function resolveItemLabel(t, item) {
  const val = t(item.labelKey);
  if (val && val !== item.labelKey) return val;
  return item.fallback || item.id;
}

function initialsFor(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'BK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function onPanelKeyDown(e) {
  const items = [...e.currentTarget.querySelectorAll('[role="menuitem"]')];
  if (!items.length) return;
  const i = items.indexOf(document.activeElement);
  let next = null;
  if (e.key === 'ArrowDown') next = items[(i + 1) % items.length];
  else if (e.key === 'ArrowUp') next = items[(i - 1 + items.length) % items.length];
  else if (e.key === 'Home') next = items[0];
  else if (e.key === 'End') next = items[items.length - 1];
  if (next) {
    e.preventDefault();
    next.focus();
  }
}

const NOTIF_KIND = {
  chat: { icon: 'chat', color: '#164978' },
  order: { icon: 'package', color: '#6E9DB0' },
  shipping: { icon: 'truck', color: '#904D00' },
  money: { icon: 'money', color: '#5E7F99' },
  auction: { icon: 'auctions', color: '#164978' },
  support: { icon: 'headset', color: '#6E9DB0' },
  alert: { icon: 'alert', color: '#BA1A1A' },
  done: { icon: 'check', color: '#006C4A' },
};

function notifKind(notification) {
  const value = String(notification?.type ?? '').toUpperCase();
  const resourceType = String(notification?.resourceType ?? '').toLowerCase();
  const isSupResource = ['supportticket', 'supportreport'].includes(resourceType);
  if (value.includes('CHAT')) return 'chat';
  if (value.startsWith('INTEREST_REQUEST')) return 'support';
  if (notification?.support || value.includes('SUPPORT') || isSupResource) return 'support';
  if (value.includes('AUCTION')) return 'auction';
  if (value.includes('SHIPPING') || value.includes('DELIVERY')) return 'shipping';
  if (/PAYMENT|ESCROW|DEPOSIT|REFUND|FEE|TRANSFER|CREDIT|PURCHASE/.test(value)) return 'money';
  if (/COMPLETED|APPROVED|RELEASED|CONFIRMED/.test(value)) return 'done';
  if (/DISPUTE|REJECTED|CANCELLED|EXPIRED|FAILED|FORFEIT/.test(value)) return 'alert';
  return 'order';
}

export function NotificationsBody(props) {
  const { items = [], onSelect, onMarkAll, markAllPending = false, unreadCount = 0 } = props;
  const { t } = usePreferences();

  return (
    <div className={styles.notificationsBody}>
      <div className={styles.notificationsHeader}>
        <div>
          <div className={styles.notificationsTitle}>
            <b>{t('ntf.title')}</b>
            <span className={styles.unreadCount} aria-label={`${unreadCount} ${t('ntf.unread')}`}>
              {unreadCount}
            </span>
          </div>
          <p>{t('ntf.subtitle')}</p>
        </div>
        {unreadCount > 0 && onMarkAll && (
          <button type="button" role="menuitem" className={styles.markAllRead} disabled={markAllPending} onClick={onMarkAll}>
            {t('ntf.markAll')}
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyIcon}>
            <Icon name="bell" size={20} />
          </span>
          <b>{t('nav.notificationsEmpty')}</b>
          <p>{t('nav.notificationsEmptyText')}</p>
        </div>
      ) : (
        <div className={styles.notifScroll}>
          <ul className={styles.notifList}>
            {items.map((n) => {
              const kindKey = notifKind(n);
              const kind = NOTIF_KIND[kindKey] ?? NOTIF_KIND.order;
              const srcLabel = t(`ntf.src.${kindKey}`);
              const inner = (
                <>
                  <span className={styles.notifIcon} style={{ backgroundColor: kind.color }}>
                    <Icon name={kind.icon} size={18} />
                  </span>
                  <span className={styles.notifBody}>
                    <span className={styles.notifTitleRow}>
                      <span className={styles.notifSrc}>{srcLabel}</span>
                      <b>{n.title || srcLabel}</b>
                      {n.time && <time>{n.time}</time>}
                    </span>
                    {n.text && <span className={styles.notifText}>{n.text}</span>}
                  </span>
                  {n.unread && <span className={styles.notificationDot} aria-label={t('ntf.newBadge')} />}
                </>
              );
              const handleSupport = () => {
                onSelect?.(n);
                window.dispatchEvent(new CustomEvent('bikia:open-support-chat'));
              };
              return (
                <li key={n.id} data-unread={n.unread || undefined}>
                  {n.support ? (
                    <button type="button" role="menuitem" className={styles.notifItem} onClick={handleSupport}>
                      {inner}
                    </button>
                  ) : n.href ? (
                    <Link href={n.href} role="menuitem" className={styles.notifItem} onClick={() => onSelect?.(n)}>
                      {inner}
                    </Link>
                  ) : (
                    <button type="button" role="menuitem" className={styles.notifItem} onClick={() => onSelect?.(n)}>
                      {inner}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <Link href="/dashboard?section=notifications" role="menuitem" className={styles.viewAllNotifications}>
        <span>{t('ntf.viewAll')}</span>
        <Icon name="chevron" size={15} />
      </Link>
    </div>
  );
}

export function NotificationsMenu(props) {
  const { open, onToggle, items = [], onSelect, onMarkAll, markAllPending = false, unreadCount = 0 } = props;
  const { t } = usePreferences();
  const wrap = useRef(null);
  const label = unreadCount ? `${t('nav.notifications')}: ${unreadCount} ${t('ntf.unread')}` : t('nav.notifications');
  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div className={styles.menuWrap} data-dropdown ref={wrap}>
      <button type="button" id="notifications-menu-trigger" className={styles.iconBtn} aria-haspopup="menu" aria-expanded={open} aria-controls="notifications-menu" aria-label={label} data-open={open || undefined} onClick={() => onToggle(open ? null : 'notifications-menu')}>
        <Icon name="bell" size={18} />
        {unreadCount > 0 && (
          <span className={styles.numBadge} aria-hidden="true">
            {badgeText}
          </span>
        )}
      </button>
      <div id="notifications-menu" role="menu" aria-labelledby="notifications-menu-trigger" className={`${styles.panel} ${styles.panelWide}`} data-open={open || undefined} onKeyDown={onPanelKeyDown}>
        <NotificationsBody items={items} onSelect={onSelect} onMarkAll={onMarkAll} markAllPending={markAllPending} unreadCount={unreadCount} />
      </div>
    </div>
  );
}

export function ProfileRow({ item, active, onNavigate, className = styles.menuItem, iconClass }) {
  const { t } = usePreferences();
  const label = resolveItemLabel(t, item);
  const icon = iconClass ? (
    <span className={iconClass}>
      <Icon name={item.icon} size={18} />
    </span>
  ) : (
    <Icon name={item.icon} size={18} />
  );
  return (
    <Link href={item.href} role="menuitem" className={className} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
      {icon}
      <span>{label}</span>
    </Link>
  );
}

export function ProfileMenu(props) {
  const { open, onToggle, activeHref, onNavigate, userName = '', companyName = '', role = '', avatarUrl = '' } = props;
  const { t } = usePreferences();
  const [profile, setProfile] = useState({});
  const wrap = useRef(null);

  useEffect(() => {
    const sync = (event) => setProfile(event?.detail ?? reloadProfileUpdate());
    const syncStorage = () => setProfile(reloadProfileUpdate());
    setProfile(reloadProfileUpdate());
    window.addEventListener(PROFILE_EVENT, sync);
    window.addEventListener('bikia-auth-change', syncStorage);
    window.addEventListener('storage', syncStorage);
    return () => {
      window.removeEventListener(PROFILE_EVENT, sync);
      window.removeEventListener('bikia-auth-change', syncStorage);
      window.removeEventListener('storage', syncStorage);
    };
  }, []);

  const avatar = avatarUrl || profile.avatar || '';
  const name = profile.name || userName;
  const displayOrg = companyName || name || t('nav.profile');
  const effectiveRole = role || profile.role || '';
  const roleLabelText = effectiveRole ? roleText(t, effectiveRole, profile.role ?? '') : '';
  const triggerLabel = roleLabelText ? `${displayOrg} · ${roleLabelText}` : displayOrg;
  const initials = initialsFor(displayOrg);

  return (
    <div className={styles.menuWrap} data-dropdown ref={wrap}>
      <button type="button" id="profile-menu-trigger" className={styles.profilePill} aria-haspopup="menu" aria-expanded={open} aria-controls="profile-menu" aria-label={triggerLabel} data-open={open || undefined} onClick={() => onToggle(open ? null : 'profile-menu')}>
        <span className={styles.profileBadge}>
          {avatar ? <img className={styles.triggerAvatar} src={avatar} alt="" /> : initials}
        </span>
        <span className={styles.profileName}>{displayOrg}</span>
        <Icon name="chevron" size={15} className={styles.profileChevron} />
      </button>
      <div id="profile-menu" role="menu" aria-labelledby="profile-menu-trigger" className={`${styles.panel} ${styles.panelNarrow}`} data-open={open || undefined} onKeyDown={onPanelKeyDown}>
        <div className={styles.panelHead}>
          <span className={styles.headAvatar}>
            {avatar ? <img className={styles.headAvatarImage} src={avatar} alt="" /> : initials}
          </span>
          <div className={styles.headIdentity}>
            <b className={styles.headName}>{name || displayOrg}</b>
            {companyName && name && companyName !== name && <span className={styles.headOrg}>{companyName}</span>}
            {effectiveRole && (
              <span className={styles.headRole}>
                <RoleBadge t={t} role={effectiveRole} fallback={profile.role ?? ''} />
              </span>
            )}
          </div>
        </div>
        <div className={styles.menuList}>
          {PROFILE_ITEMS.map((item) => (
            <ProfileRow key={item.id} item={item} active={item.href === activeHref} onNavigate={onNavigate} />
          ))}
        </div>
        <div className={styles.divider} />
        <form action="/api/auth/logout" method="post" className={styles.formReset} onSubmit={submitLogout}>
          <button type="submit" role="menuitem" className={`${styles.menuItem} ${styles.menuDanger}`}>
            <Icon name="logout" size={17} className={styles.flip} />
            <span>{t('nav.signOut')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
