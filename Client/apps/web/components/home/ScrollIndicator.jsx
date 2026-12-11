'use client';
import { useEffect, useRef, useState } from 'react';
import styles from './HomePage.module.css';

export default function ScrollIndicator() {
  const trackRef = useRef(null);
  const thumbRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const view = window.innerHeight;
      const total = doc.scrollHeight;
      const max = total - view;
      const track = trackRef.current;
      const thumb = thumbRef.current;
      if (track && thumb && max > 8) {
        const trackH = track.clientHeight;
        const thumbH = Math.max(36, Math.round((view / total) * trackH));
        const p = Math.min(1, Math.max(0, window.scrollY / max));
        thumb.style.height = `${thumbH}px`;
        thumb.style.transform = `translate3d(0, ${Math.round(p * (trackH - thumbH))}px, 0)`;
      }
      const hero = document.querySelector('section[data-hero], section[class*="hero"]');
      const heroBottom = hero
        ? hero.getBoundingClientRect().top + window.scrollY + hero.offsetHeight
        : view;
      setVisible(max > 8 && window.scrollY + 72 >= heroBottom);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className={styles.scrollTrack} data-visible={visible || undefined} ref={trackRef} aria-hidden="true">
      <span className={styles.scrollThumb} ref={thumbRef} />
    </div>
  );
}
