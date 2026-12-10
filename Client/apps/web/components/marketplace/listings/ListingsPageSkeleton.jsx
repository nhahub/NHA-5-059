import Placeholder from '@bikia/ui/Placeholder';
import ListingSkeletons from './ListingSkeletons';
import styles from './listings.module.css';
import filterStyles from './filter-search/filter.module.css';
import sk from '@/components/shared/Skeletons.module.css';

export default function ListingsPageSkeleton() {
  return (
    <main className={styles.page} aria-hidden="true">
      <div className={styles.workspace}>
        <input type="checkbox" id="filters-toggle" className={filterStyles.toggleInput} />

        <div className={styles.mainGrid}>
          <aside className={filterStyles.sidebar}>
            <div className={filterStyles.filterCollapse}>
              <div className={filterStyles.sidePanel}>
                <div className={filterStyles.panelHeading}>
                  <Placeholder className={sk.uFilterLabel} />
                </div>
                <div className={filterStyles.filters}>
                  <div className={filterStyles.fGroup}>
                    <Placeholder className={sk.uFilterLabel} />
                    <Placeholder className={sk.uField42} />
                  </div>
                  <div className={filterStyles.fGroup}>
                    <Placeholder className={sk.uFilterLabel} />
                    <div className={sk.uPills}>
                      <Placeholder className={sk.uPill} />
                      <Placeholder className={sk.uPill} />
                      <Placeholder className={sk.uPill} />
                    </div>
                  </div>
                  <div className={filterStyles.fGroup}>
                    <Placeholder className={sk.uFilterLabel} />
                    <Placeholder className={sk.uField42} />
                  </div>
                  <div className={filterStyles.fGroup}>
                    <Placeholder className={sk.uFilterLabel} />
                    <Placeholder className={sk.uField42} />
                  </div>
                  <div className={filterStyles.fGroup}>
                    <Placeholder className={sk.uFilterLabel} />
                    <Placeholder className={sk.uField42} />
                    <Placeholder className={sk.uField42} />
                  </div>
                  <div className={filterStyles.fGroup}>
                    <Placeholder className={sk.uFilterLabel} />
                    <Placeholder className={sk.uField42} />
                  </div>
                  <div className={filterStyles.fActions}>
                    <Placeholder className={sk.uApply} />
                    <Placeholder className={sk.uReset} />
                  </div>
                </div>
              </div>
            </div>
          </aside>

          <section className={styles.results}>
            <section className={styles.head}>
              <div className={styles.headTop}>
                <div className={styles.headText}>
                  <Placeholder className={sk.uPageTitle} />
                  <Placeholder className={sk.uPageSub} />
                </div>
                <div className={styles.headActions}>
                  <Placeholder className={sk.uBtn54} />
                </div>
              </div>
              <div className={styles.searchCard}>
                <div className={styles.searchBar}>
                  <Placeholder className={sk.uSearchPill} />
                  <Placeholder className={sk.uBtn44} />
                </div>
              </div>
            </section>

            <ListingSkeletons count={8} />
            <div className={styles.pagerBar}>
              <div className={sk.uBtnRow}>
                <Placeholder className={sk.uBtn44} />
                <Placeholder className={sk.uBtn44} />
                <Placeholder className={sk.uBtn44} />
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
