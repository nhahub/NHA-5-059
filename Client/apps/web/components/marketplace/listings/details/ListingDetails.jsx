'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import { getSessionUser } from '@/lib/auth/client';
import { getMyPreviews, previewRequestToInspection } from '@/api/previews';
import ListingActions from './ListingActions';
import ListingGallery from './ListingGallery';
import styles from './ListingDetails.module.css';

const SHIPPING_PARTIES = ['seller', 'buyer', 'platform'];
const QUANTITY_MODES = ['fixed', 'dynamic'];
const CONDITIONS = ['new', 'used', 'scrap'];

function yesNoLabel(t, value) {
  if (value === true || value === 'yes') return t('listings.new.yes');
  if (value === false || value === 'no') return t('listings.new.no');
  return '';
}

function buildDetails(t, listing) {
  const conditionLabel = CONDITIONS.includes(listing.condition) ? t(`listings.cond.${listing.condition}`) : listing.condition;
  const quantityMode = listing.quantityMode ?? listing.type;
  const quantityModeLabel = QUANTITY_MODES.includes(quantityMode) ? t(`listings.new.qm.${quantityMode}`) : '';
  const shippingLabel = SHIPPING_PARTIES.includes(listing.shippingResponsibility) ? t(`listings.new.ship.${listing.shippingResponsibility}`) : '';
  const rows = [
    [t('listings.category'), listing.category],
    [t('listings.filter.location'), listing.location],
    [t('listings.filter.condition'), conditionLabel],
    [t('listings.new.f.quantityMode'), quantityModeLabel],
    [t('listings.quantity'), listing.quantity],
    [t('listings.new.f.minQty'), listing.minimumOrder ? `${listing.minimumOrder} ${listing.unit ?? ''}` : ''],
    [t('listings.new.f.shippingIncluded'), yesNoLabel(t, listing.shippingIncluded)],
    [t('listings.new.f.shippingResponsibility'), shippingLabel],
    [t('listings.new.f.country'), listing.country],
    [t('listings.new.f.city'), listing.city],
    [t('listings.new.f.unit'), listing.unit],
  ];
  return rows.filter(([, value]) => value);
}

function getInitials(name) {
  return String(name || 'BK')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'BK';
}

export default function ListingDetails({ listing }) {
  const { t } = usePreferences();
  const [viewerInspection, setViewerInspection] = useState(null);

  useEffect(() => {
    if (!getSessionUser()) return undefined;
    let alive = true;
    getMyPreviews()
      .then((payload) => {
        if (!alive) return;
        const items = Array.isArray(payload?.data) ? payload.data : [];
        const match = items.find((item) => String(item?.listingId ?? '') === String(listing.id));
        setViewerInspection(previewRequestToInspection(match));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [listing.id]);

  const details = buildDetails(t, listing);
  const videos = Array.isArray(listing.videos) ? listing.videos.filter((video) => typeof video === 'string') : [];
  const galleryImages = Array.isArray(listing.images)
    ? listing.images.filter((image) => typeof image === 'string' && image.trim())
    : [];
  const galleryLabels = {
    previous: t('listings.new.prev'),
    next: t('listings.new.next'),
    close: t('listings.close'),
    noImage: t('listings.noImage'),
  };

  const quantityMode = String(listing.quantityMode ?? listing.type ?? '').toUpperCase();
  const statusLabel = listing.status ? String(listing.status).toUpperCase() : 'PUBLISHED';
  const sellerName = listing.companyName || listing.company?.name || listing.sellerName || '';
  const sellerLocation = [listing.city, listing.governorate, listing.country].filter(Boolean).join(', ') || listing.location;

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        {/* Breadcrumb & Status Bar */}
        <nav aria-label="Breadcrumb" className={styles.breadcrumbBar}>
          <div className={styles.breadcrumbLeft}>
            <Link href="/listings" className={styles.backBtn}>
              ← {t('listings.back')}
            </Link>
            <span className={styles.breadcrumbPath}>
              {[listing.category, listing.location].filter(Boolean).join(' / ')}
            </span>
          </div>
          <div className={styles.badgeRow}>
            <span className={styles.statusBadgeSuccess}>{statusLabel}</span>
            {quantityMode && <span className={styles.statusBadgeInfo}>{quantityMode}</span>}
          </div>
        </nav>

        {/* Two-Column Detail Grid */}
        <div className={styles.layout}>
          {/* Left Column */}
          <div className={styles.leftCol}>
            <ListingGallery
              key={listing.id}
              images={galleryImages}
              videos={videos}
              title={listing.title}
              labels={galleryLabels}
            />

            {/* Title & Description */}
            <section className={styles.card}>
              <div className={styles.titleBlock}>
                <h1 className={styles.title}>{listing.title}</h1>
                <div className={styles.metaRow}>
                  {sellerLocation && (
                    <span className={styles.metaItem}>
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      {sellerLocation}
                    </span>
                  )}
                  {listing.createdAt && (
                    <span className={styles.metaItem}>
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                      {new Date(listing.createdAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
              {listing.description && <p className={styles.descriptionText}>{listing.description}</p>}
            </section>

            {/* Technical Specifications */}
            {(details.length > 0 || listing.specification || listing.storageRequirements || listing.defects || listing.quantityNotes) && (
              <section className={styles.card}>
                <h2 className={styles.sectionTitle}>{t('listings.new.f.specification')}</h2>

                {details.length > 0 && (
                  <dl className={styles.specsGrid}>
                    {details.map(([label, value]) => (
                      <div key={label} className={styles.specTile}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                {listing.specification && (
                  <div className={styles.notesCallout}>
                    <div className={styles.notesCalloutBody}>
                      <span className={styles.notesCalloutTitle}>{t('listings.new.f.specification')}</span>
                      <p className={styles.notesCalloutText}>{listing.specification}</p>
                    </div>
                  </div>
                )}

                {listing.storageRequirements && (
                  <div className={styles.notesCallout}>
                    <div className={styles.notesCalloutBody}>
                      <span className={styles.notesCalloutTitle}>{t('listings.edit.storageRequirements')}</span>
                      <p className={styles.notesCalloutText}>{listing.storageRequirements}</p>
                    </div>
                  </div>
                )}

                {listing.defects && (
                  <div className={styles.notesCallout}>
                    <div className={styles.notesCalloutBody}>
                      <span className={styles.notesCalloutTitle}>{t('listings.edit.defects')}</span>
                      <p className={styles.notesCalloutText}>{listing.defects}</p>
                    </div>
                  </div>
                )}

                {listing.quantityNotes && (
                  <div className={styles.notesCallout}>
                    <div className={styles.notesCalloutBody}>
                      <span className={styles.notesCalloutTitle}>{t('listings.notes')}</span>
                      <p className={styles.notesCalloutText}>{listing.quantityNotes}</p>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Seller Company Card */}
            {sellerName && (
              <section className={styles.sellerCard}>
                <div className={styles.sellerLeft}>
                  <div className={styles.sellerAvatar}>{getInitials(sellerName)}</div>
                  <div>
                    <div className={styles.sellerNameRow}>
                      <h2 className={styles.sellerName}>{sellerName}</h2>
                      <span className={styles.verifiedPill}>✓ Verified</span>
                    </div>
                    {sellerLocation && <p className={styles.sellerSub}>{sellerLocation}</p>}
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Sticky Purchase Request Panel */}
          <aside className={styles.stickyCol} aria-label={listing.title}>
            <ListingActions listing={listing} viewerInspection={viewerInspection} />
          </aside>
        </div>
      </div>
    </main>
  );
}
