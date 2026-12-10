import { Suspense } from 'react';
import Link from 'next/link';
import { normalizeListing } from '@bikia/catalog/listings';
import { getLang, getT } from '@/lib/i18n/server';
import { callBackend } from '@/lib/backend/client';
import { getHomeStats } from '@/lib/home/stats';
import {
  AuctionsSection,
  FeaturedSection,
  StatsSection,
} from './HomeLiveSections';
import {
  BuyerSellerSection,
  CtaSection,
  HowSection,
  WhySection,
} from './HomeSections';
import styles from './HomePage.module.css';

export default async function HomePage() {
  const [t, lang, homeStats, listingsRes] = await Promise.all([
    getT(),
    getLang(),
    getHomeStats(),
    callBackend('/listings', { timeout: 5000 }),
  ]);
  const featuredListings = (Array.isArray(listingsRes?.data?.data) ? listingsRes.data.data : [])
    .map(normalizeListing)
    .slice(0, 6);
  const isAr = lang === 'ar';

  return (
    <div className={styles.home}>
      <section className={styles.hero}>
        <picture>
          <source type="image/webp" srcSet="/images/scrap-yard-768.webp 768w, /images/scrap-yard.webp 1376w" sizes="100vw" />
          <img className={styles.photo} src="/images/scrap-yard.jpg" width="1376" height="768" alt={t('home.imageAlt')} fetchPriority="high" decoding="async" />
        </picture>
        <div className={styles.shade} aria-hidden="true" />
        <div className={styles.gridOverlay} aria-hidden="true" />

        <div className={styles.heroShell}>
          <div className={styles.heroSplit}>
            <div className={styles.copy}>
              <span className={styles.eyebrowPill}>
                <span className={styles.eyebrowDot} aria-hidden="true" />
                {t('home.eyebrow')}
              </span>
              <h1 className={styles.title}>
                {t('home.title1')} <span>{t('home.title2')}</span>
              </h1>
              <p className={styles.lead}>{t('home.lead')}</p>
              <div className={styles.actions}>
                <Link href="/listings" className={styles.primaryBtn}>
                  <span>{isAr ? 'تصفح السوق الصناعي' : 'Browse Marketplace'}</span>
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </Link>
                <Link href="/auctions" className={styles.secondaryBtn} data-brand-control="">
                  {isAr ? 'المزادات الحية' : 'Explore Live Auctions'}
                </Link>
              </div>
            </div>

          </div>

          <div className={styles.trustStrip}>
            <div className={styles.trustItem}>
              <span className={styles.trustLabel}>{isAr ? 'شركات موثقة' : 'Enterprise Verification'}</span>
              <strong className={styles.trustValue}>{isAr ? 'سجل تجاري وضريبي معتمد' : 'KYB Verified Industrial Entities'}</strong>
            </div>
            <div className={styles.trustItem}>
              <span className={styles.trustLabel}>{isAr ? 'تسوية مالية محمية' : 'Protected Settlement'}</span>
              <strong className={styles.trustValue}>1 EGP = 1 SPX Escrow</strong>
            </div>
            <div className={styles.trustItem}>
              <span className={styles.trustLabel}>{isAr ? 'نماذج تداول مرنة' : 'Flexible Lot Models'}</span>
              <strong className={styles.trustValue}>{isAr ? 'بيع مباشر · تسعير مرن · مزادات' : 'Fixed · Dynamic Pricing · Live Auctions'}</strong>
            </div>
          </div>
        </div>
      </section>

      <Suspense fallback={null}><StatsSection initialStats={homeStats} /></Suspense>
      <Suspense fallback={null}><FeaturedSection initialListings={featuredListings} /></Suspense>
      <Suspense fallback={null}><HowSection /></Suspense>
      <Suspense fallback={null}><BuyerSellerSection /></Suspense>
      <Suspense fallback={null}><WhySection /></Suspense>
      <Suspense fallback={null}><AuctionsSection /></Suspense>
      <Suspense fallback={null}><CtaSection /></Suspense>
    </div>
  );
}
