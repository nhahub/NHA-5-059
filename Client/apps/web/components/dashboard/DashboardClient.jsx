'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import { ensureAccessToken, getAccessToken } from '@/api/client';
import { getDashboardStats } from '@/api/dashboard';
import { deleteListing, getArchivedListings, unarchiveListing } from '@/api/listings';
import { cancelAuction, getMyArchivedAuctions, setAuctionArchived } from '@/api/auctions';
import FlairButton from '@bikia/ui/FlairButton';
import {
  getAddresses,
  getCompanyMembers,
  getSession as fetchClientMe,
  removeCompanyMember,
  updateCompanyProfile,
  updateProfile,
  uploadAvatar,
} from '@/api/auth';
import { sendInvitation } from '@/api/invitations';
import { confirmOrderDelivery, reportOrderNotReceived } from '@/api/orders';
import SupportChatWidget from '@/components/support/SupportChatWidget';
import { getSessionUser, submitLogout } from '@/lib/auth/client';
import { writeProfileUpdate } from '@/lib/profile-update';
import ProfileClient from '@/components/profile/ProfileClient';
import WalletSection from './WalletSection';
import CountUp from '@/components/home/CountUp';
import Reveal from '@/components/home/Reveal';
import ListingCard from '@/components/marketplace/listings/ListingCard';
import Pagination from '@/components/marketplace/listings/Pagination';
import AuctionCard from '@/components/marketplace/auctions/AuctionCard';
import { AUCTION_SETTLEMENT_STATES, auctionState } from '@bikia/catalog/auctions';
import { EmptySection, SettingsSection } from '../../../Dashboard/components/shared/Header/Header';
import SidebarBrandBadge from '../../../Dashboard/components/shared/SidebarBrandBadge';
import StatCard from '../../../Dashboard/components/shared/StatCard';
import { governoratesFor } from '@bikia/i18n/dictionaries';
import DeliveryPickup from '../../../Dashboard/components/shared/sections/Delivery/DeliveryPickup';
import DashboardChats from '../chat/DashboardChats';
import FavoritesGrid from '../../../Dashboard/components/shared/sections/Favourites/Favourites';
import AdminAddresses from '../../../Dashboard/components/shared/sections/AdminAddresses/AdminAddresses';
import NotificationsSection from './NotificationsSection';
import PermissionsSection from '../../../Dashboard/components/shared/sections/Permissions/Permissions';
import CompanyVerification from '../../../Dashboard/components/shared/sections/CompanyVerification/CompanyVerification';
import { ConfirmDialog, Modal, Toast } from '../../../Dashboard/components/shared/sections/Orders/components/Feedback';
import RoleBadge from '../../../Dashboard/components/shared/RoleBadge/RoleBadge';
import WebsiteAdminDashboard, { ManagementPanel } from '../../../Dashboard/components/roles/WebsiteAdminDashboard/WebsiteAdminDashboard';
import PreviewRequests from './PreviewRequests';
import SupportOverviewSection from '../../../Dashboard/components/roles/SupportDashboard/SupportOverview';
import SupportTicketsSection from '../../../Dashboard/components/roles/SupportDashboard/SupportTickets';
import SupportInbox from '../../../Dashboard/components/roles/SupportDashboard/SupportInbox';
import { SupportReviewAuctions, SupportReviewListings } from '../../../Dashboard/components/roles/SupportDashboard/SupportReviews';
import BuyerSellerDashboard, { BuyerSellerOrdersView } from './BuyerSellerDashboard';
import { SkeletonCards, SkeletonStatGrid, SkeletonTiles, SkeletonChartPanel, SkeletonActivityList, SkeletonRequestCards, SkeletonOrdersBoard } from './DashboardSkeletons';
import OrderPaymentGate from '@/components/orders/OrderPaymentGate';
import { getBuyerAuctionSourceId, getBuyerOrderAction } from './buyer-order-utils';
import { useUserNotificationsState } from '@/components/providers/UserNotificationsProvider';
import { getUnreadNotificationTargets, orderHasUnreadNotification, orderMatchesRef } from '../navbar/notification-targets';
import LanguageSwitch from '../navbar/LanguageSwitch';
import ThemeToggle from '../navbar/ThemeToggle';
import {
  ComboRevenueChart,
  OutcomeSplineChart,
  RangePills,
  RankedProgressCard,
  SegmentedDonutCard,
  VerticalStageBarsCard,
} from '../../../Dashboard/components/shared/AnalyticsCharts';

async function authHeaders() {
  const token = await ensureAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function refreshDashboardStats() {
  window.dispatchEvent(new CustomEvent('bikia:stats-refresh'));
}

function goToDashboardSection(section) {
  window.history.replaceState(null, '', `/dashboard?section=${section}`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

const STATUS_ICON = {
  completed: 'check',
  pending: 'clock',
  processing: 'spark',
  active: 'tag',
  rejected: 'close',
  cancelled: 'close',
};

const SELLER_ROLES = ['SELLER', 'SELLER_BUYER', 'COMPANY_OWNER', 'COMPANY_ADMIN'];

const COMPANY_ROLES = [
  'COMPANY_OWNER',
  'OWNER_COMPANY',
  'OWNER',
  'COMPANY_ADMIN',
  'ADMIN_COMPANY',
  'ADMIN',
];

const OWNER_ROLES = ['COMPANY_OWNER', 'OWNER_COMPANY', 'OWNER'];

function roleKind(role) {
  if (role === 'BUYER') return 'BUYER';
  if (role === 'DRIVER') return 'DRIVER';
  if (SELLER_ROLES.includes(role)) return 'SELLER';
  return 'SUPPORT';
}

function memberId(member) {
  return member?.id ?? member?.email ?? '';
}

function ActivityItem({ activity }) {
  const { t, date } = useFormat();
  const when = date(activity.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <li className={"db-activity"}>
      <span className={`db-activityIcon db-tone_${activity.status}`}>
        <DashIcon name={STATUS_ICON[activity.status] ?? 'clock'} size={18} />
      </span>
      <div className={"db-activityBody"}>
        <p className={"db-activityTitle"}>{t(activity.titleKey)}</p>
        <p className={"db-activityMeta"}>
          {activity.name && (
            <Link href={activity.href} className={"db-activityLink"}>
              {activity.name}
            </Link>
          )}
          <time dateTime={activity.at}>{when}</time>
        </p>
      </div>
      <StatusPill status={activity.status} />
    </li>
  );
}

function RecentListingsTable({ stats, buyerOrders = [], role, onNavigate }) {
  const { t, number, money } = useFormat();
  const isBuyer = role === 'BUYER' || role === 'DRIVER';
  const rows = isBuyer ? buyerOrders.slice(0, 5) : (stats.myListings ?? []).slice(0, 5);
  const title = isBuyer ? t('bd.nav.orders') : t('nav.myListings');
  const sub = isBuyer ? t('bd.stat.ordersSub') : t('bd.stat.listingsSub');
  const targetSection = isBuyer ? 'orders' : 'listings';

  const statusTone = (raw) => {
    const val = String(raw ?? '').toUpperCase();
    if (['PUBLISHED', 'PAID', 'COMPLETED', 'DELIVERED'].includes(val)) return 'success';
    if (['REJECTED', 'CANCELLED', 'EXPIRED'].includes(val)) return 'danger';
    return 'warning';
  };

  if (!rows.length) {
    return (
      <div className={"db-tableCard"}>
        <div className={"db-tableHead"}>
          <div>
            <h3 className={"db-tableTitle"}>{title}</h3>
            <p className={"db-tableSub"}>{sub}</p>
          </div>
          {onNavigate && (
            <button type="button" className={"db-textLink"} onClick={() => onNavigate(targetSection)}>
              {t('bd.act.viewAll')}
            </button>
          )}
        </div>
        <div className={"db-tableWrap"}>
          <EmptySection title={title} message={t('dash.common.noData')} t={t} />
        </div>
      </div>
    );
  }

  return (
    <section className={"db-tableCard"} aria-label={title}>
      <div className={"db-tableHead"}>
        <div>
          <h3 className={"db-tableTitle"}>{title}</h3>
          <p className={"db-tableSub"}>{sub}</p>
        </div>
        {onNavigate && (
          <button type="button" className={"db-textLink"} onClick={() => onNavigate(targetSection)}>
            {t('bd.act.viewAll')}
          </button>
        )}
      </div>
      <div className={"db-tableWrap"}>
        <table className={"db-table"}>
          <thead>
            <tr>
              <th scope="col">{t('nav.listings')}</th>
              <th scope="col">{isBuyer ? t('dash.permissions.seller') : t('bd.stat.listings')}</th>
              <th scope="col">{t('bd.stat.orders')}</th>
              <th scope="col">{t('bd.stat.sales')}</th>
              <th scope="col">{t('bd.chart.overview')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const thumb = isBuyer ? item.image : (item.media?.[0]?.url ?? item.image ?? null);
              const href = isBuyer ? item.href : `/listings/${encodeURIComponent(item.id)}`;
              const label = item.title || item.materialName || t('nav.listings');
              const meta = isBuyer
                ? (item.seller || '—')
                : (item.categoryName || item.category?.name || item.pricingType || '—');
              const qtyVal = item.quantity ?? item.availableQuantity ?? item.totalQuantity;
              const qtyUnit = item.unit || item.quantityUnit || '';
              const qtyText = qtyVal != null ? `${number(qtyVal)} ${qtyUnit}`.trim() : '—';
              const priceVal = isBuyer
                ? item.amount
                : (item.price ?? item.unitPrice ?? item.startingPrice ?? 0);
              const statusText = isBuyer
                ? t(`bd.status.${orderDisplayStatus(item)}`)
                : listingStatusLabel(t, item.status);
              const tone = statusTone(isBuyer ? orderDisplayStatus(item) : item.status);
              return (
                <tr key={item.id}>
                  <td>
                    <div className={"db-tableItem"}>
                      {thumb && <img src={thumb} alt="" className={"db-tableThumb"} />}
                      {href ? (
                        <Link href={href} className={"db-tableItemName"}>{label}</Link>
                      ) : (
                        <span className={"db-tableItemName"}>{label}</span>
                      )}
                    </div>
                  </td>
                  <td>{meta}</td>
                  <td className={"db-tableNum"}>{qtyText}</td>
                  <td className={"db-tableNum"}>{money(priceVal)}</td>
                  <td>
                    <span className={"db-statusPill"} data-tone={tone}>{statusText}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function buildUserAnalyticsView(stats, range, role) {
  const periods = stats?.analytics?.periods;
  if (periods && periods[range]) return periods[range];
  const fallbackMap = {
    '7d': stats?.chart?.days7,
    '30d': stats?.chart?.days30,
    '90d': stats?.chart?.days90,
    '12m': stats?.chart?.monthly,
  };
  const series = fallbackMap[range] ?? stats?.chart?.monthly ?? [];
  const completed = Number(stats?.orders?.completed ?? 0);
  const pending = Number(stats?.orders?.pending ?? 0);
  const totalOrders = Math.max(completed + pending, Number(stats?.orders?.total ?? 0));
  const cancelled = Math.max(0, totalOrders - completed - pending);
  return {
    series,
    summary: {
      totalOrders,
      completedOrders: completed,
      inProgressOrders: pending,
      cancelledOrders: cancelled,
      completionPct: totalOrders > 0 ? Math.round((completed / totalOrders) * 100) : 0,
      completedValue: role === 'BUYER' ? Number(stats?.totals?.purchases ?? 0) : Number(stats?.totals?.sales ?? 0),
    },
    outcomeMix: {
      total: totalOrders,
      completed,
      pending,
      awaitingPayment: 0,
      cancelled,
      completedValue: role === 'BUYER' ? Number(stats?.totals?.purchases ?? 0) : Number(stats?.totals?.sales ?? 0),
    },
    topListings: [],
  };
}

function UserAnalyticsSection({ stats, role, activeRole, loading = false, monthlyActivity }) {
  const { t, lang, money, number, fill } = useFormat();
  const [range, setRange] = useState('30d');
  const resolvedRole = activeRole ?? role;
  const isBuyerLike = resolvedRole === 'BUYER' || resolvedRole === 'DRIVER';
  const isSellerCapable = SELLER_ROLES.includes(resolvedRole) || COMPANY_ROLES.includes(resolvedRole);

  if (loading) {
    return (
      <div className={"db-analyticsGrid"}>
        <div className={"db-analyticsMain"}><SkeletonChartPanel /></div>
        <div className={"db-analyticsMid"}><SkeletonTiles /></div>
        <div className={"db-analyticsSide"}><SkeletonTiles /></div>
      </div>
    );
  }

  const period = buildUserAnalyticsView(stats, range, resolvedRole);
  const series = period.series ?? [];
  const summary = period.summary ?? {};
  const mix = period.outcomeMix ?? {};
  const pipeline = stats?.analytics?.listingPipeline ?? {};
  const rangeOptions = [
    { key: '7d', label: t('bd.chart.range7d') },
    { key: '30d', label: t('bd.chart.range30d') },
    { key: '90d', label: t('bd.chart.range90d') },
    { key: '12m', label: t('bd.chart.range12m') },
  ];
  const rangeSubs = {
    '7d': t('bd.chart.last7d'),
    '30d': t('bd.chart.last30d'),
    '90d': t('bd.chart.last90d'),
    '12m': t('bd.chart.last12m'),
  };
  const outcomeSeries = [
    { key: 'completed', label: t('bd.status.completed'), color: 'var(--chart-1)', total: summary.completedOrders ?? 0 },
    { key: 'inProgress', label: t('bd.chart.inProgress'), color: 'var(--chart-2)', total: summary.inProgressOrders ?? 0 },
    { key: 'cancelled', label: t('bd.status.cancelled'), color: 'var(--chart-3)', total: summary.cancelledOrders ?? 0 },
  ];
  const outcomeSegments = [
    { key: 'completed', label: t('bd.status.completed'), value: mix.completed ?? 0, color: 'var(--chart-1)' },
    { key: 'awaiting', label: t('bd.chart.awaitingPay'), value: mix.awaitingPayment ?? 0, color: 'color-mix(in srgb, var(--chart-1) 45%, var(--chart-card, #fff))' },
    { key: 'pending', label: t('bd.status.pending'), value: mix.pending ?? 0, color: 'var(--chart-2)' },
    { key: 'cancelled', label: t('bd.status.cancelled'), value: mix.cancelled ?? 0, color: 'var(--chart-3)' },
  ];
  const listingItems = [
    { key: 'published', label: t('bd.chart.published'), value: pipeline.published ?? 0, color: 'var(--chart-1)' },
    { key: 'pending', label: t('bd.chart.pendingReview'), value: pipeline.pendingReview ?? 0, color: 'var(--chart-2)' },
    { key: 'sold', label: t('bd.chart.soldArchived'), value: pipeline.soldOrArchived ?? 0, color: 'var(--chart-4)' },
    { key: 'draft', label: t('bd.chart.draft'), value: pipeline.draftOrPaused ?? 0, color: 'var(--chart-5)' },
  ];
  const salesTotal = series.reduce((acc, pt) => acc + Number(pt.sales ?? 0), 0);
  const buyTotal = series.reduce((acc, pt) => acc + Number(pt.purchases ?? 0), 0);
  const outcomeSub = fill(t('bd.chart.outcomeSummary'), {
    pct: number(summary.completionPct ?? 0),
    total: number(summary.totalOrders ?? 0),
  });
  const mixSub = fill(t('bd.chart.completedWorth'), { amount: money(mix.completedValue ?? 0) });
  const volumeSub = fill(t('bd.chart.volumeSub'), { sales: money(salesTotal), purchases: money(buyTotal) });

  return (
    <div className={"bk-ana"}>
      <div className={"bk-sectionBar"}>
        <div>
          <h2 className={"bk-sectionHeading"}>{t('bd.chart.title')}</h2>
          <p className={"bk-sectionSub"}>{rangeSubs[range]}</p>
        </div>
        <RangePills value={range} onChange={setRange} options={rangeOptions} ariaLabel={t('bd.chart.range')} />
      </div>

      <div className={"bk-grid2"}>
        <OutcomeSplineChart title={t('bd.chart.ordersOutcome')} subtitle={outcomeSub} points={series} seriesConfig={outcomeSeries} range={range} language={lang} emptyText={t('bd.chart.emptyText')} />
        <SegmentedDonutCard title={t('bd.chart.outcomeMix')} subtitle={mixSub} centerLabel={t('bd.orders')} segments={outcomeSegments} language={lang} emptyText={t('bd.donut.empty')} />
      </div>

      <div className={"bk-grid2"}>
        <ComboRevenueChart title={t('bd.chart.volumeCombo')} subtitle={volumeSub} points={series} barKey={isBuyerLike ? 'purchases' : 'sales'} lineKey={isBuyerLike ? 'orders' : 'purchases'} barLabel={isBuyerLike ? t('bd.purchases') : t('bd.sales')} lineLabel={isBuyerLike ? t('bd.orders') : t('bd.purchases')} range={range} language={lang} unitLabel={t('auc.unit.egp')} emptyText={t('bd.chart.emptyText')} />
        <RankedProgressCard title={t('bd.chart.topMaterials')} subtitle={t('bd.chart.topMaterialsSub')} items={period.topListings ?? []} language={lang} unitLabel={t('auc.unit.egp')} emptyText={t('bd.chart.empty')} />
      </div>

      <div className={"bk-grid2"}>
        {isSellerCapable && (
          <VerticalStageBarsCard title={t('bd.chart.listingPipeline')} subtitle={t('bd.chart.listingPipelineSub')} items={listingItems} language={lang} />
        )}
        {monthlyActivity}
      </div>
    </div>
  );
}

function DashboardOverview({ stats, role, activeRole, onNavigate, loading = false }) {
  const { t } = useFormat();
  const isBuyerLike = role === 'BUYER' || role === 'DRIVER';
  const ordersAvailable = isBuyerLike
    ? stats.availability.buyerOrders || stats.availability.auctions
    : stats.availability.orders;
  const buyerOrders = buildBuyerOrders(stats.buyerRequests ?? [], stats.buyerAuctionOrders ?? []);
  const resolvedRole = activeRole ?? role;
  const header = <DashboardHeader title={t('dash.nav.overview')} role={resolvedRole} t={t} />;
  const listingsTable = (
    <RecentListingsTable stats={stats} buyerOrders={buyerOrders} role={role} onNavigate={onNavigate} />
  );
  const monthlyNode = loading ? <SkeletonTiles /> : <MonthlyActivity stats={stats} role={resolvedRole === 'SELLER_BUYER' || COMPANY_ROLES.includes(resolvedRole) ? 'SELLER_BUYER' : role} />;
  const analyticsPanel = (
    <UserAnalyticsSection stats={stats} role={role} activeRole={resolvedRole} loading={loading} monthlyActivity={monthlyNode} />
  );

  if (resolvedRole === 'SELLER_BUYER' || COMPANY_ROLES.includes(resolvedRole)) {
    return (
      <BuyerSellerDashboard header={header} statsGrid={loading ? <SkeletonStatGrid /> : <StatisticsGrid stats={stats} role="SELLER_BUYER" />} analyticsPanel={analyticsPanel} recentListings={loading ? <SkeletonTiles /> : listingsTable} recentActivity={loading ? <SkeletonActivityList /> : <RecentActivity activity={stats.activity} available={ordersAvailable} role="SELLER_BUYER" />} incomingRequests={loading ? <SkeletonRequestCards /> : <IncomingRequests requests={stats.incoming} total={stats.pendingRequests} available={stats.availability.orders} />} buyerOrdersPreview={loading ? <SkeletonRequestCards /> : <BuyerOrdersPreview orders={buyerOrders} available={ordersAvailable} />} />
    );
  }

  return (
    <div className={"db-root"}>
      {header}
      {loading ? <SkeletonStatGrid /> : <StatisticsGrid stats={stats} role={role} />}
      {analyticsPanel}
      <div className={"db-bottomGrid"}>
        <div className={"db-bottomMain"}>
          {loading ? <SkeletonTiles /> : listingsTable}
        </div>
        <div className={"db-bottomSide"}>
          {loading ? <SkeletonActivityList /> : <RecentActivity activity={stats.activity} available={ordersAvailable} role={role} />}
        </div>
      </div>
      {isBuyerLike ? (
        loading ? <SkeletonRequestCards /> : <BuyerOrdersPreview orders={buyerOrders} available={ordersAvailable} />
      ) : (
        loading ? <SkeletonRequestCards /> : <IncomingRequests requests={stats.incoming} total={stats.pendingRequests} available={stats.availability.orders} />
      )}
    </div>
  );
}



function DashboardHeader({ title = '', role = '', t, showMarketLinks = true }) {
  const canSell = SELLER_ROLES.includes(role);
  const isStaff = role === 'SUPPORT' || role === 'PLATFORM_ADMIN';
  return (
    <header className={"db-header"}>
      <div className={"db-titleRow"}>
        {title && <DashboardTitle title={title} />}
        {role && t && <RoleBadge t={t} role={role} />}
      </div>
      <div className={"db-headerActions"}>
        {showMarketLinks && !isStaff && t && <Link href="/listings" className={"db-headerBtn"}>{t('nav.listings')}</Link>}
        {showMarketLinks && !isStaff && t && <Link href="/auctions" className={"db-headerBtn"}>{t('nav.auctions')}</Link>}
        {showMarketLinks && !isStaff && t && canSell && <Link href="/listings/new" className={"db-headerBtn db-headerBtnPrimary"}>{t('nav.addListing')}</Link>}
        <LanguageSwitch />
        <ThemeToggle />
      </div>
    </header>
  );
}

const PATHS = {
  home: (
    <>
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5 10v10h14V10" />
      <path d="M10 20v-6h4v6" />
    </>
  ),
  orders: (
    <>
      <path d="M7 3h10a2 2 0 0 1 2 2v15l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2Z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  auctions: (
    <>
      <path d="m14 13-8.5 8.5a2.1 2.1 0 0 1-3-3L11 10" />
      <path d="m16 16 6-6" />
      <path d="m8 8 6-6" />
      <path d="m9 7 8 8" />
      <path d="m21 11-8-8" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.6-9.2-9.4A5 5 0 0 1 12 6.6a5 5 0 0 1 9.2 4C19.5 15.4 12 20 12 20Z" />,
  pin: (
    <>
      <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  truck: (
    <>
      <path d="M2 6h11v10H2zM13 9h4.5L21 12.5V16h-8" />
      <circle cx="6.5" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
    </>
  ),
  chat: (
    <>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12Z" />
      <path d="M8.5 11h7M8.5 14.5h4" />
    </>
  ),
  bell: (
    <>
      <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  tickets: (
    <>
      <path d="M4 14v3a2 2 0 0 0 2 2h1v-5H6a2 2 0 0 0-2 0" />
      <path d="M20 14v3a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 0" />
      <path d="M4 14a8 8 0 0 1 16 0" />
      <path d="M12 6a3 3 0 0 0-3 3" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20.5c0-3.9 3.6-6.5 8-6.5s8 2.6 8 6.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20.5c0-3.4 2.7-5.7 6-5.7s6 2.3 6 5.7" />
      <path d="M16 5.2a3.2 3.2 0 0 1 0 6.1M17.5 14.8c2.2.6 3.5 2.4 3.5 5.7" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </>
  ),
  logout: (
    <>
      <path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="m16 8 4 4-4 4M20 12H9" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  chevron: <path d="m9 6 6 6-6 6" />,
  deals: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.8 2.8L16.5 9.5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  trend: (
    <>
      <path d="M3 17 9.5 10.5l4 4L21 7" />
      <path d="M15 7h6v6" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v3" />
      <path d="M4 7.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 1 4 7.5Z" />
      <circle cx="16.5" cy="13.5" r="1.2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  inbox: (
    <>
      <path d="M3 13.5 5.8 5.8A2 2 0 0 1 7.7 4.5h8.6a2 2 0 0 1 1.9 1.3L21 13.5" />
      <path d="M3 13.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4.5h-5.2a2 2 0 0 1-1.8 1.2h-4a2 2 0 0 1-1.8-1.2H3Z" />
    </>
  ),
  tag: (
    <>
      <path d="M3 12.2V4a1 1 0 0 1 1-1h8.2a1 1 0 0 1 .7.3l8 8a1 1 0 0 1 0 1.4l-7.2 7.2a1 1 0 0 1-1.4 0l-8-8a1 1 0 0 1-.3-.7Z" />
      <circle cx="8" cy="8" r="1.4" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4" />
      <path d="M4 20h16" />
      <path d="m8 15 3-4 3 2 4-6" />
    </>
  ),
  spark: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />,
  building: (
    <path d="M3 21h18M5 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M10 21v-4h4v4M8 7h2M8 11h2M8 15h2M14 7h2M14 11h2M14 15h2" />
  ),
  play: <path d="M8 5.5v13l11-6.5-11-6.5Z" />,
};

function DashIcon({ name, size = 20, className, strokeWidth = 1.8 }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}

function DashboardShell({ children, activeSection, onNavigate, role, profile }) {
  const { t } = usePreferences();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const previous = document.body.style.overflow;
    const trigger = triggerRef.current;
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
      trigger?.focus();
    };
  }, [open]);

  const navigate = (section) => {
    if (section) onNavigate(section);
    setOpen(false);
  };

  return (
    <div className={"db-page"} data-collapsed={collapsed ? 'true' : undefined}>
      <div className={"db-shell"}>
        <DashboardSidebar activeSection={activeSection} onNavigate={navigate} role={role} profile={profile} collapsed={collapsed} onToggleCollapse={() => setCollapsed((prev) => !prev)} />

        <div className={"db-main"}>
          <div className={"db-mobileBar"}>
            <button ref={triggerRef} type="button" className={"db-menuBtn"} aria-expanded={open} aria-controls="dash-drawer" onClick={() => setOpen(true)}>
              <DashIcon name="menu" size={20} />
              {t('bd.nav.menu')}
            </button>
          </div>
          {children}
        </div>
      </div>

      <div className={`${"db-backdrop"} ${open ? "db-backdropOpen" : ''}`} onClick={() => setOpen(false)} />
      <div id="dash-drawer" className={`${"db-drawer"} ${open ? "db-drawerOpen" : ''}`} role="dialog" aria-modal="true" aria-label={t('bd.nav.menu')} inert={!open}>
        <div className={"db-drawerHead"}>
          <strong>{t('bd.nav.menu')}</strong>
          <button ref={closeRef} type="button" className={"db-closeBtn"} aria-label={t('bd.nav.close')} onClick={() => setOpen(false)}>
            <DashIcon name="close" size={20} />
          </button>
        </div>
        <NavList activeSection={activeSection} onNavigate={navigate} role={role} />
      </div>
    </div>
  );
}

function NavItem({ item, active, onNavigate, unread = false }) {
  const { t } = usePreferences();
  const label = t(item.labelKey ?? `bd.nav.${item.key}`);
  const content = (
    <>
      <span className={"db-icon"}>
        <DashIcon name={item.icon} size={22} />
      </span>
      <span className={"db-label"}>{label}</span>
      {unread && <span className={"db-navDot"} aria-hidden="true" />}
    </>
  );

  if (item.section) {
    return (
      <li>
        <button type="button" className={`${"db-item"} ${active ? "db-itemActive" : ''}`} aria-current={active ? "page" : undefined} title={label} onClick={() => onNavigate(item.section)}>
          {content}
        </button>
      </li>
    );
  }

  return (
    <li>
      <Link href={item.href} className={`${"db-item"} ${active ? "db-itemActive" : ''}`} aria-current={active ? 'page' : undefined} title={label} onClick={() => onNavigate(null)}>
        {content}
      </Link>
    </li>
  );
}

function NavList({ activeSection, onNavigate, role }) {
  const { t } = usePreferences();
  const pathname = usePathname();
  const navItems = navItemsForRole(role);
  const notifications = useUserNotificationsState();
  const { sections: unreadSections } = getUnreadNotificationTargets(notifications.items);

  return (
    <nav className={"db-nav"} aria-label={t('bd.nav.label')}>
      <ul className={"db-list"}>
        {navItems.map((item) => {
          const active = isActive(item, pathname, activeSection);
          return (
            <NavItem
              key={item.key}
              item={item}
              active={active}
              onNavigate={onNavigate}
              unread={!active && Boolean(item.section && unreadSections.has(item.section))}
            />
          );
        })}
      </ul>
      <div className={"db-divider"} role="presentation" />
      {role !== 'SUPPORT' && role !== 'COMPANY_ADMIN' && (
        <Link href="/dashboard/chats" className={"db-sideHelp"} onClick={() => onNavigate(null)}>
          <span className={"db-sideHelpIcon"}>
            <DashIcon name="chat" size={18} />
          </span>
          <span className={"db-sideHelpText"}>
            <strong>{t('bd.nav.chat')}</strong>
            <small>{t('chat.title')}</small>
          </span>
          <DashIcon name="chevron" size={16} className={"db-flipIcon"} />
        </Link>
      )}
      <form action="/api/auth/logout" method="post" className={"db-logoutForm"} onSubmit={submitLogout}>
        <button type="submit" className={`${"db-item"} ${"db-itemLogout"}`} title={t('bd.nav.logout')}>
          <span className={"db-icon"}>
            <DashIcon name="logout" size={22} className={"db-flip"} />
          </span>
          <span className={"db-label"}>{t('bd.nav.logout')}</span>
        </button>
      </form>
    </nav>
  );
}

function DashboardSidebar({ activeSection, onNavigate, role, profile, collapsed, onToggleCollapse }) {
  const { t } = usePreferences();
  const accountName = profile?.name || profile?.company?.name || 'Bikia';
  return (
    <aside className={"db-rail"}>
      <div className={"db-dock"}>
        <div className={"db-sideWorkspace"}>
          <Link href="/" className={"db-sideBrandLink"} aria-label={t('nav.home')}>
            <SidebarBrandBadge />
            <div className={"db-sideMeta"}>
              <strong>BIKIA</strong>
              <span>{accountName}</span>
            </div>
          </Link>
          <button type="button" className={"db-sideToggle"} aria-label={t('bd.nav.menu')} aria-pressed={collapsed} onClick={onToggleCollapse}>
            <DashIcon name="chevron" size={16} className={collapsed ? 'db-flipIcon' : ''} />
          </button>
        </div>
        <NavList activeSection={activeSection} onNavigate={onNavigate} role={role} />
      </div>
    </aside>
  );
}

const LISTING_STATUS_TONE = {
  PUBLISHED: 'completed',
  PENDING_AI_REVIEW: 'pending',
  PENDING_MANUAL_REVIEW: 'pending',
  REJECTED: 'rejected',
  PAUSED: 'pending',
  DRAFT: 'pending',
  SOLD: 'active',
  ARCHIVED: 'cancelled',
};

const LISTING_GROUP_ORDER = [
  { key: 'PUBLISHED', statuses: ['PUBLISHED'] },
  { key: 'PENDING_MANUAL_REVIEW', statuses: ['PENDING_AI_REVIEW', 'PENDING_MANUAL_REVIEW'] },
  { key: 'DRAFT', statuses: ['DRAFT'] },
  { key: 'REJECTED', statuses: ['REJECTED'] },
  { key: 'PAUSED', statuses: ['PAUSED'] },
  { key: 'SOLD', statuses: ['SOLD'] },
];

function listingStatusLabel(t, status) {
  const normalized = String(status ?? '').toUpperCase();
  if (normalized in LISTING_STATUS_TONE) return t(`listings.manage.status.${normalized}`);
  return String(status ?? '');
}

function groupListingsByStatus(listings) {
  const buckets = new Map();
  listings.forEach((listing) => {
    const status = String(listing.status ?? '').toUpperCase();
    const group = LISTING_GROUP_ORDER.find((item) => item.statuses.includes(status));
    const key = group ? group.key : 'OTHER';
    const bucket = buckets.get(key) ?? [];
    bucket.push(listing);
    buckets.set(key, bucket);
  });
  const keys = [...LISTING_GROUP_ORDER.map((item) => item.key), 'OTHER'];
  return keys
    .filter((key) => buckets.has(key))
    .map((key) => ({ key, items: buckets.get(key) }));
}

function normalizeArchivedCard(listing) {
  const mediaImages = Array.isArray(listing.media)
    ? listing.media
        .filter((item) => item?.url && String(item.type ?? '').toUpperCase() !== 'VIDEO')
        .map((item) => item.url)
    : [];
  return {
    ...listing,
    href: null,
    category: listing.category?.name ?? listing.category ?? '',
    price: Number(listing.price ?? 0).toLocaleString('en-US'),
    images: mediaImages.length ? mediaImages : (listing.images ?? []),
  };
}

const MY_ITEMS_PAGE_SIZE = 12;

function useClientPagination(items, deps = []) {
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  const totalPages = Math.max(1, Math.ceil(items.length / MY_ITEMS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = items.slice((safePage - 1) * MY_ITEMS_PAGE_SIZE, safePage * MY_ITEMS_PAGE_SIZE);
  return { page: safePage, totalPages, setPage, paged };
}

function MyListings({ listings = [], currentUserId = '', canManageCompany = false, onDeleted, onRestored, loading = false }) {
  const { t } = useFormat();
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [toast, setToast] = useState(null);
  const [inArchive, setInArchive] = useState(false);
  const [activeGroup, setActiveGroup] = useState('ALL');
  const [archived, setArchived] = useState([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [restoringId, setRestoringId] = useState('');

  const labels = {
    noImage: t('listings.noImage'),
    favorite: t('listings.favorite'),
    removeFavorite: t('listings.removeFavorite'),
    viewDetails: t('listings.viewDetails'),
    quantity: t('listings.quantity'),
    currency: t('auc.unit.egp'),
  };

  const loadArchived = useCallback(async () => {
    setArchiveLoading(true);
    try {
      const res = await getArchivedListings();
      setArchived(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setArchived([]);
    } finally {
      setArchiveLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArchived();
  }, [loadArchived]);

  const confirmDelete = async () => {
    if (!confirmTarget || busyId) return;
    const targetId = confirmTarget.id;
    setBusyId(targetId);
    try {
      await deleteListing(targetId);
      setConfirmTarget(null);
      onDeleted?.(targetId);
      setToast({ text: t('listings.manage.archive.archived'), k: Date.now() });
      loadArchived();
    } catch (err) {
      setToast({ text: err?.message || t('listings.manage.archive.archiveError'), type: 'error', k: Date.now() });
    } finally {
      setBusyId('');
    }
  };

  const restoreListing = async (listingId) => {
    if (restoringId) return;
    setRestoringId(listingId);
    try {
      const res = await unarchiveListing(listingId);
      const status = String(res?.data?.status ?? '');
      setArchived((current) => current.filter((item) => String(item.id) !== String(listingId)));
      onRestored?.(listingId);
      setToast({
        text: status === 'PUBLISHED'
          ? t('listings.manage.archive.restoredPublished')
          : t('listings.manage.archive.restoredReview'),
        k: Date.now(),
      });
    } catch (err) {
      setToast({ text: err?.message || t('listings.manage.archive.restoreError'), type: 'error', k: Date.now() });
    } finally {
      setRestoringId('');
    }
  };

  const renderCard = (listing, archivedView) => {
    const status = String(listing.status ?? 'PUBLISHED').toUpperCase();
    const creatorId = String(listing.createdById ?? listing.ownerId ?? listing.sellerId ?? '');
    const canEdit = !archivedView
      && status !== 'SOLD'
      && status !== 'ARCHIVED'
      && (canManageCompany || !currentUserId || !creatorId || creatorId === String(currentUserId));
    const canRestore = canManageCompany || !currentUserId || !creatorId || creatorId === String(currentUserId);
    const tone = LISTING_STATUS_TONE[status] ?? 'pending';
    const cardListing = archivedView
      ? normalizeArchivedCard(listing)
      : canEdit
        ? { ...listing, href: `/listings/${listing.id}/edit` }
        : listing;
    const footer = (
      <div className="db-myListingFoot">
        <div className="db-myListingMeta">
          <span className={`db-pill db-pill_${tone}`}>
            <span className="db-pillDot" />
            {listingStatusLabel(t, status)}
          </span>
        </div>
        {archivedView ? (
          canRestore && (
            <div className="db-myListingBtns">
              <FlairButton type="button" className="ux-btnFlair ux-btnFlairSm" disabled={restoringId === listing.id} onClick={() => restoreListing(listing.id)}>
                {restoringId === listing.id ? t('listings.manage.archive.restoring') : t('listings.manage.archive.restore')}
              </FlairButton>
            </div>
          )
        ) : canEdit ? (
          <div className="db-myListingBtns">
            <FlairButton href={`/listings/${encodeURIComponent(listing.id)}/edit`} className="ux-btnFlair ux-btnFlairSm">
              {t('listings.manage.edit')}
            </FlairButton>
            <FlairButton type="button" className="ux-btnFlair ux-btnFlairSm" disabled={busyId === listing.id} onClick={() => setConfirmTarget(listing)}>
              {busyId === listing.id ? t('listings.manage.archive.busy') : t('listings.manage.archive.action')}
            </FlairButton>
          </div>
        ) : (
          <div className="db-myListingBtns">
            <FlairButton href={`/listings/${encodeURIComponent(listing.id)}`} className="ux-btnFlair ux-btnFlairSm">
              {t('listings.viewDetails')}
            </FlairButton>
          </div>
        )}
      </div>
    );

    return <ListingCard key={listing.id} listing={cardListing} labels={labels} footer={footer} />;
  };

  const groups = useMemo(() => groupListingsByStatus(listings), [listings]);
  const tabs = useMemo(
    () => [{ key: 'ALL', items: listings }, ...groups],
    [listings, groups],
  );
  const visibleGroup = tabs.some((tab) => tab.key === activeGroup) ? activeGroup : 'ALL';
  const visibleItems = tabs.find((tab) => tab.key === visibleGroup)?.items ?? [];
  const visibleArchived = canManageCompany || !currentUserId
    ? archived
    : archived.filter((item) => {
        const cid = String(item.createdById ?? item.ownerId ?? item.sellerId ?? '');
        return !cid || cid === String(currentUserId);
      });
  const listPaging = useClientPagination(visibleItems, [visibleGroup]);
  const archPaging = useClientPagination(visibleArchived, [inArchive]);

  if (loading) {
    return <SkeletonCards count={6} grid />;
  }

  return (
    <>
      {inArchive ? (
        <div className="db-archiveView">
          <div className="db-archiveHead">
            <button type="button" className="db-archiveBack" onClick={() => setInArchive(false)}>
              <svg className="db-flipIcon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19 12H5M11 18l-6-6 6-6" />
              </svg>
              {t('listings.manage.archive.back')}
            </button>
            <h3 className="db-sectionTitle">{t('listings.manage.archive.title')}</h3>
          </div>
          {archiveLoading ? (
            <SkeletonCards count={4} grid />
          ) : visibleArchived.length ? (
            <>
              <ul className="db-favGrid">
                {archPaging.paged.map((listing) => renderCard(listing, true))}
              </ul>
              <Pagination page={archPaging.page} totalPages={archPaging.totalPages} onChange={archPaging.setPage} />
            </>
          ) : (
            <EmptySection title={t('listings.manage.archive.title')} message={t('listings.manage.archive.empty')} t={t} />
          )}
        </div>
      ) : (
        <>
          <button type="button" className="db-archiveRow" onClick={() => setInArchive(true)}>
            <span className="db-archiveIcon">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 7h18v4H3zM5 11v8h14v-8M10 15h4" />
              </svg>
            </span>
            <span className="db-archiveText">
              <b>{t('listings.manage.archive.title')}</b>
              <small>{t('listings.manage.archive.hint')}</small>
            </span>
            <span className="db-archiveCount">{visibleArchived.length}</span>
          </button>
          {tabs.length > 1 && (
            <div className="db-listingTabs" role="tablist">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={visibleGroup === tab.key}
                  className={`db-listingTab${visibleGroup === tab.key ? ' isActive' : ''}`}
                  onClick={() => setActiveGroup(tab.key)}
                >
                  <span>{tab.key === 'ALL' ? t('common.all') : tab.key === 'OTHER' ? t('listings.manage.status.other') : listingStatusLabel(t, tab.key)}</span>
                  <span className="db-listingTabCount">{tab.items.length}</span>
                </button>
              ))}
            </div>
          )}
          {visibleItems.length ? (
            <>
              <ul key={visibleGroup} className="db-favGrid db-favGridSwitch">
                {listPaging.paged.map((listing) => renderCard(listing, false))}
              </ul>
              <Pagination page={listPaging.page} totalPages={listPaging.totalPages} onChange={listPaging.setPage} />
            </>
          ) : (
            <div className="db-centeredEmpty">
              <EmptySection title={t('nav.myListings')} message={t('dash.common.noData')} t={t} />
            </div>
          )}
        </>
      )}
      {confirmTarget && (
        <ConfirmDialog title={t('listings.manage.archive.confirmTitle')} text={t('listings.manage.archive.confirmText')} confirmLabel={busyId ? t('listings.manage.archive.busy') : t('listings.manage.archive.confirm')} cancelLabel={t('listings.manage.keep')} confirmDisabled={Boolean(busyId)} onConfirm={confirmDelete} onCancel={() => (!busyId ? setConfirmTarget(null) : null)} />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}

const AUCTION_GROUP_ORDER = ['upcoming', 'live', 'ending', 'ended'];

function groupAuctionsByState(auctions) {
  const buckets = new Map();
  auctions.forEach((auction) => {
    const key = auctionState(auction);
    const bucket = buckets.get(key) ?? [];
    bucket.push(auction);
    buckets.set(key, bucket);
  });
  return AUCTION_GROUP_ORDER.filter((key) => buckets.has(key)).map((key) => ({ key, items: buckets.get(key) }));
}

const AUCTION_LOCKED_STATUSES = ['SOLD', 'NO_SALE', 'CANCELLED'];

function auctionLocked(auction) {
  return AUCTION_LOCKED_STATUSES.includes(String(auction?.status ?? '').toUpperCase());
}

function MyAuctions({ auctions = [], loading = false, onChanged }) {
  const { t, date } = useFormat();
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [toast, setToast] = useState(null);
  const [inArchive, setInArchive] = useState(false);
  const [activeGroup, setActiveGroup] = useState('ALL');
  const [archived, setArchived] = useState([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [unarchivingId, setUnarchivingId] = useState('');

  const loadArchived = useCallback(async () => {
    setArchiveLoading(true);
    try {
      setArchived(await getMyArchivedAuctions());
    } catch {
      setArchived([]);
    } finally {
      setArchiveLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArchived();
  }, [loadArchived]);

  const runAction = async () => {
    if (!confirmTarget || busyId) return;
    const { auction, kind } = confirmTarget;
    const isDelete = kind === 'delete';
    setBusyId(auction.id);
    try {
      if (isDelete) await cancelAuction(auction.id);
      else await setAuctionArchived(auction.id, true);
      setConfirmTarget(null);
      setToast({ text: t(isDelete ? 'auc.manage.deleted' : 'auc.manage.archived'), k: Date.now() });
      onChanged?.();
      loadArchived();
    } catch (err) {
      setToast({
        text: err?.message || t(isDelete ? 'auc.manage.deleteError' : 'auc.manage.archiveError'),
        type: 'error',
        k: Date.now(),
      });
    } finally {
      setBusyId('');
    }
  };

  const restoreAuction = async (auction) => {
    if (unarchivingId) return;
    setUnarchivingId(auction.id);
    try {
      await setAuctionArchived(auction.id, false);
      setArchived((current) => current.filter((item) => String(item.id) !== String(auction.id)));
      setToast({ text: t('auc.manage.unarchived'), k: Date.now() });
      onChanged?.();
    } catch (err) {
      setToast({ text: err?.message || t('auc.manage.archiveError'), type: 'error', k: Date.now() });
    } finally {
      setUnarchivingId('');
    }
  };

  const endsLabel = (auction, state) => {
    if (!Number.isFinite(Date.parse(auction.endAt ?? ''))) return t(`auc.state.${state}`);
    return date(auction.endAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  const actionsFor = (auction, archivedView) => {
    if (archivedView) {
      return (
        <FlairButton type="button" className="ux-btnFlair ux-btnFlairSm" disabled={unarchivingId === auction.id} onClick={() => restoreAuction(auction)}>
          {unarchivingId === auction.id ? t('auc.manage.unarchiving') : t('auc.manage.unarchive')}
        </FlairButton>
      );
    }
    if (auctionLocked(auction)) return null;
    return (
      <>
        {auction.listingId && (
          <FlairButton href={`/listings/${encodeURIComponent(auction.listingId)}/edit`} className="ux-btnFlair ux-btnFlairSm">
            {t('auc.manage.edit')}
          </FlairButton>
        )}
        <FlairButton type="button" className="ux-btnFlair ux-btnFlairSm" disabled={Boolean(busyId)} onClick={() => setConfirmTarget({ auction, kind: 'archive' })}>
          {t('auc.manage.archive')}
        </FlairButton>
      </>
    );
  };

  const groups = useMemo(() => groupAuctionsByState(auctions), [auctions]);
  const tabs = useMemo(() => [{ key: 'ALL', items: auctions }, ...groups], [auctions, groups]);
  const visibleGroup = tabs.some((tab) => tab.key === activeGroup) ? activeGroup : 'ALL';
  const visibleItems = tabs.find((tab) => tab.key === visibleGroup)?.items ?? [];
  const auctionPaging = useClientPagination(visibleItems, [visibleGroup]);
  const auctionArchPaging = useClientPagination(archived, [inArchive]);

  const renderCard = (auction, archivedView) => {
    const state = auctionState(auction);
    const endsOn = endsLabel(auction, state);
    const editable =
      !archivedView && !auctionLocked(auction) && Boolean(auction.listingId);
    const cardAuction = editable
      ? {
          ...auction,
          href: `/listings/${encodeURIComponent(auction.listingId)}/edit`,
        }
      : auction;
    return (
      <li key={auction.id}>
        <AuctionCard auction={cardAuction} state={state} endsOn={endsOn} actions={actionsFor(auction, archivedView)} />
      </li>
    );
  };

  if (loading) {
    return <SkeletonCards count={4} grid />;
  }

  return (
    <>
      {inArchive ? (
        <div className="db-archiveView">
          <div className="db-archiveHead">
            <button type="button" className="db-archiveBack" onClick={() => setInArchive(false)}>
              <svg className="db-flipIcon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19 12H5M11 18l-6-6 6-6" />
              </svg>
              {t('auc.manage.back')}
            </button>
            <h3 className="db-sectionTitle">{t('auc.manage.archiveView')}</h3>
          </div>
          {archiveLoading ? (
            <SkeletonCards count={4} grid />
          ) : archived.length ? (
            <>
              <ul className="db-auctionGrid">
                {auctionArchPaging.paged.map((auction) => renderCard(auction, true))}
              </ul>
              <Pagination page={auctionArchPaging.page} totalPages={auctionArchPaging.totalPages} onChange={auctionArchPaging.setPage} />
            </>
          ) : (
            <EmptySection title={t('auc.manage.archiveView')} message={t('auc.manage.archiveEmpty')} t={t} />
          )}
        </div>
      ) : (
        <>
          <button type="button" className="db-archiveRow" onClick={() => setInArchive(true)}>
            <span className="db-archiveIcon">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 7h18v4H3zM5 11v8h14v-8M10 15h4" />
              </svg>
            </span>
            <span className="db-archiveText">
              <b>{t('auc.manage.archiveView')}</b>
              <small>{t('auc.manage.archiveText')}</small>
            </span>
            <span className="db-archiveCount">{archived.length}</span>
          </button>
          {tabs.length > 1 && (
            <div className="db-listingTabs" role="tablist">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={visibleGroup === tab.key}
                  className={`db-listingTab${visibleGroup === tab.key ? ' isActive' : ''}`}
                  onClick={() => setActiveGroup(tab.key)}
                >
                  <span>{tab.key === 'ALL' ? t('common.all') : t(`auc.state.${tab.key}`)}</span>
                  <span className="db-listingTabCount">{tab.items.length}</span>
                </button>
              ))}
            </div>
          )}
          {!visibleItems.length ? (
            <div className="db-centeredEmpty">
              <EmptySection title={t('bd.nav.auctions')} message={t('dash.common.noData')} t={t} />
            </div>
          ) : (
            <>
              <ul key={visibleGroup} className="db-auctionGrid">
                {auctionPaging.paged.map((auction) => renderCard(auction, false))}
              </ul>
              <Pagination page={auctionPaging.page} totalPages={auctionPaging.totalPages} onChange={auctionPaging.setPage} />
            </>
          )}
        </>
      )}
      {confirmTarget && (
        <ConfirmDialog
          danger={confirmTarget.kind === 'delete'}
          title={t(confirmTarget.kind === 'delete' ? 'auc.manage.deleteTitle' : 'auc.manage.archiveTitle')}
          text={t(confirmTarget.kind === 'delete' ? 'auc.manage.deleteText' : 'auc.manage.archiveText')}
          confirmLabel={busyId
            ? t(confirmTarget.kind === 'delete' ? 'auc.manage.deleting' : 'auc.manage.archiving')
            : t(confirmTarget.kind === 'delete' ? 'auc.manage.confirmDelete' : 'auc.manage.confirmArchive')}
          cancelLabel={t('listings.manage.keep')}
          confirmDisabled={Boolean(busyId)}
          onConfirm={runAction}
          onCancel={() => (!busyId ? setConfirmTarget(null) : null)}
        />
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </>
  );
}

function orderPaymentExpired(order, now = 0) {
  if (order?.status !== 'accepted' || !order?.deadline) return false;
  const deadlineMs = new Date(order.deadline).getTime();
  return Number.isFinite(deadlineMs) && deadlineMs <= now;
}

function orderStatus(status) {
  if (status === 'paid') return 'completed';
  if (status === 'accepted') return 'processing';
  if (status === 'rejected') return 'rejected';
  if (status === 'expired') return 'expired';
  if (status === 'cancelled') return 'cancelled';
  if (status === 'price_change') return 'price_change';
  return 'pending';
}

function orderDisplayStatus(order, now = 0) {
  const raw = String(order?.orderStatus ?? '').toUpperCase();
  if (raw === 'COMPLETED' || order?.shippingStatus === 'DELIVERED') return 'completed';
  if (raw === 'ESCROW' || raw === 'DISPUTED') return 'processing';
  if (orderPaymentExpired(order, now)) return 'expired';
  return orderStatus(order?.status);
}

function orderFulfillmentOpen(order) {
  return Boolean(order?.orderId)
    && order?.status === 'paid'
    && orderDisplayStatus(order) !== 'completed';
}

function orderSection(status) {
  if (status === 'pending' || status === 'price_change') return 'requests';
  if (status === 'accepted') return 'payment';
  if (status === 'rejected' || status === 'cancelled' || status === 'expired') return 'rejected';
  return 'history';
}

function orderAmount(request) {
  if (request.total != null) return Number(request.total);
  const quantity = Number(request.acceptedQuantity ?? request.requestedQuantity ?? request.quantity ?? 0);
  const unitPrice = Number(
    request.acceptedUnitPrice
      ?? request.agreedUnitPrice
      ?? request.unitPrice
      ?? request.listingPriceAtRequest
      ?? 0,
  );
  return quantity * unitPrice;
}

const orderShipping = (request) => ({
  orderId: request.orderId ?? null,
  orderStatus: request.orderStatus ?? null,
  fulfillmentStatus: request.fulfillmentStatus ?? request.orderStatus ?? '',
  shippingStatus: request.shippingStatus ?? null,
  shippingAmount: request.shippingAmount ?? null,
  shippingResponsibility: request.shippingResponsibility ?? null,
  deliveryAddress: request.deliveryAddress ?? null,
  shippingCarrier: request.shippingCarrier ?? null,
  trackingNumber: request.trackingNumber ?? null,
  trackingUrl: request.trackingUrl ?? null,
  shippedAt: request.shippedAt ?? null,
  deliveredAt: request.deliveredAt ?? null,
});

function buildBuyerOrders(requests = [], auctionOrders = []) {
  const auctionOrderIds = new Set(auctionOrders.map(getBuyerAuctionSourceId));
  const listingOrders = requests
    .filter((request) => !(request.auctionId && auctionOrderIds.has(String(request.auctionId))))
    .map((request) => {
    const { kind, sourceId } = getBuyerOrderAction(request);
    const listingId = request.listingId ?? request.listing?.id ?? '';
    const quantity = request.acceptedQuantity ?? request.requestedQuantity ?? request.quantity;
    const unitPrice = request.acceptedUnitPrice
      ?? request.agreedUnitPrice
      ?? request.unitPrice
      ?? request.listingPriceAtRequest;
    return {
      id: `order-${request.id}`,
      sourceId,
      kind,
      title: request.listingTitle ?? request.listing?.title ?? '',
      href: request.auctionId
        ? `/auctions/${encodeURIComponent(request.auctionId)}`
        : listingId ? `/listings/${encodeURIComponent(listingId)}` : '',
      seller: request.sellerName ?? request.seller?.name ?? request.sellerCompany?.name ?? '',
      image: request.image ?? request.listing?.media?.[0]?.url ?? null,
      note: request.noteToSeller ?? null,
      quantity,
      unit: request.unit ?? request.listing?.unit ?? '',
      unitPrice,
      amount: orderAmount(request),
      status: String(request.status ?? '').toLowerCase(),
      deadline: request.deadline ?? request.paymentDeadline ?? request.responseDeadline ?? null,
      createdAt: request.createdAt ?? null,
      paidAt: request.paidAt ?? null,
      ...orderShipping(request),
    };
  });
  const wonAuctions = auctionOrders.map((order) => {
    const auctionId = getBuyerAuctionSourceId(order);
    const record = requests.find(
      (request) => request.auctionId && String(request.auctionId) === auctionId,
    );
    return {
      ...order,
      id: `auction-${auctionId}`,
      sourceId: auctionId,
      kind: 'auction',
      status: String(order.status ?? '').toLowerCase(),
      image: order.image ?? record?.image ?? null,
      paidAt: record?.paidAt ?? order.paidAt ?? null,
      ...orderShipping(record ?? order),
    };
  });
  const orders = listingOrders.concat(wonAuctions);
  return orders.sort((first, second) => String(second.createdAt ?? '').localeCompare(String(first.createdAt ?? '')));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function handle(id) {
  const local = String(id ?? '')
    .split(':')
    .pop()
    .split('@')[0];

  if (!local || UUID_RE.test(local)) return '';
  return local;
}

function buyerNameOf(request) {
  if (!request) return '';
  return request.buyerName
    || request.buyer?.name
    || (typeof request.buyer === 'string' ? request.buyer : '')
    || handle(request.buyerId);
}

function buildSellerOrders(requests = [], auctions = []) {
  const auctionOrderIds = new Set(auctions.map((auction) => String(auction.id ?? '')));
  const listingOrders = requests
    .filter((request) => !(request.auctionId && auctionOrderIds.has(String(request.auctionId))))
    .map((request) => {
    const listingId = request.listingId ?? request.listing?.id ?? '';
    const quantity = request.acceptedQuantity ?? request.requestedQuantity ?? request.quantity;
    const unitPrice = request.acceptedUnitPrice
      ?? request.agreedUnitPrice
      ?? request.unitPrice
      ?? request.listingPriceAtRequest;

    return {
      id: `order-${request.id}`,
      sourceId: request.id,
      kind: request.orderKind ?? 'listing',
      title: request.listingTitle ?? request.listing?.title ?? '',
      href: request.auctionId
        ? `/auctions/${encodeURIComponent(request.auctionId)}`
        : listingId ? `/listings/${encodeURIComponent(listingId)}` : '',
      buyer: buyerNameOf(request),
      image: request.image ?? request.listing?.media?.[0]?.url ?? null,
      note: request.noteToSeller ?? null,
      quantity,
      unit: request.unit ?? request.listing?.unit ?? '',
      unitPrice,
      amount: orderAmount(request),
      status: String(request.status ?? '').toLowerCase(),
      priceChangePending: Boolean(request.priceChangePending),
      deadline: request.deadline ?? request.paymentDeadline ?? request.responseDeadline ?? null,
      createdAt: request.createdAt ?? null,
      paidAt: request.paidAt ?? null,
      ...orderShipping(request),
    };
  });

  const auctionOrders = auctions
    .filter((auction) => {
      const status = auction.settlement?.status;
      return status === AUCTION_SETTLEMENT_STATES.PAID
        || status === AUCTION_SETTLEMENT_STATES.SECOND_OFFER_ACCEPTED;
    })
    .map((auction) => {
      const settlement = auction.settlement;
      const record = requests.find(
        (request) => request.auctionId && String(request.auctionId) === String(auction.id),
      );

      return {
        id: `auction-${auction.id}`,
        sourceId: auction.id,
        kind: 'auction',
        title: auction.title ?? auction.listing?.title ?? '',
        href: `/auctions/${auction.id}`,
        buyer: settlement.soldToName
          || settlement.winnerName
          || auction.winnerName
          || buyerNameOf(record)
          || handle(settlement.soldToId ?? settlement.winnerId),
        quantity: auction.quantity ?? auction.listing?.quantity ?? null,
        unit: auction.unit ?? auction.listing?.unit ?? '',
        unitPrice: null,
        amount: Number(settlement.soldAmount ?? 0),
        status: 'paid',
        deadline: settlement.paymentDeadline ?? null,
        createdAt: settlement.winnerPaidAt
          ?? settlement.offerAcceptedAt
          ?? settlement.closedAt
          ?? auction.endAt
          ?? auction.createdAt
          ?? null,
        paidAt: record?.paidAt ?? settlement.winnerPaidAt ?? null,
        image: record?.image ?? auction.listing?.media?.[0]?.url ?? null,
        ...orderShipping(record ?? {}),
      };
    });

  const orders = listingOrders.concat(auctionOrders);

  return orders.sort((first, second) =>
    String(second.createdAt ?? '').localeCompare(String(first.createdAt ?? '')),
  );
}

function formatCountdown(deadline, now) {
  const deadlineTime = new Date(deadline).getTime();
  if (!Number.isFinite(deadlineTime)) return '--:--:--';
  const remaining = Math.max(0, deadlineTime - now);
  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining % 86400000) / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  if (days > 0) {
    return `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
  }
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
}

const ORDER_TABS = [
  { key: 'requests', labelKey: 'ord.tab_requests', emptyKey: 'ord.empty_requests' },
  { key: 'payment', labelKey: 'ord.tab_awaiting', emptyKey: 'ord.empty_awaiting' },
  { key: 'history', labelKey: 'ord.tab_orders', emptyKey: 'ord.empty_orders' },
  { key: 'rejected', labelKey: 'ord.tab_rejected', emptyKey: 'ord.empty_rejected' },
];

const SO_TONE = {
  completed: 'ok',
  active: 'ok',
  processing: 'ok',
  pending: 'warn',
  price_change: 'warn',
  rejected: 'bad',
  cancelled: 'bad',
  expired: 'bad',
};

function orderHue(seed) {
  let hash = 0;
  const text = String(seed ?? '');
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 360;
  }
  return hash;
}

function orderInitials(title) {
  return String(title ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase() || 'BK';
}

function OrderThumb({ order }) {
  if (order.image) {
    return (
      <div className="so-thumb so-thumbImg" style={{ '--h': orderHue(order.title || order.sourceId) }} aria-hidden="true">
        <img src={order.image} alt="" loading="lazy" />
      </div>
    );
  }
  return (
    <div className="so-thumb" style={{ '--h': orderHue(order.title || order.sourceId) }} aria-hidden="true">
      <span>{orderInitials(order.title)}</span>
      <em>{order.kind === 'auction' ? '⚖' : '▣'}</em>
    </div>
  );
}

function OrderField({ label, children }) {
  return (
    <div className="so-field">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const SHIP_KEY = {
  NOT_STARTED: 'not_started',
  PROCESSING: 'preparing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
};

const shipKey = (status) => SHIP_KEY[String(status ?? '').toUpperCase()] ?? 'not_started';

const SHIP_TONE = { not_started: 'pending', preparing: 'warn', shipped: 'processing', delivered: 'completed' };

function OrderShippingBadge({ status, t }) {
  const key = shipKey(status);
  return (
    <OrderToneBadge statusKey={SHIP_TONE[key] ?? 'pending'} label={t(`ord.ship_${key}`)} />
  );
}

const autoPreparingOrders = new Set();

function OrderShippingControls({ order, mode, busy, onShip, onConfirm, onReport, t }) {
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('');
  const shipped = order.shippingStatus === 'SHIPPED';

  useEffect(() => {
    if (mode !== 'seller' || !order?.orderId) return;
    if ((order.shippingStatus ?? 'NOT_STARTED') !== 'NOT_STARTED') return;
    if (autoPreparingOrders.has(order.orderId)) return;
    autoPreparingOrders.add(order.orderId);
    onShip?.(order, 'PROCESSING');
  }, [mode, order, onShip]);

  return (
    <div className="so-ship">
      <OrderShippingBadge status={order.shippingStatus} t={t} />
      {mode === 'seller' && order.shippingStatus !== 'DELIVERED' && (
        shipped ? (
          <FlairButton type="button" className="so-ghost" disabled>
            {t('ord.ship_shipped')}
          </FlairButton>
        ) : (
          <FlairButton type="button" className="so-primary" disabled={busy} onClick={() => onShip?.(order, 'SHIPPED')}>
            {busy ? t('bd.req.working') : t('ord.shippingAction')}
          </FlairButton>
        )
      )}
      {mode === 'buyer' && (
        <FlairButton type="button" className="so-primary" disabled={busy || !shipped} onClick={() => onConfirm?.(order)}>
          {busy ? t('bd.req.working') : t('ord.confirmShipping')}
        </FlairButton>
      )}
      {mode === 'buyer' && order.orderId && (
        <Link href={`/dashboard/chats/${order.orderId}`} className="so-ghost so-link">
          {t('orders.openChat')}
        </Link>
      )}
      {mode === 'buyer' && shipped && (
        <button
          type="button"
          className="so-ghost"
          disabled={busy}
          onClick={() => { setReportOpen((open) => !open); setReason(''); }}
        >
          {t('orders.notReceived')}
        </button>
      )}
      {mode === 'buyer' && shipped && reportOpen && (
        <div className="so-report">
          <label className="so-reportLabel" htmlFor={`report-${order.id}`}>
            {t('orders.notReceivedReason')}
          </label>
          <textarea
            id={`report-${order.id}`}
            className="so-reportArea"
            value={reason}
            maxLength={2000}
            placeholder={t('orders.notReceivedPlaceholder')}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="so-reportActions">
            <button
              type="button"
              className="so-primary"
              disabled={busy || !reason.trim()}
              onClick={() => {
                const result = onReport?.(order, reason.trim());
                if (result?.then) {
                  result.then((ok) => {
                    if (ok) { setReportOpen(false); setReason(''); }
                  });
                }
              }}
            >
              {busy ? t('bd.req.working') : t('orders.notReceivedSubmit')}
            </button>
            <button type="button" className="so-ghost" onClick={() => { setReportOpen(false); setReason(''); }}>
              {t('orders.notReceivedCancel')}
            </button>
          </div>
        </div>
      )}
      {mode === 'buyer' && order.orderId && <OrderSupportAction orderId={order.orderId} t={t} />}
    </div>
  );
}

function OrderSupportAction({ orderId, t }) {
  if (!orderId) return null;
  return <SupportChatWidget orderId={orderId} label={t('orders.contactSupport')} />;
}

function OrderShippingEditor({ order, busy, onShip, t }) {
  const [carrier, setCarrier] = useState(order.shippingCarrier ?? '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? '');
  const [trackingUrl, setTrackingUrl] = useState(order.trackingUrl ?? '');
  return (
    <div className="so-shipEditor">
      <div className="so-shipRow">
        <input className="so-input" value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder={t('ord.carrier')} aria-label={t('ord.carrier')} />
        <input className="so-input" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} placeholder={t('ord.trackingNumber')} aria-label={t('ord.trackingNumber')} />
      </div>
      <div className="so-shipRow">
        <input className="so-input" value={trackingUrl} onChange={(e) => setTrackingUrl(e.target.value)} placeholder={t('ord.trackingUrl')} aria-label={t('ord.trackingUrl')} dir="ltr" />
        <button type="button" className="so-ghost" disabled={busy} onClick={() => onShip?.(order, order.shippingStatus ?? 'PROCESSING', { carrier, trackingNumber, trackingUrl })}>
          {busy ? t('bd.req.working') : t('ord.saveShipping')}
        </button>
      </div>
    </div>
  );
}

function OrderToneBadge({ statusKey, label }) {
  const tone = SO_TONE[statusKey] ?? 'warn';
  return (
    <span className={`so-badge so-tone_${tone}`}>
      <i aria-hidden="true" />
      {label}
    </span>
  );
}


function OrdersBoardView({ orders, mode, available, loading = false, notice, busyId, now = 0, onPay, onRespond, onAcceptPrice, onShip, onConfirm, onReport }) {
  const { t, lang, money, number, date } = useFormat();
  const searchPlaceholder = mode === 'buyer'
    ? (lang === 'ar' ? 'ابحث بالمنتج أو البائع…' : 'Search by product or seller…')
    : t('ord.search');
  const [tab, setTab] = useState('requests');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [detailId, setDetailId] = useState('');
  const notifications = useUserNotificationsState();
  const { orderRefs } = getUnreadNotificationTargets(notifications.items);
  const searchParams = useSearchParams();
  const orderParam = searchParams.get('order');
  const handledOrderRef = useRef('');

  useEffect(() => {
    if (!orderParam || handledOrderRef.current === orderParam || orders.length === 0) return;
    const target = orders.find((order) => orderMatchesRef(order, orderParam));
    if (!target) return;
    handledOrderRef.current = orderParam;
    setTab(orderSection(target.status));
    if (mode === 'buyer' && target.status === 'accepted' && onPay) {
      onPay(target);
    } else {
      setDetailId(target.id);
    }
  }, [orderParam, orders, mode, onPay]);

  const grouped = useMemo(() => {
    const map = { requests: [], payment: [], history: [], rejected: [] };
    orders.forEach((order) => {
      map[orderSection(orderPaymentExpired(order, now) ? 'expired' : order.status)].push(order);
    });
    return map;
  }, [orders, now]);

  const tabOrders = useMemo(() => grouped[tab] ?? [], [grouped, tab]);
  const statusOptions = useMemo(
    () => Array.from(new Set(tabOrders.map((order) => orderDisplayStatus(order, now)).filter(Boolean))),
    [tabOrders, now],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tabOrders
      .filter((order) => statusFilter === 'all' || orderDisplayStatus(order, now) === statusFilter)
      .filter((order) => kindFilter === 'all' || order.kind === kindFilter)
      .filter((order) => {
        if (!q) return true;
        const party = mode === 'buyer' ? order.seller : order.buyer;
        return [order.title, party].some((val) =>
          String(val ?? '').toLowerCase().includes(q),
        );
      });
  }, [tabOrders, statusFilter, kindFilter, query, mode, now]);

  const detail = orders.find((order) => order.id === detailId) ?? null;
  const activeTabMeta = ORDER_TABS.find((item) => item.key === tab) ?? ORDER_TABS[0];

  if (loading) {
    return <SkeletonOrdersBoard />;
  }

  if (!available) {
    return (
      <div className="db-centeredEmpty">
        <EmptySection title={t('bd.nav.orders')} message={t('dash.common.noData')} t={t} />
      </div>
    );
  }

  return (
    <div className="so-root">
      {notice && <p className="db-notice db-notice_error" role="status">{notice}</p>}

      <div className="so-tabs" role="tablist">
        {ORDER_TABS.map((item) => {
          const isSelected = tab === item.key;
          const tabHasUnread = grouped[item.key].some((order) => orderHasUnreadNotification(order, orderRefs));
          return (
            <button key={item.key} type="button" role="tab" aria-selected={isSelected} className={`so-tab ${isSelected ? 'so-tabOn' : ''}`} onClick={() => { setTab(item.key); setStatusFilter('all'); setKindFilter('all'); }}>
              {t(item.labelKey)}
              {tabHasUnread && <span className="so-tabDot" aria-hidden="true" />}
              <span className="so-count">{grouped[item.key].length}</span>
            </button>
          );
        })}
      </div>

      <div className="so-toolbar">
        <input type="search" className="so-input" placeholder={searchPlaceholder} aria-label={searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
        <label className="so-select">
          <span>{t('ord.filter_status')}</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">{t('ord.all')}</option>
            {statusOptions.map((st) => (
              <option key={st} value={st}>{t(`bd.status.${st}`)}</option>
            ))}
          </select>
        </label>
        <label className="so-select">
          <span>{t('ord.filter_type')}</span>
          <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
            <option value="all">{t('ord.all')}</option>
            <option value="listing">{t('ord.type_listing')}</option>
            <option value="auction">{t('ord.type_auction')}</option>
          </select>
        </label>
        <span className="so-results">{t('ord.results').replace('{n}', String(visible.length))}</span>
      </div>

      {visible.length === 0 ? (
        <div className="so-empty">
          <strong>{t(activeTabMeta.emptyKey)}</strong>
          <span>{t('ord.emptyHint')}</span>
        </div>
      ) : (
        <ul className="so-list">
          {visible.map((order) => {
            const normalizedStatus = orderDisplayStatus(order, now);
            const partyLabel = mode === 'buyer' ? t('dash.buyer.orders.seller') : t('ord.buyer');
            const partyName = (mode === 'buyer' ? order.seller : order.buyer) || '—';
            const deadlineMs = order.deadline ? new Date(order.deadline).getTime() : NaN;
            const urgent = Number.isFinite(deadlineMs) && deadlineMs - now < 2 * 3600 * 1000;
            const expired = Number.isFinite(deadlineMs) && deadlineMs <= now;

            return (
              <li key={order.id} className="so-card">
                <OrderThumb order={order} />
                <div className="so-main">
                  <div className="so-titleRow">
                    <span className="so-kind">{t(`ord.type_${order.kind}`)}</span>
                    {orderHasUnreadNotification(order, orderRefs) && <span className="so-unreadDot" aria-hidden="true" />}
                    <OrderToneBadge statusKey={normalizedStatus} label={t(`bd.status.${normalizedStatus}`)} />
                  </div>
                  <h3 className="so-name">
                    {order.href ? <Link href={order.href} className="db-requestTitle">{order.title || '—'}</Link> : (order.title || '—')}
                  </h3>
                  <dl className="so-fields">
                    <OrderField label={partyLabel}>{partyName}</OrderField>
                    {order.quantity != null && (
                      <OrderField label={t('ord.qty')}>{number(order.quantity)} {order.unit}</OrderField>
                    )}
                    {order.kind === 'listing' && order.unitPrice != null && (
                      <OrderField label={t('ord.unitPrice')}>{money(order.unitPrice)}</OrderField>
                    )}
                    <OrderField label={t('ord.total')}><strong>{money(order.amount)}</strong></OrderField>
                    {order.createdAt && (
                      <OrderField label={tab === 'requests' ? t('ord.reqDate') : t('ord.orderDate')}>
                        {date(order.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}
                      </OrderField>
                    )}
                    {order.shippingStatus && (
                      <OrderField label={t('ord.shippingStatus')}>
                        <OrderShippingBadge status={order.shippingStatus} t={t} />
                      </OrderField>
                    )}
                  </dl>
                  {order.note && (
                    <p className="so-note"><b>{t('orders.note')}:</b> {order.note}</p>
                  )}
                </div>

                <div className="so-side">
                  {mode === 'seller' && tab === 'history' && orderFulfillmentOpen(order) && (
                    <OrderShippingControls order={order} mode={mode} busy={busyId === order.id} onShip={onShip} onConfirm={onConfirm} onReport={onReport} t={t} />
                  )}
                  {order.status === 'accepted' && order.deadline && (
                    <div className={`so-timer ${expired ? 'so-timerOff' : urgent ? 'so-timerUrgent' : ''}`}>
                      <span>{t('ord.timeLeft')}</span>
                      <b dir="ltr">{formatCountdown(order.deadline, now)}</b>
                      <small>{t('ord.deadline')}: {date(order.deadline, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
                    </div>
                  )}
                  <div className="so-actions">
                    {mode === 'buyer' && order.status === 'price_change' && (
                      <button type="button" className="so-primary" disabled={busyId === order.id} onClick={() => onAcceptPrice?.(order)}>
                        {busyId === order.id ? t('bd.req.working') : t('orders.acceptPrice')}
                      </button>
                    )}
                    {mode === 'buyer' && order.status === 'accepted' && !expired && (
                      <button type="button" className="so-primary" disabled={busyId === order.id} onClick={() => onPay?.(order)}>
                        {busyId === order.id ? t('bd.req.working') : t('orders.pay')}
                      </button>
                    )}
                    {mode === 'seller' && order.kind === 'listing' && ['pending', 'price_change'].includes(order.status) && (
                      <>
                        <button type="button" className="so-primary" disabled={busyId === order.id} onClick={() => onRespond?.(order, 'accept')}>
                          {busyId === order.id ? t('bd.req.working') : t('bd.req.approve')}
                        </button>
                        <button type="button" className="so-danger" disabled={busyId === order.id} onClick={() => onRespond?.(order, 'reject')}>
                          {t('bd.req.reject')}
                        </button>
                      </>
                    )}
                    {mode === 'buyer' && orderFulfillmentOpen(order) ? (
                      <>
                        <FlairButton
                          type="button"
                          className="so-primary"
                          disabled={busyId === order.id || order.shippingStatus !== 'SHIPPED'}
                          onClick={() => onConfirm?.(order)}
                        >
                          {busyId === order.id ? t('bd.req.working') : t('ord.confirmShipping')}
                        </FlairButton>
                        <OrderSupportAction orderId={order.orderId} t={t} />
                      </>
                    ) : mode === 'buyer' && order.orderId && orderDisplayStatus(order, now) === 'completed' ? (
                      <>
                        <FlairButton type="button" className="so-ghost" disabled>
                          {t('ord.done')}
                        </FlairButton>
                        <button type="button" className="so-ghost" onClick={() => setDetailId(order.id)}>
                          {t('ord.details')}
                        </button>
                      </>
                    ) : (
                      <button type="button" className="so-ghost" onClick={() => setDetailId(order.id)}>
                        {t('ord.details')}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {detail && (
        <Modal title={detail.title || '—'} wide onClose={() => setDetailId('')} closeLabel={t('ord.close')}>
          <dl className="so-detailGrid">
            <OrderField label={t('ord.filter_type')}>{t(`ord.type_${detail.kind}`)}</OrderField>
            <OrderField label={mode === 'buyer' ? t('dash.buyer.orders.seller') : t('ord.buyer')}>
              {(mode === 'buyer' ? detail.seller : detail.buyer) || '—'}
            </OrderField>
            {detail.quantity != null && (
              <OrderField label={t('ord.qty')}>{number(detail.quantity)} {detail.unit}</OrderField>
            )}
            {detail.kind === 'listing' && detail.unitPrice != null && (
              <OrderField label={t('ord.unitPrice')}>{money(detail.unitPrice)}</OrderField>
            )}
            <OrderField label={t('ord.total')}><strong>{money(detail.amount)}</strong></OrderField>
            <OrderField label={t('ord.paymentStatus')}>
              <OrderToneBadge statusKey={orderDisplayStatus(detail, now)} label={t(`bd.status.${orderDisplayStatus(detail, now)}`)} />
            </OrderField>
            {detail.createdAt && (
              <OrderField label={t('ord.reqDate')}>
                {date(detail.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </OrderField>
            )}
            {detail.deadline && (
              <OrderField label={t('ord.deadline')}>
                {date(detail.deadline, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </OrderField>
            )}
            {detail.shippingStatus && (
              <OrderField label={t('ord.shippingStatus')}>
                <OrderShippingBadge status={detail.shippingStatus} t={t} />
              </OrderField>
            )}
            {Number(detail.shippingAmount) > 0 && (
              <OrderField label={t('orders.shipping')}>
                <strong>{money(detail.shippingAmount)}</strong>
              </OrderField>
            )}
            {detail.deliveryAddress && (
              <OrderField label={t('orders.deliveryAddress')}>
                {detail.deliveryAddress}
              </OrderField>
            )}
            {detail.fulfillmentStatus && (
              <OrderField label={t('ord.delivery')}>{detail.fulfillmentStatus}</OrderField>
            )}
            {detail.paidAt && (
              <OrderField label={t('ord.orderDate')}>
                {date(detail.paidAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </OrderField>
            )}
            {detail.shippedAt && (
              <OrderField label={t('ord.shippedAt')}>
                {date(detail.shippedAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </OrderField>
            )}
            {detail.deliveredAt && (
              <OrderField label={t('ord.deliveredAt')}>
                {date(detail.deliveredAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </OrderField>
            )}
            {(detail.shippingCarrier || detail.trackingNumber || detail.trackingUrl) && (
              <OrderField label={t('ord.trackingNumber')}>
                {detail.shippingCarrier ? `${detail.shippingCarrier} · ` : ''}
                {detail.trackingUrl
                  ? <a href={detail.trackingUrl} target="_blank" rel="noreferrer">{detail.trackingNumber || detail.trackingUrl}</a>
                  : detail.trackingNumber}
              </OrderField>
            )}
          </dl>
          {orderFulfillmentOpen(detail) && (
            <>
              <h3 className="so-sub">{t('ord.shippingStatus')}</h3>
              <OrderShippingControls order={detail} mode={mode} busy={busyId === detail.id} onShip={onShip} onConfirm={onConfirm} onReport={onReport} t={t} />
              {mode === 'seller' && detail.shippingStatus !== 'DELIVERED' && (
                <OrderShippingEditor order={detail} busy={busyId === detail.id} onShip={onShip} t={t} />
              )}
            </>
          )}
        </Modal>
      )}
    </div>
  );
}

function BuyerOrders({ requests = [], auctionOrders = [], available = true, loading = false }) {
  const { t } = useFormat();
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [pendingPay, setPendingPay] = useState(null);
  const orders = buildBuyerOrders(requests, auctionOrders);
  const hasDeadline = orders.some((order) => order.status === 'accepted' && order.deadline);

  useEffect(() => {
    if (!hasDeadline) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasDeadline]);

  const acceptPrice = async (order) => {
    setBusyId(order.id);
    setNotice('');
    try {
      const response = await fetch('/api/purchase-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ action: 'accept_price', requestId: order.sourceId }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(payload?.error || t('bd.req.failed'));
        return;
      }
      refreshDashboardStats();
    } catch {
      setNotice(t('bd.req.failed'));
    } finally {
      setBusyId('');
    }
  };

  const confirmDelivery = async (order) => {
    if (!order?.orderId) return;
    setBusyId(order.id);
    setNotice('');
    try {
      await confirmOrderDelivery(order.orderId);
      refreshDashboardStats();
    } catch (error) {
      setNotice(error?.data?.error || error?.data?.message || t('bd.req.failed'));
    } finally {
      setBusyId('');
    }
  };

  const reportNotReceived = async (order, reason) => {
    if (!order?.orderId || !reason) return false;
    setBusyId(order.id);
    setNotice('');
    try {
      await reportOrderNotReceived(order.orderId, reason);
      setNotice(t('orders.notReceivedDone'));
      refreshDashboardStats();
      return true;
    } catch (error) {
      setNotice(error?.data?.error || error?.data?.message || t('bd.req.failed'));
      return false;
    } finally {
      setBusyId('');
    }
  };

  return (
    <>
      <OrdersBoardView orders={orders} mode="buyer" available={available} loading={loading} notice={notice} busyId={busyId} now={now} onPay={setPendingPay} onAcceptPrice={acceptPrice} onConfirm={confirmDelivery} onReport={reportNotReceived} />
      <OrderPaymentGate
        open={Boolean(pendingPay)}
        kind={pendingPay?.kind === 'auction' ? 'auction' : 'purchase'}
        id={pendingPay?.sourceId}
        title={pendingPay?.title}
        partyName={pendingPay?.seller}
        fallbackAmount={pendingPay?.amount}
        platformShips={String(pendingPay?.shippingResponsibility ?? '').toUpperCase() === 'PLATFORM'}
        onClose={() => setPendingPay(null)}
        onPaid={refreshDashboardStats}
      />
    </>
  );
}

function SellerOrders({ requests = [], auctions = [], available = true, loading = false }) {
  const { t } = useFormat();
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const orders = buildSellerOrders(requests, auctions);
  const hasDeadline = orders.some((order) => order.status === 'accepted' && order.deadline);

  useEffect(() => {
    if (!hasDeadline) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasDeadline]);

  const respond = async (order, action) => {
    setBusyId(order.id);
    setNotice('');
    try {
      const response = await fetch('/api/purchase-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ action, requestId: order.sourceId }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(payload?.error || t('bd.req.failed'));
        return;
      }
      refreshDashboardStats();
    } catch {
      setNotice(t('bd.req.failed'));
    } finally {
      setBusyId('');
    }
  };

  const shipOrder = async (order, shippingStatus, fields = {}) => {
    if (!order?.orderId || !shippingStatus) return;
    setBusyId(order.id);
    setNotice('');
    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/shipping`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ shippingStatus, ...fields }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setNotice(payload?.error || t('bd.req.failed'));
        return;
      }
      refreshDashboardStats();
    } catch {
      setNotice(t('bd.req.failed'));
    } finally {
      setBusyId('');
    }
  };

  return <OrdersBoardView orders={orders} mode="seller" available={available} loading={loading} notice={notice} busyId={busyId} now={now} onRespond={respond} onShip={shipOrder} />;
}

function BuyerOrdersPreview({ orders, available }) {
  const { t, money, date } = useFormat();
  const latestOrders = orders.slice(0, 3);

  return (
    <Reveal as="section" className={`${"db-section"} ${"db-fill"}`} aria-labelledby="bd-buyer-orders-title">
      <div className={"db-sectionHead"}>
        <div>
          <h2 id="bd-buyer-orders-title" className={"db-sectionTitle"}>{t('bd.nav.orders')}</h2>
          <p className={"db-sectionSub"}>{t('dash.subtitles.overview')}</p>
        </div>
        <Link href="/dashboard?section=orders" className={"db-textLink"} onClick={(event) => { event.preventDefault(); goToDashboardSection('orders'); }}>
          {t('bd.req.viewAll')}
          <DashIcon name="chevron" size={16} className={"db-flipIcon"} />
        </Link>
      </div>
      {!available ? (
        <p className={"db-chartNote"}>{t('bd.unavailableHint')}</p>
      ) : latestOrders.length === 0 ? (
        <div className={"db-empty"}>
          <span className={"db-emptyIcon"}><DashIcon name="orders" size={22} /></span>
          <strong>{t('dash.buyer.orders.empty')}</strong>
        </div>
      ) : (
        <ul className={"db-requestList"}>
          {latestOrders.map((order) => (
            <li className={"db-request"} key={order.id}>
              <div className={"db-requestTop"}>
                <Link href={order.href} className={"db-requestTitle"}>{order.title || '—'}</Link>
                <StatusPill status={orderDisplayStatus(order)} />
              </div>
              <div className={"db-requestFacts"}>
                <div><dt>{t('orders.total')}</dt><dd>{money(order.amount)}</dd></div>
                {order.deadline && <div><dt>{t('dash.orders.paymentDeadline')}</dt><dd>{date(order.deadline, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</dd></div>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Reveal>
  );
}

const ACTIONS = [
  { action: 'accept', labelKey: 'bd.req.approve', doneKey: 'bd.req.approved' },
  { action: 'reject', labelKey: 'bd.req.reject', doneKey: 'bd.req.rejected' },
];

function IncomingRequests({ requests, total, available }) {
  const { t, money, number, date, fill } = useFormat();
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState({ kind: '', text: '' });

  const respond = async (request, entry) => {
    setBusyId(request.id);
    setNotice({ kind: '', text: '' });
    try {
      const response = await fetch('/api/purchase-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ action: entry.action, requestId: request.id }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const known = payload.code ? t(`orders.err.${payload.code}`) : '';
        setNotice({
          kind: 'error',
          text: known && known !== `orders.err.${payload.code}` ? known : t('bd.req.failed'),
        });
        return;
      }
      setNotice({ kind: 'ok', text: t(entry.doneKey) });
      refreshDashboardStats();
    } catch {
      setNotice({ kind: 'error', text: t('bd.req.failed') });
    } finally {
      setBusyId('');
    }
  };

  const hidden = Math.max(0, total - requests.length);

  return (
    <Reveal as="section" className={`${"db-section"} ${"db-fill"}`} aria-labelledby="bd-req-title">
      <div className={"db-sectionHead"}>
        <div>
          <h2 id="bd-req-title" className={"db-sectionTitle"}>
            {t('bd.req.title')}
          </h2>
          <p className={"db-sectionSub"}>{t('bd.req.sub')}</p>
        </div>
        <Link href="/dashboard/requests" className={"db-textLink"}>
          {t('bd.req.viewAll')}
          <DashIcon name="chevron" size={16} className={"db-flipIcon"} />
        </Link>
      </div>

      <p className={`${"db-notice"} ${notice.kind ? `db-notice_${notice.kind}` : ''}`} role="status" aria-live="polite">
        {notice.text}
      </p>

      {!available ? (
        <p className={"db-chartNote"}>
          <DashIcon name="inbox" size={18} />
          {t('bd.req.unavailable')}
        </p>
      ) : requests.length === 0 ? (
        <div className={"db-empty"}>
          <span className={"db-emptyIcon"}>
            <DashIcon name="inbox" size={22} />
          </span>
          <strong>{t('bd.req.empty')}</strong>
          <span>{t('bd.req.emptyText')}</span>
        </div>
      ) : (
        <ul className={"db-requestList"}>
          {requests.map((request) => (
            <li key={request.id} className={"db-request"}>
              <div className={"db-requestTop"}>
                <Link href={`/listings/${request.listingId}`} className={"db-requestTitle"}>
                  {request.title}
                </Link>
                <StatusPill status={request.status === 'price_change' ? 'price_change' : 'pending'} />
              </div>
              <dl className={"db-requestFacts"}>
                <div>
                  <dt>{t('bd.req.buyer')}</dt>
                  <dd>{request.buyer || t('bd.req.buyer')}</dd>
                </div>
                <div>
                  <dt>{t('bd.req.quantity')}</dt>
                  <dd>
                    {number(request.quantity)} {request.unit}
                  </dd>
                </div>
                <div>
                  <dt>{t('bd.req.price')}</dt>
                  <dd>{money(request.unitPrice)}</dd>
                </div>
                <div>
                  <dt>{t('bd.req.date')}</dt>
                  <dd>{date(request.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}</dd>
                </div>
              </dl>
              <div className={"db-requestActions"}>
                {ACTIONS.map((entry) => (
                  <button key={entry.action} type="button" className={`${"db-actionBtn"} ${entry.action === 'accept' ? "db-actionPrimary" : ''}`} disabled={busyId === request.id} onClick={() => respond(request, entry)}>
                    {busyId === request.id ? t('bd.req.working') : t(entry.labelKey)}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      {hidden > 0 && <p className={"db-more"}>{fill(t('bd.req.more'), { n: number(hidden) })}</p>}
    </Reveal>
  );
}

function MonthlyActivity({ stats, role = 'SELLER' }) {
  const { t } = useFormat();
  const { availability, month } = stats;
  const ordersAvailable = role === 'BUYER' || role === 'DRIVER'
    ? availability.buyerOrders || availability.auctions
    : availability.orders;

  const tiles = [
    { key: 'sales', icon: 'trend', ok: ordersAvailable, value: <AnimatedMoney value={month.sales} /> },
    { key: 'purchases', icon: 'wallet', ok: ordersAvailable, value: <AnimatedMoney value={month.purchases} /> },
    { key: 'orders', icon: 'orders', ok: ordersAvailable, value: <CountUp value={month.orders} /> },
    { key: 'deals', icon: 'deals', ok: ordersAvailable, value: <CountUp value={month.deals} /> },
    { key: 'listings', icon: 'tag', ok: availability.listings, value: <CountUp value={stats.activeListings} /> },
    { key: 'auctions', icon: 'auctions', ok: availability.auctions, value: <CountUp value={stats.activeAuctions} /> },
  ];
  const visibleTiles = role === 'BUYER' || role === 'DRIVER'
    ? tiles.filter((tile) => ['purchases', 'orders', 'deals'].includes(tile.key))
    : role === 'SELLER'
      ? tiles.filter((tile) => ['sales', 'orders', 'deals', 'listings', 'auctions'].includes(tile.key))
      : tiles;

  return (
    <Reveal as="section" className={"db-section"} aria-labelledby="bd-month-title">
      <div className={"db-sectionHead"}>
        <div>
          <h2 id="bd-month-title" className={"db-sectionTitle"}>
            {t('bd.month.title')}
          </h2>
          <p className={"db-sectionSub"}>{t('bd.month.sub')}</p>
        </div>
      </div>
      <ul className={"db-tiles"}>
        {visibleTiles.map((tile) => (
          <li key={tile.key} className={"db-tile"}>
            <span className={"db-tileIcon"}>
              <DashIcon name={tile.icon} size={18} />
            </span>
            <span className={"db-tileLabel"}>{t(`bd.month.${tile.key}`)}</span>
            <span className={"db-tileValue"}>
              {tile.ok ? (
                tile.value
              ) : (
                <span className={"db-dash"} title={t('bd.unavailableHint')}>
                  —
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

function RecentActivity({ activity, available, role = 'SELLER' }) {
  const { t } = useFormat();
  const isBuyerLike = role === 'BUYER' || role === 'DRIVER';
  const viewAllHref = isBuyerLike ? '/dashboard?section=orders' : '/dashboard/purchases';

  return (
    <Reveal as="section" className={`${"db-section"} ${"db-fill"}`} aria-labelledby="bd-activity-title">
      <div className={"db-sectionHead"}>
        <div>
          <h2 id="bd-activity-title" className={"db-sectionTitle"}>
            {t('bd.act.title')}
          </h2>
          <p className={"db-sectionSub"}>{t('bd.act.sub')}</p>
        </div>
        <Link href={viewAllHref} className={"db-textLink"} onClick={(event) => { if (isBuyerLike) { event.preventDefault(); goToDashboardSection('orders'); } }}>
          {t('bd.act.viewAll')}
          <DashIcon name="chevron" size={16} className={"db-flipIcon"} />
        </Link>
      </div>

      {!available && activity.length === 0 ? (
        <p className={"db-chartNote"}>
          <DashIcon name="clock" size={18} />
          {t('bd.unavailableHint')}
        </p>
      ) : activity.length === 0 ? (
        <div className={"db-empty"}>
          <span className={"db-emptyIcon"}>
            <DashIcon name="clock" size={22} />
          </span>
          <strong>{t('bd.act.empty')}</strong>
          <span>{t('bd.act.emptyText')}</span>
        </div>
      ) : (
        <ul className={"db-activityList"}>
          {activity.slice(0, 5).map((item) => (
            <ActivityItem key={item.id} activity={item} />
          ))}
        </ul>
      )}
    </Reveal>
  );
}

const DURATION = 1400;

function AnimatedMoney({ value }) {
  const { money } = useFormat();
  const ref = useRef(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || !value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (!('IntersectionObserver' in window)) return undefined;
    setShown(0);
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now) => {
          const progress = Math.min(1, (now - start) / DURATION);
          setShown(progress === 1 ? value : Math.round(value * (1 - Math.pow(1 - progress, 3))));
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return <strong ref={ref}>{money(shown)}</strong>;
}

function periodDelta(points, pick) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const previous = Number(pick(points[points.length - 2]) ?? 0);
  const current = Number(pick(points[points.length - 1]) ?? 0);
  if (!Number.isFinite(previous) || !Number.isFinite(current) || previous <= 0) return null;
  const pct = Math.round(((current - previous) / previous) * 1000) / 10;
  return {
    text: `${pct >= 0 ? '+' : ''}${pct}%`,
    tone: pct >= 0 ? 'positive' : 'negative',
  };
}

function StatisticsGrid({ stats, role = 'SELLER' }) {
  const { t, money, number } = useFormat();
  const router = useRouter();
  const { availability } = stats;
  const ordersAvailable = role === 'BUYER'
    ? availability.buyerOrders || availability.auctions
    : availability.sellerOrders;
  const listingsAvailable = Boolean(availability.listings);
  const auctionsAvailable = Boolean(availability.auctions);
  const monthly = stats.chart?.monthly ?? [];
  const weekly = stats.chart?.weekly ?? [];
  const salesDelta = periodDelta(monthly, (point) => point.sales);
  const purchasesDelta = periodDelta(monthly, (point) => point.purchases);
  const ordersDelta = periodDelta(monthly, (point) => point.orders);

  const cards = [
    {
      key: 'orders',
      icon: 'orders',
      scope: t('bd.scope.buying'),
      title: t('bd.stat.orders'),
      subtitle: t('bd.stat.ordersSub').replace('{done}', stats.orders.completed).replace('{pending}', stats.orders.pending),
      available: ordersAvailable,
      tone: 'amber',
      primaryLabel: t('bd.stat.orders'),
      primaryValue: number(stats.orders.total),
      primaryDelta: ordersDelta?.text ?? null,
      primaryTone: ordersDelta?.tone ?? 'neutral',
      secondaryLabel: t('bd.status.completed'),
      secondaryValue: number(stats.orders.completed),
      secondaryDelta: `${number(stats.orders.pending)} ${t('bd.status.pending')}`,
      secondaryTone: 'neutral',
      series: monthly.map((point) => Number(point.orders ?? 0)),
    },
    {
      key: 'deals',
      icon: 'deals',
      scope: t('bd.scope.overall'),
      title: t('bd.stat.deals'),
      subtitle: t('bd.stat.dealsSub').replace('{buyer}', stats.deals.asBuyer).replace('{seller}', stats.deals.asSeller),
      available: ordersAvailable,
      tone: 'blue',
      primaryLabel: t('bd.stat.deals'),
      primaryValue: number(stats.deals.total),
      secondaryLabel: t('bd.scope.selling'),
      secondaryValue: number(stats.deals.asSeller),
      secondaryDelta: `${number(stats.deals.asBuyer)} ${t('bd.scope.buying')}`,
      secondaryTone: 'positive',
      series: monthly.map((point) => Number(point.deals ?? 0)),
    },
    {
      key: 'sales',
      icon: 'trend',
      scope: t('bd.scope.selling'),
      title: t('bd.stat.sales'),
      subtitle: t('bd.stat.lifetime'),
      available: ordersAvailable,
      tone: 'gold',
      primaryLabel: t('bd.sales'),
      primaryValue: money(stats.totals.sales),
      primaryDelta: salesDelta?.text ?? null,
      primaryTone: salesDelta?.tone ?? 'neutral',
      secondaryLabel: t('bd.stat.month'),
      secondaryValue: money(stats.month.sales),
      series: monthly.map((point) => Number(point.sales ?? 0)),
    },
    {
      key: 'purchases',
      icon: 'wallet',
      scope: t('bd.scope.buying'),
      title: t('bd.stat.purchases'),
      subtitle: t('bd.stat.lifetime'),
      available: ordersAvailable,
      tone: 'slate',
      primaryLabel: t('bd.purchases'),
      primaryValue: money(stats.totals.purchases),
      primaryDelta: purchasesDelta?.text ?? null,
      primaryTone: purchasesDelta?.tone ?? 'neutral',
      secondaryLabel: t('bd.stat.month'),
      secondaryValue: money(stats.month.purchases),
      series: monthly.map((point) => Number(point.purchases ?? 0)),
    },
    {
      key: 'month',
      icon: 'calendar',
      scope: t('bd.scope.overall'),
      title: t('bd.stat.month'),
      subtitle: t('bd.stat.monthSub'),
      available: ordersAvailable,
      tone: 'copper',
      primaryLabel: t('bd.sales'),
      primaryValue: money(stats.month.sales),
      primaryDelta: salesDelta?.text ?? null,
      primaryTone: salesDelta?.tone ?? 'neutral',
      secondaryLabel: t('bd.purchases'),
      secondaryValue: money(stats.month.purchases),
      secondaryDelta: purchasesDelta?.text ?? null,
      secondaryTone: purchasesDelta?.tone ?? 'neutral',
      series: weekly.map((point) => Number(point.sales ?? 0) + Number(point.purchases ?? 0)),
    },
    {
      key: 'requests',
      icon: 'inbox',
      scope: t('bd.scope.selling'),
      title: t('bd.stat.requests'),
      subtitle: t('bd.stat.requestsSub'),
      available: ordersAvailable,
      tone: 'amber',
      primaryLabel: t('bd.stat.requests'),
      primaryValue: number(stats.pendingRequests),
      secondaryLabel: t('bd.stat.orders'),
      secondaryValue: number((stats.sellerRequests ?? []).length),
      series: weekly.map((point) => Number(point.requests ?? 0)),
    },
    {
      key: 'listings',
      icon: 'tag',
      scope: t('bd.scope.selling'),
      title: t('bd.stat.listings'),
      subtitle: t('bd.stat.listingsSub'),
      available: listingsAvailable,
      tone: 'blue',
      primaryLabel: t('bd.stat.listings'),
      primaryValue: number(stats.activeListings),
      secondaryLabel: t('nav.myListings'),
      secondaryValue: number((stats.myListings ?? []).length),
      series: monthly.map((point) => Number(point.listings ?? 0)),
    },
    {
      key: 'auctions',
      icon: 'auctions',
      scope: t('bd.scope.selling'),
      title: t('bd.stat.auctions'),
      subtitle: t('bd.stat.auctionsSub'),
      available: auctionsAvailable,
      tone: 'slate',
      primaryLabel: t('bd.stat.auctions'),
      primaryValue: number(stats.activeAuctions),
      secondaryLabel: t('bd.nav.auctions'),
      secondaryValue: number((stats.myAuctions ?? []).length),
      series: monthly.map((point) => Number(point.auctions ?? 0)),
    },
  ];

  const visibleCards = role === 'BUYER' || role === 'DRIVER'
    ? cards.filter((card) => ['orders', 'deals', 'purchases', 'month', 'auctions'].includes(card.key))
    : role === 'SELLER'
      ? cards.filter((card) => ['listings', 'orders', 'sales', 'requests', 'auctions'].includes(card.key))
      : cards.filter((card) => ['listings', 'orders', 'sales', 'requests', 'deals'].includes(card.key));

  return (
    <section className={"db-statGrid"} aria-label={t('bd.chart.overview')}>
      {visibleCards.map((card, index) => (
        <Reveal key={card.key} delay={index * 55}>
          <StatCard title={card.title} subtitle={card.subtitle} scope={card.scope} icon={<DashIcon name={card.icon} size={20} />} tone={card.tone} primaryLabel={card.primaryLabel} primaryValue={card.primaryValue} primaryDelta={card.primaryDelta} primaryTone={card.primaryTone} secondaryLabel={card.secondaryLabel} secondaryValue={card.secondaryValue} secondaryDelta={card.secondaryDelta} secondaryTone={card.secondaryTone} series={card.series} available={card.available} unavailableText="—" onClick={() => router.push(`/dashboard/stats/${encodeURIComponent(card.key)}`)} />
        </Reveal>
      ))}
    </section>
  );
}

function StatusPill({ status }) {
  const { t } = usePreferences();
  return (
    <span className={`db-pill db-pill_${status}`}>
      <i className={"db-pillDot"} aria-hidden="true" />
      {t(`bd.status.${status}`)}
    </span>
  );
}

function useFormat() {
  const { t, lang } = usePreferences();
  const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const dateLocale = lang === 'ar' ? 'ar-EG' : 'en-GB';
  const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const compactFormat = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const currency = t('auc.unit.egp');

  return {
    t,
    lang,
    currency,
    number: (value) => numberFormat.format(value),
    compact: (value) => compactFormat.format(value),
    money: (value) => `${numberFormat.format(value)} ${currency}`,
    date: (value, options = { day: 'numeric', month: 'short' }) =>
      new Intl.DateTimeFormat(dateLocale, options).format(new Date(value)),
    fill: (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? ''),
  };
}

const SELLER_NAV_ITEMS = [
  { key: 'home', icon: 'home', section: 'home' },
  {
    key: 'orders',
    icon: 'orders',
    section: 'orders',
  },
  { key: 'listings', icon: 'tag', section: 'listings', labelKey: 'nav.myListings' },
  { key: 'auctions', icon: 'auctions', section: 'auctions' },
  { key: 'favorites', icon: 'heart', section: 'favorites' },
  { key: 'addresses', icon: 'pin', section: 'addresses' },
  { key: 'delivery', icon: 'truck', section: 'delivery' },
  { key: 'notifications', icon: 'bell', section: 'notifications' },
  { key: 'profile', icon: 'user', section: 'profile' },
  { key: 'settings', icon: 'settings', section: 'settings' },
];

const BUYER_NAV_ITEMS = [
  { key: 'home', icon: 'home', section: 'home' },
  { key: 'orders', icon: 'orders', section: 'orders' },
  { key: 'favorites', icon: 'heart', section: 'favorites' },
  { key: 'addresses', icon: 'pin', section: 'addresses' },
  { key: 'delivery', icon: 'truck', section: 'delivery' },
  { key: 'notifications', icon: 'bell', section: 'notifications' },
  { key: 'profile', icon: 'user', section: 'profile' },
  { key: 'settings', icon: 'settings', section: 'settings' },
];

const SUPPORT_NAV_ITEMS = [
  { key: 'home', icon: 'home', section: 'home' },
  { key: 'chat', icon: 'chat', section: 'messages', labelKey: 'sup.nav.tickets' },
  { key: 'notifications', icon: 'bell', section: 'notifications' },
  { key: 'mgmtUsers', icon: 'users', section: 'mgmt-users', labelKey: 'sup.nav.mgmtUsers' },
  { key: 'mgmtCompanies', icon: 'building', section: 'mgmt-companies', labelKey: 'sup.nav.mgmtCompanies' },
  { key: 'mgmtListings', icon: 'tag', section: 'mgmt-listings', labelKey: 'sup.nav.mgmtListings' },
  { key: 'mgmtOrders', icon: 'orders', section: 'mgmt-orders', labelKey: 'sup.nav.mgmtOrders' },
  { key: 'mgmtAuctions', icon: 'auctions', section: 'mgmt-auctions', labelKey: 'sup.nav.mgmtAuctions' },
  { key: 'mgmtRequests', icon: 'inbox', section: 'mgmt-requests', labelKey: 'sup.nav.mgmtRequests' },
  { key: 'previews', icon: 'play', section: 'previews', labelKey: 'sup.nav.previews' },
  { key: 'mgmtVerification', icon: 'shield', section: 'mgmt-verification', labelKey: 'sup.nav.mgmtVerification' },
  { key: 'reviewListings', icon: 'shield', section: 'review-listings', labelKey: 'sup.nav.reviewListings' },
  { key: 'reviewAuctions', icon: 'tag', section: 'review-auctions', labelKey: 'sup.nav.reviewAuctions' },
  { key: 'settings', icon: 'settings', section: 'settings' },
];

const SUPPORT_MGMT_SECTIONS = {
  'mgmt-users': 'users',
  'mgmt-companies': 'companies',
  'mgmt-listings': 'listings',
  'mgmt-orders': 'orders',
  'mgmt-auctions': 'auctions',
  'mgmt-requests': 'requests',
  'mgmt-verification': 'verification',
};

const DRIVER_NAV_ITEMS = [
  { key: 'home', icon: 'home', section: 'home' },
  { key: 'orders', icon: 'orders', section: 'orders' },
  { key: 'favorites', icon: 'heart', section: 'favorites' },
  { key: 'delivery', icon: 'truck', section: 'delivery' },
  { key: 'notifications', icon: 'bell', section: 'notifications' },
  { key: 'profile', icon: 'user', section: 'profile' },
  { key: 'settings', icon: 'settings', section: 'settings' },
];

const PERMISSIONS_NAV_ITEM = {
  key: 'permissions',
  icon: 'users',
  section: 'permissions',
  labelKey: 'dash.nav.permissions',
};

const VERIFICATION_NAV_ITEM = {
  key: 'verification',
  icon: 'shield',
  section: 'verification',
  labelKey: 'dash.nav.verification',
};

const WALLET_NAV_ITEM = {
  key: 'wallet',
  icon: 'wallet',
  section: 'wallet',
  labelKey: 'dash.nav.wallet',
};

function withPermissions(items) {
  const index = items.findIndex((item) => item.section === 'notifications');
  const next = [...items];
  next.splice(index + 1, 0, PERMISSIONS_NAV_ITEM);
  return next;
}

function withVerification(items) {
  const index = items.findIndex((item) => item.section === 'permissions');
  const next = [...items];
  next.splice(index >= 0 ? index + 1 : next.length, 0, VERIFICATION_NAV_ITEM);
  return next;
}

function withWallet(items) {
  const index = items.findIndex((item) => item.section === 'favorites');
  const next = [...items];
  next.splice(index >= 0 ? index : next.length, 0, WALLET_NAV_ITEM);
  return next;
}

function navItemsForRole(role) {
  if (role === 'BUYER') return withWallet(BUYER_NAV_ITEMS);
  if (OWNER_ROLES.includes(role)) return withVerification(withPermissions(withWallet(SELLER_NAV_ITEMS)));
  if (COMPANY_ROLES.includes(role)) return withPermissions(withWallet(SELLER_NAV_ITEMS));
  if (role === 'SELLER_BUYER') return withWallet(SELLER_NAV_ITEMS);
  if (SELLER_ROLES.includes(role)) return SELLER_NAV_ITEMS;
  if (role === 'DRIVER') return DRIVER_NAV_ITEMS;
  return SUPPORT_NAV_ITEMS;
}

function isActive(item, pathname, activeSection) {
  if (item.section) return activeSection === item.section;
  const targets = item.match ?? [item.href];

  return targets.some((target) => pathname === target || pathname.startsWith(`${target}/`));
}

function DashboardTitle({ title }) {
  const words = String(title ?? "").trim().split(/\s+/);
  const lastWord = words.pop() ?? "";
  const firstWords = words.join(" ");

  return (
    <h1 className="db-title">
      {firstWords && <span className="db-title-start">{firstWords}</span>}
      {firstWords && ' '}
      <span className={firstWords ? "db-title-end" : undefined}>{lastWord}</span>
    </h1>
  );
}

function DashboardView({ title = '', role = '', t, showMarketLinks = true, children }) {
  return (
    <div className="db-root">
      <DashboardHeader title={title} role={role} t={t} showMarketLinks={showMarketLinks} />
      {children}
    </div>
  );
}

function normalizeDashboardRole(roles = []) {
  const normalized = roles.map((item) => String(item ?? '').trim().toUpperCase()).filter(Boolean);
  if (normalized.some((r) => ['OWNER', 'COMPANY_OWNER', 'OWNER_COMPANY'].includes(r))) return 'COMPANY_OWNER';
  if (normalized.some((r) => ['ADMIN', 'COMPANY_ADMIN', 'ADMIN_COMPANY'].includes(r))) return 'COMPANY_ADMIN';
  if (normalized.some((r) => ['SITE_ADMIN', 'PLATFORM_ADMIN', 'ADMIN_WEBSITE'].includes(r))) return 'PLATFORM_ADMIN';
  if (normalized.some((r) => ['SUPPORT_TEAM', 'SUPPORT'].includes(r))) return 'SUPPORT';
  if (normalized.includes('SELLER') && normalized.includes('BUYER')) return 'SELLER_BUYER';
  if (normalized.includes('BUYER')) return 'BUYER';
  if (normalized.includes('DRIVER')) return 'DRIVER';
  if (normalized.includes('SELLER')) return 'SELLER';
  return null;
}

function primaryMemberRole(roles = []) {
  const source = Array.isArray(roles) ? roles : [roles];
  const list = source.map((r) => String(r ?? '').trim().toUpperCase()).filter(Boolean);
  for (const candidate of ['OWNER', 'ADMIN', 'SELLER', 'BUYER']) {
    if (list.includes(candidate)) return candidate;
  }
  return list[0] ?? 'SELLER';
}

function toPermissionMember(member) {
  return {
    ...member,
    role: member?.role ? String(member.role).trim().toUpperCase() : primaryMemberRole(member?.roles),
  };
}

export default function DashboardClient({
  stats,
  role = 'SELLER',
  profile = null,
  onSaveSettings,
  onRemoveMember,
  onInviteMember,
}) {
  const { t, theme, lang, setTheme, setLang } = usePreferences();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [clientProfile, setClientProfile] = useState(profile);
  const [clientRole, setClientRole] = useState(role);
  const [liveStats, setLiveStats] = useState(stats);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [statsReady, setStatsReady] = useState(() => Boolean(
    stats && stats.availability && Object.keys(stats.availability).length > 0 && (
      stats.buyerRequests?.length
      || stats.sellerRequests?.length
      || stats.myListings?.length
      || stats.myAuctions?.length
    ),
  ));

  useEffect(() => {
    setLiveStats(stats);
  }, [stats]);

  useEffect(() => {
    setClientRole(role);
  }, [role]);

  useEffect(() => {
    if (profile) return undefined;
    let live = true;
    const syncAddresses = () => {
      getAddresses()
        .then((res) => {
          if (live) setSavedAddresses(Array.isArray(res?.data?.addresses) ? res.data.addresses : []);
        })
        .catch(() => {});
    };
    const init = async () => {
      const token = await ensureAccessToken();
      if (!live) return;
      if (!token) {
        router.replace('/login?next=/dashboard');
        return;
      }
      fetchClientMe()
        .then((res) => {
          if (!live) return;
          const user = res?.data?.user ?? res?.data ?? null;
          if (!user) return;
          setClientProfile(user);
          writeProfileUpdate({
            name: user.name ?? '',
            avatar: user.avatarUrl ?? '',
          }, user.id);
          const mapped = normalizeDashboardRole(Array.isArray(user.roles) ? user.roles : []);
          setClientRole(mapped ?? 'SUPPORT');
        })
        .catch((err) => {
          if (live && err?.status === 401) router.replace('/login?next=/dashboard');
        });
      getDashboardStats({ fresh: true })
        .then((res) => {
          if (live && res?.data) setLiveStats(res.data);
        })
        .catch(() => {})
        .finally(() => {
          if (live) setStatsReady(true);
        });
      syncAddresses();
    };
    init();
    const onDataRefresh = () => {
      setStatsReady(false);
      init();
    };
    window.addEventListener('bikia-auth-change', init);
    window.addEventListener('storage', init);
    window.addEventListener('bikia:addresses-updated', syncAddresses);
    window.addEventListener('bikia:data-refresh', onDataRefresh);
    return () => {
      live = false;
      window.removeEventListener('bikia-auth-change', init);
      window.removeEventListener('storage', init);
      window.removeEventListener('bikia:addresses-updated', syncAddresses);
      window.removeEventListener('bikia:data-refresh', onDataRefresh);
    };
  }, [profile, router]);

  useEffect(() => {
    const onStatsRefresh = () => {
      getDashboardStats({ fresh: true })
        .then((res) => {
          if (res?.data) setLiveStats(res.data);
        })
        .catch(() => {});
    };
    window.addEventListener('bikia:stats-refresh', onStatsRefresh);
    return () => window.removeEventListener('bikia:stats-refresh', onStatsRefresh);
  }, []);

  const activeRole = clientRole ?? role;

  useEffect(() => {
    document.title = t('dash.title');
  }, [t]);
  const requestedSection = searchParams.get('section');
  const navItems = navItemsForRole(activeRole);
  const defaultSection = 'home';
  const activeSection = navItems.some((item) => item.section === requestedSection)
    ? requestedSection
    : defaultSection;
  const kind = roleKind(activeRole);
  const canEditBusiness = ['COMPANY_OWNER', 'OWNER_COMPANY', 'COMPANY_ADMIN', 'ADMIN_COMPANY'].includes(String(activeRole).trim().toUpperCase());
  const accountSettings = useMemo(() => {
    const base = stats?.settings ?? {};
    const comp = clientProfile?.company ?? {};
    const defAddr = savedAddresses.find((item) => item.isDefault) ?? savedAddresses[0] ?? null;
    const govList = governoratesFor(lang);
    const defAddrLine = defAddr
      ? [defAddr.street, defAddr.building ? `${t('addr.building')} ${defAddr.building}` : '', defAddr.details]
        .filter(Boolean)
        .join(', ')
      : '';
    return {
      ...base,
      account: {
        ...(base.account ?? {}),
        id: clientProfile?.id ?? base.account?.id ?? '',
        name: clientProfile?.name ?? base.account?.name ?? '',
        fullName: clientProfile?.name ?? base.account?.fullName ?? '',
        email: clientProfile?.email ?? base.account?.email ?? '',
        phone: clientProfile?.phone ?? base.account?.phone ?? '',
        avatar: clientProfile?.avatarUrl ?? base.account?.avatar ?? '',
        role: activeRole,
        createdAt: clientProfile?.createdAt ?? base.account?.createdAt ?? '',
        verificationStatus: comp?.verificationStatus ?? base.account?.verificationStatus ?? '',
      },
      business: {
        ...(base.business ?? {}),
        company: comp?.name ?? base.business?.company ?? '',
        description: comp?.description ?? base.business?.description ?? '',
        address: comp?.street || defAddrLine || base.business?.address || '',
        city: comp?.city || defAddr?.city || base.business?.city || '',
        country: comp?.country || base.business?.country || '',
        phone: comp?.phone || defAddr?.phone || base.business?.phone || '',
      },
      shipping: {
        ...(base.shipping ?? {}),
        address: defAddrLine || base.shipping?.address || '',
        city: defAddr ? [defAddr.city, govList[defAddr.gov]].filter(Boolean).join(', ') : (base.shipping?.city ?? ''),
        contact: clientProfile?.name ?? base.shipping?.contact ?? '',
        phone: defAddr?.phone || clientProfile?.phone || base.shipping?.phone || '',
      },
    };
  }, [stats?.settings, clientProfile, activeRole, savedAddresses, lang, t]);

  const handleSaveSettings = async (sectionKey, values) => {
    if (onSaveSettings) return onSaveSettings(sectionKey, values);
    if (sectionKey === 'account') {
      let avatarUrl = clientProfile?.avatarUrl ?? '';
      if (values?.avatarFile) {
        const avatarRes = await uploadAvatar(values.avatarFile);
        avatarUrl = avatarRes?.data?.user?.avatarUrl ?? avatarUrl;
      }
      const nextName = String(values?.fullName ?? values?.name ?? '').trim();
      if (nextName && nextName.length >= 2) {
        await updateProfile({ name: nextName });
      }
      setClientProfile((current) => (
        current
          ? {
              ...current,
              ...(nextName ? { name: nextName } : {}),
              ...(avatarUrl ? { avatarUrl } : {}),
            }
          : current
      ));
      return { avatarUrl };
    }
    if (sectionKey === 'business' && canEditBusiness) {
      const res = await updateCompanyProfile({
        name: values?.company,
        description: values?.description,
        street: values?.address,
        phone: values?.phone,
      });
      const updatedCompany = res?.data?.company;
      if (updatedCompany) {
        setClientProfile((current) => (
          current ? { ...current, company: { ...current.company, ...updatedCompany } } : current
        ));
      }
    }
    return undefined;
  };

  const canManagePermissions = COMPANY_ROLES.includes(activeRole);
  const showPermissionAdmins = OWNER_ROLES.includes(activeRole);
  const permissionData = stats?.permissions ?? stats?.company ?? {};
  const initialMembers = (permissionData.members ?? permissionData.employees ?? []).map(toPermissionMember);
  const [members, setMembers] = useState(initialMembers);
  const [membersLoading, setMembersLoading] = useState(false);
  const [permissionNotice, setPermissionNotice] = useState(null);
  const [supportTicket, setSupportTicket] = useState(null);

  const refreshCompanyMembers = useCallback(() => {
    if (!canManagePermissions || !getAccessToken()) return Promise.resolve();
    setMembersLoading(true);
    return getCompanyMembers()
      .then((res) => {
        const list = Array.isArray(res?.data?.members) ? res.data.members.map(toPermissionMember) : [];
        setMembers(list);
      })
      .catch(() => {
        setPermissionNotice({ kind: 'error', text: t('bd.req.failed') });
      })
      .finally(() => {
        setMembersLoading(false);
      });
  }, [canManagePermissions, t]);

  useEffect(() => {
    const onRefresh = () => {
      refreshCompanyMembers().catch(() => {});
    };
    window.addEventListener('bikia:data-refresh', onRefresh);
    return () => window.removeEventListener('bikia:data-refresh', onRefresh);
  }, [refreshCompanyMembers]);

  useEffect(() => {
    if (!canManagePermissions || !getAccessToken()) return undefined;
    let live = true;
    setMembersLoading(true);
    getCompanyMembers()
      .then((res) => {
        if (!live) return;
        const list = Array.isArray(res?.data?.members) ? res.data.members.map(toPermissionMember) : [];
        setMembers(list);
      })
      .catch(() => {
        if (live) setPermissionNotice({ kind: 'error', text: t('bd.req.failed') });
      })
      .finally(() => {
        if (live) setMembersLoading(false);
      });
    return () => {
      live = false;
    };
  }, [canManagePermissions, t]);

  const removeMember = async (member) => {
    setPermissionNotice(null);
    if (!member?.id) {
      setMembers((current) => current.filter((item) => memberId(item) !== memberId(member)));
      onRemoveMember?.(member);
      return true;
    }
    try {
      const res = await removeCompanyMember(member.id);
      setMembers((current) => current.filter((item) => memberId(item) !== memberId(member)));
      onRemoveMember?.(member);
      setPermissionNotice({ kind: 'ok', text: res?.message || t('dash.permissions.remove') });
      refreshCompanyMembers().catch(() => {});
      return true;
    } catch (err) {
      setPermissionNotice({ kind: 'error', text: err?.message || t('bd.req.failed') });
      return false;
    }
  };

  const handleListingDeleted = (deletedId) => {
    setLiveStats((prev) => {
      const base = prev ?? stats;
      if (!base) return prev;
      const nextListings = (base.myListings ?? []).filter((item) => String(item.id) !== String(deletedId));
      return { ...base, myListings: nextListings };
    });
    getDashboardStats({ fresh: true })
      .then((res) => {
        if (res?.data) setLiveStats(res.data);
      })
      .catch(() => {});
  };

  const handleListingsChanged = () => {
    getDashboardStats({ fresh: true })
      .then((res) => {
        if (res?.data) setLiveStats(res.data);
      })
      .catch(() => {});
  };

  const inviteMember = async ({ email, role: inviteRole }) => {
    setPermissionNotice(null);
    try {
      const res = await sendInvitation({ email, roleName: inviteRole });
      onInviteMember?.({ email, role: inviteRole });
      setPermissionNotice({ kind: 'ok', text: res?.message || t('dash.permissions.invite') });
      return true;
    } catch (err) {
      setPermissionNotice({ kind: 'error', text: err?.message || t('bd.req.failed') });
      return false;
    }
  };

  const navigate = (section) => {
    if (!section) {
      return;
    }
    goToDashboardSection(section);
  };

  const changeTheme = (nextTheme, event) => {
    setTheme(nextTheme, event ? { x: event.clientX, y: event.clientY } : undefined);
  };

  const activeStats = liveStats ?? stats;
  const buyerRequests = activeStats.buyerRequests ?? [];
  const buyerAuctionOrders = activeStats.buyerAuctionOrders ?? [];
  const buyerOrdersAvailable = (activeStats.availability?.buyerOrders ?? false)
    || (activeStats.availability?.auctions ?? false);
  const sellerRequests = activeStats.sellerRequests ?? [];
  const sellerAuctions = activeStats.myAuctions ?? [];
  const sellerOrdersAvailable = activeStats.availability?.sellerOrders ?? false;

  if (['PLATFORM_ADMIN', 'SITE_ADMIN', 'ADMIN_WEBSITE'].includes(activeRole)) {
    return (
      <WebsiteAdminDashboard
        theme={theme}
        language={lang}
        roleLabel={t('dash.role.websiteAdmin')}
        t={t}
        onThemeChange={changeTheme}
        onLanguageChange={setLang}
      />
    );
  }

  return (
    <DashboardShell activeSection={activeSection} onNavigate={navigate} role={activeRole} profile={clientProfile}>
      <div className="db-dashboardContent">
        {activeSection === 'home' && kind === 'SUPPORT' && (
          <DashboardView title={t('dash.nav.overview')} role={activeRole} t={t}>
            <SupportOverviewSection
              t={t}
              language={lang}
              onNavigate={navigate}
              onOpenTicket={(ticket) => {
                setSupportTicket(ticket);
                navigate('tickets');
              }}
            />
          </DashboardView>
        )}
        {activeSection === 'home' && kind !== 'SUPPORT' && (
          <DashboardOverview stats={activeStats} role={kind} activeRole={activeRole} onNavigate={navigate} loading={!statsReady} />
        )}
        {(kind === 'BUYER' || kind === 'DRIVER') && activeSection === 'orders' && (
          <DashboardView title={t('bd.nav.orders')} role={activeRole} t={t}>
            <BuyerOrders requests={buyerRequests} auctionOrders={buyerAuctionOrders} available={buyerOrdersAvailable} loading={!statsReady} />
          </DashboardView>
        )}
        {kind === 'SELLER' && activeSection === 'orders' && (
          <DashboardView title={t('bd.nav.orders')} role={activeRole} t={t}>
            {activeRole === 'SELLER_BUYER' || COMPANY_ROLES.includes(activeRole) ? (
              <BuyerSellerOrdersView label={t('bd.nav.orders')} allLabel={t('common.all')} sellerLabel={t('dash.permissions.seller')} buyerLabel={t('dash.permissions.buyer')} sellerNode={<SellerOrders requests={sellerRequests} auctions={sellerAuctions} available={sellerOrdersAvailable} loading={!statsReady} />} buyerNode={<BuyerOrders requests={buyerRequests} auctionOrders={buyerAuctionOrders} available={buyerOrdersAvailable} loading={!statsReady} />} />
            ) : (
              <SellerOrders requests={sellerRequests} auctions={sellerAuctions} available={sellerOrdersAvailable} loading={!statsReady} />
            )}
          </DashboardView>
        )}
        {kind === 'SUPPORT' && activeSection === 'tickets' && (
          <DashboardView title={t('sup.nav.tickets')} role={activeRole} t={t}>
            <SupportTicketsSection
              t={t}
              language={lang}
              focusTicket={supportTicket}
              onFocusHandled={() => setSupportTicket(null)}
            />
          </DashboardView>
        )}
        {kind === 'SUPPORT' && activeSection === 'review-listings' && (
          <DashboardView title={t('sup.nav.reviewListings')} role={activeRole} t={t}>
            <SupportReviewListings t={t} language={lang} />
          </DashboardView>
        )}
        {kind === 'SUPPORT' && activeSection === 'review-auctions' && (
          <DashboardView title={t('sup.nav.reviewAuctions')} role={activeRole} t={t}>
            <SupportReviewAuctions t={t} language={lang} />
          </DashboardView>
        )}
        {kind === 'SUPPORT' && SUPPORT_MGMT_SECTIONS[activeSection] && (
          <DashboardView title={t(navItems.find((item) => item.section === activeSection)?.labelKey ?? '')} role={activeRole} t={t}>
            <ManagementPanel section={SUPPORT_MGMT_SECTIONS[activeSection]} />
          </DashboardView>
        )}
        {kind === 'SUPPORT' && activeSection === 'previews' && (
          <DashboardView title={t('sup.nav.previews')} role={activeRole} t={t}>
            <PreviewRequests />
          </DashboardView>
        )}
        {kind === 'SUPPORT' && activeRole !== 'SUPPORT' && activeSection === 'orders' && (
          <DashboardView title={t('bd.nav.orders')} role={activeRole} t={t}>
            <div className="db-centeredEmpty">
              <EmptySection title={t('bd.nav.orders')} message={t('dash.common.noData')} t={t} />
            </div>
          </DashboardView>
        )}
        {activeSection === 'favorites' && (
          <DashboardView title={t('dash.favorites')} role={activeRole} t={t}>
            <section id="favorites" aria-label={t('dash.favorites')}>
              <FavoritesGrid />
            </section>
          </DashboardView>
        )}
        {(activeRole === 'BUYER' || activeRole === 'SELLER_BUYER' || COMPANY_ROLES.includes(activeRole)) && activeSection === 'wallet' && (
          <DashboardView title={t('dash.nav.wallet')} role={activeRole} t={t}>
            <WalletSection />
          </DashboardView>
        )}
        {activeSection === 'addresses' && (
          <DashboardView title={t('addr.title')} role={activeRole} t={t}>
            <AdminAddresses lang={lang} hideTitle />
          </DashboardView>
        )}
        {kind === 'SELLER' && activeSection === 'listings' && (
          <DashboardView title={t('nav.myListings')} role={activeRole} t={t}>
            <MyListings listings={activeStats.myListings ?? []} currentUserId={clientProfile?.id ?? getSessionUser()?.id ?? ''} canManageCompany={COMPANY_ROLES.includes(activeRole)} onDeleted={handleListingDeleted} onRestored={handleListingsChanged} loading={!statsReady} />
          </DashboardView>
        )}
        {kind === 'SELLER' && activeSection === 'auctions' && (
          <DashboardView title={t('bd.nav.auctions')} role={activeRole} t={t}>
            <MyAuctions auctions={activeStats.myAuctions ?? []} loading={!statsReady} onChanged={handleListingsChanged} />
          </DashboardView>
        )}
        {activeSection === 'delivery' && (
          <DashboardView title={t('deliv.title')} role={activeRole} t={t}>
            <DeliveryPickup lang={lang} />
          </DashboardView>
        )}
        {activeSection === 'messages' && (
          <DashboardView title={kind === 'SUPPORT' ? t('sup.nav.tickets') : t('chat.title')} role={activeRole} t={t}>
            {kind === 'SUPPORT' ? <SupportInbox t={t} language={lang} /> : <DashboardChats />}
          </DashboardView>
        )}
        {activeSection === 'notifications' && (
          <DashboardView title={t('bd.nav.notifications')} role={activeRole} t={t}>
            <NotificationsSection />
          </DashboardView>
        )}
        {activeSection === 'profile' && (
          <DashboardView title={t('bd.nav.profile')} role={activeRole} t={t}>
            <ProfileClient />
          </DashboardView>
        )}
        {activeSection === 'settings' && (
          <DashboardView title={t('bd.nav.settings')} role={activeRole} t={t}>
            <SettingsSection t={t} theme={theme} language={lang} role={activeRole} settings={accountSettings} canEditBusiness={canEditBusiness} onThemeChange={changeTheme} onLanguageChange={setLang} onSave={handleSaveSettings} />
          </DashboardView>
        )}
        {activeSection === 'permissions' && canManagePermissions && (
          <DashboardView title={t('dash.nav.permissions')} role={activeRole} t={t}>
            <PermissionsSection t={t} data={{ permissions: { members } }} showAdmins={showPermissionAdmins} currentUserId={clientProfile?.id ?? ''} loading={membersLoading} notice={permissionNotice} onRemoveMember={removeMember} onInviteMember={inviteMember} />
          </DashboardView>
        )}
        {activeSection === 'verification' && OWNER_ROLES.includes(activeRole) && (
          <DashboardView title={t('dash.nav.verification')} role={activeRole} t={t}>
            <CompanyVerification lang={lang} hideTitle />
          </DashboardView>
        )}
      </div>
    </DashboardShell>
  );
}
