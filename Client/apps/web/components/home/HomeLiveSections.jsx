'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { auctionState } from '@bikia/catalog/auctions';
import { CATEGORIES, normalizeListing } from '@bikia/catalog/listings';
import { backendBase } from '@/lib/backend/client';
import { listingCategoryName } from '@/lib/listings/categories';
import { getHomeStats } from '@/lib/home/stats';
import { listPublicAuctions } from '@/lib/auctions/public';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import CountUp from './CountUp';
import HomeIcon from './HomeIcons';
import StatChart from './StatChart';
import Reveal from './Reveal';
import FlairButton from '@bikia/ui/FlairButton';
import styles from './HomeSections.module.css';

const MATERIALS = [
  { id: 'metal', name: 'Metals', image: '/images/home/metal.png' },
  { id: 'plastic', name: 'Plastic', image: '/images/home/plastic.webp' },
  { id: 'paper', name: 'Paper & Cardboard', image: '/images/home/paper.png' },
  { id: 'wood', name: 'Wood', image: '/images/home/wood.jpg' },
  { id: 'leather', name: 'Leather', image: '/images/home/leather.jpg' },
  { id: 'glass', name: 'Glass', image: '/images/home/glass.jpg' },
];

function Head({ eyebrow, title, sub, id, children }) {
  return (
    <Reveal className={styles.head}>
      <p className={styles.eyebrow}>{eyebrow}</p>
      <h2 id={id} className={styles.title}>
        {title}
      </h2>
      {sub && <p className={styles.sub}>{sub}</p>}
      {children}
    </Reveal>
  );
}

export function StatsSection({ initialStats }) {
  const { t } = usePreferences();
  const [stats, setStats] = useState(initialStats ?? null);

  useEffect(() => {
    let live = true;
    getHomeStats()
      .then((items) => {
        if (live) setStats(items);
      })
      .catch(() => {
        if (live) setStats([]);
      });
    return () => {
      live = false;
    };
  }, []);

  if (stats === null) return null;
  return (
    <section className={styles.section} aria-labelledby="stats-title" data-guide-stop="stats" data-gsap-section="">
      <div className={styles.container}>
        <Head id="stats-title" eyebrow={t('h.stats.eyebrow')} title={t('h.stats.title')} />
        {stats.length ? (
          <ul className={styles.statGrid}>
            {stats.map((s, i) => (
              <Reveal as="li" key={s.id} delay={i * 60} className={styles.statCard} data-gsap-item="">
                <span className={styles.statIcon}>
                  <HomeIcon name={s.icon} size={20} />
                </span>
                <CountUp value={s.value} unit={s.unit ? t(`h.stats.unit.${s.unit}`) : undefined} />
                <span className={styles.statLabel}>{t(`h.stats.${s.id}`)}</span>
                <StatChart series={s.series} t={t} />
              </Reveal>
            ))}
          </ul>
        ) : (
          <Reveal className={styles.emptyCard} data-gsap-item="">
            <span className={styles.emptyOrb}>
              <HomeIcon name="recycle" size={28} />
            </span>
            <h3>{t('h.stats.emptyTitle')}</h3>
            <p>{t('h.stats.emptyText')}</p>
          </Reveal>
        )}
      </div>
    </section>
  );
}

export function MaterialsSection() {
  const { t } = usePreferences();
  const [categories, setCategories] = useState(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const base = backendBase();
        const response = base ? await fetch(`${base}/listings/filters`, { cache: 'no-store' }) : null;
        const remote = response?.ok ? await response.json().catch(() => ({})) : {};
        const data = remote?.data ?? remote ?? {};
        const merged = [...(Array.isArray(data.categories) ? data.categories : [])];
        for (const id of CATEGORIES) {
          const nm = listingCategoryName(id);
          const exists = merged.some(
            (c) => c.id === id || String(c.name ?? '').trim().toLowerCase() === nm.toLowerCase(),
          );
          if (!exists) merged.push({ id, name: nm });
        }
        if (live) setCategories(merged);
      } catch {
        if (live) setCategories([]);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  if (categories === null) return null;

  const hrefFor = (name) => {
    const match = categories.find((c) => !c.parentCategoryId && c.name?.toLowerCase() === name.toLowerCase());
    return match ? `/listings?category=${encodeURIComponent(match.id)}` : '/listings';
  };
  return (
    <section className={`${styles.section} ${styles.alt}`} aria-labelledby="mat-title">
      <div className={styles.container}>
        <Head id="mat-title" eyebrow={t('h.mat.eyebrow')} title={t('h.mat.title')} sub={t('h.mat.sub')} />
        <ul className={styles.matGrid}>
          {MATERIALS.map((m, i) => (
            <Reveal as="li" key={m.id} delay={(i % 3) * 60} className={styles.matItem}>
              <Link href={hrefFor(m.name)} className={styles.matCard}>
                <img className={styles.matImg} src={m.image} width="800" height="600" alt="" loading="lazy" decoding="async" />
                <span className={styles.matShade} aria-hidden="true" />
                <span className={styles.matBody}>
                  <span className={styles.matTitle}>{t(`h.mat.${m.id}.title`)}</span>
                  <span className={styles.matText}>{t(`h.mat.${m.id}.text`)}</span>
                </span>
                <span className={styles.matGo} aria-hidden="true">
                  <HomeIcon name="arrow" size={18} className={styles.flip} />
                </span>
              </Link>
            </Reveal>
          ))}
        </ul>
        <div className={styles.matMore}>
          <FlairButton href="/listings" className={styles.btnSolid}>
            {t('h.mat.all')}
            <HomeIcon name="arrow" size={16} className={styles.flip} />
          </FlairButton>
        </div>
      </div>
    </section>
  );
}

export function FeaturedSection({ initialListings }) {
  const { t, lang } = usePreferences();
  const isAr = lang === 'ar';
  const [listings, setListings] = useState(initialListings ?? null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const base = backendBase();
        const response = base ? await fetch(`${base}/listings`, { cache: 'no-store' }) : null;
        const body = response?.ok ? await response.json().catch(() => ({})) : {};
        const items = (Array.isArray(body?.data) ? body.data : []).map(normalizeListing).slice(0, 6);
        if (live) setListings(items);
      } catch {
        if (live) setListings([]);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  if (listings === null) return null;
  return (
    <section className={styles.section} aria-labelledby="feat-title" data-guide-stop="featured" data-gsap-section="">
      <div className={styles.container}>
        <Head id="feat-title" eyebrow={t('h.feat.eyebrow')} title={t('h.feat.title')} sub={t('h.feat.sub')} />
        {listings.length > 0 ? (
          <>
            <ul className={styles.listGrid}>
              {listings.map((l, i) => {
                const cover = l.images?.[0] || l.image;
                const catKey = `listings.cat.${l.category}`;
                const catLabel = l.category ? (t(catKey) !== catKey ? t(catKey) : l.category) : '';
                const isDynamic = String(l.type ?? '').toLowerCase() === 'dynamic';
                const priceText = l.price ? `${l.price} SPX` : '';
                const qtyText = `${l.quantity ?? l.availableQuantity ?? 0} ${l.unit ?? ''}`.trim();
                return (
                  <Reveal as="li" key={l.id} delay={(i % 3) * 60} className={styles.listItem} data-gsap-item="">
                    <Link href={l.href} className={styles.listCard}>
                      <span className={styles.listMedia}>
                        {cover ? <img src={cover} alt={l.title || ''} loading="lazy" decoding="async" /> : <HomeIcon name="boxes" size={34} />}
                        <span className={styles.mediaBadges}>
                          <span className={styles.mediaBadgeNeutral}>{isAr ? 'سعر ثابت' : 'Fixed Price'}</span>
                          <span className={isDynamic ? styles.mediaBadgePrimary : styles.mediaBadgeNeutral}>
                            {isDynamic ? 'DYNAMIC' : 'FIXED'}
                          </span>
                        </span>
                      </span>
                      <span className={styles.listBody}>
                        <span className={styles.listTopRow}>
                          {catLabel && <span className={styles.tag}>{catLabel}</span>}
                          {l.location && <span className={styles.locText}>{l.location}</span>}
                        </span>
                        <span className={styles.listTitle} dir="auto">{l.title}</span>
                        <span className={styles.listDataGrid}>
                          <span className={styles.dataCol}>
                            <small>{isDynamic ? t('listings.card.unitPrice') : t('listings.card.totalPrice')}</small>
                            <b className={styles.price}>{priceText}</b>
                          </span>
                          <span className={styles.dataCol}>
                            <small>{t('listings.card.available')}</small>
                            <b className={styles.qtyVal}>{qtyText}</b>
                          </span>
                        </span>
                        <span className={styles.listCta}>
                          <span>{t('h.feat.view')}</span>
                          <HomeIcon name="arrow" size={15} className={styles.flip} />
                        </span>
                      </span>
                    </Link>
                  </Reveal>
                );
              })}
            </ul>
            <Link href="/listings" className={styles.linkAll}>
              {t('h.feat.all')}
              <HomeIcon name="arrow" size={16} className={styles.flip} />
            </Link>
          </>
        ) : (
          <Reveal className={styles.emptyCard} data-gsap-item="">
            <span className={styles.emptyOrb}>
              <HomeIcon name="boxes" size={28} />
            </span>
            <h3>{t('h.feat.emptyTitle')}</h3>
            <p>{t('h.feat.emptyText')}</p>
            <FlairButton href="/listings" className={styles.btnOutline}>
              {t('h.feat.emptyCta')}
              <HomeIcon name="arrow" size={16} className={styles.flip} />
            </FlairButton>
          </Reveal>
        )}
      </div>
    </section>
  );
}

export function AuctionsSection() {
  const { t, lang } = usePreferences();
  const isAr = lang === 'ar';
  const [auctions, setAuctions] = useState(null);

  useEffect(() => {
    let live = true;
    const now = Date.now();
    listPublicAuctions(now)
      .then((items) => {
        if (live) setAuctions(items.slice(0, 6));
      })
      .catch(() => {
        if (live) setAuctions([]);
      });
    return () => {
      live = false;
    };
  }, []);

  if (auctions === null) return null;
  const now = Date.now();

  if (auctions.length > 0) {
    return (
      <section className={`${styles.section} ${styles.alt}`} aria-labelledby="auc-title" data-guide-stop="auctions" data-gsap-section="">
        <div className={styles.container}>
          <Head id="auc-title" eyebrow={t('h.auc.eyebrow')} title={t('h.auc.title')} />
          <ul className={styles.listGrid}>
            {auctions.map((auction, i) => {
              const state = auctionState(auction, now);
              const cover = auction.image || auction.images?.[0];
              const price = `${Number(auction.currentBid ?? 0).toLocaleString(isAr ? 'ar-EG' : 'en-US')} SPX`;
              return (
                <Reveal as="li" key={auction.id} delay={(i % 3) * 60} className={styles.listItem} data-gsap-item="">
                  <Link href={`/auctions/${auction.id}`} className={styles.listCard}>
                    <span className={styles.listMedia}>
                      {cover ? <img src={cover} alt={auction.title || ''} loading="lazy" decoding="async" /> : <HomeIcon name="gavel" size={34} />}
                      <span className={styles.mediaBadges}>
                        <span className={styles.mediaBadgeSecondary}>{t(`auc.state.${state}`)}</span>
                        <span className={styles.mediaBadgeNeutral}>FIXED</span>
                      </span>
                    </span>
                    <span className={styles.listBody}>
                      <span className={styles.listTopRow}>
                        {auction.category && <span className={styles.tag}>{auction.category}</span>}
                        {auction.location && <span className={styles.locText}>{auction.location}</span>}
                      </span>
                      <span className={styles.listTitle} dir="auto">{auction.title}</span>
                      <span className={styles.listDataGrid}>
                        <span className={styles.dataCol}>
                          <small>{t('auc.currentBid')}</small>
                          <b className={styles.price}>{price}</b>
                        </span>
                        <span className={styles.dataCol}>
                          <small>{isAr ? 'الكمية كاملة' : 'Whole lot'}</small>
                          <b className={styles.qtyVal}>{auction.quantity} {auction.unit}</b>
                        </span>
                      </span>
                      <span className={styles.listCta}>
                        <span>{t('auc.viewDetails')}</span>
                        <HomeIcon name="arrow" size={15} className={styles.flip} />
                      </span>
                    </span>
                  </Link>
                </Reveal>
              );
            })}
          </ul>
          <Link href="/auctions" className={styles.linkAll}>
            {t('h.auc.cta')}
            <HomeIcon name="arrow" size={16} className={styles.flip} />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className={`${styles.section} ${styles.alt}`} aria-labelledby="auc-title" data-guide-stop="auctions" data-gsap-section="">
      <div className={`${styles.container} ${styles.aucWrap}`}>
        <Reveal className={styles.aucText} data-gsap-item="">
          <span className={styles.badge}>
            <HomeIcon name="gavel" size={15} />
            {t('h.auc.badge')}
          </span>
          <p className={styles.eyebrow}>{t('h.auc.eyebrow')}</p>
          <h2 id="auc-title" className={styles.title}>
            {t('h.auc.title')}
          </h2>
          <p className={styles.sub}>{t('h.auc.text')}</p>
          <FlairButton href="/auctions" className={styles.btnSolid}>
            {t('h.auc.cta')}
            <HomeIcon name="arrow" size={16} className={styles.flip} />
          </FlairButton>
        </Reveal>
        <Reveal delay={80} className={styles.aucMedia} data-gsap-item="">
          <img src="/images/home/auction-team.png" width="1672" height="941" alt={isAr ? 'فريق صناعي يستعد لمزادات الدفعات الكبيرة في بيكيا' : 'Industrial team preparing bulk lots for BIKIA live auctions'} loading="lazy" decoding="async" />
        </Reveal>
      </div>
    </section>
  );
}
