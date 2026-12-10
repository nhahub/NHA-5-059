'use client';

import { usePreferences } from '@/components/providers/PreferencesProvider';
import FlairButton from '@bikia/ui/FlairButton';
import styles from './listings.module.css';

const pageWindow = (page, total) => {
  const pages = new Set([1, total, page - 1, page, page + 1]);
  return [...pages].filter((value) => value >= 1 && value <= total).sort((a, b) => a - b);
};

export default function Pagination({ page, totalPages, onChange, status = null }) {
  const { t } = usePreferences();
  if (totalPages <= 1) {
    return status ? <div className={styles.pagerCenter}>{status}</div> : null;
  }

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
      <FlairButton type="button" className={`${styles.pagerNavBtn} ${styles.pagerPrev}`} style={{ '--btn-padding': '0 14px' }} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t('listings.pager.prev')}
      </FlairButton>
      <div className={styles.pagerCenter}>
        <div className={styles.pagerPages}>
          {withGaps.map((item, index) =>
            item === 'gap' ? (
              <span key={`gap-${index}`} className={styles.pagerEllipsis} aria-hidden="true">
                …
              </span>
            ) : (
              <FlairButton key={item} type="button" className={`${styles.pagerBtn} ${item === page ? styles.pagerBtnActive : ''}`} style={{ '--btn-padding': '0' }} aria-current={item === page ? 'page' : undefined} aria-label={t('listings.pager.page').replace('{n}', String(item))} onClick={() => onChange(item)}>
                {item}
              </FlairButton>
            ),
          )}
        </div>
        {status}
      </div>
      <FlairButton type="button" className={`${styles.pagerNavBtn} ${styles.pagerNext}`} style={{ '--btn-padding': '0 14px' }} disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        {t('listings.pager.next')}
      </FlairButton>
    </nav>
  );
}
