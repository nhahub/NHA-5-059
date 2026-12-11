'use client';

import { useEffect, useMemo, useState } from 'react';
import { createTranslator } from '@bikia/i18n/dictionaries';
import StatCard from '../../shared/StatCard';
import {
  OutcomeSplineChart,
  PipelineProgressCard,
  RangePills,
  SegmentedDonutCard,
  VerificationGaugeCard,
  VerticalStageBarsCard,
} from '../../shared/AnalyticsCharts';
import { get } from '../../../../web/api/client';
import {
  listSupportDisputes,
  listSupportTickets,
} from '../../../../web/api/support';
import { SupRowsSkeleton, SupStatGridSkeleton } from './SupportSkeletons';
import './support.css';

const TICKET_STATUSES = ['OPEN', 'IN_PROGRESS'];

async function totalOf(request) {
  try {
    const res = await request;
    return Number(res?.data?.total ?? 0);
  } catch {
    return null;
  }
}

function statusPillTone(status) {
  if (status === 'OPEN') return 'warning';
  if (status === 'IN_PROGRESS') return 'info';
  if (status === 'RESOLVED' || status === 'CLOSED') return 'success';
  return 'warning';
}

function SupIcon({ name }) {
  const paths = {
    inbox: (
      <>
        <path d="M3 13.5 5.8 5.8A2 2 0 0 1 7.7 4.5h8.6a2 2 0 0 1 1.9 1.3L21 13.5" />
        <path d="M3 13.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4.5h-5.2a2 2 0 0 1-1.8 1.2h-4a2 2 0 0 1-1.8-1.2H3Z" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    tag: (
      <>
        <path d="M3 12.2V4a1 1 0 0 1 1-1h8.2a1 1 0 0 1 .7.3l8 8a1 1 0 0 1 0 1.4l-7.2 7.2a1 1 0 0 1-1.4 0l-8-8a1 1 0 0 1-.3-.7Z" />
        <circle cx="8" cy="8" r="1.4" />
      </>
    ),
    users: (
      <>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3 20.5c0-3.4 2.7-5.7 6-5.7s6 2.3 6 5.7" />
        <path d="M16 5.2a3.2 3.2 0 0 1 0 6.1M17.5 14.8c2.2.6 3.5 2.4 3.5 5.7" />
      </>
    ),
    building: (
      <path d="M3 21h18M5 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M10 21v-4h4v4M8 7h2M8 11h2M8 15h2" />
    ),
    auctions: (
      <>
        <path d="m14 13-8.5 8.5a2.1 2.1 0 0 1-3-3L11 10" />
        <path d="m16 16 6-6M8 8l6-6M9 7l8 8" />
      </>
    ),
    play: <path d="M8 5.5v13l11-6.5-11-6.5Z" />,
    chevron: <path d="m9 6 6 6-6 6" />,
  };
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name] || paths.inbox}
    </svg>
  );
}

export default function SupportOverview({ t, language = 'en', onOpenTicket, onNavigate }) {
  const { s, date } = useMemo(() => createTranslator(language, 'sup'), [language]);
  const fmtDate = (ts) => {
    const value = ts ? new Date(ts) : null;
    return value && !Number.isNaN(value.getTime()) ? date(value.getTime(), true) : '—';
  };
  const [counts, setCounts] = useState(null);
  const [recent, setRecent] = useState([]);
  const [failed, setFailed] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [range, setRange] = useState('30d');

  useEffect(() => {
    const onRefresh = () => setRefreshTick((v) => v + 1);
    window.addEventListener('bikia:data-refresh', onRefresh);
    return () => window.removeEventListener('bikia:data-refresh', onRefresh);
  }, []);

  useEffect(() => {
    let live = true;
    const ticketTotals = Promise.all(
      TICKET_STATUSES.map((status) =>
        totalOf(listSupportTickets({ status, limit: 1 })),
      ),
    );
    Promise.all([
      ticketTotals,
      totalOf(listSupportTickets({ status: 'RESOLVED', limit: 1 })),
      totalOf(listSupportDisputes({ status: 'OPEN', limit: 1 })),
      listSupportTickets({ limit: 5 }).catch(() => null),
      get('/admin/dashboard').catch(() => null),
    ]).then(([statuses, resolved, disputes, recentRes, dashRes]) => {
      if (!live) return;
      setCounts({
        statuses,
        resolved,
        disputes,
        totals: dashRes?.data?.totals ?? null,
        analytics: dashRes?.data?.analytics ?? null,
      });
      setRecent(Array.isArray(recentRes?.data?.items) ? recentRes.data.items : []);
      setFailed(
        statuses.every((v) => v === null) &&
          resolved === null &&
          disputes === null &&
          !dashRes?.data?.totals,
      );
    });
    return () => {
      live = false;
    };
  }, [refreshTick]);

  const available = counts !== null && !failed;
  const totals = counts?.totals ?? null;
  const analytics = counts?.analytics ?? null;
  const period = analytics?.periods?.[range] ?? null;
  const ops = analytics?.operations ?? {};
  const ver = ops.companyVerification ?? {};
  const listOps = ops.listingStatus ?? {};
  const openCount = Number(counts?.statuses?.[0] ?? 0);
  const progressCount = Number(counts?.statuses?.[1] ?? 0);
  const resolvedCount = Number(counts?.resolved ?? 0);
  const disputesCount = Number(counts?.disputes ?? 0);
  const previewsCount = Number(totals?.previewRequests ?? 0);

  const cards = [
    {
      key: 'open',
      icon: 'inbox',
      scope: s('nav.tickets'),
      tone: 'amber',
      label: s('ov.kpi.open'),
      value: counts?.statuses?.[0] ?? '—',
      subLabel: s('ov.kpi.resolved'),
      subValue: counts?.resolved ?? '—',
      target: 'messages',
    },
    {
      key: 'progress',
      icon: 'clock',
      scope: s('nav.tickets'),
      tone: 'blue',
      label: s('ov.kpi.progress'),
      value: counts?.statuses?.[1] ?? '—',
      subLabel: s('ov.kpi.previews'),
      subValue: totals?.previewRequests ?? '—',
      target: 'messages',
    },
    {
      key: 'disputes',
      icon: 'shield',
      scope: s('nav.mgmtOrders'),
      tone: 'copper',
      label: s('ov.kpi.disputes'),
      value: counts?.disputes ?? '—',
      subLabel: s('ov.kpi.orders'),
      subValue: totals?.orders ?? '—',
      target: 'mgmt-orders',
    },
    {
      key: 'listings',
      icon: 'tag',
      scope: s('nav.reviewListings'),
      tone: 'gold',
      label: s('ov.kpi.listings'),
      value: totals?.listings ?? '—',
      subLabel: s('ov.kpi.auctions'),
      subValue: totals?.auctions ?? '—',
      target: 'review-listings',
    },
    {
      key: 'users',
      icon: 'users',
      scope: s('nav.mgmtUsers'),
      tone: 'slate',
      label: s('ov.kpi.users'),
      value: totals?.users ?? '—',
      subLabel: s('ov.kpi.companies'),
      subValue: totals?.companies ?? '—',
      target: 'mgmt-users',
    },
  ];

  const barItems = [
    { key: 'open', label: s('ov.kpi.open'), value: openCount, color: 'var(--chart-2)' },
    { key: 'progress', label: s('ov.kpi.progress'), value: progressCount, color: 'var(--chart-1-soft)' },
    { key: 'resolved', label: s('ov.kpi.resolved'), value: resolvedCount, color: 'var(--chart-1)' },
    { key: 'disputes', label: s('ov.kpi.disputes'), value: disputesCount, color: 'var(--chart-3)' },
    { key: 'previews', label: s('ov.kpi.previews'), value: previewsCount, color: 'var(--chart-4)' },
  ];

  const donutSegs = [
    { key: 'open', label: s('ov.kpi.open'), value: openCount, color: 'var(--chart-2)' },
    { key: 'progress', label: s('ov.kpi.progress'), value: progressCount, color: 'var(--chart-1-soft)' },
    { key: 'resolved', label: s('ov.kpi.resolved'), value: resolvedCount, color: 'var(--chart-1)' },
    { key: 'disputes', label: s('ov.kpi.disputes'), value: disputesCount, color: 'var(--chart-3)' },
  ];

  const rangeOptions = [
    { key: '7d', label: t('bd.chart.range7d') },
    { key: '30d', label: t('bd.chart.range30d') },
    { key: '90d', label: t('bd.chart.range90d') },
    { key: '12m', label: t('bd.chart.range12m') },
  ];

  const summary = period?.summary ?? {};
  const outcomeSeries = [
    { key: 'completed', label: t('bd.status.completed'), color: 'var(--chart-1)', total: summary.completedOrders ?? 0 },
    { key: 'inProgress', label: t('bd.chart.inProgress'), color: 'var(--chart-2)', total: summary.inProgressOrders ?? 0 },
    { key: 'cancelled', label: t('bd.status.cancelled'), color: 'var(--chart-3)', total: summary.cancelledOrders ?? 0 },
  ];

  const reviewPipelineRows = [
    { key: 'pendingAi', label: t('bd.chart.pendingReview'), value: listOps.pendingAi ?? 0, color: 'var(--chart-2)' },
    { key: 'manualReview', label: s('rv.pending'), value: listOps.manualReview ?? 0, color: 'var(--chart-3)' },
    { key: 'published', label: t('bd.chart.published'), value: listOps.published ?? 0, color: 'var(--chart-1)' },
    { key: 'rejected', label: t('bd.status.rejected'), value: listOps.rejected ?? 0, color: 'var(--chart-4)' },
  ];

  const queues = [
    { key: 'review-listings', icon: 'tag', title: s('nav.reviewListings'), meta: totals?.pendingListings != null ? `${totals.pendingListings} ${s('ov.kpi.listings')}` : s('ov.kpi.listings') },
    { key: 'review-auctions', icon: 'auctions', title: s('nav.reviewAuctions'), meta: totals?.auctions != null ? `${totals.auctions} ${s('ov.kpi.auctions')}` : s('ov.kpi.auctions') },
    { key: 'previews', icon: 'play', title: s('nav.previews'), meta: `${previewsCount} ${s('ov.kpi.previews')}` },
    { key: 'mgmt-verification', icon: 'shield', title: s('nav.mgmtVerification'), meta: totals?.pendingVerification != null ? `${totals.pendingVerification} ${s('ov.kpi.companies')}` : s('ov.kpi.companies') },
  ];

  return (
    <div className="sup-overview">
      {counts === null ? (
        <SupStatGridSkeleton count={cards.length} />
      ) : (
        <section className="db-statGrid" aria-label={s('nav.tickets')}>
          {cards.map((card) => (
            <StatCard
              key={card.key}
              title={card.label}
              scope={card.scope}
              icon={<SupIcon name={card.icon} />}
              tone={card.tone}
              primaryValue={card.value}
              subtitle={
                card.subValue !== '—'
                  ? `${card.subLabel}: ${card.subValue}`
                  : card.subLabel
              }
              available={available}
              onClick={onNavigate ? () => onNavigate(card.target) : undefined}
            />
          ))}
        </section>
      )}

      <div className="bk-ana">
        <div className="bk-sectionBar">
          <div>
            <h2 className="bk-sectionHeading">{t('bd.chart.title')}</h2>
            <p className="bk-sectionSub">{t(`bd.chart.last${range}`)}</p>
          </div>
          <RangePills value={range} onChange={setRange} options={rangeOptions} ariaLabel={t('bd.chart.range')} />
        </div>

        <div className="bk-grid2">
          <OutcomeSplineChart
            title={t('bd.chart.ordersOutcome')}
            subtitle={`${summary.completionPct ?? 0}% · ${summary.totalOrders ?? 0} ${t('bd.orders')}`}
            points={period?.series ?? []}
            seriesConfig={outcomeSeries}
            range={range}
            language={language}
            emptyText={t('bd.chart.emptyText')}
          />
          <SegmentedDonutCard
            title={s('ov.kpi.open')}
            subtitle={s('nav.tickets')}
            centerLabel={s('nav.tickets')}
            segments={donutSegs}
            language={language}
            emptyText={t('bd.donut.empty')}
          />
        </div>

        <div className="bk-grid3">
          <VerticalStageBarsCard
            title={s('nav.tickets')}
            subtitle={s('ov.recent')}
            items={barItems}
            language={language}
          />
          <VerificationGaugeCard
            title={s('nav.mgmtVerification')}
            subtitle={s('nav.mgmtCompanies')}
            verified={ver.verified ?? 0}
            waiting={ver.pending ?? 0}
            rejected={ver.rejected ?? 0}
            labels={{
              verified: language === 'ar' ? 'موثّقة' : 'Verified',
              waiting: language === 'ar' ? 'بانتظار القرار' : 'Waiting',
              rejected: language === 'ar' ? 'مرفوضة' : 'Rejected',
              suffix: language === 'ar' ? 'موثّقة' : 'verified',
            }}
            language={language}
          />
          <PipelineProgressCard
            title={s('nav.reviewListings')}
            subtitle={s('nav.mgmtListings')}
            rows={reviewPipelineRows}
            language={language}
          />
        </div>
      </div>

      <div className="db-bottomGrid">
        <section className="db-tableCard db-bottomMain" aria-label={s('ov.recent')}>
          <div className="db-tableHead">
            <div>
              <h3 className="db-tableTitle">{s('ov.recent')}</h3>
              <p className="db-tableSub">{s('nav.tickets')}</p>
            </div>
            {onNavigate && (
              <button type="button" className="db-textLink" onClick={() => onNavigate('messages')}>
                {t('bd.act.viewAll')}
                <SupIcon name="chevron" />
              </button>
            )}
          </div>
          {counts === null ? (
            <div style={{ padding: '16px 20px' }}>
              <SupRowsSkeleton count={5} />
            </div>
          ) : recent.length === 0 ? (
            <div style={{ padding: '20px' }}>
              <p className="sup-muted">{t('dash.common.noData')}</p>
            </div>
          ) : (
            <div className="db-tableWrap">
              <table className="db-table">
                <thead>
                  <tr>
                    <th scope="col">{s('nav.tickets')}</th>
                    <th scope="col">{s('ov.kpi.users')}</th>
                    <th scope="col">{s('ov.kpi.open')}</th>
                    <th scope="col">{t('dash.seller.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((ticket) => (
                    <tr key={ticket.id}>
                      <td>
                        <div className="db-tableItem">
                          <span className="db-tableItemName">{ticket.subject}</span>
                        </div>
                      </td>
                      <td>
                        <span>{ticket.user?.name ?? ticket.user?.email ?? '—'}</span>
                        <br />
                        <small className="sup-muted">{fmtDate(ticket.createdAt)}</small>
                      </td>
                      <td>
                        <span className="db-statusPill" data-tone={statusPillTone(ticket.status)}>
                          {s(`st.${ticket.status}`)}
                        </span>
                      </td>
                      <td>
                        <button type="button" className="db-textLink" onClick={() => onOpenTicket?.(ticket)}>
                          {t('dash.seller.view')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="db-section db-fill db-bottomSide" aria-label={s('nav.reviewListings')}>
          <div className="db-sectionHead">
            <div>
              <h2 className="db-sectionTitle">{s('nav.reviewListings')}</h2>
              <p className="db-sectionSub">{s('nav.previews')}</p>
            </div>
          </div>
          <ul className="db-activityList">
            {queues.map((q) => (
              <li key={q.key} className="db-activity">
                <span className="db-activityIcon db-tone_processing">
                  <SupIcon name={q.icon} />
                </span>
                <div className="db-activityBody">
                  <p className="db-activityTitle">{q.title}</p>
                  <p className="db-activityMeta">{q.meta}</p>
                </div>
                {onNavigate && (
                  <button type="button" className="db-textLink" onClick={() => onNavigate(q.key)}>
                    <SupIcon name="chevron" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {failed && <p className="sup-muted">{s('ov.unavailable')}</p>}
    </div>
  );
}
