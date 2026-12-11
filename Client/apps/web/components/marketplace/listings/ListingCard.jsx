'use client';

import Link from 'next/link';
import { CONDITIONS } from '@bikia/catalog/listings';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import FavoriteButton from '@/components/marketplace/shared/FavoriteButton';
import FlairButton from '@bikia/ui/FlairButton';
import { logAction } from '@/lib/log';
import styles from './listings.module.css';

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

export default function ListingCard({ listing, labels, footer }) {
  const { t, lang } = usePreferences();
  const isAr = lang === 'ar';
  const typeKey = String(listing.type ?? '').toLowerCase() === 'dynamic' ? 'dynamic' : 'fixed';
  const isDynamic = typeKey === 'dynamic';
  const condition = conditionLabel(t, listing.condition);
  const minOrder = isDynamic && listing.minimumOrderQuantity != null
    ? `${t('listings.card.minOrder')} ${listing.minimumOrderQuantity} ${listing.unit ?? ''}`.trim()
    : '';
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

          <FavoriteButton item={listing} />
          <span className={styles.cardStatus}>{t('listings.status.published')}</span>
        </div>

        <div className={styles.cardBody}>
          <header className={styles.cardHeader}>
            <div className={styles.sellerRow}>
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

        {footer ?? (
          <footer className={styles.cardFooter}>
            <span className={styles.cardFootMeta}>
              {condition}
              {minOrder && <span className={styles.cardFootSub}>{minOrder}</span>}
            </span>
            {listing.href && (
              <FlairButton href={listing.href} className={styles.ctaBtn} onClick={() => logAction('listings.viewDetails', { id: String(listing.id), title: listing.title })}>
                {t('listings.viewDetails')}
              </FlairButton>
            )}
          </footer>
        )}
      </article>
    </li>
  );
}
