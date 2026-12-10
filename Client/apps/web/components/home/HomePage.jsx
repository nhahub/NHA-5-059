import { Suspense } from 'react';
import Link from 'next/link';
import { getLang, getT } from '@/lib/i18n/server';
import {
  AuctionsSection,
  FeaturedSection,
  MaterialsSection,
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
  const [t, lang] = await Promise.all([getT(), getLang()]);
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
                <Link href="/auctions" className={styles.secondaryBtn}>
                  {isAr ? 'المزادات الحية' : 'Explore Live Auctions'}
                </Link>
              </div>
            </div>

            <aside className={styles.exchangeCard} aria-label={isAr ? 'ملخص منصة التداول' : 'BIKIA Exchange Overview'}>
              <div className={styles.exHead}>
                <span className={styles.exBadge}>
                  <span className={styles.exLiveDot} aria-hidden="true" />
                  {isAr ? 'بورصة الفوائض الصناعية' : 'BIKIA EXCHANGE · LIVE'}
                </span>
                <span className={styles.exCode}>EG-IND</span>
              </div>

              <div className={styles.exRateBox}>
                <span className={styles.exRateLabel}>{isAr ? 'وحدة التسوية المحمية' : 'Protected Settlement Unit'}</span>
                <strong className={styles.exRateVal}>1 EGP = 1.00 SPX</strong>
              </div>

              <dl className={styles.exMetrics}>
                <div>
                  <dt>{isAr ? 'حماية الضمان المالي' : 'Escrow Protection'}</dt>
                  <dd className={styles.exOk}>{isAr ? 'مفعل · فحص قبل التحرير' : 'Active · Inspection-gated'}</dd>
                </div>
                <div>
                  <dt>{isAr ? 'نماذج التداول' : 'Lot Models'}</dt>
                  <dd>{isAr ? 'ثابت · تجزئة MOQ · مزادات' : 'Fixed · Dynamic MOQ · Auction'}</dd>
                </div>
                <div>
                  <dt>{isAr ? 'القطاعات المعتمدة' : 'Core Materials'}</dt>
                  <dd>{isAr ? 'معادن · بوليمرات · نحاس · ورق' : 'Metals · Polymers · Copper · Kraft'}</dd>
                </div>
              </dl>
            </aside>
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
              <strong className={styles.trustValue}>{isAr ? 'بيع مباشر · تجزئة MOQ · مزادات' : 'Fixed · Dynamic MOQ · Live Auctions'}</strong>
            </div>
          </div>
        </div>
      </section>

      <Suspense fallback={null}><StatsSection /></Suspense>
      <Suspense fallback={null}><MaterialsSection /></Suspense>
      <Suspense fallback={null}><FeaturedSection /></Suspense>
      <Suspense fallback={null}><HowSection /></Suspense>
      <Suspense fallback={null}><BuyerSellerSection /></Suspense>
      <Suspense fallback={null}><WhySection /></Suspense>
      <Suspense fallback={null}><AuctionsSection /></Suspense>
      <Suspense fallback={null}><CtaSection /></Suspense>
    </div>
  );
}
