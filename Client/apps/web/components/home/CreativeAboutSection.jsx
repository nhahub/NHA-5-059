'use client';

import Link from 'next/link';
import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import styles from './HomePage.module.css';

gsap.registerPlugin(ScrollTrigger);

const EN_WORDS = [
  { text: 'SURPLUS', gold: true },
  { text: 'MATERIALS', gold: false },
  { text: 'DESIGNED', gold: false },
  { text: 'FOR', gold: false },
  { text: 'A', gold: false },
  { text: 'SECOND', gold: true },
  { text: 'LIFE.', gold: true },
];

const AR_WORDS = [
  { text: 'خامات', gold: false },
  { text: 'وفوائض', gold: true },
  { text: 'صناعية', gold: true },
  { text: 'مُصممة', gold: false },
  { text: 'لحياة', gold: true },
  { text: 'ثانية.', gold: true },
];

export default function CreativeAboutSection() {
  const { lang } = usePreferences();
  const isAr = lang === 'ar';
  const outerRef = useRef(null);
  const stageRef = useRef(null);
  const cardWrapRef = useRef(null);
  const cardRef = useRef(null);
  const maskRef = useRef(null);
  const imgRef = useRef(null);
  const lineRef = useRef(null);

  const words = isAr ? AR_WORDS : EN_WORDS;

  const metaItems = [
    {
      label: isAr ? 'السوق' : 'MARKET',
      value: isAr ? 'مصر · B2B' : 'EGYPT · B2B',
    },
    {
      label: isAr ? 'أنظمة البيع' : 'TRADING',
      value: isAr ? 'ثابت · كميات · مزاد' : 'FIXED · LOT · AUCTION',
    },
    {
      label: isAr ? 'الخامات' : 'SECTORS',
      value: isAr ? '+6 عائلات صناعية' : '6+ RAW FAMILIES',
    },
  ];

  useGSAP(
    () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) return;

      if (stageRef.current && outerRef.current) {
        gsap.fromTo(
          stageRef.current,
          {
            clipPath: 'inset(0% 16% 0% 16% round 40px)',
            scale: 0.94,
          },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0px)',
            scale: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: outerRef.current,
              start: 'top 95%',
              end: 'top 25%',
              scrub: 0.65,
            },
          },
        );
      }

      if (lineRef.current && outerRef.current) {
        gsap.fromTo(
          lineRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            transformOrigin: isAr ? 'right center' : 'left center',
            ease: 'power3.out',
            scrollTrigger: {
              trigger: outerRef.current,
              start: 'top 80%',
              end: 'top 35%',
              scrub: 0.55,
            },
          },
        );
      }

      if (cardWrapRef.current && outerRef.current) {
        gsap.fromTo(
          cardWrapRef.current,
          { y: -130, autoAlpha: 0, rotateZ: isAr ? 3 : -3, scale: 0.92 },
          {
            y: 0,
            autoAlpha: 1,
            rotateZ: 0,
            scale: 1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: outerRef.current,
              start: 'top 88%',
              end: 'top 24%',
              scrub: 0.75,
            },
          },
        );
      }

      if (maskRef.current && outerRef.current) {
        gsap.fromTo(
          maskRef.current,
          { clipPath: 'inset(0% 0% 100% 0% round 18px)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 18px)',
            ease: 'power2.out',
            scrollTrigger: {
              trigger: outerRef.current,
              start: 'top 84%',
              end: 'top 28%',
              scrub: 0.75,
            },
          },
        );
      }

      if (imgRef.current && outerRef.current) {
        gsap.fromTo(
          imgRef.current,
          { scale: 1.22, yPercent: -10 },
          {
            scale: 1.02,
            yPercent: 4,
            ease: 'none',
            scrollTrigger: {
              trigger: outerRef.current,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          },
        );
      }

      const wordEls = gsap.utils.toArray('[data-manifesto-word]', outerRef.current);
      if (wordEls.length) {
        gsap.fromTo(
          wordEls,
          { opacity: 0.16, y: 22 },
          {
            opacity: 1,
            y: 0,
            stagger: 0.08,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: '[data-manifesto-box]',
              start: 'top 86%',
              end: 'bottom 48%',
              scrub: 0.6,
            },
          },
        );
      }

      const cardEl = cardRef.current;
      if (!cardEl) return;
      const rotX = gsap.quickTo(cardEl, 'rotationX', { duration: 0.5, ease: 'power3.out' });
      const rotY = gsap.quickTo(cardEl, 'rotationY', { duration: 0.5, ease: 'power3.out' });

      const onMove = (event) => {
        const rect = cardEl.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / rect.width - 0.5;
        const ny = (event.clientY - rect.top) / rect.height - 0.5;
        rotX(ny * -8);
        rotY(nx * 10);
      };

      const onLeave = () => {
        rotX(0);
        rotY(0);
      };

      cardEl.addEventListener('pointermove', onMove);
      cardEl.addEventListener('pointerleave', onLeave);
      return () => {
        cardEl.removeEventListener('pointermove', onMove);
        cardEl.removeEventListener('pointerleave', onLeave);
      };
    },
    { scope: outerRef, dependencies: [isAr] },
  );

  return (
    <div ref={outerRef} className={styles.aboutOuter} data-guide-stop="about">
      <section id="who-is-bikia" ref={stageRef} className={styles.aboutStage} aria-labelledby="who-bikia-heading">
        <div className={styles.aboutGlowA} aria-hidden="true" />
        <div className={styles.aboutGlowB} aria-hidden="true" />

        <div className={styles.aboutShell}>
          <div className={styles.aboutIndexBar}>
            <span className={styles.aboutIndexNum}>{isAr ? 'عن بيكيا' : 'ABOUT BIKIA'}</span>
            <span ref={lineRef} className={styles.aboutIndexLine} aria-hidden="true" />
            <span className={styles.aboutIndexTag}>{isAr ? 'سوق الفوائض الصناعية' : 'INDUSTRIAL EXCHANGE'}</span>
          </div>

          <div className={styles.aboutGrid}>
            <div ref={cardWrapRef} className={styles.aboutCardWrap}>
              <figure ref={cardRef} className={styles.aboutPortraitCard}>
                <span className={styles.cornerTL} aria-hidden="true" />
                <span className={styles.cornerBR} aria-hidden="true" />
                <div ref={maskRef} className={styles.aboutImgMask}>
                  <img ref={imgRef} src="/images/home/about-editorial.jpg" width="1142" height="1574" alt={isAr ? 'عامل صناعي في بيكيا يقوم بتجهيز المعادن' : 'Industrial craftsman preparing metal on BIKIA'} loading="lazy" decoding="async" />
                  <div className={styles.aboutImgShade} aria-hidden="true" />
                </div>
                <figcaption className={styles.aboutCaption}>
                  <strong>{isAr ? 'بيكيا · قيمة الخامات' : 'BIKIA · RAW VALUE'}</strong>
                  <span className={styles.aboutCapBadge}>B2B</span>
                </figcaption>
              </figure>
            </div>

            <div className={styles.aboutContent}>
              <h2 id="who-bikia-heading" className={styles.manifesto} data-manifesto-box="">
                {words.map((word, index) => (
                  <span key={`${word.text}-${index}`} data-manifesto-word="" className={word.gold ? styles.manifestoGold : styles.manifestoWord}>
                    {word.text}{' '}
                  </span>
                ))}
              </h2>

              <p className={styles.aboutNarrative}>
                {isAr
                  ? 'نربط المصانع التي تمتلك فوائض وخامات صناعية بمشترين موثوقين في منصة واحدة.'
                  : 'One disciplined marketplace connecting factory surplus stock directly with verified industrial buyers.'}
              </p>

              <dl className={styles.aboutMetaGrid}>
                {metaItems.map((item) => (
                  <div key={item.label} className={styles.aboutMetaCell}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>

              <div>
                <Link href="/about" className={styles.aboutExploreLink}>
                  <span>{isAr ? 'اعرف المزيد عن بيكيا' : 'Discover Our Story'}</span>
                  <svg className={styles.btnArrow} viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
