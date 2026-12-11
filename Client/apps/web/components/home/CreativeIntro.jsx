'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import styles from './HomePage.module.css';

const SESSION_KEY = 'bikia_home_intro_v2';

export default function CreativeIntro() {
  const { lang } = usePreferences();
  const isAr = lang === 'ar';
  const rootRef = useRef(null);
  const arcRef = useRef(null);
  const countRef = useRef(null);
  const wordRef = useRef(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      seen = false;
    }
    if (reduced || seen) {
      setDone(true);
      return undefined;
    }
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      seen = false;
    }

    const state = { val: 0 };
    const circumference = 2 * Math.PI * 54;
    if (arcRef.current) {
      arcRef.current.style.strokeDasharray = `${circumference}`;
      arcRef.current.style.strokeDashoffset = `${circumference}`;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setDone(true);
      },
    });

    tl.to(state, {
      val: 100,
      duration: 0.65,
      ease: 'power2.inOut',
      onUpdate: () => {
        const rounded = Math.round(state.val);
        if (countRef.current) {
          countRef.current.textContent = `${String(rounded).padStart(2, '0')}%`;
        }
        if (arcRef.current) {
          const offset = circumference * (1 - state.val / 100);
          arcRef.current.style.strokeDashoffset = `${offset}`;
        }
      },
    });

    if (wordRef.current) {
      tl.fromTo(
        wordRef.current,
        { autoAlpha: 0, y: 12, scale: 0.97 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.25, ease: 'power3.out' },
        '-=0.2',
      );
    }

    if (rootRef.current) {
      tl.to(rootRef.current, {
        yPercent: -102,
        duration: 0.48,
        ease: 'expo.inOut',
        delay: 0.08,
      });
    }

    return () => {
      tl.kill();
    };
  }, []);

  if (done) return null;

  return (
    <div ref={rootRef} className={styles.preloader} aria-hidden="true">
      <div className={styles.preloaderCore}>
        <div className={styles.preloaderRingWrap}>
          <svg className={styles.preloaderSvg} viewBox="0 0 128 128">
            <circle className={styles.preloaderTrack} cx="64" cy="64" r="54" />
            <circle ref={arcRef} className={styles.preloaderArc} cx="64" cy="64" r="54" />
          </svg>
          <span ref={countRef} className={styles.preloaderCount}>00%</span>
        </div>
        <div ref={wordRef} className={styles.preloaderBrand}>
          <span className={styles.preloaderScript}>bikia</span>
          <span className={styles.preloaderTag}>{isAr ? 'سوق الفوائض الصناعية' : 'INDUSTRIAL SURPLUS EXCHANGE'}</span>
        </div>
      </div>
    </div>
  );
}
