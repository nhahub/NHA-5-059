'use client';

import { useEffect, useState } from 'react';
import { FAVORITES_EVENT, readFavorites, writeFavorites } from '@/lib/listings/favorites';
import { useLoginGate } from '@/components/auth/LoginGate';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import { logAction } from '@/lib/log';
import FlairButton from '@bikia/ui/FlairButton';
import styles from './FavoriteButton.module.css';

export default function FavoriteButton({ item, kind = 'listing', className = '', ariaLabel, inline = false }) {
  const gate = useLoginGate();
  const { t } = usePreferences();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () =>
      setSaved(readFavorites().some((entry) => String(entry.id) === String(item?.id) && (entry.kind ?? 'listing') === kind));
    sync();
    window.addEventListener(FAVORITES_EVENT, sync);
    window.addEventListener('bikia-auth-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(FAVORITES_EVENT, sync);
      window.removeEventListener('bikia-auth-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, [item?.id, kind]);

  const toggle = () => {
    if (!item?.id) return;
    if (gate && !gate.requireLogin('favorite')) return;
    const favorites = readFavorites();
    const exists = favorites.some((entry) => String(entry.id) === String(item.id) && (entry.kind ?? 'listing') === kind);
    const next = exists
      ? favorites.filter((entry) => !(String(entry.id) === String(item.id) && (entry.kind ?? 'listing') === kind))
      : [...favorites, { ...item, kind }];
    writeFavorites(next);
    logAction(exists ? 'listings.favoriteRemove' : 'listings.favoriteAdd', {
      id: String(item.id),
      kind,
    });
  };

  const label = ariaLabel ?? (saved ? t('listings.removeFavorite') : t('listings.favorite'));

  return (
    <FlairButton
      type="button"
      className={`${styles.favoriteButton} ${inline ? styles.favoriteInline : ''} ${className}`.trim()}
      aria-label={label}
      aria-pressed={saved}
      onClick={toggle}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
      </svg>
    </FlairButton>
  );
}
