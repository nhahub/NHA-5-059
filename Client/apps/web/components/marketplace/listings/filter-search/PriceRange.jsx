'use client';

import { useState } from 'react';
import styles from './filter.module.css';

const UNBOUNDED_FLOOR = 9_000_000_000;

export default function PriceRange({ min, max, minLabel, maxLabel, ceiling }) {
  const hasRealMin = Number(min) > 0;
  const hasRealMax = ceiling > 0 && ceiling < UNBOUNDED_FLOOR && Number(max) > 0 && Number(max) < ceiling;
  const [lo, setLo] = useState(hasRealMin ? String(min) : '');
  const [hi, setHi] = useState(hasRealMax ? String(max) : '');

  const clean = (raw) => {
    if (raw === '') return '';
    const n = Math.max(0, Math.round(Number(raw) || 0));
    if (ceiling > 0 && ceiling < UNBOUNDED_FLOOR) return String(Math.min(n, ceiling));
    return String(n);
  };

  return (
    <div className={styles.rangeGrid}>
      <input className={styles.rangeInput} type="number" name="minPrice" min={0} placeholder={minLabel || 'Min'} aria-label={minLabel} value={lo} onChange={(e) => setLo(clean(e.target.value))} />
      <input className={styles.rangeInput} type="number" name="maxPrice" min={0} placeholder={maxLabel || 'Max'} aria-label={maxLabel} value={hi} onChange={(e) => setHi(clean(e.target.value))} />
    </div>
  );
}
