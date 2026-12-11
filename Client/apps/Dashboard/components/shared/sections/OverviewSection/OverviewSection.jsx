'use client';

import { useEffect, useState } from 'react';
import { ensureAccessToken } from '../../../../../web/api/client';
import { getDashboardStats } from '../../../../../web/api/dashboard';
import StatCard from '../../StatCard';
import {
  OutcomeSplineChart,
  RangePills,
  SegmentedDonutCard,
} from '../../AnalyticsCharts';

function formatMoney(value, language, currency) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(num)} ${currency}`;
}

function formatCount(value, language) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(num);
}

function growthLabel(points, pick) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const prev = Number(pick(points[points.length - 2]) ?? 0);
  const curr = Number(pick(points[points.length - 1]) ?? 0);
  if (!Number.isFinite(prev) || !Number.isFinite(curr) || prev <= 0) return null;
  const pct = Math.round(((curr - prev) / prev) * 1000) / 10;
  return {
    text: `${pct >= 0 ? '+' : ''}${pct}%`,
    tone: pct >= 0 ? 'positive' : 'negative',
  };
}

function buildCards(stats, t, language) {
  if (!stats) return [];
  const currency = t('auc.unit.egp');
  const monthly = stats.chart?.monthly ?? [];
  const salesDelta = growthLabel(monthly, (p) => p.sales);
  const purchasesDelta = growthLabel(monthly, (p) => p.purchases);
  const ordersDelta = growthLabel(monthly, (p) => p.orders);
  const ordersOk = Boolean(stats.availability?.orders || stats.availability?.buyerOrders || stats.availability?.sellerOrders);

  return [
    {
      key: 'balance',
      title: t('bd.stat.month'),
      subtitle: t('bd.stat.monthSub'),
      primaryLabel: t('bd.sales'),
      primaryValue: formatMoney(stats.month?.sales, language, currency),
      primaryDelta: salesDelta?.text ?? null,
      primaryTone: salesDelta?.tone ?? 'neutral',
      secondaryLabel: t('bd.purchases'),
      secondaryValue: formatMoney(stats.month?.purchases, language, currency),
      secondaryDelta: purchasesDelta?.text ?? null,
      secondaryTone: purchasesDelta?.tone ?? 'neutral',
      series: monthly.map((p) => Number(p.sales ?? 0) + Number(p.purchases ?? 0)),
      available: ordersOk,
      tone: 'amber',
      section: 'orders',
    },
    {
      key: 'orders',
      title: t('bd.stat.orders'),
      subtitle: t('bd.scope.overall'),
      primaryLabel: t('bd.stat.orders'),
      primaryValue: formatCount(stats.orders?.total, language),
      primaryDelta: ordersDelta?.text ?? null,
      primaryTone: ordersDelta?.tone ?? 'neutral',
      secondaryLabel: t('bd.stat.deals'),
      secondaryValue: formatCount(stats.deals?.total, language),
      secondaryDelta: stats.pendingRequests != null ? `${formatCount(stats.pendingRequests, language)} ${t('bd.status.pending')}` : null,
      secondaryTone: 'neutral',
      series: monthly.map((p) => Number(p.orders ?? 0)),
      available: ordersOk,
      tone: 'blue',
      section: 'orders',
    },
    {
      key: 'marketplace',
      title: t('bd.stat.listings'),
      subtitle: t('bd.scope.selling'),
      primaryLabel: t('bd.stat.listings'),
      primaryValue: formatCount(stats.activeListings, language),
      secondaryLabel: t('bd.stat.auctions'),
      secondaryValue: formatCount(stats.activeAuctions, language),
      secondaryDelta: stats.pendingRequests != null ? `${formatCount(stats.pendingRequests, language)} ${t('bd.req.title')}` : null,
      secondaryTone: 'positive',
      series: monthly.map((p) => Number(p.sales ?? 0)),
      available: Boolean(stats.availability?.listings || stats.availability?.auctions),
      tone: 'slate',
      section: 'listings',
    },
  ];
}

function metricRouteKey(key) {
  if (key === 'balance') return 'month';
  if (key === 'marketplace') return 'listings';
  return key || 'orders';
}

function OverviewAnalytics({ stats, t, language }) {
  const [range, setRange] = useState('30d');
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  const countFmt = new Intl.NumberFormat(locale);
  const periods = stats?.analytics?.periods;
  const fallbackMap = {
    '7d': stats?.chart?.days7,
    '30d': stats?.chart?.days30,
    '90d': stats?.chart?.days90,
    '12m': stats?.chart?.monthly,
  };
  const period = periods?.[range] ?? {
    series: fallbackMap[range] ?? stats?.chart?.monthly ?? [],
    summary: {
      totalOrders: Number(stats?.orders?.total ?? 0),
      completedOrders: Number(stats?.orders?.completed ?? 0),
      inProgressOrders: Number(stats?.orders?.pending ?? 0),
      cancelledOrders: 0,
      completionPct: 0,
    },
    outcomeMix: {
      completed: Number(stats?.orders?.completed ?? 0),
      awaitingPayment: 0,
      pending: Number(stats?.orders?.pending ?? 0),
      cancelled: 0,
      completedValue: 0,
    },
  };
  const series = period.series ?? [];
  const summary = period.summary ?? {};
  const mix = period.outcomeMix ?? {};
  const rangeOptions = [
    { key: '7d', label: t('bd.chart.range7d') },
    { key: '30d', label: t('bd.chart.range30d') },
    { key: '90d', label: t('bd.chart.range90d') },
    { key: '12m', label: t('bd.chart.range12m') },
  ];
  const outcomeSeries = [
    { key: 'completed', label: t('bd.status.completed'), color: 'var(--chart-1)', total: summary.completedOrders ?? 0 },
    { key: 'inProgress', label: t('bd.chart.inProgress'), color: 'var(--chart-2)', total: summary.inProgressOrders ?? 0 },
    { key: 'cancelled', label: t('bd.status.cancelled'), color: 'var(--chart-3)', total: summary.cancelledOrders ?? 0 },
  ];
  const outcomeSegments = [
    { key: 'completed', label: t('bd.status.completed'), value: mix.completed ?? 0, color: 'var(--chart-1)' },
    { key: 'awaiting', label: t('bd.chart.awaitingPay'), value: mix.awaitingPayment ?? 0, color: 'var(--chart-1-soft)' },
    { key: 'pending', label: t('bd.status.pending'), value: mix.pending ?? 0, color: 'var(--chart-2)' },
    { key: 'cancelled', label: t('bd.status.cancelled'), value: mix.cancelled ?? 0, color: 'var(--chart-3)' },
  ];
  const outcomeSub = `${countFmt.format(summary.completionPct ?? 0)}% · ${countFmt.format(summary.totalOrders ?? 0)} ${t('bd.orders')}`;

  return (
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
          subtitle={outcomeSub}
          points={series}
          seriesConfig={outcomeSeries}
          range={range}
          language={language}
          emptyText={t('bd.chart.emptyText')}
        />
        <SegmentedDonutCard
          title={t('bd.chart.outcomeMix')}
          subtitle={t('bd.donut.sub')}
          centerLabel={t('bd.orders')}
          segments={outcomeSegments}
          language={language}
          emptyText={t('bd.donut.empty')}
        />
      </div>
    </div>
  );
}

export default function OverviewSection({ t, role = 'SELLER', data = null, stats: propStats = null, language = 'en', onSelectCard }) {
  const initialStats = propStats ?? data?.overview?.statsData ?? (data?.orders ? data : null);
  const [liveStats, setLiveStats] = useState(initialStats);

  useEffect(() => {
    if (propStats || data?.orders) {
      setLiveStats(propStats ?? data);
      return undefined;
    }
    let live = true;
    ensureAccessToken().then((token) => {
      if (!live || !token) return;
      getDashboardStats()
        .then((res) => {
          if (live && res?.data) setLiveStats(res.data);
        })
        .catch(() => {});
    });
    return () => {
      live = false;
    };
  }, [propStats, data]);

  const externalCards = Array.isArray(data?.stats) ? data.stats : null;
  const cards = externalCards
    ? externalCards.map((item) => ({
        key: item.key ?? item.label,
        title: item.title ?? (item.labelKey ? t(item.labelKey) : item.label),
        subtitle: item.subtitle ?? item.scope ?? '',
        primaryLabel: item.primaryLabel ?? (item.labelKey ? t(item.labelKey) : item.label),
        primaryValue: item.primaryValue ?? item.value,
        primaryDelta: item.primaryDelta,
        primaryTone: item.primaryTone ?? 'positive',
        secondaryLabel: item.secondaryLabel,
        secondaryValue: item.secondaryValue,
        secondaryDelta: item.secondaryDelta,
        secondaryTone: item.secondaryTone,
        series: item.series,
        available: item.available !== false,
        tone: item.tone,
      }))
    : buildCards(liveStats, t, language);

  const handleCardClick = (card) => {
    onSelectCard?.(card);
    if (typeof window !== 'undefined') {
      window.location.assign(`/dashboard/stats/${encodeURIComponent(metricRouteKey(card.key))}`);
    }
  };

  return (
    <div className="seller-overview" data-role={role}>
      <section className="bikia-stat-grid" aria-label={t('dash.nav.overview')}>
        {cards.length > 0 ? (
          cards.map((card) => (
            <StatCard
              key={card.key}
              title={card.title}
              subtitle={card.subtitle}
              primaryLabel={card.primaryLabel}
              primaryValue={card.primaryValue}
              primaryDelta={card.primaryDelta}
              primaryTone={card.primaryTone}
              secondaryLabel={card.secondaryLabel}
              secondaryValue={card.secondaryValue}
              secondaryDelta={card.secondaryDelta}
              secondaryTone={card.secondaryTone}
              series={card.series}
              available={card.available}
              tone={card.tone}
              onClick={() => handleCardClick(card)}
            />
          ))
        ) : (
          <StatCard
            title={t('dash.nav.overview')}
            subtitle={t('bd.unavailableHint')}
            primaryLabel={t('bd.stat.orders')}
            available={false}
          />
        )}
      </section>
      <OverviewAnalytics stats={liveStats} t={t} language={language} />
    </div>
  );
}
