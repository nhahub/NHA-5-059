'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { nextBid } from '@bikia/catalog/auctions';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import styles from './auctions.module.css';

const pad = (v) => String(v).padStart(2, '0');

function compactRemaining(ms, isAr) {
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor(ms / 3600000) % 24;
  const mins = Math.floor(ms / 60000) % 60;
  if (days > 0) return isAr ? `${days}ي ${pad(hours)}س` : `${pad(days)}d ${pad(hours)}h`;
  return isAr ? `${pad(hours)}س ${pad(mins)}د` : `${pad(hours)}h ${pad(mins)}m`;
}

export default function AuctionCard({ auction, state, endsOn }) {
  const { t, lang } = usePreferences();
  const isAr = lang === 'ar';
  const [left, setLeft] = useState(null);

  useEffect(() => {
    const primary = state === 'upcoming' ? auction.startAt : auction.endAt;
    const fallback = state === 'upcoming' ? auction.endAt : auction.startAt;
    const target = Date.parse(primary ?? '') || Date.parse(fallback ?? '');
    if (!Number.isFinite(target)) {
      setLeft(null);
      return undefined;
    }
    const tick = () => setLeft(Math.max(0, target - Date.now()));
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, [auction.startAt, auction.endAt, state]);

  const money = (value) => {
    if (value == null || !Number.isFinite(Number(value))) return '—';
    return Number(value).toLocaleString(isAr ? 'ar-EG' : 'en-US');
  };

  const href = `/auctions/${auction.id}`;
  const listingPublished = !auction.listingStatus || auction.listingStatus === 'PUBLISHED';
  const bidsCount = Number(auction.bids ?? 0) || 0;
  const bidsText = isAr
    ? `${bidsCount} ${bidsCount === 1 ? 'مزايدة' : 'مزايدات'}`
    : `${bidsCount} ${bidsCount === 1 ? 'bid' : 'bids'}`;
  const seller = auction.company?.name || auction.sellerName || auction.category || (isAr ? 'مزاد صناعي' : 'Industrial Lot');
  const verified = auction.company?.verificationStatus === 'VERIFIED';

  const timeChip = state === 'ended'
    ? t('auc.state.ended')
    : left != null
      ? `${state === 'upcoming' ? (isAr ? 'يبدأ' : 'Starts') : (isAr ? 'ينتهي' : 'Ends')} ${compactRemaining(left, isAr)}`
      : endsOn;

  const bidHeading = bidsCount > 0
    ? t('auc.currentBid')
    : isAr ? 'سعر البداية' : 'Starting bid';

  const ctaLabel = state === 'ended'
    ? t('auc.viewDetails')
    : isAr ? 'زايد الآن' : 'Place bid';

  return (
    <article className={styles.card}>
      <Link href={href} className={styles.cardHit} aria-label={`${t('auc.viewDetails')}: ${auction.title}`} />

      <div className={styles.media}>
        {auction.image ? (
          <img src={auction.image} alt={auction.title} loading="lazy" />
        ) : (
          <div className={styles.noImage}>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m14 13-8.5 8.5a2.1 2.1 0 0 1-3-3L11 10" />
              <path d="m16 16 6-6" />
              <path d="m8 8 6-6" />
              <path d="m9 7 8 8" />
              <path d="m21 11-8-8" />
            </svg>
            <span>{auction.category || t('auc.noImage')}</span>
          </div>
        )}

        <div className={styles.topBadges}>
          <span className={`${styles.auctionPill} ${styles[state] || ''}`}>
            {state === 'live' || state === 'ending' ? (
              <span className={styles.livePulse} aria-hidden="true" />
            ) : (
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m14 13-8.5 8.5a2.1 2.1 0 0 1-3-3L11 10" />
                <path d="m9 7 8 8" />
                <path d="m21 11-8-8" />
              </svg>
            )}
            <span>{t(`auc.state.${state}`)}</span>
          </span>
          <span className={styles.fixedPill}>FIXED</span>
        </div>

        {listingPublished && (
          <span className={`${styles.timeBadge} ${state === 'ended' ? styles.timeBadgeEnded : ''}`}>
            {timeChip}
          </span>
        )}
      </div>

      <div className={styles.body}>
        <header className={styles.cardHeader}>
          <div className={styles.sellerRow}>
            <span className={styles.sellerName}>
              {verified && (
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              )}
              <span className={styles.sellerText} dir="auto">{seller}</span>
            </span>
            {auction.location && (
              <span className={styles.sellerLoc} dir="auto">{auction.location}</span>
            )}
          </div>
          <h3 className={styles.cardTitle} dir="auto">{auction.title}</h3>
        </header>

        {!listingPublished && (
          <p className={styles.reviewStatus}>
            {t('auc.details.listingStatus')}: {t(`listings.manage.status.${auction.listingStatus}`)}
          </p>
        )}

        <div className={styles.statsGrid}>
          <div className={styles.statCol}>
            <span className={styles.statLabel}>{bidHeading}</span>
            <span className={styles.statBid}>
              {money(auction.currentBid)} <small>SPX</small>
            </span>
          </div>
          <div className={styles.statCol}>
            <span className={styles.statLabel}>{isAr ? 'الكمية كاملة' : 'Whole lot'}</span>
            <span className={styles.statQty}>
              {auction.quantity} {auction.unit}
            </span>
          </div>
        </div>
      </div>

      <footer className={styles.cardFooter}>
        <span className={styles.footMeta}>
          {bidsText} · {isAr ? 'الحد' : 'Min'} {money(nextBid(auction))} SPX
        </span>
        <Link href={href} className={styles.ctaBtn}>
          <span>{ctaLabel}</span>
          <svg className={styles.ctaArrow} viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      </footer>
    </article>
  );
}
