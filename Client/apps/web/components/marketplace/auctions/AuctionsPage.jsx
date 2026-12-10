'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AUCTION_SORTS, DEFAULT_AUCTION_SORT, auctionCategories, filterAuctions } from '@bikia/catalog/auctions';
import { listPublicAuctions } from '@/lib/auctions/public';
import { getSessionUser } from '@/lib/auth/client';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import { notifyDataRefreshEnd } from '@/lib/data-refresh';
import NavForm from '../shared/NavForm';
import CreateAuctionButton from './CreateAuctionButton';
import AuctionResults from './AuctionResults';
import AuctionSkeletons from './AuctionSkeletons';
import RefreshGate from '@/components/shared/RefreshGate';
import styles from './auctions.module.css';

const FILTER_STATES = ['live', 'upcoming', 'ended'];
const SORT_KEY = {
  ending: 'auc.sort.ending',
  newest: 'auc.sort.newest',
  'price-asc': 'auc.sort.priceAsc',
  'price-desc': 'auc.sort.priceDesc',
};

function getViewerIds() {
  const user = getSessionUser();
  const uid = user?.userId != null ? String(user.userId) : user?.sub != null ? String(user.sub) : null;
  return {
    userId: uid,
    companyId: user?.companyId != null ? String(user.companyId) : null,
  };
}

export default function AuctionsPage({ filters }) {
  const { t, lang } = usePreferences();
  const isAr = lang === 'ar';
  const [auctions, setAuctions] = useState(null);
  const [query, setQuery] = useState('');
  const viewer = useMemo(getViewerIds, []);

  useEffect(() => {
    let live = true;
    listPublicAuctions()
      .then((items) => {
        if (live) setAuctions(items);
      })
      .catch(() => {
        if (live) setAuctions([]);
      })
      .finally(() => {
        if (live) notifyDataRefreshEnd();
      });
    return () => {
      live = false;
    };
  }, []);

  const publicAuctions = useMemo(() => {
    if (!auctions) return [];
    const base = auctions.filter((auction) => {
      if (viewer.companyId && auction.sellerCompanyId && String(auction.sellerCompanyId) === viewer.companyId) {
        return false;
      }
      if (viewer.userId && auction.creatorId && String(auction.creatorId) === viewer.userId) return false;
      return true;
    });
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((a) => {
      const hay = `${a.title ?? ''} ${a.category ?? ''} ${a.location ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [auctions, viewer, query]);

  const categories = auctionCategories(auctions ?? []);
  const filtered = Boolean(filters.state || filters.category || filters.sort !== DEFAULT_AUCTION_SORT || query.trim());
  const visibleCount = useMemo(
    () => (auctions === null ? 0 : filterAuctions(publicAuctions, filters, Date.now()).length),
    [auctions, publicAuctions, filters],
  );
  const totalCount = auctions?.length ?? 0;

  const toggleFilters = () => {
    const el = document.getElementById('auc-filters-toggle');
    if (el) el.checked = !el.checked;
  };

  const closeFilters = () => {
    const el = document.getElementById('auc-filters-toggle');
    if (el) el.checked = false;
  };

  return (
    <main className={styles.page}>
      <div className={styles.workspace}>
        <input type="checkbox" id="auc-filters-toggle" className={styles.toggleInput} />

        <section className={styles.head}>
          <div className={styles.headTop}>
            <div className={styles.headText}>
              <h1 className={styles.title}>{t('auctions.title')}</h1>
              <p className={styles.sub}>{t('auctions.sub')}</p>
            </div>
            <div className={styles.headActions}>
              <button type="button" className={styles.toggleBtn} onClick={toggleFilters}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 5h18l-7 8v5l-4 2v-7z" />
                </svg>
                <span>{t('listings.filters')}</span>
              </button>
              <CreateAuctionButton className={styles.createBtn} />
            </div>
          </div>

          <div className={styles.searchCard}>
            <div className={styles.searchBox}>
              <svg className={styles.searchIcon} viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={isAr ? 'ابحث في المزادات باسم المادة أو المحافظة...' : 'Search live auctions by material, grade, or location...'} aria-label={isAr ? 'بحث في المزادات' : 'Search auctions'} />
            </div>
          </div>
        </section>

        <div className={styles.mainGrid}>
          <aside className={styles.sidebar} aria-label={t('listings.filters')}>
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
                  <Link href="/auctions" className={styles.resetLink} onClick={() => setQuery('')}>
                    {isAr ? 'إعادة ضبط' : 'Reset all'}
                  </Link>
                  <button type="button" className={styles.closeFilters} aria-label={t('listings.closeFilters')} onClick={closeFilters}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <NavForm className={styles.filters} action="/auctions" logName="auctions.filters" key={JSON.stringify(filters)}>
                <div className={styles.fGroup}>
                  <label className={styles.fLabel} htmlFor="auc-sort">
                    {t('auc.filter.sort')}
                  </label>
                  <div className={styles.selectWrap}>
                    <select id="auc-sort" name="sort" className={styles.field} defaultValue={filters.sort}>
                      {AUCTION_SORTS.map((sort) => (
                        <option key={sort} value={sort}>
                          {t(SORT_KEY[sort])}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={`${styles.fGroup} ${styles.fSection}`}>
                  <h3 className={styles.fLabel}>{isAr ? 'طريقة البيع' : 'Sales Method'}</h3>
                  <div className={styles.salesSwitch}>
                    <Link href="/listings" className={styles.salesItemLink}>
                      <span>{isAr ? 'بيع مباشر (سعر ثابت)' : 'Fixed Price Listings'}</span>
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M7 17 17 7M9 7h8v8" />
                      </svg>
                    </Link>
                    <span className={styles.salesItemActive}>{isAr ? 'المزادات الحية' : 'Live Auctions'}</span>
                  </div>
                </div>

                <div className={`${styles.fGroup} ${styles.fSection}`}>
                  <label className={styles.fLabel} htmlFor="auc-state">
                    {t('auc.filter.state')}
                  </label>
                  <div className={styles.selectWrap}>
                    <select id="auc-state" name="state" className={styles.field} defaultValue={filters.state}>
                      <option value="">{t('auc.filter.any')}</option>
                      {FILTER_STATES.map((state) => (
                        <option key={state} value={state}>
                          {t(`auc.state.${state}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={`${styles.fGroup} ${styles.fSection}`}>
                  <label className={styles.fLabel} htmlFor="auc-category">
                    {t('auc.filter.category')}
                  </label>
                  <div className={styles.selectWrap}>
                    <select id="auc-category" name="category" className={styles.field} defaultValue={filters.category}>
                      <option value="">{t('auc.filter.any')}</option>
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={styles.fActions}>
                  <button type="submit" className={styles.applyBtn}>
                    {t('auc.filter.apply')}
                  </button>
                </div>
              </NavForm>
            </div>
          </aside>

          <section className={styles.results} aria-label={t('auctions.title')}>
            <div className={styles.statusBar}>
              <p className={styles.statusText}>
                {isAr ? (
                  <>
                    عرض <span className={styles.monoNum}>{visibleCount}</span> من أصل <span className={styles.monoNum}>{totalCount}</span> مزاد
                  </>
                ) : (
                  <>
                    Showing <span className={styles.monoNum}>{visibleCount}</span> of <span className={styles.monoNum}>{totalCount}</span> auctions
                  </>
                )}
              </p>
              <div className={styles.badges}>
                <span className={`${styles.badgeChip} ${styles.badgeVerified}`}>{t('listings.badge.verified')}</span>
                <span className={`${styles.badgeChip} ${styles.badgeCurrency}`}>1 EGP = 1 SPX</span>
              </div>
            </div>

            <RefreshGate fallback={<AuctionSkeletons count={6} />}>
              {auctions === null ? (
                <AuctionSkeletons count={6} />
              ) : (
                <AuctionResults filters={filters} t={t} lang={lang} filtered={filtered} viewer={viewer} all={publicAuctions} />
              )}
            </RefreshGate>
          </section>
        </div>
      </div>
    </main>
  );
}
