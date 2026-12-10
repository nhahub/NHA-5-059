'use client';

import { DEFAULT_SORT, PRICE_MIN } from '@bikia/catalog/listings';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import CameraSearch from './CameraSearch';
import VoiceSearch from './VoiceSearch';
import styles from './filter.module.css';

export default function SearchForm({ f, ceiling, onSubmit, bare = false }) {
  const { t, lang } = usePreferences();
  const maxActive = f.maxPrice < ceiling;
  const voiceLabels = {
    voice: t('listings.voice'),
    stop: t('listings.voiceStop'),
    transcribing: t('listings.transcribing'),
    unavailable: t('listings.voiceUnavailable'),
    micDenied: t('listings.micDenied'),
    failed: t('listings.voiceFailed'),
  };
  const camLabels = {
    camera: lang === 'ar' ? 'بحث بصورة' : 'Upload image',
    fromGallery: t('listings.fromGallery'),
    takePhoto: t('listings.takePhoto'),
    retake: t('listings.retake'),
    usePhoto: t('listings.usePhoto'),
    uploading: t('listings.uploading'),
    removePhoto: t('listings.removePhoto'),
    cancel: t('common.cancel'),
  };
  return (
    <form className={`${styles.search} ${bare ? styles.searchBare : ''}`} role="search" aria-label={t('listings.searchLabel')} onSubmit={onSubmit}>
      <svg className={styles.searchIcon} viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m21 21-4.3-4.3" />
      </svg>
      <input type="search" name="q" defaultValue={f.q} maxLength={80} placeholder={t('listings.placeholder')} aria-label={t('listings.searchLabel')} />
      <VoiceSearch labels={voiceLabels} />
      <CameraSearch image={f.image} labels={camLabels} showText />
      <button type="submit" className={styles.searchPrimaryBtn} aria-label={t('listings.search')}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <span className={styles.searchBtnText}>{t('listings.search')}</span>
      </button>
      {f.category && <input type="hidden" name="category" value={f.category} />}
      {f.type && <input type="hidden" name="type" value={f.type} />}
      {f.minPrice > PRICE_MIN && <input type="hidden" name="minPrice" value={f.minPrice} />}
      {maxActive && <input type="hidden" name="maxPrice" value={f.maxPrice} />}
      {f.country && <input type="hidden" name="country" value={f.country} />}
      {f.city && <input type="hidden" name="city" value={f.city} />}
      {f.condition && <input type="hidden" name="condition" value={f.condition} />}
      {f.sort !== DEFAULT_SORT && <input type="hidden" name="sort" value={f.sort} />}
    </form>
  );
}
