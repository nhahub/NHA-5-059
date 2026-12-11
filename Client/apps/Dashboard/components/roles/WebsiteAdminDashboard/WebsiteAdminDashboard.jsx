"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { del, get, getBlob, patch, post } from "../../../../web/api/client";
import { submitLogout } from "../../../../web/lib/auth/client";
import { usePreferences } from "../../../../web/components/providers/PreferencesProvider";
import { runThemeTransition } from "../../../../web/lib/theme/transition";
import "../../../layouts/DashboardLayout.css";
import "../../../layouts/admin-light.css";
import { SettingsSection } from "../../shared/Header/Header";
import SidebarBrandBadge from "../../shared/SidebarBrandBadge";
import StatCard from "../../shared/StatCard";
import RoleBadge from "../../shared/RoleBadge/RoleBadge";
import LanguageSwitch from "../../../../web/components/navbar/LanguageSwitch";
import ThemeToggle from "../../../../web/components/navbar/ThemeToggle";
import {
  ComboRevenueChart,
  OutcomeSplineChart,
  PipelineProgressCard,
  RangePills,
  RankedProgressCard,
  SegmentedDonutCard,
  VerificationGaugeCard,
  VerticalStageBarsCard,
} from "../../shared/AnalyticsCharts";
import EscrowCountdown from "./EscrowCountdown";
import { useAdmT } from "./adm-strings";
import "./WebsiteAdminDashboard.css";

const LIMIT = 20;

const NAV = [
  ["overview", "Overview", "overview"],
  ["users", "Users Management", "users"],
  ["companies", "Companies Management", "companies"],
  ["listings", "Listings Management", "listings"],
  ["orders", "Orders Management", "sales"],
  ["auctions", "Auctions Management", "auctions"],
  ["requests", "Purchase Requests", "requests"],
  ["verification", "Verification & Approvals", "permissions"],
  ["support", "Support & Complaints", "support"],
  ["notifications", "Notifications", "notifications"],
  ["reports", "Reports & Analytics", "reports"],
  ["finance", "Site Earnings & Escrow", "reports"],
  ["wallet", "Wallet", "wallet"],
  ["settings", "Language & appearance", "settings"],
];
const DOCK_ICON = {
  overview: "home",
  users: "users",
  companies: "companies",
  listings: "listings",
  sales: "orders",
  auctions: "auctions",
  requests: "requests",
  permissions: "verification",
  support: "support",
  notifications: "bell",
  reports: "reports",
  wallet: "wallet",
  profile: "profile",
  settings: "settings",
};

const DOCK_PATHS = {
  home: (
    <>
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v11h14V9M9 20v-7h6v7" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="10" cy="7" r="4" />
      <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  companies: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 21V9h6v12M7 7h2m6 0h2M7 11h1m8 0h1" />
    </>
  ),
  listings: (
    <>
      <path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5" />
    </>
  ),
  orders: (
    <>
      <path d="M4 5h16v14H4zM8 9h8M8 13h5M8 16h3" />
      <path d="m15 15 2 2 4-4" />
    </>
  ),
  auctions: (
    <>
      <path d="m14 4 6 6M4 20l10-10M3 21l5-5M13 5l6 6M16 2l6 6" />
      <path d="m10 9 5 5" />
    </>
  ),
  requests: (
    <>
      <path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5" />
    </>
  ),
  verification: (
    <>
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  support: (
    <>
      <path d="M4 14v-3a8 8 0 0 1 16 0v3" />
      <path d="M4 14H3a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h3v-6H4ZM20 14h1a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-3v-6h2Z" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  reports: (
    <>
      <path d="M4 19V5M4 19h17" />
      <path d="m7 15 4-4 3 2 6-7" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 2Z" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18" />
      <path d="M16 15h2" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </>
  ),
  logout: (
    <>
      <path d="M10 17l5-5-5-5M15 12H3" />
      <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
    </>
  ),
  menu: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </>
  ),
  close: (
    <>
      <path d="m18 6-12 12M6 6l12 12" />
    </>
  ),
  chevron: (
    <>
      <path d="m9 6 6 6-6 6" />
    </>
  ),
};

function DockIcon({ name, size = 21 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {DOCK_PATHS[name] || DOCK_PATHS.home}
    </svg>
  );
}

function AdminDockNav({ active, onNavigate, onLogout, t: _t }) {
  const tt = useAdmT();
  return (
    <nav className="db-nav" aria-label="Website admin navigation">
      <ul className="db-list">
        {NAV.map(([id, label, icon]) => {
          const dockIcon = DOCK_ICON[icon] || "home";

          return (
            <li key={id}>
              <button
                type="button"
                className={`db-item ${active === id ? "db-itemActive" : ""}`}
                aria-current={active === id ? "page" : undefined}
                title={tt(label)}
                onClick={() => onNavigate(id)}
              >
                <span className="db-icon">
                  <DockIcon name={dockIcon} />
                </span>
                <span className="db-label">{tt(label)}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="db-divider" role="presentation" />

      <button
        type="button"
        className="db-item db-itemLogout"
        onClick={onLogout}
        title={tt("Logout")}
      >
        <span className="db-icon">
          <DockIcon name="logout" />
        </span>
        <span className="db-label">{tt("Logout")}</span>
      </button>
    </nav>
  );
}

function AdminTitle({ title }) {
  const words = String(title ?? "").trim().split(/\s+/);
  const lastWord = words.pop() ?? "";
  const firstWords = words.join(" ");

  return (
    <h1 className="db-title">
      {firstWords && <span className="db-title-start">{firstWords}</span>}
      {firstWords && " "}
      <span className={firstWords ? "db-title-end" : undefined}>{lastWord}</span>
    </h1>
  );
}

function AdminDockShell({
  active,
  onNavigate,
  onLogout,
  t,
  language,
  theme,
  roleLabel,
  children,
}) {
  const tt = useAdmT();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const drawerRef = useRef(null);

  const menuLabel = t ? t("bd.nav.menu") : "Menu";
  const closeLabel = t ? t("bd.nav.close") : "Close";

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;

    const onKey = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }

      if (event.key !== "Tab") return;

      const drawer = drawerRef.current;
      const nodes = drawer?.querySelectorAll(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );

      if (!nodes?.length) return;

      const first = nodes[0];
      const last = nodes[nodes.length - 1];

      if (!drawer.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus();
    };
  }, [open]);

  const navigate = (id) => {
    onNavigate(id);
    setOpen(false);
  };

  return (
    <div
      className="db-page wad-page"
      dir={language === "ar" ? "rtl" : "ltr"}
      data-theme={theme}
      data-collapsed={collapsed ? "true" : undefined}
    >
      <div className="db-shell">
        <aside className="db-rail">
          <div className="db-dock">
            <div className="db-sideWorkspace">
              <Link href="/" className="db-sideBrandLink" aria-label={t ? t("nav.home") : "Home"}>
                <SidebarBrandBadge />
                <div className="db-sideMeta">
                  <strong>BIKIA</strong>
                  <span>{tt(roleLabel)}</span>
                </div>
              </Link>
              <button
                type="button"
                className="db-sideToggle"
                aria-label={menuLabel}
                aria-pressed={collapsed}
                onClick={() => setCollapsed((prev) => !prev)}
              >
                <DockIcon name="chevron" size={16} />
              </button>
            </div>
            <AdminDockNav
              active={active}
              onNavigate={navigate}
              onLogout={onLogout}
              t={t}
            />
          </div>
        </aside>

        <div className="db-main">
          <div className="db-mobileBar">
            <button
              ref={triggerRef}
              type="button"
              className="db-menuBtn"
              aria-label={menuLabel}
              aria-expanded={open}
              aria-controls="wad-drawer"
              onClick={() => setOpen(true)}
            >
              <DockIcon name="menu" size={20} />
              <span>{menuLabel}</span>
            </button>
          </div>

          <div className="db-dashboardContent">
            {children}
          </div>
        </div>
      </div>

      <div
        className={`db-backdrop ${open ? "db-backdropOpen" : ""}`}
        onClick={() => setOpen(false)}
      />

      <div
        ref={drawerRef}
        id="wad-drawer"
        className={`db-drawer ${open ? "db-drawerOpen" : ""}`}
        role="dialog"
        aria-modal={open ? "true" : undefined}
        aria-label={menuLabel}
        inert={!open}
      >
        <div className="db-drawerHead">
          <strong>{menuLabel}</strong>
          <button
            ref={closeRef}
            type="button"
            className="db-closeBtn"
            aria-label={closeLabel}
            onClick={() => setOpen(false)}
            tabIndex={open ? 0 : -1}
          >
            <DockIcon name="close" size={20} />
          </button>
        </div>

        <AdminDockNav
          active={active}
          onNavigate={navigate}
          onLogout={onLogout}
          t={t}
        />
      </div>
    </div>
  );
}

const TONES = {
  good: [
    "ACTIVE",
    "PUBLISHED",
    "VERIFIED",
    "APPROVED",
    "COMPLETED",
    "RESOLVED",
    "READ",
    "SOLD",
  ],
  warn: [
    "PENDING",
    "PENDING_AI_REVIEW",
    "PENDING_MANUAL_REVIEW",
    "SCHEDULED",
    "ESCROW",
    "AWAITING_PAYMENT",
    "AWAITING_WINNER_PAYMENT",
    "OFFERED_TO_SECOND_BIDDER",
    "OPEN",
    "UNREAD",
    "NOT_SUBMITTED",
    "ENDED",
    "PAUSED",
    "DRAFT",
  ],
  bad: [
    "INACTIVE",
    "REJECTED",
    "CANCELLED",
    "DISPUTED",
    "REFUNDED",
    "NO_SALE",
    "ARCHIVED",
  ],
};

const tone = (value) =>
  Object.keys(TONES).find((key) => TONES[key].includes(value)) ?? "neutral";
const pretty = (value) => (value ? String(value).replace(/_/g, " ") : "—");

const errorText = (err) =>
  err?.status === 403
    ? "You do not have permission to access this data (403)."
    : err?.message || "Request failed.";

const date = (value) => (value ? new Date(value).toLocaleString() : "—");
const names = (list) => (list ?? []).map((item) => item.name).join(", ") || "—";
const shortId = (id) => (id ? String(id).slice(0, 8) : "—");

function useApi(path) {
  const [state, setState] = useState({ data: null, loading: true, error: "" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((current) => ({ ...current, loading: true, error: "" }));
    get(path)
      .then(
        (res) =>
          alive &&
          setState({ data: res?.data ?? null, loading: false, error: "" }),
      )
      .catch(
        (err) =>
          alive &&
          setState({ data: null, loading: false, error: errorText(err) }),
      );
    return () => {
      alive = false;
    };
  }, [path, tick]);
  return { ...state, reload: () => setTick((n) => n + 1) };
}

function Loading() {
  return (
    <div className="wad-skeleton" role="status" aria-label="Loading">
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}

function ErrorBox({ message, onRetry }) {
  const tt = useAdmT();
  return (
    <div className="wad-error" role="alert">
      <span>{tt(message)}</span>
      {onRetry && (
        <button type="button" className="wad-btn" onClick={onRetry}>
          {tt("Try again")}
        </button>
      )}
    </div>
  );
}

function Status({ loading, error, onRetry, children }) {
  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={onRetry} />;
  return children;
}

function Empty({ children }) {
  return <p className="wad-empty">{children}</p>;
}

function ListSection({
  title,
  path,
  fixed = {},
  filters = [],
  columns,
  actions,
  emptyText = "No records found.",
}) {
  const tt = useAdmT();
  const [page, setPage] = useState(1);
  const [values, setValues] = useState({});
  const [draft, setDraft] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const params = new URLSearchParams({
    page: String(page),
    limit: String(LIMIT),
  });
  Object.entries({ ...fixed, ...values }).forEach(
    ([key, value]) => value && params.set(key, value),
  );
  const { data, loading, error, reload } = useApi(`${path}?${params}`);
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / LIMIT));

  useEffect(() => {
    if (data && page > pages) setPage(pages);
  }, [data, page, pages]);

  const apply = (event) => {
    event.preventDefault();
    setValues(draft);
    setPage(1);
  };

  const run = async (action) => {
    setMessage("");
    setBusy(true);
    try {
      await action.run();
      reload();
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="seller-panel wad-panel">
      <div className="wad-panelHead">
        <h2>{tt(title)}</h2>
        {!loading && !error && (
          <span className="wad-note">
            {total} {tt(total === 1 ? "record" : "records")}
          </span>
        )}
      </div>

      {filters.length > 0 && (
        <form className="wad-toolbar" onSubmit={apply}>
          {filters.map((filter) =>
            filter.options ? (
              <select
                key={filter.name}
                aria-label={tt(filter.label)}
                value={draft[filter.name] ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, [filter.name]: e.target.value })
                }
              >
                <option value="">
                  {tt(filter.label)}: {tt("all")}
                </option>
                {filter.options.map((option) => (
                  <option key={option} value={option}>
                    {tt(option)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                key={filter.name}
                type="search"
                placeholder={tt(filter.label)}
                aria-label={tt(filter.label)}
                value={draft[filter.name] ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, [filter.name]: e.target.value })
                }
              />
            ),
          )}
          <button type="submit" className="wad-btn wad-btn-primary">
            {tt("Apply")}
          </button>
          {(Object.values(values).some(Boolean) ||
            Object.values(draft).some(Boolean)) && (
            <button
              type="button"
              className="wad-btn"
              onClick={() => {
                setDraft({});
                setValues({});
                setPage(1);
              }}
            >
              {tt("Clear")}
            </button>
          )}
        </form>
      )}

      {message && <ErrorBox message={message} />}

      <Status loading={loading} error={error} onRetry={reload}>
        {items.length === 0 ? (
          <Empty>{tt(emptyText)}</Empty>
        ) : (
          <div className="wad-tableWrap">
            <table className="wad-table">
              <thead>
                <tr>
                  {columns.map(([key, label]) => (
                    <th key={key}>{tt(label)}</th>
                  ))}
                  {actions && (
                    <th className="wad-thActions">{tt("Actions")}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    {columns.map(([key, , render]) => {
                      const value = render ? render(row) : row[key];
                      return (
                        <td
                          key={key}
                          className={key === "id" ? "wad-cellId" : undefined}
                        >
                          {key === "status" ? (
                            <span
                              className={`wad-badge wad-tone-${tone(value)}`}
                            >
                              {tt(pretty(value))}
                            </span>
                          ) : (
                            (value ?? "—")
                          )}
                        </td>
                      );
                    })}
                    {actions && (
                      <td>
                        <div className="wad-actions">
                          {actions(row).map((action) => (
                            <button
                              key={action.label}
                              type="button"
                              className={`wad-btn wad-btn-${actionTone(action.label)}`}
                              disabled={busy}
                              onClick={() => run(action)}
                            >
                              {tt(action.label)}
                            </button>
                          ))}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {total > LIMIT && (
          <div className="wad-pager">
            <button
              type="button"
              className="wad-btn"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              {tt("Previous")}
            </button>
            <span>
              {tt("Page")} {page} {tt("of")} {pages}
            </span>
            <button
              type="button"
              className="wad-btn"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              {tt("Next")}
            </button>
          </div>
        )}
      </Status>
    </section>
  );
}

const COMPANY_DETAIL_TITLES = {
  users: "Users",
  listings: "Listings",
  auctions: "Auctions",
};

function countLink(count, onClick) {
  if (!count) return <span>0</span>;
  return (
    <button type="button" className="wad-link" onClick={onClick}>
      {count}
    </button>
  );
}

function CompanyDetailModal({ detail, onClose }) {
  const tt = useAdmT();
  const { data, loading, error } = useApi(`/admin/companies/${detail.id}`);
  const users = data?.users ?? [];
  const listings = data?.listings ?? [];
  const auctions = listings.filter((item) => item.auction);

  return (
    <div className="wad-modalOverlay" onClick={onClose} role="presentation">
      <div
        className="wad-modal seller-panel"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="wad-panelHead">
          <h2>
            {detail.name} — {tt(COMPANY_DETAIL_TITLES[detail.kind])}
          </h2>
          <button type="button" className="wad-btn" onClick={onClose}>
            {tt("Close")}
          </button>
        </div>
        <Status loading={loading} error={error}>
          {detail.kind === "users" && (
            <div className="wad-tableWrap">
              <table className="wad-table">
                <thead>
                  <tr>
                    <th>{tt("Name")}</th>
                    <th>{tt("Email")}</th>
                    <th>{tt("Status")}</th>
                    <th>{tt("Roles")}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>{user.name}</td>
                      <td>{user.email}</td>
                      <td>
                        <span className={`wad-badge wad-tone-${tone(user.status)}`}>
                          {tt(pretty(user.status))}
                        </span>
                      </td>
                      <td>{names(user.roles)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {detail.kind === "listings" && (
            <div className="wad-tableWrap">
              <table className="wad-table">
                <thead>
                  <tr>
                    <th>{tt("Title")}</th>
                    <th>{tt("Status")}</th>
                    <th>{tt("Method")}</th>
                    <th>{tt("Price")}</th>
                    <th>{tt("Quantity")}</th>
                  </tr>
                </thead>
                <tbody>
                  {listings.map((listing) => (
                    <tr key={listing.id}>
                      <td>{listing.title}</td>
                      <td>
                        <span className={`wad-badge wad-tone-${tone(listing.status)}`}>
                          {tt(pretty(listing.status))}
                        </span>
                      </td>
                      <td>{tt(pretty(listing.salesMethod))}</td>
                      <td>{listing.price}</td>
                      <td>{`${listing.availableQuantity} ${listing.unit}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {detail.kind === "auctions" && (
            <div className="wad-tableWrap">
              <table className="wad-table">
                <thead>
                  <tr>
                    <th>{tt("Listing")}</th>
                    <th>{tt("Auction status")}</th>
                    <th>{tt("Ends at")}</th>
                  </tr>
                </thead>
                <tbody>
                  {auctions.map((listing) => (
                    <tr key={listing.auction.id}>
                      <td>{listing.title}</td>
                      <td>
                        <span className={`wad-badge wad-tone-${tone(listing.auction.status)}`}>
                          {tt(pretty(listing.auction.status))}
                        </span>
                      </td>
                      <td>{date(listing.auction.endsAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Status>
      </div>
    </div>
  );
}

function CompaniesSection() {
  const [detail, setDetail] = useState(null);
  const open = (row, kind) =>
    setDetail({ id: row.id, name: row.name, kind });

  return (
    <>
      <ListSection
        title="Companies"
        path="/admin/companies"
        filters={[
          { name: "q", label: "Search company" },
          {
            name: "verificationStatus",
            label: "Verification",
            options: ["NOT_SUBMITTED", "PENDING", "VERIFIED", "REJECTED"],
          },
        ]}
        columns={[
          ["name", "Company"],
          ["email", "Email"],
          [
            "location",
            "Location",
            (r) => [r.city, r.country].filter(Boolean).join(", ") || "—",
          ],
          ["status", "Verification", (r) => r.verificationStatus],
          [
            "users",
            "Users",
            (r) => countLink(r._count?.users, () => open(r, "users")),
          ],
          [
            "listings",
            "Listings",
            (r) => countLink(r._count?.listings, () => open(r, "listings")),
          ],
          [
            "auctions",
            "Auctions",
            (r) => countLink(r.auctionCount, () => open(r, "auctions")),
          ],
        ]}
      />
      {detail && (
        <CompanyDetailModal detail={detail} onClose={() => setDetail(null)} />
      )}
    </>
  );
}

const actionTone = (label) =>
  ["Suspend", "Reject", "Cancel", "Remove", "Refund buyer"].includes(label)
    ? "danger"
    : "primary";

function askReason(label) {
  const reason = window.prompt(label);
  if (!reason || !reason.trim())
    throw new Error("Action cancelled: a reason is required.");
  return reason.trim();
}

function AdminIcon({ name }) {
  return <DockIcon name={name} size={18} />;
}

function Overview({ onNavigate }) {
  const tt = useAdmT();
  const { lang } = usePreferences();
  const locale = lang === "ar" ? "ar-EG" : "en-US";
  const dash = useApi("/admin/dashboard");
  const listings = useApi("/admin/listings?limit=1");
  const orders = useApi("/admin/orders?limit=1");
  const [range, setRange] = useState("30d");
  const [rankTab, setRankTab] = useState("listings");

  const totals = dash.data?.totals;
  const analytics = dash.data?.analytics;
  const ready = !dash.loading && !dash.error && totals != null;

  const rangeOptions = [
    { key: "7d", label: tt("7 days") },
    { key: "30d", label: tt("30 days") },
    { key: "90d", label: tt("90 days") },
    { key: "12m", label: tt("12 months") },
  ];
  const rangeSubtitles = {
    "7d": tt("Last 7 days"),
    "30d": tt("Last 30 days"),
    "90d": tt("Last 90 days"),
    "12m": tt("Last 12 months"),
  };

  const period = analytics?.periods?.[range] ?? null;
  const series = period?.series ?? [];
  const summary = period?.summary ?? {};
  const mix = period?.outcomeMix ?? {};
  const ops = analytics?.operations ?? {};
  const ver = ops.companyVerification ?? {};
  const listOps = ops.listingStatus ?? {};
  const openOps = ops.openOrders ?? {};
  const teamOps = ops.teamRoles ?? {};

  const numFmt = new Intl.NumberFormat(locale);
  const moneyFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const updatedText = analytics?.updatedAt ? date(analytics.updatedAt) : "";

  const cards = [
    {
      key: "users",
      title: "Total users",
      scope: "Accounts",
      icon: "users",
      tone: "blue",
      value: totals?.users ?? "—",
      subtitle:
        totals?.activeUsers != null
          ? `Active: ${totals.activeUsers}`
          : "Registered accounts",
      target: "users",
    },
    {
      key: "companies",
      title: "Total companies",
      scope: "Companies",
      icon: "companies",
      tone: "slate",
      value: totals?.companies ?? "—",
      subtitle:
        totals?.pendingVerification != null
          ? `Pending verification: ${totals.pendingVerification}`
          : "Business entities",
      target: "companies",
    },
    {
      key: "listings",
      title: "Total listings",
      scope: "Marketplace",
      icon: "listings",
      tone: "amber",
      value: listings.data?.total ?? totals?.listings ?? "—",
      subtitle:
        totals?.pendingListings != null
          ? `Pending review: ${totals.pendingListings}`
          : "Published & pending",
      target: "listings",
    },
    {
      key: "orders",
      title: "Total orders",
      scope: "Orders",
      icon: "orders",
      tone: "blue",
      value: orders.data?.total ?? totals?.orders ?? "—",
      subtitle:
        totals?.escrowOrders != null
          ? `Escrow / active: ${totals.escrowOrders}`
          : "Platform orders",
      target: "orders",
    },
    {
      key: "disputes",
      title: "Open disputes",
      scope: "Support",
      icon: "support",
      tone: "amber",
      value: totals?.openDisputes ?? "—",
      subtitle:
        totals?.activeAuctions != null
          ? `Active auctions: ${totals.activeAuctions}`
          : "Requires review",
      target: "support",
    },
  ];

  const outcomeSeriesConfig = [
    {
      key: "completed",
      label: tt("Completed"),
      color: "var(--chart-1)",
      total: summary.completedOrders ?? 0,
    },
    {
      key: "inProgress",
      label: tt("In progress"),
      color: "var(--chart-2)",
      total: summary.inProgressOrders ?? 0,
    },
    {
      key: "cancelled",
      label: tt("Cancelled"),
      color: "var(--chart-3)",
      total: summary.cancelledOrders ?? 0,
    },
  ];

  const outcomeSegments = [
    { key: "completed", label: tt("Completed"), value: mix.completed ?? 0, color: "var(--chart-1)" },
    { key: "escrow", label: tt("Escrow"), value: mix.escrow ?? 0, color: "var(--chart-1-soft)" },
    { key: "awaiting", label: tt("Awaiting payment"), value: mix.awaitingPayment ?? 0, color: "var(--chart-2)" },
    { key: "disputed", label: tt("Disputed"), value: mix.disputed ?? 0, color: "var(--chart-3)" },
    { key: "cancelled", label: tt("Cancelled"), value: mix.cancelled ?? 0, color: "var(--chart-4)" },
  ];

  const rankedItems =
    rankTab === "companies"
      ? (period?.topCompanies ?? [])
      : (period?.topListings ?? []);

  const appRows = [
    { key: "notSubmitted", label: tt("Not submitted"), value: ver.notSubmitted ?? 0, color: "var(--chart-4)" },
    { key: "awaitingDocs", label: tt("Awaiting docs"), value: ver.awaitingDocs ?? 0, color: "var(--chart-2)" },
    { key: "underReview", label: tt("Under review"), value: ver.underReview ?? 0, color: "var(--chart-1-soft)" },
    { key: "verified", label: tt("Verified"), value: ver.verified ?? 0, color: "var(--chart-1)" },
    { key: "rejected", label: tt("Rejected"), value: ver.rejected ?? 0, color: "var(--chart-3)" },
  ];

  const listingStageItems = [
    { key: "pendingAi", label: tt("Pending AI"), value: listOps.pendingAi ?? 0, color: "var(--chart-2)" },
    { key: "manualReview", label: tt("Manual review"), value: listOps.manualReview ?? 0, color: "var(--chart-1-soft)" },
    { key: "published", label: tt("Published"), value: listOps.published ?? 0, color: "var(--chart-1)" },
    { key: "soldOrArchived", label: tt("Sold / archived"), value: listOps.soldOrArchived ?? 0, color: "var(--chart-4)" },
    { key: "rejected", label: tt("Rejected"), value: listOps.rejected ?? 0, color: "var(--chart-3)" },
  ];

  const openOrderRows = [
    { key: "awaitingPayment", label: tt("Awaiting payment"), value: openOps.awaitingPayment ?? 0, color: "var(--chart-2)" },
    { key: "processing", label: tt("Processing"), value: openOps.processing ?? 0, color: "var(--chart-4)" },
    { key: "inTransit", label: tt("In transit"), value: openOps.inTransit ?? 0, color: "var(--chart-1-soft)" },
    { key: "deliveredEscrow", label: tt("Delivered escrow"), value: openOps.deliveredEscrow ?? 0, color: "var(--chart-1)" },
    { key: "disputed", label: tt("Disputed"), value: openOps.disputed ?? 0, color: "var(--chart-3)" },
  ];

  const accountSegments = [
    { key: "owners", label: tt("Owners"), value: teamOps.owners ?? 0, color: "var(--chart-1)" },
    { key: "admins", label: tt("Admins"), value: teamOps.admins ?? 0, color: "var(--chart-2)" },
    { key: "sellers", label: tt("Sellers"), value: teamOps.sellers ?? 0, color: "var(--chart-1-soft)" },
    { key: "buyers", label: tt("Buyers"), value: teamOps.buyers ?? 0, color: "var(--chart-5)" },
    { key: "staff", label: tt("Staff"), value: teamOps.staff ?? 0, color: "var(--chart-4)" },
  ];

  const attentionRows = [
    {
      key: "verification",
      icon: "verification",
      label: "Companies awaiting verification",
      value: totals?.pendingVerification,
      target: "verification",
    },
    {
      key: "listings",
      icon: "listings",
      label: "Listings pending review",
      value: totals?.pendingListings,
      target: "listings",
    },
    {
      key: "support",
      icon: "support",
      label: "Open disputes",
      value: totals?.openDisputes,
      target: "support",
    },
    {
      key: "orders",
      icon: "orders",
      label: "Orders in escrow, unpaid or disputed",
      value: totals?.escrowOrders,
      target: "orders",
    },
  ];

  const recentActivity = dash.data?.recentActivity ?? [];
  const outcomeSubtitle = `${summary.completionPct ?? 0}% ${tt("Completed")} (${numFmt.format(summary.totalOrders ?? 0)} ${tt("Period orders")})`;
  const mixSubtitle = `${tt("Completed volume")}: ${moneyFmt.format(mix.completedValue ?? 0)} EGP`;
  const comboSubtitle = `${moneyFmt.format(summary.commissionTotal ?? 0)} SPX · ${moneyFmt.format(summary.topUpEgpTotal ?? 0)} EGP`;

  return (
    <div className="wad-overview">
      <section className="db-statGrid" aria-label="Platform metrics">
        {cards.map((card) => (
          <StatCard
            key={card.key}
            title={tt(card.title)}
            scope={tt(card.scope)}
            icon={<AdminIcon name={card.icon} />}
            tone={card.tone}
            primaryValue={card.value}
            subtitle={tt(card.subtitle)}
            available={ready || card.value !== "—"}
            onClick={() => onNavigate(card.target)}
          />
        ))}
      </section>

      {(listings.error || orders.error) && (
        <ErrorBox message={listings.error || orders.error} />
      )}

      <div className="bk-ana">
        <div className="bk-sectionBar">
          <div>
            <h2 className="bk-sectionHeading">{tt("Orders and revenue")}</h2>
            <p className="bk-sectionSub">
              {rangeSubtitles[range]}
              {updatedText ? ` · ${tt("Updated")} ${updatedText}` : ""}
            </p>
          </div>
          <RangePills
            value={range}
            onChange={setRange}
            options={rangeOptions}
            ariaLabel={tt("Orders and revenue")}
          />
        </div>

        <div className="bk-grid2">
          <OutcomeSplineChart
            title={tt("Orders by outcome")}
            subtitle={outcomeSubtitle}
            points={series}
            seriesConfig={outcomeSeriesConfig}
            range={range}
            language={lang}
            emptyText={tt("No activity in this period yet.")}
          />
          <SegmentedDonutCard
            title={tt("Outcome mix")}
            subtitle={mixSubtitle}
            centerLabel={tt("All statuses")}
            segments={outcomeSegments}
            language={lang}
            emptyText={tt("No records in this period.")}
          />
        </div>

        <div className="bk-grid2">
          <ComboRevenueChart
            title={tt("Commission and top-ups")}
            subtitle={comboSubtitle}
            points={series}
            barKey="commission"
            lineKey="topUpEgp"
            barLabel={tt("Platform commission")}
            lineLabel={tt("Wallet top-ups")}
            range={range}
            language={lang}
            unitLabel="EGP"
            emptyText={tt("No financial activity in this period.")}
          />
          <RankedProgressCard
            title={tt("Top activity")}
            subtitle={tt("Ranked by orders in this period")}
            tabs={[
              { key: "listings", label: tt("Listings") },
              { key: "companies", label: tt("Companies") },
            ]}
            activeTab={rankTab}
            onTabChange={setRankTab}
            items={rankedItems}
            language={lang}
            unitLabel="EGP"
            emptyText={tt("No activity in this period yet.")}
          />
        </div>

        <div className="bk-grid3">
          <PipelineProgressCard
            title={tt("Company applications")}
            subtitle={tt("Approval rate across reviewed companies")}
            rows={appRows}
            language={lang}
          />
          <VerificationGaugeCard
            title={tt("Identity and verification")}
            subtitle={tt("Company verification")}
            verified={ver.verified ?? 0}
            waiting={ver.pending ?? 0}
            rejected={ver.rejected ?? 0}
            labels={{
              verified: tt("Verified"),
              waiting: tt("Waiting"),
              rejected: tt("Rejected"),
              suffix: tt("verified"),
            }}
            language={lang}
          />
          <VerticalStageBarsCard
            title={tt("Listing status")}
            subtitle={tt("Catalog visibility stages")}
            items={listingStageItems}
            language={lang}
          />
        </div>

        <div className="bk-grid2">
          <PipelineProgressCard
            title={tt("Operations now")}
            subtitle={tt("Active orders and pipeline in motion")}
            rows={openOrderRows}
            language={lang}
          />
          <SegmentedDonutCard
            title={tt("Active accounts")}
            subtitle={tt("Team roles & account distribution")}
            centerLabel={tt("Active team")}
            segments={accountSegments}
            language={lang}
            emptyText={tt("No records in this period.")}
          />
        </div>
      </div>

      <div className="db-bottomGrid">
        <section className="db-tableCard db-bottomMain" aria-label="Needs attention">
          <div className="db-tableHead">
            <div>
              <h3 className="db-tableTitle">{tt("Needs attention")}</h3>
              <p className="db-tableSub">{tt("Pending moderation, disputes & escrow queues")}</p>
            </div>
            <button type="button" className="db-textLink" onClick={() => onNavigate("reports")}>
              {tt("View reports")}
              <AdminIcon name="chevron" />
            </button>
          </div>
          <Status loading={dash.loading} error={dash.error} onRetry={dash.reload}>
            <div className="db-tableWrap">
              <table className="db-table">
                <thead>
                  <tr>
                    <th scope="col">{tt("Queue")}</th>
                    <th scope="col">{tt("Count")}</th>
                    <th scope="col">{tt("Status")}</th>
                    <th scope="col">{tt("Action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {attentionRows.map((row) => (
                    <tr key={row.key}>
                      <td>
                        <div className="db-tableItem">
                          <span className="db-tableItemName">{tt(row.label)}</span>
                        </div>
                      </td>
                      <td>
                        <strong>{row.value ?? "—"}</strong>
                      </td>
                      <td>
                        <span
                          className="db-statusPill"
                          data-tone={Number(row.value) > 0 ? "warning" : "success"}
                        >
                          {Number(row.value) > 0 ? tt("Action needed") : tt("Clear")}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="db-textLink"
                          onClick={() => onNavigate(row.target)}
                        >
                          {tt("Review")}
                          <AdminIcon name="chevron" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Status>
        </section>

        <section className="db-section db-fill db-bottomSide" aria-label="Recent platform activity">
          <div className="db-sectionHead">
            <div>
              <h2 className="db-sectionTitle">{tt("Recent platform activity")}</h2>
              <p className="db-sectionSub">{tt("Latest administrative events")}</p>
            </div>
          </div>
          <Status loading={dash.loading} error={dash.error} onRetry={dash.reload}>
            {recentActivity.length === 0 ? (
              <Empty>{tt("No recent activity.")}</Empty>
            ) : (
              <ul className="db-activityList">
                {recentActivity.slice(0, 7).map((entry) => (
                  <li key={entry.id} className="db-activity">
                    <span className="db-activityIcon db-tone_processing">
                      <AdminIcon name="reports" />
                    </span>
                    <div className="db-activityBody">
                      <p className="db-activityTitle">{tt(pretty(entry.action))}</p>
                      <p className="db-activityMeta">
                        {entry.resourceType}
                        {entry.actor?.name ? ` · ${entry.actor.name}` : ""}
                        {entry.createdAt ? ` · ${date(entry.createdAt)}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Status>
        </section>
      </div>
    </div>
  );
}

function Reports() {
  const tt = useAdmT();
  const dash = useApi("/admin/dashboard");
  const totals = dash.data?.totals;
  const stat = (title, value, tone) => (
    <StatCard
      title={tt(title)}
      value={value ?? "—"}
      tone={tone}
      available={value != null}
    />
  );
  return (
    <>
      <Status loading={dash.loading} error={dash.error} onRetry={dash.reload}>
        <h3 className="wad-groupTitle">{tt("Accounts and marketplace")}</h3>
        <div className="wad-stats">
          {stat("Active users", totals?.activeUsers, "green")}
          {stat("Pending verification", totals?.pendingVerification, "gold")}
          {stat("Pending listings", totals?.pendingListings, "amber")}
          {stat("Active auctions", totals?.activeAuctions, "violet")}
          {stat(
            "Orders in escrow / unpaid / disputed",
            totals?.escrowOrders,
            "indigo",
          )}
          {stat("Open disputes", totals?.openDisputes, "red")}
        </div>
        <h3 className="wad-groupTitle">{tt("Wallets")}</h3>
        <div className="wad-stats">
          {stat(
            "Wallet balance available",
            dash.data?.walletBalances?.available,
            "teal",
          )}
          {stat(
            "Wallet balance in escrow",
            dash.data?.walletBalances?.escrowLocked,
            "cyan",
          )}
          {stat("Total SPX purchased", dash.data?.totalSpxPurchased, "blue")}
        </div>
      </Status>
      <ListSection
        title="Audit log"
        path="/admin/audit-logs"
        filters={[
          { name: "action", label: "Action" },
          { name: "resourceType", label: "Resource type" },
        ]}
        columns={[
          ["action", "Action"],
          ["resourceType", "Resource"],
          ["reason", "Reason"],
          ["createdAt", "Date", (r) => date(r.createdAt)],
        ]}
        emptyText="No audit log entries."
      />
    </>
  );
}

function PlatformWallet() {
  const tt = useAdmT();
  const wallet = useApi("/coin-purchases/wallet");
  const data = wallet.data;
  const transactions = data?.recentTransactions ?? [];

  return (
    <Status loading={wallet.loading} error={wallet.error} onRetry={wallet.reload}>
      <div className="wad-stats">
        <StatCard
          title={tt("Available balance")}
          value={data?.availableBalance ?? "0"}
          tone="green"
          available
        />
        <StatCard
          title={tt("Reserved (escrow / deposits)")}
          value={data?.reservedBalance ?? "0"}
          tone="gold"
          available
        />
        <StatCard
          title={tt("Currency")}
          value={data?.currency ?? "SPX"}
          tone="teal"
          available
        />
      </div>
      <section className="seller-panel wad-panel">
        <div className="wad-panelHead">
          <h2>{tt("Recent transactions")}</h2>
        </div>
        {transactions.length === 0 ? (
          <Empty>{tt("No transactions yet.")}</Empty>
        ) : (
          <ul className="wad-feed">
            {transactions.map((tx) => (
              <li key={tx.id}>
                <div>
                  <strong>{tt(pretty(tx.type))}</strong>
                  <span className="wad-muted">{tx.description ?? ""}</span>
                </div>
                <span className="wad-muted">
                  {tx.amount} {data?.currency ?? "SPX"}
                </span>
                <time className="wad-muted">{date(tx.createdAt)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Status>
  );
}

function SiteFinance() {
  const tt = useAdmT();
  const finance = useApi("/admin/finance");
  const data = finance.data;
  const earnings = data?.earnings;
  const escrow = data?.escrow;
  const fees = data?.recentFees ?? [];
  const stat = (title, value, tone) => (
    <StatCard title={tt(title)} value={value ?? "—"} tone={tone} available={value != null} />
  );

  return (
    <Status loading={finance.loading} error={finance.error} onRetry={finance.reload}>
      <h3 className="wad-groupTitle">{tt("Site earnings")}</h3>
      <div className="wad-stats">
        {stat("Order commission (10%)", earnings?.orderCommission, "green")}
        {stat("Transfer fees (1%)", earnings?.transferFees, "teal")}
        {stat("Total site earnings", earnings?.total, "blue")}
        {stat("Commissioned orders", earnings?.orderCommissionCount, "violet")}
        {stat("Charged transfers", earnings?.transferFeesCount, "indigo")}
      </div>
      <h3 className="wad-groupTitle">{tt("Money held until shipping completes")}</h3>
      <div className="wad-stats">
        {stat("Locked escrow balance", escrow?.lockedBalance, "gold")}
        {stat("Orders holding escrow", escrow?.ordersCount, "amber")}
        {stat("Escrow amount in orders", escrow?.ordersAmount, "cyan")}
      </div>
      <section className="seller-panel wad-panel">
        <div className="wad-panelHead">
          <h2>{tt("Recent site fees")}</h2>
        </div>
        {fees.length === 0 ? (
          <Empty>{tt("No site fees collected yet.")}</Empty>
        ) : (
          <ul className="wad-feed">
            {fees.map((fee) => (
              <li key={fee.id}>
                <div>
                  <strong>{tt(pretty(fee.type))}</strong>
                  <span className="wad-muted">
                    {fee.order?.listing?.title ?? fee.description ?? ""}
                  </span>
                </div>
                <span className="wad-muted">{fee.amount} SPX</span>
                <time className="wad-muted">{date(fee.createdAt)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Status>
  );
}

const NTF_FILTERS = ["all", "unread", "read"];
const NTF_PAGE = 20;

function AdminNotifications() {
  const tt = useAdmT();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [readCount, setReadCount] = useState(0);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = async (targetPage, replace) => {
    setLoading(true);
    setError("");
    try {
      const res = await get(
        `/admin/notifications?page=${targetPage}&limit=${NTF_PAGE}`,
      );
      const list = res?.items ?? [];
      setItems((prev) => (replace ? list : [...prev, ...list]));
      setTotal(res?.total ?? res?.totalCount ?? 0);
      setUnreadCount(res?.unreadCount ?? 0);
      setReadCount(res?.readCount ?? 0);
      setPage(targetPage);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1, true);
  }, []);

  const visible = items.filter((n) =>
    filter === "all" ? true : filter === "unread" ? !n.readAt : Boolean(n.readAt),
  );
  const counts = { all: total, unread: unreadCount, read: readCount };

  const markRead = async (id) => {
    setBusy(id);
    setError("");
    try {
      await patch(`/admin/notifications/${id}/read`, {});
      setItems((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n,
        ),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      setReadCount((c) => c + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy("");
    }
  };

  const markAll = async () => {
    setBusy("all");
    setError("");
    try {
      await patch("/admin/notifications/read-all", {});
      await load(1, true);
      setBusy("");
    } catch (err) {
      setError(errorText(err));
      setBusy("");
    }
  };

  const remove = async (id) => {
    if (!window.confirm(tt("Delete this notification?"))) return;
    setBusy(id);
    setError("");
    try {
      await del(`/admin/notifications/${id}`);
      setItems((prev) => prev.filter((n) => n.id !== id));
      setTotal((c) => Math.max(0, c - 1));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy("");
    }
  };

  return (
    <section className="seller-panel wad-panel wad-ntf">
      <div className="wad-panelHead">
        <h2>{tt("Notifications")}</h2>
        <div className="wad-ntfHeadActions">
          <span className="wad-ntfUnread">
            {unreadCount} {tt("unread")}
          </span>
          <button
            type="button"
            className="wad-btn"
            disabled={!unreadCount || busy === "all"}
            onClick={markAll}
          >
            {tt("Mark all as read")}
          </button>
        </div>
      </div>

      <div className="wad-ntfFilters" role="tablist" aria-label={tt("Notifications")}>
        {NTF_FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            className={filter === value ? "wad-ntfFilter wad-ntfFilterOn" : "wad-ntfFilter"}
            onClick={() => setFilter(value)}
          >
            {tt(value === "all" ? "All" : value === "unread" ? "Unread" : "Read")}{" "}
            <span>{counts[value]}</span>
          </button>
        ))}
      </div>

      {error && <ErrorBox message={error} />}

      <Status loading={loading && items.length === 0} error={null}>
        {visible.length === 0 ? (
          <Empty>{tt("No notifications yet.")}</Empty>
        ) : (
          <ul className="wad-ntfList">
            {visible.map((n) => {
              const unread = !n.readAt;
              return (
                <li
                  key={n.id}
                  className="wad-ntfItem"
                  data-unread={unread || undefined}
                >
                  <div className="wad-ntfMain">
                    <div className="wad-ntfText">
                      <strong>{tt(pretty(n.type))}</strong>
                      {n.message && <span>{n.message}</span>}
                      <time dateTime={n.createdAt}>{date(n.createdAt)}</time>
                    </div>
                    {unread && <span className="wad-ntfNew">{tt("New")}</span>}
                  </div>
                  <div className="wad-ntfActions">
                    {unread && (
                      <button
                        type="button"
                        className="wad-btn"
                        disabled={busy === n.id}
                        onClick={() => markRead(n.id)}
                      >
                        {tt("Mark as read")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="wad-btn wad-ntfDelete"
                      disabled={busy === n.id}
                      onClick={() => remove(n.id)}
                    >
                      {tt("Delete")}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {items.length < total && (
          <div className="wad-ntfMore">
            <button
              type="button"
              className="wad-btn"
              disabled={loading}
              onClick={() => load(page + 1, false)}
            >
              {loading ? tt("Loading…") : tt("Load more")}
            </button>
          </div>
        )}
      </Status>
    </section>
  );
}

const REQUIRED_DOCUMENTS = [
  ["COMMERCIAL_REGISTRATION", "Commercial registration"],
  ["TAX_REGISTRATION", "Tax registration"],
];

const VERIFICATION_TABS = [
  ["PENDING", "Pending"],
  ["VERIFIED", "Approved"],
  ["REJECTED", "Rejected"],
];


function DocumentCard({ label, doc, companyId }) {
  const tt = useAdmT();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState("");
  const [docError, setDocError] = useState("");

  const docPath = `/admin/companies/${companyId}/documents/${doc?.id}`;

  useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url);
    };
  }, [preview?.url]);

  if (!doc) {
    return (
      <div className="wad-docCard">
        <h3>{tt(label)}</h3>
        <p className="wad-muted">{tt("This document was not submitted.")}</p>
      </div>
    );
  }

  const fetchDocument = async (disposition) => {
    const { blob } = await getBlob(`${docPath}?disposition=${disposition}`);
    return blob;
  };

  const togglePreview = async () => {
    if (open) {
      setOpen(false);
      return;
    }
    setBusy("preview");
    setDocError("");
    try {
      const blob = await fetchDocument("inline");
      setPreview({
        url: URL.createObjectURL(blob),
        pdf: blob.type === "application/pdf",
      });
      setOpen(true);
    } catch {
      setDocError("Unable to load this document.");
    } finally {
      setBusy("");
    }
  };

  const openInNewTab = async () => {
    setBusy("open");
    setDocError("");
    try {
      const blob = await fetchDocument("inline");
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setDocError("Unable to open this document.");
    } finally {
      setBusy("");
    }
  };

  const download = async () => {
    setBusy("download");
    setDocError("");
    try {
      const blob = await fetchDocument("attachment");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = doc.documentType
        ? `${doc.documentType.toLowerCase()}`
        : "document";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setDocError("Unable to download this document.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="wad-docCard">
      <div className="wad-docHead">
        <h3>{tt(label)}</h3>
        <span className={`wad-badge wad-tone-${tone(doc.status)}`}>
          {tt(pretty(doc.status))}
        </span>
      </div>
      <p className="wad-muted">
        {tt("Submitted")} {date(doc.createdAt)}
        {doc.reviewedAt ? ` · ${tt("Reviewed")} ${date(doc.reviewedAt)}` : ""}
      </p>
      {doc.reviewNotes && (
        <p className="wad-docNote">
          {tt("Reason")}: {doc.reviewNotes}
        </p>
      )}
      {docError && <p className="wad-docNote">{tt(docError)}</p>}
      <div className="wad-docActions">
        <button
          type="button"
          className="wad-btn wad-btn-primary"
          aria-expanded={open}
          disabled={Boolean(busy)}
          onClick={togglePreview}
        >
          {busy === "preview"
            ? tt("Loading…")
            : open
              ? tt("Hide preview")
              : tt("Preview")}
        </button>
        <button
          type="button"
          className="wad-btn"
          disabled={Boolean(busy)}
          onClick={openInNewTab}
        >
          {busy === "open" ? tt("Opening…") : tt("Open in new tab")}
        </button>
        <button
          type="button"
          className="wad-btn"
          disabled={Boolean(busy)}
          onClick={download}
        >
          {busy === "download" ? tt("Downloading…") : tt("Download")}
        </button>
      </div>
      {open && preview && (
        preview.pdf ? (
          <iframe
            className="wad-docFrame"
            src={preview.url}
            title={`${tt(label)} ${tt("preview")}`}
          />
        ) : (
          <img
            className="wad-docImage"
            src={preview.url}
            alt={`${tt(label)} ${tt("preview")}`}
          />
        )
      )}
    </div>
  );
}

function VerificationDetail({ companyId, onBack }) {
  const tt = useAdmT();
  const {
    data: company,
    loading,
    error,
    reload,
  } = useApi(`/admin/companies/${companyId}`);
  const [mode, setMode] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const documents = company?.documents ?? [];
  const documentOf = (type) =>
    documents.find((item) => item.documentType === type);
  const pending = company?.verificationStatus === "PENDING";
  const complete = REQUIRED_DOCUMENTS.every(([type]) => documentOf(type));
  const owners = (company?.users ?? [])
    .filter((user) => user.roles?.some((role) => role.name === "OWNER"))
    .map((user) => `${user.name} (${user.email})`)
    .join(", ");

  const decide = async (decision) => {
    if (busy) return;
    const trimmed = reason.trim();
    if (decision === "REJECT" && !trimmed) {
      setMessage("A rejection reason is required.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await patch(`/admin/companies/${companyId}/verification`, {
        decision,
        ...(decision === "REJECT" && { reason: trimmed }),
      });
      setMode(null);
      setReason("");
      reload();
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const chooseMode = (next) => {
    setMode(next);
    setMessage("");
  };

  return (
    <section className="seller-panel wad-panel">
      <div className="wad-panelHead">
        <h2>{company?.name ?? tt("Company verification")}</h2>
        <button type="button" className="wad-btn" onClick={onBack}>
          {tt("Back to requests")}
        </button>
      </div>

      <Status loading={loading} error={error} onRetry={reload}>
        {company && (
          <>
            <dl className="wad-facts">
              <div>
                <dt>{tt("Verification")}</dt>
                <dd>
                  <span
                    className={`wad-badge wad-tone-${tone(company.verificationStatus)}`}
                  >
                    {tt(pretty(company.verificationStatus))}
                  </span>
                </dd>
              </div>
              <div>
                <dt>{tt("Email")}</dt>
                <dd>{company.email ?? "—"}</dd>
              </div>
              <div>
                <dt>{tt("Phone")}</dt>
                <dd>{company.phone ?? "—"}</dd>
              </div>
              <div>
                <dt>{tt("Location")}</dt>
                <dd>
                  {[company.city, company.country].filter(Boolean).join(", ") ||
                    "—"}
                </dd>
              </div>
              <div>
                <dt>{tt("Owner")}</dt>
                <dd>{owners || "—"}</dd>
              </div>
            </dl>

            <div className="wad-docGrid">
              {REQUIRED_DOCUMENTS.map(([type, label]) => (
                <DocumentCard key={type} label={label} doc={documentOf(type)} companyId={companyId} />
              ))}
            </div>

            {message && <ErrorBox message={message} />}

            {!pending && (
              <p className="wad-muted">
                {company.verificationStatus === "NOT_SUBMITTED"
                  ? tt("This company has not submitted documents.")
                  : tt("This request has already been reviewed.")}
              </p>
            )}

            {pending && !complete && (
              <p className="wad-muted">
                {tt(
                  "Both documents must be submitted before this request can be approved.",
                )}
              </p>
            )}

            {pending && mode === null && (
              <div className="wad-decision">
                <button
                  type="button"
                  className="wad-btn wad-btn-primary"
                  disabled={busy || !complete}
                  onClick={() => chooseMode("approve")}
                >
                  {tt("Approve")}
                </button>
                <button
                  type="button"
                  className="wad-btn wad-btn-danger"
                  disabled={busy}
                  onClick={() => chooseMode("reject")}
                >
                  {tt("Reject")}
                </button>
              </div>
            )}

            {pending && mode === "approve" && (
              <div className="wad-decision wad-decisionBox">
                <p>{tt("Approve this company? Its owner will receive the verified badge.")}</p>
                <div className="wad-decision">
                  <button
                    type="button"
                    className="wad-btn wad-btn-primary"
                    disabled={busy}
                    onClick={() => decide("APPROVE")}
                  >
                    {busy ? tt("Approving…") : tt("Confirm approval")}
                  </button>
                  <button
                    type="button"
                    className="wad-btn"
                    disabled={busy}
                    onClick={() => chooseMode(null)}
                  >
                    {tt("Cancel")}
                  </button>
                </div>
              </div>
            )}

            {pending && mode === "reject" && (
              <div className="wad-decision wad-decisionBox">
                <label className="wad-reasonField">
                  <span>{tt("Reason for rejection (shown to the company owner)")}</span>
                  <textarea
                    value={reason}
                    maxLength={1000}
                    rows={4}
                    disabled={busy}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <div className="wad-decision">
                  <button
                    type="button"
                    className="wad-btn wad-btn-danger"
                    disabled={busy || !reason.trim()}
                    onClick={() => decide("REJECT")}
                  >
                    {busy ? tt("Rejecting…") : tt("Confirm rejection")}
                  </button>
                  <button
                    type="button"
                    className="wad-btn"
                    disabled={busy}
                    onClick={() => chooseMode(null)}
                  >
                    {tt("Cancel")}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </Status>
    </section>
  );
}

function VerificationReview() {
  const tt = useAdmT();
  const [tab, setTab] = useState("PENDING");
  const [selected, setSelected] = useState(null);
  const [version, setVersion] = useState(0);

  if (selected) {
    return (
      <VerificationDetail
        companyId={selected}
        onBack={() => {
          setSelected(null);
          setVersion((n) => n + 1);
        }}
      />
    );
  }

  return (
    <>
      <div className="wad-tabs" role="tablist" aria-label="Verification status">
        {VERIFICATION_TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={`wad-btn${tab === value ? " wad-btn-primary" : ""}`}
            onClick={() => setTab(value)}
          >
            {tt(label)}
          </button>
        ))}
      </div>
      <ListSection
        key={`${tab}-${version}`}
        title="Verification requests"
        path="/admin/companies"
        fixed={{ verificationStatus: tab }}
        columns={[
          ["name", "Company"],
          ["email", "Email"],
          ["documents", "Documents submitted", (r) => r._count?.documents],
          ["createdAt", "Created", (r) => date(r.createdAt)],
          ["status", "Status", (r) => r.verificationStatus],
        ]}
        actions={(row) => [
          {
            label: tab === "PENDING" ? "Review" : "View",
            run: async () => setSelected(row.id),
          },
        ]}
        emptyText={`No ${tab === "PENDING" ? "pending" : tab === "VERIFIED" ? "approved" : "rejected"} verification requests.`}
      />
    </>
  );
}

const USER_STATUS = ["PENDING", "ACTIVE", "INACTIVE"];

const setUserStatus = (row, status) => ({
  label: status === "INACTIVE" ? "Suspend" : "Activate",
  run: () => patch(`/admin/users/${row.id}/status`, { status }),
});

const isRemovableListing = (status) => !["SOLD", "ARCHIVED"].includes(status);

const CANCELABLE_AUCTION_STATUSES = [
  "SCHEDULED",
  "ACTIVE",
  "AWAITING_WINNER_PAYMENT",
  "OFFERED_TO_SECOND_BIDDER",
];

function buildAdminContent({
  onNavigate,
  t,
  theme,
  language,
  onThemeChange,
  onLanguageChange,
  tt = (s) => s,
} = {}) {
  return {
    overview: <Overview onNavigate={onNavigate ?? (() => {})} />,
    users: (
      <ListSection
        title="Users"
        path="/admin/users"
        filters={[
          { name: "q", label: "Search name, email or phone" },
          { name: "status", label: "Status", options: USER_STATUS },
          {
            name: "role",
            label: "Role",
            options: [
              "BUYER",
              "SELLER",
              "ADMIN",
              "OWNER",
              "SUPPORT_TEAM",
              "SITE_ADMIN",
            ],
          },
        ]}
        columns={[
          ["name", "Name"],
          ["email", "Email"],
          ["role", "Role", (r) => names(r.roles)],
          ["status", "Status"],
        ]}
        actions={(row) => [
          ...(row.status === "ACTIVE" ? [setUserStatus(row, "INACTIVE")] : []),
          ...(row.status === "INACTIVE" ? [setUserStatus(row, "ACTIVE")] : []),
        ]}
      />
    ),
    companies: <CompaniesSection />,
    listings: (
      <ListSection
        title="Listings"
        path="/admin/listings"
        filters={[
          { name: "q", label: "Search title" },
          {
            name: "status",
            label: "Status",
            options: [
              "DRAFT",
              "PENDING_AI_REVIEW",
              "PENDING_MANUAL_REVIEW",
              "PUBLISHED",
              "REJECTED",
              "PAUSED",
              "SOLD",
              "ARCHIVED",
            ],
          },
          {
            name: "salesMethod",
            label: "Sales method",
            options: ["FIXED_PRICE", "AUCTION"],
          },
        ]}
        columns={[
          ["title", "Material"],
          ["company", "Company", (r) => r.company?.name],
          ["quantity", "Quantity", (r) => `${r.availableQuantity} ${r.unit}`],
          ["price", "Price"],
          ["status", "Status"],
        ]}
        actions={(row) =>
          isRemovableListing(row.status)
            ? [
                {
                  label: "Remove",
                  run: () =>
                    post(`/admin/listings/${row.id}/remove`, {
                      reason: askReason(tt("Reason for removing this listing:")),
                    }),
                },
              ]
            : []
        }
      />
    ),
    orders: (
      <ListSection
        title="Orders"
        path="/admin/orders"
        filters={[
          {
            name: "status",
            label: "Status",
            options: [
              "AWAITING_PAYMENT",
              "ESCROW",
              "DISPUTED",
              "COMPLETED",
              "REFUNDED",
              "CANCELLED",
            ],
          },
        ]}
        columns={[
          ["id", "Order ID", (r) => shortId(r.id)],
          ["listing", "Listing", (r) => r.listing?.title],
          ["buyer", "Buyer", (r) => r.buyerCompany?.name],
          ["seller", "Seller", (r) => r.sellerCompany?.name],
          ["amount", "Total"],
          ["escrowRelease", "Auto-release", (r) => <EscrowCountdown order={r} />],
          ["status", "Status"],
        ]}
      />
    ),
    auctions: (
      <ListSection
        title="Auctions"
        path="/admin/auctions"
        filters={[
          {
            name: "status",
            label: "Status",
            options: [
              "SCHEDULED",
              "ACTIVE",
              "ENDED",
              "AWAITING_WINNER_PAYMENT",
              "OFFERED_TO_SECOND_BIDDER",
              "SOLD",
              "NO_SALE",
              "CANCELLED",
            ],
          },
        ]}
        columns={[
          ["title", "Title", (r) => r.listing?.title],
          ["startingPrice", "Starting price"],
          ["bid", "Winning bid", (r) => r.winnerBid?.amount],
          ["bids", "Bids", (r) => r._count?.bids],
          ["endsAt", "End date", (r) => date(r.endsAt)],
          ["status", "Status"],
        ]}
        actions={(row) =>
          CANCELABLE_AUCTION_STATUSES.includes(row.status)
            ? [
                {
                  label: "Cancel",
                  run: () =>
                    post(`/admin/auctions/${row.id}/cancel`, {
                      reason: askReason(tt("Reason for cancelling this auction:")),
                    }),
                },
              ]
            : []
        }
      />
    ),
    requests: (
      <ListSection
        title="Purchase Requests"
        path="/admin/purchase-requests"
        filters={[
          { name: "q", label: "Search listing, buyer or email" },
          {
            name: "status",
            label: "Status",
            options: [
              "PENDING",
              "APPROVED",
              "PAID",
              "REJECTED",
              "CANCELLED",
              "EXPIRED",
              "PRICE_CHANGE_PENDING",
            ],
          },
        ]}
        columns={[
          ["id", "Request ID", (r) => shortId(r.id)],
          ["listing", "Listing", (r) => r.listing?.title],
          ["buyer", "Buyer", (r) => r.buyerCompany?.name ?? r.buyerUser?.name],
          ["quantity", "Quantity", (r) => `${r.requestedQuantity} ${r.listing?.unit ?? ""}`],
          ["price", "Unit price", (r) => r.agreedUnitPrice ?? r.listingPriceAtRequest],
          ["order", "Order", (r) => shortId(r.order?.id)],
          ["status", "Status"],
          ["createdAt", "Created", (r) => date(r.createdAt)],
        ]}
        emptyText="No purchase requests found."
      />
    ),
    verification: <VerificationReview />,
    support: (
      <ListSection
        title="Order disputes"
        path="/admin/disputes"
        filters={[
          { name: "status", label: "Status", options: ["OPEN", "RESOLVED"] },
        ]}
        columns={[
          ["reason", "Subject"],
          ["user", "User", (r) => r.openedBy?.name ?? r.openedBy?.email],
          ["order", "Listing", (r) => r.order?.listing?.title],
          ["createdAt", "Date", (r) => date(r.createdAt)],
          ["status", "Status"],
        ]}
        actions={(row) =>
          row.status === "OPEN"
            ? [
                {
                  label: "Release to seller",
                  run: () =>
                    post(`/admin/disputes/${row.id}/resolve`, {
                      resolution: "SELLER_RELEASE",
                      reason: askReason(
                        tt("Reason for releasing funds to the seller:"),
                      ),
                    }),
                },
                {
                  label: "Refund buyer",
                  run: () =>
                    post(`/admin/disputes/${row.id}/resolve`, {
                      resolution: "BUYER_REFUND",
                      reason: askReason(tt("Reason for refunding the buyer:")),
                    }),
                },
              ]
            : []
        }
        emptyText="No disputes found."
      />
    ),
    notifications: <AdminNotifications />,
    reports: <Reports />,
    finance: <SiteFinance />,
    wallet: <PlatformWallet />,
    settings: (
      <SettingsSection
        t={t}
        theme={theme}
        language={language}
        role="PLATFORM_ADMIN"
        onThemeChange={onThemeChange}
        onLanguageChange={onLanguageChange}
      />
    ),
  };
}

export function ManagementPanel({ section }) {
  return buildAdminContent({})[section] ?? null;
}

export default function WebsiteAdminDashboard({
  theme,
  language,
  roleLabel = "Website admin dashboard",
  t,
  onThemeChange,
  onLanguageChange,
}) {
  const prefs = usePreferences();
  const tt = useAdmT();
  const resolvedT = t ?? prefs.t;
  const resolvedTheme = theme ?? prefs.theme;
  const resolvedLanguage = language ?? prefs.lang;
  const resolvedThemeChange =
    onThemeChange ??
    ((next, event) => runThemeTransition(() => prefs.setTheme(next), event));
  const resolvedLangChange = onLanguageChange ?? prefs.setLang;
  const [active, setActive] = useState("overview");
  const title = NAV.find(([id]) => id === active)?.[1] ?? "Overview";
  const content = buildAdminContent({
    onNavigate: setActive,
    t: resolvedT,
    theme: resolvedTheme,
    language: resolvedLanguage,
    onThemeChange: resolvedThemeChange,
    onLanguageChange: resolvedLangChange,
    tt,
  });

  return (
    <AdminDockShell
      active={active}
      onNavigate={setActive}
      onLogout={submitLogout}
      t={resolvedT}
      language={resolvedLanguage}
      theme={resolvedTheme}
      roleLabel={roleLabel}
    >
      <div className="db-root">
        <header className="db-header">
          <div className="db-titleRow">
            <AdminTitle title={tt(title)} />
            <RoleBadge t={resolvedT} role="PLATFORM_ADMIN" />
          </div>
          <div className="db-headerActions">
            <LanguageSwitch />
            <ThemeToggle />
          </div>
        </header>
        {content[active]}
      </div>
    </AdminDockShell>
  );
}
