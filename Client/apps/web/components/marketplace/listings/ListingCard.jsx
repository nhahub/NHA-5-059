'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CONDITIONS } from '@bikia/catalog/listings';
import { FAVORITES_EVENT, readFavorites, writeFavorites } from '@/lib/listings/favorites';
import { useLoginGate } from '@/components/auth/LoginGate';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import { logAction } from '@/lib/log';
import styles from './listings.module.css';

function FavoriteButton({ listing, label, removeLabel }) {
  const gate = useLoginGate();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(readFavorites().some((item) => String(item.id) === String(listing.id)));
    sync();
    window.addEventListener(FAVORITES_EVENT, sync);
    window.addEventListener('bikia-auth-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(FAVORITES_EVENT, sync);
      window.removeEventListener('bikia-auth-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, [listing.id]);

  const toggle = () => {
    if (gate && !gate.requireLogin('favorite')) return;
    const favorites = readFavorites();
    const exists = favorites.some((item) => String(item.id) === String(listing.id));
    const next = exists
      ? favorites.filter((item) => String(item.id) !== String(listing.id))
      : [...favorites, listing];
    writeFavorites(next);
    logAction(exists ? 'listings.favoriteRemove' : 'listings.favoriteAdd', {
      id: String(listing.id),
      title: listing.title,
    });
  };

  return (
    <button type="button" className={styles.favoriteButton} aria-label={saved ? removeLabel : label} aria-pressed={saved} onClick={toggle}>
      <svg viewBox="0 0 24 24" width="16" height="16" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
      </svg>
    </button>
  );
}

function titleCase(str) {
  return String(str ?? '')
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

const conditionLabel = (t, condition) => {
  const raw = String(condition ?? '').trim();
  const lower = raw.toLowerCase();
  if (CONDITIONS.includes(lower)) {
    const tr = t(`listings.cond.${lower}`);
    if (tr && tr !== `listings.cond.${lower}`) return tr;
  }
  return titleCase(raw);
};

export default function ListingCard({ listing, labels }) {
  const { t, lang } = usePreferences();
  const isAr = lang === 'ar';
  const typeKey = String(listing.type ?? '').toLowerCase() === 'dynamic' ? 'dynamic' : 'fixed';
  const isDynamic = typeKey === 'dynamic';
  const companyName = listing.company?.name ?? '';
  const verified = listing.company?.verificationStatus === 'VERIFIED';
  const condition = conditionLabel(t, listing.condition);
  const moq = isDynamic && listing.minimumOrderQuantity != null
    ? `${t('listings.card.moq')} ${listing.minimumOrderQuantity} ${listing.unit ?? ''}`.trim()
    : '';
  const footMeta = [condition, moq].filter(Boolean).join(' · ');
  const qty = listing.quantity ?? listing.availableQuantity ?? 0;
  const fixedSaleLabel = isAr ? 'سعر ثابت' : 'Fixed Price';
  const typeBadge = isDynamic ? 'DYNAMIC' : 'FIXED';
  const priceHeading = isDynamic
    ? listing.unit
      ? `${isAr ? 'السعر لكل' : 'Price per'} ${listing.unit}`
      : t('listings.card.unitPrice')
    : t('listings.card.totalPrice');
  const qtyHeading = isDynamic ? t('listings.card.available') : isAr ? 'الكمية كاملة' : 'Whole lot';

  return (
    <li className={styles.card}>
      <article className={styles.cardContent}>
        {listing.href && (
          <Link href={listing.href} className={styles.cardHit} aria-label={listing.title} onClick={() => logAction('listings.viewDetails', { id: String(listing.id), title: listing.title })} />
        )}

        <div className={styles.cardImage}>
          {listing.images?.[0] ? (
            <img src={listing.images[0]} alt={listing.title} loading="lazy" />
          ) : (
            <div className={styles.cardImagePlaceholder}>
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 8.5 12 3 3 8.5v7L12 21l9-5.5v-7Z" />
                <path d="M3.3 8.7 12 13.5l8.7-4.8" />
                <path d="M12 13.5V21" />
              </svg>
              <span>{listing.category || labels.noImage}</span>
            </div>
          )}

          <div className={styles.cardBadges}>
            <span className={styles.cardSaleBadge}>{fixedSaleLabel}</span>
            <span className={`${styles.cardTypeBadge} ${isDynamic ? styles.cardTypeDynamic : styles.cardTypeFixed}`}>
              {typeBadge}
            </span>
          </div>

          <FavoriteButton listing={listing} label={labels.favorite} removeLabel={labels.removeFavorite} />
          <span className={styles.cardStatus}>
            <span className={styles.statusDot} aria-hidden="true" />
            {t('listings.status.published')}
          </span>
        </div>

        <div className={styles.cardBody}>
          <header className={styles.cardHeader}>
            <div className={styles.sellerRow}>
              <span className={styles.sellerName}>
                {verified && (
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                )}
                <span className={styles.sellerNameText} dir="auto">
                  {companyName || (isAr ? 'مورد معتمد' : 'Industrial Supplier')}
                </span>
              </span>
              {listing.location && (
                <span className={styles.sellerLoc} dir="auto">
                  {listing.location}
                </span>
              )}
            </div>
            <h3 className={styles.cardTitle} dir="auto">
              {listing.title}
            </h3>
          </header>

          <div className={styles.cardStats}>
            <div className={styles.stat}>
              <span className={styles.statLabel}>{priceHeading}</span>
              <span className={styles.statPrice}>
                {listing.price} <small>{labels.currency || 'SPX'}</small>
              </span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statLabel}>{qtyHeading}</span>
              <span className={styles.statQty}>
                {qty} {listing.unit ?? ''}
              </span>
            </div>
          </div>
        </div>

        <footer className={styles.cardFooter}>
          <span className={styles.cardFootMeta}>{footMeta || condition}</span>
          {listing.href && (
            <Link href={listing.href} className={styles.ctaBtn} onClick={() => logAction('listings.viewDetails', { id: String(listing.id), title: listing.title })}>
              <span>{t('listings.cta.request')}</span>
              <svg className={styles.ctaArrow} viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          )}
        </footer>
      </article>
    </li>
  );
}
