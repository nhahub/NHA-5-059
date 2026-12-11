'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CATEGORIES } from '@bikia/catalog/listings';
import { backendBase } from '@/lib/backend/client';
import { listingCategoryName } from '@/lib/listings/categories';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import FlairButton from '@bikia/ui/FlairButton';
import HomeIcon from './HomeIcons';
import Reveal from './Reveal';
import styles from './HomeSections.module.css';

const MATERIALS = [
  { id: 'metal', name: 'Metals', image: '/images/home/metal.png' },
  { id: 'plastic', name: 'Plastic', image: '/images/home/plastic.webp' },
  { id: 'paper', name: 'Paper & Cardboard', image: '/images/home/paper.png' },
  { id: 'wood', name: 'Wood', image: '/images/home/wood.jpg' },
  { id: 'leather', name: 'Leather', image: '/images/home/leather.jpg' },
  { id: 'glass', name: 'Glass', image: '/images/home/glass.jpg' },
];

export default function CreativeMaterialsSection() {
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
    <section className={`${styles.section} ${styles.alt}`} aria-labelledby="mat-title" data-guide-stop="materials" data-gsap-section="">
      <div className={styles.container}>
        <Reveal className={styles.head}>
          <p className={styles.eyebrow}>{t('h.mat.eyebrow')}</p>
          <h2 id="mat-title" className={styles.title}>{t('h.mat.title')}</h2>
          <p className={styles.sub}>{t('h.mat.sub')}</p>
        </Reveal>
        <ul className={styles.matGrid}>
          {MATERIALS.map((m, i) => (
            <Reveal as="li" key={m.id} delay={(i % 3) * 60} className={styles.matItem} data-gsap-item="">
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
