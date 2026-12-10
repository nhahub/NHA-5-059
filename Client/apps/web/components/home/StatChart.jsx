import styles from './HomeSections.module.css';

const BAR_COUNT = 6;

export default function StatChart({ series, t }) {
  const points = Array.isArray(series) && series.length > 1
    ? series.slice(-BAR_COUNT).map((v) => Math.max(0, Number(v) || 0))
    : null;
  const max = points ? Math.max(...points, 0) : 0;

  return (
    <div className={styles.miniChart}>
      <div className={styles.miniBars} aria-hidden="true">
        {points && max > 0 ? (
          points.map((value, i) => {
            const last = i === points.length - 1;
            const height = Math.max(14, Math.round((value / max) * 100));
            return (
              <span
                key={i}
                className={last ? styles.miniPeak : styles.miniSeg}
                style={{ height: `${height}%` }}
              />
            );
          })
        ) : (
          <>
            {Array.from({ length: BAR_COUNT }).map((_, i) => (
              <span key={i} className={styles.miniSeg} />
            ))}
            <span className={styles.miniPeak} />
          </>
        )}
      </div>
      <div className={styles.miniMeta}>
        <span className={styles.miniNew}>{t('h.stats.trendNew')}</span>
        <span className={styles.miniPeriod}>{t('h.stats.trend')}</span>
      </div>
    </div>
  );
}
