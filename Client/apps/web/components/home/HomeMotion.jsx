'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger);

export default function HomeMotion({ children }) {
  const rootRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 350);
    return () => window.clearTimeout(timer);
  }, []);

  useGSAP(
    () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced || !rootRef.current) return;

      const sections = gsap.utils.toArray('[data-gsap-section]', rootRef.current);
      sections.forEach((section) => {
        const items = section.querySelectorAll('[data-gsap-item]');
        if (!items.length) return;
        gsap.fromTo(
          items,
          { y: 14 },
          {
            y: 0,
            duration: 0.55,
            stagger: 0.04,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: section,
              start: 'top 92%',
              once: true,
            },
          },
        );
      });
    },
    { scope: rootRef },
  );

  return <div ref={rootRef}>{children}</div>;
}
