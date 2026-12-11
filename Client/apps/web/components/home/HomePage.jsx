import { Suspense } from 'react';
import { normalizeListing } from '@bikia/catalog/listings';
import { callBackend } from '@/lib/backend/client';
import { getHomeStats } from '@/lib/home/stats';
import CreativeIntro from './CreativeIntro';
import CreativeHero from './CreativeHero';
import CreativeAboutSection from './CreativeAboutSection';
import CreativeMaterialsSection from './CreativeMaterialsSection';
import HomeMotion from './HomeMotion';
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
import ScrollIndicator from './ScrollIndicator';
import styles from './HomePage.module.css';

export default async function HomePage() {
  const [homeStats, listingsRes] = await Promise.all([
    getHomeStats(),
    callBackend('/listings', { timeout: 5000 }),
  ]);
  const featuredListings = (Array.isArray(listingsRes?.data?.data) ? listingsRes.data.data : [])
    .map(normalizeListing)
    .slice(0, 6);

  return (
    <div className={styles.home}>
      <CreativeIntro />
      <CreativeHero />
      <CreativeAboutSection />

      <HomeMotion>
        <Suspense fallback={null}><StatsSection initialStats={homeStats} /></Suspense>
        <CreativeMaterialsSection />
        <Suspense fallback={null}><FeaturedSection initialListings={featuredListings} /></Suspense>
        <Suspense fallback={null}><HowSection /></Suspense>
        <Suspense fallback={null}><BuyerSellerSection /></Suspense>
        <Suspense fallback={null}><WhySection /></Suspense>
        <Suspense fallback={null}><AuctionsSection /></Suspense>
        <Suspense fallback={null}><CtaSection /></Suspense>
      </HomeMotion>

      <ScrollIndicator />
    </div>
  );
}
