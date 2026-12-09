'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORIES,
  CONDITIONS,
  DEFAULT_SORT,
  PRICE_MAX,
  PRICE_MIN,
  SORTS,
  isFiltered,
  normalizeListing,
  parseFilters,
} from '@bikia/catalog/listings';
import { backendBase } from '@/lib/backend/client';
import { listingCategoryName } from '@/lib/listings/categories';
import { notifyDataRefreshEnd } from '@/lib/data-refresh';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import { logAction } from '@/lib/log';
import CreateListingButton from './CreateListingButton';
import FilterPanel from './filter-search/FilterPanel';
import FilterToggle from './filter-search/FilterToggle';
import SearchForm from './filter-search/SearchForm';
import ActiveFilters from './filter-search/ActiveFilters';
import ListingsResults from './ListingsResults';
import ListingSkeletons from './ListingSkeletons';
import Pagination from './Pagination';
import filterStyles from './filter-search/filter.module.css';
import styles from './listings.module.css';

const PAGE_SIZE = 12;

function dedupeCategories(list = []) {
  const seen = new Set();
  const out = [];
  for (const cat of list) {
    if (!cat || cat.parentCategoryId) continue;
    const key = String(cat.name ?? cat.id ?? '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cat);
  }
  return out;
}

function titleCase(str) {
  return String(str ?? '')
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function conditionChipLabel(t, condition) {
  const raw = String(condition ?? '').trim();
  const lower = raw.toLowerCase();
  if (CONDITIONS.includes(lower)) {
    const tr = t(`listings.cond.${lower}`);
    if (tr && tr !== `listings.cond.${lower}`) return tr;
  }
  return titleCase(raw);
}

const toHistoryParams = (f, ceiling) => {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.image) p.set('image', f.image);
  if (f.category) p.set('category', f.category);
  if (f.type) p.set('type', f.type);
  if (f.minPrice > PRICE_MIN) p.set('minPrice', f.minPrice);
  if (ceiling > 0 && f.maxPrice < ceiling) p.set('maxPrice', f.maxPrice);
  if (f.country) p.set('country', f.country);
  if (f.city) p.set('city', f.city);
  if (f.condition) p.set('condition', f.condition);
  if (f.sort !== DEFAULT_SORT) p.set('sort', f.sort);
  return p;
};

const toApiParams = (f, ceiling) => {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.image) p.set('image', f.image);
  if (f.category) p.set('categoryId', f.category);
  if (f.type) p.set('type', f.type);
  if (f.minPrice > PRICE_MIN) p.set('minPrice', String(f.minPrice));
  if (ceiling > 0 && f.maxPrice < ceiling) p.set('maxPrice', String(f.maxPrice));
  if (f.country) p.set('governorate', f.country);
  if (f.city) p.set('city', f.city);
  if (f.condition) p.set('condition', f.condition);
  if (f.sort && f.sort !== 'qty-desc') p.set('sort', f.sort);
  return p;
};

const formToFilters = (formData, ceiling) => {
  const num = (key) => {
    const raw = String(formData.get(key) ?? '').trim();
    if (raw === '') return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  };
  const bound = ceiling > 0 ? ceiling : Number.MAX_SAFE_INTEGER;
  const minPrice = Math.min(Math.max(num('minPrice') ?? PRICE_MIN, PRICE_MIN), bound);
  const maxRaw = num('maxPrice');
  const maxPrice = Math.min(Math.max(maxRaw ?? bound, PRICE_MIN), bound);
  return parseFilters(
    {
      q: formData.get('q') ?? '',
      image: formData.get('image') ?? '',
      category: formData.get('category') ?? '',
      type: formData.get('type') ?? '',
      minPrice,
      maxPrice,
      country: formData.get('country') ?? '',
      city: formData.get('city') ?? '',
      condition: formData.get('condition') ?? '',
      sort: formData.get('sort') ?? '',
    },
    ceiling,
  );
};

const isVerifiedSeller = (item) => item.company?.verificationStatus === 'VERIFIED';

const qtyValue = (item) => Number(item.availableQuantity ?? item.quantity ?? 0) || 0;

export default function ListingsExplorer(props) {
  const { initialResults = [], initialFilters, ceiling = 0, options = null, viewer, locale } = props;
  const { t, lang } = usePreferences();
  const isAr = lang === 'ar';
  const [f, setF] = useState(initialFilters);
  const [results, setResults] = useState(initialResults);
  const [loading, setLoading] = useState(false);
  const [panelEpoch, setPanelEpoch] = useState(0);
  const [opts, setOpts] = useState(options);
  const [ceilingState, setCeilingState] = useState(ceiling > 0 ? ceiling : 0);
  const [page, setPage] = useState(1);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const requestSeq = useRef(0);
  const mounted = useRef(false);
  const bound = ceilingState > 0 ? ceilingState : Number.MAX_SAFE_INTEGER;

  const companyId = viewer?.companyId ?? null;
  const userId = viewer?.userId ?? null;

  const loadResults = useCallback(
    async (safe, { silent = false } = {}) => {
      const seq = ++requestSeq.current;
      if (!silent) setLoading(true);
      try {
        const base = backendBase();
        const api = toApiParams(safe, ceilingState);
        const response = base ? await fetch(`${base}/listings?${api}`, { cache: 'no-store' }) : null;
        const body = response?.ok ? await response.json().catch(() => ({})) : {};
        const items = (Array.isArray(body?.data) ? body.data : [])
          .map(normalizeListing)
          .filter(
            (item) =>
              !(companyId && item.companyId && String(item.companyId) === companyId) &&
              !(userId && item.createdById && String(item.createdById) === userId),
          );
        if (seq === requestSeq.current) setResults(items);
        return items;
      } catch {
        if (seq === requestSeq.current) setResults([]);
        return [];
      } finally {
        if (seq === requestSeq.current) {
          if (!silent) setLoading(false);
          notifyDataRefreshEnd();
        }
      }
    },
    [ceilingState, companyId, userId],
  );

  const fetchOptions = useCallback(async () => {
    if (options) return options;
    try {
      const base = backendBase();
      if (!base) return null;
      const response = await fetch(`${base}/listings/filters`, { cache: 'no-store' });
      const remote = response?.ok ? await response.json().catch(() => ({})) : {};
      const data = remote?.data ?? remote ?? {};
      const categories = [...(Array.isArray(data.categories) ? data.categories : [])];
      for (const id of CATEGORIES) {
        const nm = listingCategoryName(id);
        const exists = categories.some(
          (c) => c.id === id || String(c.name ?? '').trim().toLowerCase() === nm.toLowerCase(),
        );
        if (!exists) categories.push({ id, name: nm });
      }
      const seenCond = new Set();
      const conditions = [];
      for (const raw of [...(Array.isArray(data.conditions) ? data.conditions : []), ...CONDITIONS]) {
        const key = String(raw ?? '').trim().toLowerCase();
        if (!key || seenCond.has(key)) continue;
        seenCond.add(key);
        conditions.push(CONDITIONS.includes(key) ? key : String(raw).trim());
      }
      const merged = { ...data, categories, conditions };
      setOpts(merged);
      return merged;
    } catch {
      return null;
    }
  }, [options]);

  useEffect(() => {
    if (mounted.current) return;
    mounted.current = true;
    (async () => {
      const [items, optsData] = await Promise.all([loadResults(f), fetchOptions()]);
      if (ceiling > 0) return;
      const displayedMax = (items ?? []).reduce((max, item) => {
        const val = Number(item.priceValue ?? String(item.price ?? '0').replace(/,/g, ''));
        return Number.isFinite(val) && val > max ? Math.ceil(val) : max;
      }, 0);
      const next = Math.max(Number(optsData?.priceMax) || 0, displayedMax);
      setCeilingState(next > 0 ? next : PRICE_MAX);
    })();
  }, [ceiling, fetchOptions, loadResults, f]);

  useEffect(() => {
    const onRefresh = () => loadResults(f);
    window.addEventListener('bikia:data-refresh', onRefresh);
    return () => window.removeEventListener('bikia:data-refresh', onRefresh);
  }, [loadResults, f]);

  const applyFilters = (next, { push = true, remountPanel = false, logName } = {}) => {
    const safe = parseFilters(next, bound);
    setF(safe);
    setPage(1);
    if (remountPanel) setPanelEpoch((epoch) => epoch + 1);

    const history = toHistoryParams(safe, ceilingState);
    const qs = history.toString();
    const url = qs ? `/listings?${qs}` : '/listings';
    if (push) {
      window.history.pushState(null, '', url);
    } else {
      window.history.replaceState(null, '', url);
    }

    loadResults(safe);
    if (logName) logAction(logName, { params: Object.fromEntries(history) });
  };

  useEffect(() => {
    const onPopState = () => {
      const params = Object.fromEntries(new URLSearchParams(window.location.search));
      const safe = parseFilters(params, bound);
      setF(safe);
      setPage(1);
      setPanelEpoch((epoch) => epoch + 1);
      loadResults(safe);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [loadResults, bound]);

  const onFormSubmit = (logName) => (event) => {
    event.preventDefault();
    applyFilters(formToFilters(new FormData(event.currentTarget), bound), { logName });
  };

  const visibleAll = useMemo(() => {
    let items = results;
    if (verifiedOnly) items = items.filter(isVerifiedSeller);
    if (f.sort === 'qty-desc') items = [...items].sort((a, b) => qtyValue(b) - qtyValue(a));
    return items;
  }, [results, verifiedOnly, f.sort]);

  const totalPages = Math.max(1, Math.ceil(visibleAll.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => visibleAll.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [visibleAll, safePage],
  );

  const filtered = isFiltered(f, bound);
  const num = (n) => Number(n).toLocaleString(locale);
  const maxActive = ceilingState > 0 && f.maxPrice < ceilingState;
  const topCategories = useMemo(() => dedupeCategories(opts?.categories ?? []), [opts]);

  const clearPatch = (patch) => () => applyFilters({ ...f, ...patch }, { remountPanel: true });
  const activeFilters = [];
  if (f.q) activeFilters.push({ label: `${t('listings.search')}: ${f.q}`, onClear: clearPatch({ q: '' }) });
  if (f.category) {
    const name = (opts?.categories ?? []).find((c) => c.id === f.category)?.name;
    activeFilters.push({ label: name ?? t('listings.category'), onClear: clearPatch({ category: '' }) });
  }
  if (f.type) activeFilters.push({ label: t(`listings.type.${f.type}`), onClear: clearPatch({ type: '' }) });
  if (f.minPrice > PRICE_MIN) {
    const lbl = `${t('listings.filter.minPrice')}: ${num(f.minPrice)}`;
    activeFilters.push({ label: lbl, onClear: clearPatch({ minPrice: PRICE_MIN }) });
  }
  if (maxActive) {
    const lbl = `${t('listings.filter.maxPrice')}: ${num(f.maxPrice)}`;
    activeFilters.push({ label: lbl, onClear: clearPatch({ maxPrice: bound }) });
  }
  if (f.country) {
    activeFilters.push({ label: `${t('listings.filter.gov')}: ${f.country}`, onClear: clearPatch({ country: '' }) });
  }
  if (f.city) {
    activeFilters.push({ label: `${t('listings.filter.city')}: ${f.city}`, onClear: clearPatch({ city: '' }) });
  }
  if (f.condition) {
    activeFilters.push({ label: conditionChipLabel(t, f.condition), onClear: clearPatch({ condition: '' }) });
  }
  if (verifiedOnly) {
    activeFilters.push({ label: t('listings.filter.verified'), onClear: () => setVerifiedOnly(false) });
  }
  if (f.sort !== DEFAULT_SORT) {
    activeFilters.push({ label: t(`listings.sort.${f.sort}`), onClear: clearPatch({ sort: DEFAULT_SORT }) });
  }

  const applyCategory = (category) => {
    applyFilters({ ...f, category }, { remountPanel: true, logName: 'listings.category' });
  };

  const resetAll = () => {
    setVerifiedOnly(false);
    applyFilters(parseFilters({}, bound), { push: false, remountPanel: true });
  };

  const totalCount = visibleAll.length;
  const shownCount = pageItems.length;
  const allLabel = f.category === '' && totalCount > 0
    ? `${t('listings.allMats')} (${num(totalCount)})`
    : t('listings.allMats');

  return (
    <div className={styles.workspace}>
      <input type="checkbox" id="filters-toggle" className={filterStyles.toggleInput} />

      <section className={styles.head}>
        <div className={styles.headTop}>
          <div className={styles.headText}>
            <h1 className={styles.title}>{t('listings.title')}</h1>
            <p className={styles.sub}>{t('listings.sub')}</p>
          </div>
          <div className={styles.headActions}>
            <FilterToggle label={t('listings.filters')} />
            <CreateListingButton className={filterStyles.createBtn} />
          </div>
        </div>

        <div className={styles.searchCard}>
          <div className={styles.searchBar}>
            <SearchForm key={`${f.q}-${f.image}`} f={f} ceiling={bound} bare onSubmit={onFormSubmit('listings.search')} />
            <div className={styles.sortWrap}>
              <select className={styles.sortSelect} value={f.sort} aria-label={t('listings.filter.sort')} onChange={(event) => applyFilters({ ...f, sort: event.target.value }, { logName: 'listings.sort' })}>
                {SORTS.map((sort) => (
                  <option key={sort} value={sort}>
                    {t(`listings.sort.${sort}`)}
                  </option>
                ))}
              </select>
              <svg className={styles.sortCaret} viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </div>

          <div className={styles.pills} role="tablist" aria-label={t('listings.category')}>
            <button type="button" role="tab" aria-selected={f.category === ''} className={`${styles.pill} ${f.category === '' ? styles.pillActive : ''}`} onClick={() => applyCategory('')}>
              {allLabel}
            </button>
            {topCategories.map((category) => (
              <button key={category.id} type="button" role="tab" aria-selected={f.category === category.id} className={`${styles.pill} ${f.category === category.id ? styles.pillActive : ''}`} onClick={() => applyCategory(f.category === category.id ? '' : category.id)}>
                {category.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className={styles.mainGrid}>
        <FilterPanel key={panelEpoch} f={f} options={opts ?? { categories: [], conditions: [], priceMax: 0 }} ceiling={ceilingState} verifiedOnly={verifiedOnly} onVerifiedOnlyChange={setVerifiedOnly} onApply={onFormSubmit('listings.filters')} onQuickPatch={(patch) => applyFilters({ ...f, ...patch }, { remountPanel: false, logName: 'listings.filters' })} onReset={resetAll} />

        <section className={styles.results} aria-busy={loading} aria-label={t('listings.title')}>
          <div className={styles.statusBar}>
            <p className={styles.statusText}>
              {isAr ? (
                <>
                  عرض <span className={styles.monoNum}>{num(shownCount)}</span> من أصل <span className={styles.monoNum}>{num(totalCount)}</span> عرض منشور
                </>
              ) : (
                <>
                  Showing <span className={styles.monoNum}>{num(shownCount)}</span> of <span className={styles.monoNum}>{num(totalCount)}</span> published listings
                </>
              )}
            </p>
            <div className={styles.badges}>
              <span className={`${styles.badge} ${styles.badgeVerified}`}>{t('listings.badge.verified')}</span>
              <span className={`${styles.badge} ${styles.badgeCurrency}`}>1 EGP = 1 SPX</span>
            </div>
          </div>

          {activeFilters.length > 0 && <ActiveFilters items={activeFilters} label={t('listings.filter.active')} />}

          {loading ? (
            <ListingSkeletons count={PAGE_SIZE} />
          ) : (
            <>
              <ListingsResults results={pageItems} filtered={filtered} filters={f} />
              <Pagination page={safePage} totalPages={totalPages} onChange={setPage} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
