'use client';

import { usePreferences } from '@/components/providers/PreferencesProvider';
import styles from './listings.module.css';

const pageWindow = (page, total) => {
  const pages = new Set([1, total, page - 1, page, page + 1]);
  return [...pages].filter((value) => value >= 1 && value <= total).sort((a, b) => a - b);
};

export default function Pagination({ page, totalPages, onChange }) {
  const { t } = usePreferences();
  if (totalPages <= 1) return null;

  const items = pageWindow(page, totalPages);
  const withGaps = [];
  let previous = 0;
  for (const value of items) {
    if (previous && value - previous > 1) withGaps.push('gap');
    withGaps.push(value);
    previous = value;
  }

  return (
    <nav className={styles.pager} aria-label={t('listings.pager.aria')}>
      <button type="button" className={styles.pagerNavBtn} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t('listings.pager.prev')}
      </button>
      <div className={styles.pagerPages}>
        {withGaps.map((item, index) =>
          item === 'gap' ? (
            <span key={`gap-${index}`} className={styles.pagerEllipsis} aria-hidden="true">
              …
            </span>
          ) : (
            <button key={item} type="button" className={`${styles.pagerBtn} ${item === page ? styles.pagerBtnActive : ''}`} aria-current={item === page ? 'page' : undefined} aria-label={t('listings.pager.page').replace('{n}', String(item))} onClick={() => onChange(item)}>
              {item}
            </button>
          ),
        )}
      </div>
      <button type="button" className={styles.pagerNavBtn} disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        {t('listings.pager.next')}
      </button>
    </nav>
  );
}
