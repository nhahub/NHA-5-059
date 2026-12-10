'use client';

import Link from 'next/link';
import { CONDITIONS, LISTING_TYPES, SORTS } from '@bikia/catalog/listings';
import { governoratesFor } from '@bikia/i18n/dictionaries';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import PriceRange from './PriceRange';
import FilterClose from './FilterClose';
import styles from './filter.module.css';

function titleCase(str) {
  return String(str ?? '')
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function conditionLabel(t, condition) {
  const raw = String(condition ?? '').trim();
  const lower = raw.toLowerCase();
  if (CONDITIONS.includes(lower)) {
    const tr = t(`listings.cond.${lower}`);
    if (tr && tr !== `listings.cond.${lower}`) return tr;
  }
  return titleCase(raw);
}

export default function FilterPanel(props) {
  const {
    f,
    categories = [],
    options,
    ceiling,
    onApply,
    onQuickPatch,
    onReset,
    verifiedOnly = false,
    onVerifiedOnlyChange,
  } = props;
  const { t, lang } = usePreferences();
  const isAr = lang === 'ar';
  const govNames = governoratesFor(lang);
  const rawConditions = options.conditions?.length ? options.conditions : CONDITIONS;
  const seenCond = new Set();
  const conditions = [];
  for (const item of rawConditions) {
    const key = String(item ?? '').trim().toLowerCase();
    if (!key || seenCond.has(key)) continue;
    seenCond.add(key);
    conditions.push(item);
  }
  const customGov = f.country && !govNames.includes(f.country) ? f.country : null;

  return (
    <aside className={styles.sidebar} aria-label={t('listings.filters')}>
      <div className={styles.filterCollapse}>
        <div className={styles.sidePanel}>
          <div className={styles.panelHeading}>
            <div className={styles.panelHeadingTitle}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
                <circle cx="9" cy="6" r="2" fill="currentColor" />
                <circle cx="15" cy="12" r="2" fill="currentColor" />
                <circle cx="10" cy="18" r="2" fill="currentColor" />
              </svg>
              <h2 className={styles.filtersTitle}>{t('listings.filters')}</h2>
            </div>
            <div className={styles.panelHeadingActions}>
              <button type="button" className={styles.resetLink} onClick={onReset}>
                {isAr ? 'إعادة ضبط' : 'Reset all'}
              </button>
              <FilterClose label={t('listings.closeFilters')} />
            </div>
          </div>

          <form className={styles.filters} onSubmit={onApply}>
            {f.q && <input type="hidden" name="q" value={f.q} />}
            {f.image && <input type="hidden" name="image" value={f.image} />}

            <div className={styles.fGroup}>
              <label className={styles.fLabel} htmlFor="f-sort">
                {t('listings.filter.sort')}
              </label>
              <div className={styles.selectWrap}>
                <select id="f-sort" name="sort" className={styles.field} defaultValue={f.sort} onChange={(e) => onQuickPatch?.({ sort: e.target.value })}>
                  {SORTS.map((sort) => (
                    <option key={sort} value={sort}>
                      {t(`listings.sort.${sort}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={`${styles.fGroup} ${styles.fSection}`}>
              <label className={styles.fLabel} htmlFor="f-cat">
                {t('listings.category')}
              </label>
              <div className={styles.selectWrap}>
                <select id="f-cat" name="category" className={styles.field} defaultValue={f.category} onChange={(e) => onQuickPatch?.({ category: e.target.value })}>
                  <option value="">{t('listings.allMats')}</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={`${styles.fGroup} ${styles.fSection}`}>
              <h3 className={styles.fLabel}>{isAr ? 'طريقة البيع' : 'Sales Method'}</h3>
              <div className={styles.salesSwitch}>
                <span className={styles.salesItemActive}>{isAr ? 'بيع مباشر (سعر ثابت)' : 'Fixed Price Listings'}</span>
                <Link href="/auctions" className={styles.salesItemLink}>
                  <span>{isAr ? 'المزادات الحية' : 'Live Auctions'}</span>
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M7 17 17 7M9 7h8v8" />
                  </svg>
                </Link>
              </div>
            </div>

            <fieldset className={`${styles.fGroup} ${styles.fSection}`}>
              <legend className={styles.fLabel}>{isAr ? 'نموذج الكمية' : 'Quantity Model'}</legend>
              <div className={styles.radioRow}>
                <label>
                  <input type="radio" name="type" value="" defaultChecked={f.type === ''} onChange={() => onQuickPatch?.({ type: '' })} />
                  <span>{t('listings.filter.any')}</span>
                </label>
                {LISTING_TYPES.map((type) => {
                  const desc = type === 'fixed'
                    ? isAr ? 'FIXED (الكمية كاملة)' : 'FIXED (Whole lot)'
                    : isAr ? 'DYNAMIC (تجزئة + حد أدنى)' : 'DYNAMIC (Partial + MOQ)';
                  return (
                    <label key={type}>
                      <input type="radio" name="type" value={type} defaultChecked={f.type === type} onChange={() => onQuickPatch?.({ type })} />
                      <span>{desc}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className={`${styles.fGroup} ${styles.fSection}`}>
              <legend className={styles.fLabel}>{isAr ? 'نطاق السعر (SPX)' : 'Price Range (SPX)'}</legend>
              <PriceRange key={`${f.minPrice}-${f.maxPrice}-${ceiling}`} min={f.minPrice} max={f.maxPrice} ceiling={ceiling} minLabel={isAr ? 'الأدنى' : 'Min'} maxLabel={isAr ? 'الأقصى' : 'Max'} />
            </fieldset>

            <div className={`${styles.fGroup} ${styles.fSection}`}>
              <label className={styles.fLabel} htmlFor="f-gov">
                {t('listings.filter.gov')}
              </label>
              <div className={styles.selectWrap}>
                <select id="f-gov" name="country" className={styles.field} defaultValue={f.country} onChange={(e) => onQuickPatch?.({ country: e.target.value })}>
                  <option value="">{isAr ? 'كل المحافظات' : 'All Governorates'}</option>
                  {customGov && <option value={customGov}>{customGov}</option>}
                  {govNames.map((gov) => (
                    <option key={gov} value={gov}>
                      {gov}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className={`${styles.fGroup} ${styles.fSection}`}>
              <label className={styles.fLabel} htmlFor="f-city">
                {t('listings.filter.city')}
              </label>
              <input id="f-city" className={styles.field} type="text" name="city" defaultValue={f.city} maxLength={60} placeholder={t('listings.filter.cityPh')} />
            </div>

            <fieldset className={`${styles.fGroup} ${styles.fSection}`}>
              <legend className={styles.fLabel}>{t('listings.filter.condition')}</legend>
              <div className={styles.radioRow}>
                <label>
                  <input type="radio" name="condition" value="" defaultChecked={f.condition === ''} onChange={() => onQuickPatch?.({ condition: '' })} />
                  <span>{t('listings.filter.any')}</span>
                </label>
                {conditions.map((condition) => (
                  <label key={condition}>
                    <input type="radio" name="condition" value={condition} defaultChecked={f.condition === condition} onChange={() => onQuickPatch?.({ condition })} />
                    <span>{conditionLabel(t, condition)}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className={`${styles.fSection} ${styles.verifiedRow}`}>
              <span className={styles.verifiedInfo}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                <span>{t('listings.filter.verified')}</span>
              </span>
              <input type="checkbox" className={styles.verifiedCheck} checked={verifiedOnly} aria-label={t('listings.filter.verified')} onChange={(event) => onVerifiedOnlyChange?.(event.target.checked)} />
            </div>

            <div className={styles.fActions}>
              <button type="submit" className={styles.apply}>
                {t('listings.filter.apply')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </aside>
  );
}
