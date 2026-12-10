'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { deleteListing } from '@/api/listings';
import { ensureAccessToken } from '@/api/client';
import { createPurchaseRequest } from '@/api/purchaseRequests';
import { requestInspection as requestInspectionApi } from '@/api/inspections';
import { getSessionUser, useCompanyVerified } from '@/lib/auth/client';
import { useLoginGate } from '@/components/auth/LoginGate';
import { useVerificationGate } from '@/components/auth/VerificationGate';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import FlairButton from '@bikia/ui/FlairButton';
import InspectionAction from '@/components/marketplace/shared/InspectionAction/InspectionAction';
import { logAction } from '@/lib/log';
import styles from './ListingDetails.module.css';

function toNumber(value) {
  const number = Number(String(value ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(number) ? number : 0;
}

function clampQuantity(value, minimum, maximum) {
  const wanted = toNumber(value) || minimum;
  if (wanted < minimum) return minimum;
  if (maximum > 0 && wanted > maximum) return maximum;
  return wanted;
}

function canViewerManageListing(viewer, listing) {
  if (!viewer || !listing) return false;
  const status = String(listing.status ?? '').toUpperCase();
  if (status === 'SOLD' || status === 'ARCHIVED') return false;
  const creatorId = String(listing.createdById ?? listing.ownerId ?? listing.sellerId ?? '');
  if (creatorId && String(viewer.id ?? viewer.userId ?? '') === creatorId) return true;
  const viewerCompany = String(viewer.companyId ?? '');
  const listingCompany = String(listing.companyId ?? '');
  if (!viewerCompany || !listingCompany || viewerCompany !== listingCompany) return false;
  const roles = Array.isArray(viewer.roles) ? viewer.roles : [];
  return roles.some((role) => ['OWNER', 'ADMIN'].includes(String(role ?? '').toUpperCase()));
}

export default function ListingActions({ listing, viewerInspection }) {
  const { t } = usePreferences();
  const gate = useLoginGate();
  const vgate = useVerificationGate();
  const verification = useCompanyVerified();
  const router = useRouter();
  const [viewer, setViewer] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [buyState, setBuyState] = useState('idle');
  const [buyError, setBuyError] = useState('');

  const isFixed = String(listing.quantityMode ?? listing.type ?? '').toLowerCase() === 'fixed';
  const availableQuantity = toNumber(listing.quantity);
  const minimumOrder = isFixed && availableQuantity > 0 ? availableQuantity : toNumber(listing.minimumOrder) || 1;
  const unitPrice = toNumber(listing.price);
  const [quantity, setQuantity] = useState(String(minimumOrder));
  const [note, setNote] = useState('');
  const requestedQuantity = clampQuantity(quantity, minimumOrder, availableQuantity);
  const estimatedTotal = unitPrice * requestedQuantity;

  const unverified = verification.status === 'done' && !verification.verified;

  const requestInspection = async () => {
    try {
      const payload = await requestInspectionApi({
        action: 'request',
        listingId: String(listing.id),
      });
      logAction('listings.inspectionRequest', { id: String(listing.id), fee: payload?.data?.fee });
      router.refresh();
      return { ok: true, inspection: payload?.data };
    } catch (err) {
      const code =
        err?.data?.code ??
        (String(err?.message ?? '').includes('SPX') ? 'insufficientBalance' : 'unavailableService');
      return { ok: false, code };
    }
  };

  const confirmBuy = async (event) => {
    event.preventDefault();
    if (!gate || !gate.requireLogin('buy')) return;
    if (unverified) {
      vgate?.requireVerification();
      return;
    }
    setBuyState('sending');
    setBuyError('');
    try {
      await createPurchaseRequest({
        listingId: String(listing.id),
        quantity: requestedQuantity,
        noteToSeller: note,
      });
      logAction('listings.purchaseRequest', { id: String(listing.id), quantity: requestedQuantity });
      setBuyState('sent');
    } catch (err) {
      if (err?.data?.code === 'auth' || err?.status === 401) {
        gate?.requireLogin?.('buy');
        setBuyState('idle');
        return;
      }
      setBuyError(
        err?.data?.code ? t(`orders.err.${err.data.code}`) : err?.message || t('orders.err.unavailableService')
      );
      setBuyState('idle');
    }
  };

  useEffect(() => {
    let alive = true;
    const syncViewer = async () => {
      let user = getSessionUser();
      if (!user) {
        await ensureAccessToken();
        user = getSessionUser();
      }
      if (alive) setViewer(user);
    };
    syncViewer();
    window.addEventListener('bikia-auth-change', syncViewer);
    return () => {
      alive = false;
      window.removeEventListener('bikia-auth-change', syncViewer);
    };
  }, []);

  const canManage = canViewerManageListing(viewer, listing);
  const isSold = String(listing.status ?? '').toUpperCase() === 'SOLD';

  const confirmDelete = useCallback(async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteListing(String(listing.id));
      logAction('listings.delete', { id: String(listing.id) });
      setDeleteOpen(false);
      router.push('/dashboard?section=listings');
      router.refresh();
    } catch (err) {
      setDeleteError(err?.message || t('listings.manage.deleteError'));
    } finally {
      setDeleting(false);
    }
  }, [deleting, listing.id, router, t]);

  useEffect(() => {
    if (!deleteOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape' && !deleting) setDeleteOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [deleteOpen, deleting]);

  const step = availableQuantity > 0 && availableQuantity < 5 ? 0.5 : 1;
  const stepQty = (delta) => {
    const next = clampQuantity(requestedQuantity + delta, minimumOrder, availableQuantity);
    setQuantity(String(next));
  };

  return (
    <div className={styles.panelCard}>
      {/* Pricing Header */}
      <div className={styles.pricingHeader}>
        <div>
          <span className={styles.priceLabel}>
            {isFixed ? t('listings.new.qm.fixed') : t('listings.new.qm.dynamic')}
          </span>
          <div className={styles.priceMain}>
            <span className={styles.priceNumber}>{unitPrice.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span>
            <span className={styles.priceUnit}>SPX / {listing.unit}</span>
          </div>
        </div>
        <div className={styles.stockCol}>
          <span className={styles.priceLabel}>{t('listings.quantity')}</span>
          <div className={styles.stockVal}>
            {listing.quantity} {listing.unit}
          </div>
        </div>
      </div>

      {canManage ? (
        <div className={styles.actionStack}>
          <FlairButton href={`/listings/${encodeURIComponent(listing.id)}/edit`} className={styles.primaryBtn}>
            {t('listings.manage.edit')}
          </FlairButton>
          <FlairButton
            type="button"
            className={styles.dangerBtn}
            onClick={() => {
              setDeleteError('');
              setDeleteOpen(true);
            }}
          >
            {t('listings.manage.delete')}
          </FlairButton>
          {deleteOpen &&
            createPortal(
              <div
                className={styles.overlay}
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-listing-title"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget && !deleting) setDeleteOpen(false);
                }}
              >
                <div className={styles.modalPanel}>
                  <h2 id="delete-listing-title" className={styles.sectionTitle}>
                    {t('listings.manage.deleteTitle')}
                  </h2>
                  <p className={styles.notesCalloutText}>{t('listings.manage.deleteText')}</p>
                  {deleteError && <p className={styles.feedbackError}>{deleteError}</p>}
                  <div className={styles.actionStack}>
                    <FlairButton type="button" className={styles.dangerBtn} disabled={deleting} onClick={confirmDelete}>
                      {deleting ? t('listings.manage.deleting') : t('listings.manage.confirmDelete')}
                    </FlairButton>
                    <FlairButton
                      type="button"
                      className={styles.secondaryBtn}
                      disabled={deleting}
                      onClick={() => setDeleteOpen(false)}
                    >
                      {t('listings.manage.keep')}
                    </FlairButton>
                  </div>
                </div>
              </div>,
              document.body
            )}
        </div>
      ) : isSold ? (
        <div className={styles.feedbackSuccess}>{t('listings.manage.status.SOLD')}</div>
      ) : (
        <form onSubmit={confirmBuy} className={styles.actionStack}>
          {/* Quantity Selector */}
          <div className={styles.qtyWrap}>
            <div className={styles.qtyHeader}>
              <label htmlFor="listing-qty-input" className={styles.qtyLabel}>
                {t('listings.buy.qty')} ({listing.unit})
              </label>
              <span className={styles.moqText}>
                {t('listings.new.f.minQty')}: {minimumOrder} {listing.unit}
              </span>
            </div>
            <div className={styles.qtyControls}>
              <button
                type="button"
                className={styles.qtyBtn}
                disabled={isFixed || requestedQuantity <= minimumOrder || buyState === 'sent'}
                onClick={() => stepQty(-step)}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <input
                id="listing-qty-input"
                type="number"
                min={minimumOrder}
                max={availableQuantity || undefined}
                step="any"
                disabled={isFixed || buyState === 'sent'}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className={styles.qtyInput}
              />
              <button
                type="button"
                className={styles.qtyBtn}
                disabled={isFixed || (availableQuantity > 0 && requestedQuantity >= availableQuantity) || buyState === 'sent'}
                onClick={() => stepQty(step)}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          </div>

          {/* Cost Breakdown */}
          <div className={styles.breakdownBox}>
            <div className={styles.breakdownRow}>
              <span>{t('listings.quantity')}</span>
              <span className={styles.breakdownMono}>
                {requestedQuantity} {listing.unit}
              </span>
            </div>
            <div className={styles.breakdownTotal}>
              <span>{t('listings.buy.total')}</span>
              <span className={styles.breakdownTotalVal}>
                {estimatedTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SPX
              </span>
            </div>
          </div>

          {/* Note to Seller */}
          <label className={styles.noteField}>
            <span className={styles.qtyLabel}>{t('orders.noteLabel')}</span>
            <textarea
              maxLength={500}
              rows={2}
              disabled={buyState === 'sent'}
              placeholder={t('orders.notePlaceholder')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={styles.noteTextarea}
            />
          </label>

          {buyState === 'sent' && (
            <div className={styles.feedbackSuccess} role="status">
              {t('orders.requestSent')}
            </div>
          )}
          {buyError && <p className={styles.feedbackError}>{buyError}</p>}

          <span title={unverified ? t('listings.lockedVerification') : undefined}>
            <FlairButton
              type="submit"
              className={styles.primaryBtn}
              disabled={unverified || buyState === 'sending' || buyState === 'sent'}
            >
              {buyState === 'sending' ? t('orders.sending') : t('listings.buy')}
            </FlairButton>
          </span>

          <InspectionAction title={listing.title} inspection={viewerInspection} onRequest={requestInspection} />

          <div className={styles.trustFooter}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2, color: 'var(--neon)' }}>
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>{t('aboutPage.step4Desc')}</span>
          </div>
        </form>
      )}
    </div>
  );
}
