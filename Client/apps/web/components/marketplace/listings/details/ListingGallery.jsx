'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './ListingDetails.module.css';

function Chevron({ direction }) {
  const path = direction === 'previous' ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6';
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export default function ListingGallery({ images, title, labels, videos = [] }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const count = images.length;
  const active = count ? ((index % count) + count) % count : 0;
  const multiple = count > 1;

  const go = useCallback(
    (step) => {
      if (!count) return;
      setIndex((current) => (current + step + count) % count);
    },
    [count]
  );

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'ArrowRight') go(1);
    };
    const body = document.body.style;
    const overflow = body.overflow;
    body.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      body.overflow = overflow;
    };
  }, [open, go]);

  if (!count && videos.length === 0) {
    return (
      <section className={styles.galleryCard} aria-label={title}>
        <div className={styles.galleryEmpty}>{labels.noImage}</div>
      </section>
    );
  }

  return (
    <section className={styles.galleryCard} aria-label={title}>
      {count > 0 && (
        <>
          <div className={styles.galleryMain}>
            <img
              className={styles.galleryMainImg}
              src={images[active]}
              alt={`${title} ${active + 1}`}
              onClick={() => setOpen(true)}
            />
            <span className={styles.galleryCount}>
              {active + 1} / {count}
            </span>
            {multiple && (
              <>
                <button
                  type="button"
                  className={`${styles.galleryArrow} ${styles.galleryArrowPrev}`}
                  onClick={() => go(-1)}
                  aria-label={labels.previous}
                >
                  <Chevron direction="previous" />
                </button>
                <button
                  type="button"
                  className={`${styles.galleryArrow} ${styles.galleryArrowNext}`}
                  onClick={() => go(1)}
                  aria-label={labels.next}
                >
                  <Chevron direction="next" />
                </button>
              </>
            )}
          </div>

          {multiple && (
            <div className={styles.thumbGrid}>
              {images.map((image, idx) => (
                <button
                  key={`${image}-${idx}`}
                  type="button"
                  className={`${styles.thumbBtn} ${idx === active ? styles.thumbBtnActive : ''}`}
                  aria-label={`${title} ${idx + 1}`}
                  aria-pressed={idx === active}
                  onClick={() => setIndex(idx)}
                >
                  <img className={styles.thumbImg} src={image} alt={`${title} ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {videos.map((video, idx) => (
        <video key={`${video}-${idx}`} src={video} controls preload="metadata" className={styles.detailVideo} />
      ))}

      {open &&
        createPortal(
          <div
            className={styles.lightbox}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <button type="button" className={styles.lightboxClose} onClick={() => setOpen(false)} aria-label={labels.close}>
              <CloseIcon />
            </button>
            <img className={styles.lightboxImg} src={images[active]} alt={`${title} ${active + 1}`} />
          </div>,
          document.body
        )}
    </section>
  );
}
