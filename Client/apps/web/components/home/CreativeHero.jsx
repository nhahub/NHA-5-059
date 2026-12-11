'use client';

import Link from 'next/link';
import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import styles from './HomePage.module.css';

gsap.registerPlugin(ScrollTrigger);

export default function CreativeHero() {
  const { t, lang } = usePreferences();
  const isAr = lang === 'ar';
  const heroRef = useRef(null);
  const photoRef = useRef(null);
  const dispRef = useRef(null);
  const turbRef = useRef(null);
  const shiverTweenRef = useRef(null);
  const lastMoveShiverRef = useRef(0);

  const line1Words = String(t('home.title1') || '').split(/\s+/).filter(Boolean);
  const line2Words = String(t('home.title2') || '').split(/\s+/).filter(Boolean);

  const triggerShiver = (intensity = 16) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const disp = dispRef.current;
    const turb = turbRef.current;
    if (!disp || !turb) return;
    if (shiverTweenRef.current) shiverTweenRef.current.kill();
    const state = { scale: intensity, freqX: 0.015, freqY: 0.09 };
    shiverTweenRef.current = gsap.to(state, {
      scale: 0,
      freqX: 0.01,
      freqY: 0.06,
      duration: 0.55,
      ease: 'power3.out',
      onUpdate: () => {
        disp.setAttribute('scale', state.scale.toFixed(2));
        turb.setAttribute('baseFrequency', `${state.freqX.toFixed(4)} ${state.freqY.toFixed(4)}`);
      },
    });
  };

  const onTitleMove = () => {
    const now = performance.now();
    if (now - lastMoveShiverRef.current < 220) return;
    lastMoveShiverRef.current = now;
    triggerShiver(14);
  };

  useGSAP(
    () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) return undefined;

      if (photoRef.current && heroRef.current) {
        gsap.to(photoRef.current, {
          yPercent: 8,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      return () => {
        if (shiverTweenRef.current) shiverTweenRef.current.kill();
      };
    },
    { scope: heroRef },
  );

  const onWordEnter = (event) => {
    triggerShiver(18);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      event.currentTarget,
      { y: -3 },
      { y: 0, duration: 0.4, ease: 'power2.out' },
    );
  };

  const highlights = isAr
    ? [
        { title: 'إعلانات بسعر ثابت وكميات مرنة', desc: 'شراء فوري أو تسعير حسب الكمية المطلوبة' },
        { title: 'مزادات حية لدفعات المصانع', desc: 'مزايدة تنافسية شفافة على الكميات الكبيرة' },
        { title: 'معاينة وشحن موثق', desc: 'فحص الخامات وتتبع الطلبات خطوة بخطوة' },
      ]
    : [
        { title: 'Fixed & Dynamic Lots', desc: 'Buy whole lots or request per-unit quotes' },
        { title: 'Live Bulk Auctions', desc: 'Competitive factory bidding on heavy stock' },
        { title: 'Verified Inspections', desc: 'Pre-purchase previews & tracked logistics' },
      ];

  return (
    <section ref={heroRef} className={styles.hero} data-hero="" data-guide-stop="hero">
      <svg className={styles.shiverFilterSvg} width="0" height="0" aria-hidden="true">
        <defs>
          <filter id="bikia-title-shiver" x="-8%" y="-18%" width="116%" height="136%">
            <feTurbulence ref={turbRef} type="fractalNoise" baseFrequency="0.012 0.07" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap ref={dispRef} in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <div className={styles.heroBackdrop} aria-hidden="true">
        <div ref={photoRef} className={styles.heroMediaFrame}>
          <img className={styles.photo} src="/images/home/hero-exchange.jpg" width="1344" height="756" alt={t('home.imageAlt')} fetchPriority="high" decoding="async" />
        </div>
        <div className={styles.heroVignette} />
        <div className={styles.gridOverlay} />
      </div>

      <div className={styles.heroShell}>
        <div className={styles.copy}>
          <div className={styles.titleStage} onPointerEnter={() => triggerShiver(18)} onPointerMove={onTitleMove}>
            <h1 className={styles.title}>
              <span className={styles.titleMask}>
                <span className={styles.titleLine}>
                  {line1Words.map((word, idx) => (
                    <span key={`${word}-${idx}`} className={styles.shiverWord} onPointerEnter={onWordEnter}>
                      {word}{' '}
                    </span>
                  ))}
                </span>
              </span>
              <span className={styles.titleMask}>
                <span className={styles.titleLine}>
                  {line2Words.map((word, idx) => (
                    <span key={`${word}-${idx}`} className={`${styles.shiverWord} ${styles.titleAccent}`} onPointerEnter={onWordEnter}>
                      {word}{' '}
                    </span>
                  ))}
                </span>
              </span>
            </h1>
          </div>

          <p className={styles.lead}>{t('home.lead')}</p>

          <div className={styles.actions}>
            <Link href="/listings" className={styles.primaryBtn}>
              <span>{isAr ? 'تصفح السوق الصناعي' : 'Browse Marketplace'}</span>
              <svg className={styles.btnArrow} viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
            <Link href="/auctions" className={styles.secondaryBtn} data-brand-control="">
              <span>{isAr ? 'المزادات الحية' : 'Explore Live Auctions'}</span>
            </Link>
          </div>

          <ul className={styles.heroHighlights}>
            {highlights.map((item) => (
              <li key={item.title} className={styles.heroHighlightCard}>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
