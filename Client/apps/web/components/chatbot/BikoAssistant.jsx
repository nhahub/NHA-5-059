'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import gsap from 'gsap';
import { DIRS } from '@bikia/i18n/config';
import { getAccessToken, post } from '@/api/client';
import { getSession } from '@/api/auth';
import { getSessionUser } from '@/lib/auth/client';
import { usePreferences } from '@/components/providers/PreferencesProvider';
import chatStyles from './BikiaChatBot.module.css';
import styles from './BikoAssistant.module.css';

const HIDE_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/dashboard/chats'];
const BLOCKED_ROLES = ['PLATFORM_ADMIN', 'SITE_ADMIN', 'ADMIN_WEBSITE', 'SUPPORT', 'SUPPORT_TEAM'];
const ARABIC_RE = /[\u0600-\u06FF]/;

const PAGE_STOPS = {
  home: [
    {
      selector: '[data-guide-stop="hero"]',
      titleAr: 'بوابة السوق الصناعي',
      titleEn: 'Exchange Entrance',
      ar: 'من هنا تبدأ: تصفّح السوق الفوري أو ادخل المزادات الحية مباشرة.',
      en: 'Start here: jump into live industrial listings or explore bulk auctions.',
    },
    {
      selector: '[data-guide-stop="about"]',
      titleAr: 'فكرة بيكيا',
      titleEn: 'About BIKIA',
      ar: 'هنا بنربط المصانع اللي عندها فوائض خامات بمشترين موثوقين في مصر.',
      en: 'We connect surplus factory stock directly with verified B2B buyers.',
    },
    {
      selector: '[data-guide-stop="stats"]',
      titleAr: 'إحصائيات المنصة',
      titleEn: 'Live Activity',
      ar: 'تابع أرقام الشركات، الإعلانات المنشورة، وقيمة الصفقات الحقيقية.',
      en: 'Track live companies, published lots, and completed transaction volume.',
    },
    {
      selector: '[data-guide-stop="materials"]',
      titleAr: 'فئات الخامات',
      titleEn: 'Material Families',
      ar: 'اضغط على عائلة الخامة (معادن، بلاستيك، ورق...) لفتح عروضها فوراً.',
      en: 'Click any raw material family to filter marketplace lots instantly.',
    },
    {
      selector: '[data-guide-stop="featured"]',
      titleAr: 'أحدث الإعلانات',
      titleEn: 'Featured Lots',
      ar: 'شوف أحدث الدفعات: سعر ثابت للدفعة كلها أو تسعير مرن للوحدة.',
      en: 'Browse fresh verified stock with fixed total or dynamic unit pricing.',
    },
    {
      selector: '[data-guide-stop="roles"]',
      titleAr: 'رحلة المشتري والبائع',
      titleEn: 'Buyer & Seller Flow',
      ar: 'بدّل بين «مشتري» و«بائع» عشان تشوف خطوات الشراء أو البيع.',
      en: 'Switch between Buyer and Seller tabs to preview your exact workflow.',
    },
    {
      selector: '[data-guide-stop="auctions"]',
      titleAr: 'المزادات الحية',
      titleEn: 'Live Auctions',
      ar: 'للكميات الضخمة بالجملة: شارك في المزادات التنافسية من هنا.',
      en: 'Moving bulk factory lots? Enter competitive live auctions here.',
    },
  ],
  listings: [
    {
      selector: '[data-guide-stop="listings-create"]',
      titleAr: 'نشر إعلان أو فتح الفلاتر',
      titleEn: 'Create or Filter',
      ar: 'اضغط «إضافة إعلان» لو عندك خامات للبيع، أو افتح الفلاتر الجانبية.',
      en: 'Click Add Listing to sell surplus stock, or toggle the side filters.',
    },
    {
      selector: '[data-guide-stop="listings-search"]',
      titleAr: 'البحث الذكي',
      titleEn: 'Smart Search',
      ar: 'ابحث بالاسم أو استخدم البحث بالكاميرا أو الصوت للوصول للخامة أسرع.',
      en: 'Search by keyword, camera image, or voice to find materials fast.',
    },
    {
      selector: '[data-guide-stop="listings-results"]',
      titleAr: 'تصفّح العروض',
      titleEn: 'Browse Results',
      ar: 'كل كارت يعرض السعر والكمية المتاحة — اضغط عليه لطلب الشراء أو المعاينة.',
      en: 'Each card shows price & stock — open any lot to request purchase or inspection.',
    },
  ],
  listingDetail: [
    {
      selector: '[data-guide-stop="listing-gallery"]',
      titleAr: 'صور وفيديو الخامة',
      titleEn: 'Lot Media',
      ar: 'تصفح صور وفيديو الخامة وتأكد من حالتها قبل تقديم الطلب.',
      en: 'Inspect material photos and videos closely before placing a request.',
    },
    {
      selector: '[data-guide-stop="listing-specs"]',
      titleAr: 'المواصفات والكمية',
      titleEn: 'Specifications',
      ar: 'راجع المواصفات الفنية، مكان التسليم، والحد الأدنى للكمية هنا.',
      en: 'Review technical specs, location, and minimum order quantity here.',
    },
    {
      selector: '[data-guide-stop="listing-actions"]',
      titleAr: 'طلب الشراء أو المعاينة',
      titleEn: 'Purchase & Inspection',
      ar: 'من هنا تقدر تطلب شراء الكمية، عرض سعر، أو حجز معاينة ميدانية.',
      en: 'Submit a purchase request, request a quote, or book an inspection here.',
    },
  ],
  listingNew: [
    {
      selector: '[data-guide-stop="listing-wizard"]',
      titleAr: 'خطوات نشر الإعلان',
      titleEn: 'Listing Wizard',
      ar: 'امشِ بالترتيب: اختار الخامة، الكمية، السعر، والموقع وانشر إعلانك.',
      en: 'Follow the 5 steps: material, quantity, pricing, location, and review.',
    },
  ],
  auctions: [
    {
      selector: '[data-guide-stop="auctions-head"]',
      titleAr: 'سوق المزادات الحية',
      titleEn: 'Auctions Exchange',
      ar: 'هنا مزادات الكميات الكبيرة — أو أنشئ مزاداً جديداً لدفعة مصنعك.',
      en: 'Browse bulk lot auctions or launch a new auction for your factory stock.',
    },
    {
      selector: '[data-guide-stop="auctions-filters"]',
      titleAr: 'فلترة المزادات',
      titleEn: 'Filter Auctions',
      ar: 'اختار الحالة (مباشر، قادم، منتهي) والفئة والترتيب واضغط تطبيق.',
      en: 'Filter by live, upcoming, or ended state, category, and sort order.',
    },
    {
      selector: '[data-guide-stop="auctions-results"]',
      titleAr: 'المزايدة والعداد التنازلي',
      titleEn: 'Live Bidding Lots',
      ar: 'راقب أعلى عرض والوقت المتبقي، وادخل المزاد للمشاركة بعرضك.',
      en: 'Watch current bids and countdowns — open any lot to place your bid.',
    },
  ],
  auctionDetail: [
    {
      selector: '[data-guide-stop="auction-gallery"]',
      titleAr: 'تفاصيل المزاد والوسائط',
      titleEn: 'Lot Media & Status',
      ar: 'شاهد صور وفيديو الدفعة وتابع حالة المزاد والعداد التنازلي.',
      en: 'Check lot photos, videos, and the live auction countdown here.',
    },
    {
      selector: '[data-guide-stop="auction-bid"]',
      titleAr: 'تقديم عرض أو طلب معاينة',
      titleEn: 'Place Bid & Inspection',
      ar: 'اطلب معاينة للدفعة أو ضع مزايدة أعلى من الحد الأدنى قبل الإغلاق.',
      en: 'Book an inspection or place a bid above the minimum increment.',
    },
  ],
  auctionNew: [
    {
      selector: '[data-guide-stop="auction-wizard"]',
      titleAr: 'إنشاء مزاد جديد',
      titleEn: 'Auction Wizard',
      ar: 'حدد تفاصيل الخامة، الكمية، سعر البداية، ومدة المزاد لنشره.',
      en: 'Set material details, quantity, starting price, and schedule to launch.',
    },
  ],
  general: [
    {
      selector: null,
      titleAr: 'مرشد بيكيا',
      titleEn: 'BIKIA Guide',
      ar: 'تصفّح السوق الصناعي أو المزادات، أو افتح الشات بوت لو عندك أي سؤال.',
      en: 'Explore the marketplace or auctions, or switch to ChatBot for instant help.',
    },
  ],
};

const CHAT_COPY = {
  en: {
    title: 'BIKO · Bikia AI',
    subtitle: 'Circular Trade Assistant',
    welcome: 'Hi! I am BIKO. Ask me about materials, listings, auctions, or company verification.',
    placeholder: 'Ask anything about Bikia...',
    closeLabel: 'Close assistant',
    toggleFoldLabel: 'Toggle foldable dual screen',
    sendLabel: 'Send message',
    briefTitle: 'Bikia Brief',
    promptsTitle: 'Quick Prompts',
    shortcutsTitle: 'Jump To',
    chips: ['Find scrap metals', 'How do auctions work?', 'Verify my company', 'Create a listing'],
    links: [
      { href: '/listings', label: 'Listings' },
      { href: '/auctions', label: 'Auctions' },
      { href: '/dashboard', label: 'Dashboard' },
      { href: '/dashboard?section=profile', label: 'Profile' },
    ],
    fallbackReply: 'Sorry, Bikia AI is temporarily busy right now. Please try again in a moment.',
  },
  ar: {
    title: 'بيكو · بيكيا AI',
    subtitle: 'مساعد التجارة الصناعية',
    welcome: 'أهلاً بك! أنا بيكو. اسألني عن الخامات المتاحة، الإعلانات، المزادات، أو توثيق شركتك.',
    placeholder: 'اكتب سؤالك عن بيكيا...',
    closeLabel: 'إغلاق المساعد',
    toggleFoldLabel: 'تبديل الشاشة المزدوجة',
    sendLabel: 'إرسال',
    briefTitle: 'دليل بيكيا',
    promptsTitle: 'أسئلة سريعة',
    shortcutsTitle: 'انتقل إلى',
    chips: ['ابحث عن خردة معادن', 'إزاي المزادات بتشتغل؟', 'توثيق الشركة', 'إضافة إعلان جديد'],
    links: [
      { href: '/listings', label: 'الإعلانات' },
      { href: '/auctions', label: 'المزادات' },
      { href: '/dashboard', label: 'لوحة التحكم' },
      { href: '/dashboard?section=profile', label: 'الملف الشخصي' },
    ],
    fallbackReply: 'عذراً، مساعد بيكيا مشغول مؤقتاً الآن. يرجى المحاولة مرة أخرى بعد لحظات.',
  },
};

function getPageKey(pathname) {
  if (!pathname || pathname === '/') return 'home';
  if (pathname === '/listings') return 'listings';
  if (pathname === '/listings/new') return 'listingNew';
  if (pathname.startsWith('/listings/')) return 'listingDetail';
  if (pathname === '/auctions') return 'auctions';
  if (pathname === '/auctions/new') return 'auctionNew';
  if (pathname.startsWith('/auctions/')) return 'auctionDetail';
  return 'general';
}

function hasBlockedRole(roles) {
  const list = Array.isArray(roles) ? roles : [roles];
  return list.some((r) => BLOCKED_ROLES.includes(String(r ?? '').trim().toUpperCase()));
}

function isArabicText(text) {
  return ARABIC_RE.test(String(text || ''));
}

function renderInline(line, onNavigate) {
  const tokenRe = /(\*\*[^*]+\*\*|\[[^\]]+\]\(\/[^)\s]+\))/g;
  const parts = String(line).split(tokenRe);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i} style={{ fontWeight: 700, color: '#142633' }}>{part.slice(2, -2)}</strong>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((\/[^)\s]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      return (
        <button key={i} type="button" onClick={() => onNavigate(href)} className={styles.inlineLinkBtn}>
          {label}
        </button>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function FormattedMessage({ text, isUser, onNavigate }) {
  const rtl = isArabicText(text);
  if (isUser) {
    return <div dir={rtl ? 'rtl' : 'ltr'} style={{ textAlign: rtl ? 'right' : 'left', lineHeight: 1.55 }}>{text}</div>;
  }
  const lines = String(text || '').split('\n');
  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className={styles.formattedWrap} style={{ textAlign: rtl ? 'right' : 'left' }}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} style={{ height: '4px' }} />;
        const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className={styles.formattedBullet}>
              <span className={styles.bulletDot}>•</span>
              <span style={{ flex: 1 }}>{renderInline(bulletMatch[1], onNavigate)}</span>
            </div>
          );
        }
        return <div key={idx}>{renderInline(line, onNavigate)}</div>;
      })}
    </div>
  );
}

function BikoWorkerSvg({ className }) {
  return (
    <svg className={className} viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="biko-helmet" x1="20" y1="14" x2="76" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5D387" />
          <stop offset="100%" stopColor="#D69A2D" />
        </linearGradient>
        <linearGradient id="biko-body" x1="24" y1="42" x2="72" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B3C64" />
          <stop offset="100%" stopColor="#08172B" />
        </linearGradient>
        <linearGradient id="biko-visor" x1="28" y1="38" x2="68" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#091526" />
          <stop offset="100%" stopColor="#0F2642" />
        </linearGradient>
      </defs>
      <ellipse className={styles.thrusterGlow} cx="48" cy="86" rx="18" ry="5" fill="rgba(123, 189, 232, 0.42)" />
      <path d="M26 52c-7 2-11 7-11 13 0 4 3 6 6 6" stroke="#7BBDE8" strokeWidth="4.5" strokeLinecap="round" />
      <circle className={styles.mascotHand} cx="17" cy="68" r="4.5" fill="#E2AE4B" />
      <path d="M70 54c6 2 10 6 11 12" stroke="#7BBDE8" strokeWidth="4.5" strokeLinecap="round" />
      <rect x="25" y="34" width="46" height="40" rx="18" fill="url(#biko-body)" stroke="#7BBDE8" strokeWidth="2.2" />
      <path d="M22 36c0-13 11.6-22 26-22s26 9 26 22H22Z" fill="url(#biko-helmet)" />
      <rect x="19" y="33" width="58" height="6" rx="3" fill="#F7DFAC" />
      <rect x="44" y="13" width="8" height="16" rx="4" fill="#FFF1C9" opacity="0.7" />
      <rect x="30" y="42" width="36" height="16" rx="8" fill="url(#biko-visor)" stroke="rgba(123,189,232,0.45)" strokeWidth="1.4" />
      <circle className={styles.mascotEye} cx="40" cy="50" r="3.4" fill="#7BBDE8" />
      <circle className={styles.mascotEye} cx="56" cy="50" r="3.4" fill="#7BBDE8" />
      <path d="M44 65h8" stroke="#E2AE4B" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="48" cy="69" r="3.2" fill="#E2AE4B" />
      <rect x="34" y="74" width="10" height="8" rx="4" fill="#0F2D4E" stroke="#7BBDE8" strokeWidth="1.5" />
      <rect x="52" y="74" width="10" height="8" rx="4" fill="#0F2D4E" stroke="#7BBDE8" strokeWidth="1.5" />
    </svg>
  );
}

function getOrCreateSessionId() {
  if (typeof window === 'undefined') return 'bikia-web-session';
  try {
    const existing = window.sessionStorage.getItem('bikia_bot_session_id');
    if (existing) return existing;
    const next =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `bikia-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem('bikia_bot_session_id', next);
    return next;
  } catch {
    return `bikia-${Date.now()}`;
  }
}

async function askBikiaAI({ sessionId, text, button, locale, fallback }) {
  try {
    const hasToken = Boolean(getAccessToken());
    const response = await post(
      '/bot/message',
      { sessionId, text: text || '', ...(button ? { button } : {}), locale },
      { auth: hasToken },
    );
    const data = response?.data ?? response ?? {};
    const replies = Array.isArray(data.replies) && data.replies.length > 0 ? data.replies : [fallback];
    const buttons = Array.isArray(data.buttons) ? data.buttons : [];
    return { replies, buttons };
  } catch {
    return { replies: [fallback], buttons: [] };
  }
}

export default function BikoAssistant() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang } = usePreferences();
  const locale = lang === 'ar' ? 'ar' : 'en';
  const isAr = locale === 'ar';
  const t = CHAT_COPY[locale];

  const [roleBlocked, setRoleBlocked] = useState(false);
  const [panelMode, setPanelMode] = useState('closed');
  const [stepIndex, setStepIndex] = useState(0);
  const [bubbleSide, setBubbleSide] = useState('left');
  const [vAlign, setVAlign] = useState('bottom');
  const [singlePane, setSinglePane] = useState(false);
  const [messages, setMessages] = useState(() => [{ id: 'welcome', from: 'bot', text: CHAT_COPY.en.welcome, buttons: [] }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [attachedMedia, setAttachedMedia] = useState([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const travelerRef = useRef(null);
  const xToRef = useRef(null);
  const yToRef = useRef(null);
  const listRef = useRef(null);
  const sessionIdRef = useRef(null);
  const fileInputRef = useRef(null);

  const pageKey = getPageKey(pathname);
  const stops = useMemo(() => PAGE_STOPS[pageKey] ?? PAGE_STOPS.general, [pageKey]);
  const hiddenRoute = HIDE_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

  useEffect(() => {
    let alive = true;
    const syncRole = () => {
      const jwtUser = getSessionUser();
      if (!jwtUser) {
        setRoleBlocked(false);
        return;
      }
      if (hasBlockedRole(jwtUser.roles)) {
        setRoleBlocked(true);
        return;
      }
      getSession()
        .then((res) => {
          if (!alive) return;
          const user = res?.data?.user ?? res?.data ?? null;
          setRoleBlocked(hasBlockedRole(user?.roles ?? jwtUser.roles));
        })
        .catch(() => {
          if (alive) setRoleBlocked(hasBlockedRole(jwtUser.roles));
        });
    };
    syncRole();
    window.addEventListener('bikia-auth-change', syncRole);
    window.addEventListener('bikia:profile-updated', syncRole);
    window.addEventListener('storage', syncRole);
    return () => {
      alive = false;
      window.removeEventListener('bikia-auth-change', syncRole);
      window.removeEventListener('bikia:profile-updated', syncRole);
      window.removeEventListener('storage', syncRole);
    };
  }, []);

  useEffect(() => {
    setStepIndex(0);
  }, [pageKey]);

  const positionToStop = useCallback(
    (idx, immediate = false) => {
      const traveler = travelerRef.current;
      if (!traveler || typeof window === 'undefined') return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const mobile = vw < 768;
      const botSize = mobile ? 66 : 78;
      const cardOpen = panelMode === 'chooser' || panelMode === 'guide';
      const defaultX = isAr ? 24 : Math.max(24, vw - botSize - 28);
      const defaultY = Math.max(92, vh - botSize - 28);

      const applyPos = (x, y) => {
        const minX = cardOpen && !mobile && x <= vw * 0.5 ? 20 : 18;
        const maxX = cardOpen && !mobile && x > vw * 0.5 ? vw - botSize - 24 : vw - botSize - 20;
        let safeX = Math.max(minX, Math.min(maxX, x));
        const side = safeX > vw * 0.5 ? 'left' : 'right';
        if (cardOpen && !mobile) {
          const minSpace = 340;
          if (side === 'right' && vw - (safeX + botSize) < minSpace) {
            safeX = Math.max(20, vw - botSize - minSpace);
          } else if (side === 'left' && safeX < minSpace) {
            safeX = Math.min(vw - botSize - 24, minSpace);
          }
        }
        const safeY = Math.max(92, Math.min(vh - botSize - 28, y));
        const align = safeY > vh * 0.56 ? 'bottom' : safeY < vh * 0.34 ? 'top' : 'middle';
        if (immediate) gsap.set(traveler, { x: safeX, y: safeY });
        else if (xToRef.current && yToRef.current) {
          xToRef.current(safeX);
          yToRef.current(safeY);
        }
        setBubbleSide(safeX > vw * 0.5 ? 'left' : 'right');
        setVAlign(align);
      };

      if (panelMode !== 'guide') {
        applyPos(defaultX, defaultY);
        return;
      }

      const stop = stops[idx];
      const targetEl = stop?.selector ? document.querySelector(stop.selector) : null;
      if (!targetEl) {
        applyPos(defaultX, defaultY);
        return;
      }

      const rect = targetEl.getBoundingClientRect();
      const targetY = Math.max(92, Math.min(vh - botSize - 28, rect.top + Math.min(rect.height * 0.35, 140)));
      const preferLeft = idx % 2 === 1;
      const leftEdge = Math.max(18, rect.left - botSize - 16);
      const rightEdge = Math.min(vw - botSize - 22, rect.right - botSize + 12);
      const targetX = mobile ? (isAr ? 16 : vw - botSize - 16) : (preferLeft ? leftEdge : rightEdge);
      applyPos(targetX, targetY);
    },
    [isAr, panelMode, stops],
  );

  useEffect(() => {
    const traveler = travelerRef.current;
    if (!traveler) return undefined;
    xToRef.current = gsap.quickTo(traveler, 'x', { duration: 0.55, ease: 'power3.out' });
    yToRef.current = gsap.quickTo(traveler, 'y', { duration: 0.55, ease: 'power3.out' });
    positionToStop(stepIndex, true);
    return undefined;
  }, [positionToStop, stepIndex]);

  useEffect(() => {
    if (panelMode !== 'guide') return undefined;

    const findVisibleStop = () => {
      const vh = window.innerHeight;
      let bestIdx = stepIndex;
      let bestDist = Infinity;
      stops.forEach((stop, idx) => {
        if (!stop.selector) return;
        const el = document.querySelector(stop.selector);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        if (rect.bottom < 80 || rect.top > vh - 60) return;
        const dist = Math.abs(rect.top - vh * 0.28);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });
      if (bestIdx !== stepIndex) setStepIndex(bestIdx);
      positionToStop(bestIdx, false);
    };

    const onScrollOrResize = () => {
      window.requestAnimationFrame(findVisibleStop);
    };

    positionToStop(stepIndex, false);
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [panelMode, positionToStop, stepIndex, stops]);

  useEffect(() => {
    const onFabOpen = (event) => {
      if (event.detail !== 'chatbot') setPanelMode('closed');
    };
    window.addEventListener('bikia:fab-open', onFabOpen);
    return () => window.removeEventListener('bikia:fab-open', onFabOpen);
  }, []);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome' ? [{ id: 'welcome', from: 'bot', text: t.welcome }] : prev,
    );
  }, [t.welcome]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, typing, panelMode]);

  if (hiddenRoute || roleBlocked) return null;

  const goToStop = (nextIdx) => {
    const wrapped = (nextIdx + stops.length) % stops.length;
    setStepIndex(wrapped);
    const stop = stops[wrapped];
    const targetEl = stop?.selector ? document.querySelector(stop.selector) : null;
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.setTimeout(() => positionToStop(wrapped, false), 140);
  };

  const openChooserOrToggle = () => {
    if (panelMode === 'closed') {
      setPanelMode('chooser');
      window.dispatchEvent(new CustomEvent('bikia:fab-open', { detail: 'chatbot' }));
    } else {
      setPanelMode('closed');
    }
  };

  const startGuideMode = () => {
    setPanelMode('guide');
    window.dispatchEvent(new CustomEvent('bikia:fab-open', { detail: 'chatbot' }));
    window.setTimeout(() => positionToStop(stepIndex, false), 40);
  };

  const startChatMode = () => {
    setPanelMode('chat');
    window.dispatchEvent(new CustomEvent('bikia:fab-open', { detail: 'chatbot' }));
  };

  const sendText = async (raw, buttonId = null) => {
    const text = String(raw ?? '').trim();
    if ((!text && !buttonId) || typing) return;
    if (!sessionIdRef.current) sessionIdRef.current = getOrCreateSessionId();
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, from: 'user', text: text || buttonId }]);
    setInput('');
    setTyping(true);
    const { replies, buttons } = await askBikiaAI({
      sessionId: sessionIdRef.current,
      text,
      button: buttonId || undefined,
      locale,
      fallback: t.fallbackReply,
    });
    setTyping(false);
    const now = Date.now();
    setMessages((prev) => [
      ...prev,
      ...replies.map((replyText, idx) => ({
        id: `b-${now}-${idx}`,
        from: 'bot',
        text: replyText,
        buttons: idx === replies.length - 1 ? buttons : [],
      })),
    ]);
  };

  const handleAttachFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    if (!sessionIdRef.current) sessionIdRef.current = getOrCreateSessionId();
    const formData = new FormData();
    formData.append('sessionId', sessionIdRef.current);
    const previews = [];
    for (const file of files) {
      if (file.type.startsWith('video/')) {
        formData.append('videos', file);
        previews.push({ id: `${file.name}-${Date.now()}-${Math.random()}`, name: file.name, kind: 'video', url: URL.createObjectURL(file) });
      } else if (file.type.startsWith('image/')) {
        formData.append('images', file);
        previews.push({ id: `${file.name}-${Date.now()}-${Math.random()}`, name: file.name, kind: 'image', url: URL.createObjectURL(file) });
      }
    }
    if (!previews.length) return;
    setUploadingMedia(true);
    try {
      await post('/bot/media', formData, { auth: Boolean(getAccessToken()) });
      setAttachedMedia((prev) => [...prev, ...previews].slice(0, 12));
    } catch {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    } finally {
      setUploadingMedia(false);
    }
  };

  const clearAttached = async () => {
    attachedMedia.forEach((p) => URL.revokeObjectURL(p.url));
    setAttachedMedia([]);
    if (sessionIdRef.current) {
      const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api').replace(/\/+$/, '');
      fetch(`${base}/bot/media/${encodeURIComponent(sessionIdRef.current)}`, { method: 'DELETE' }).catch(() => {});
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    if (!input.trim() && attachedMedia.length > 0) {
      sendText(isAr ? `رفعت ${attachedMedia.length} ملف (صور/فيديو) للإعلان` : `Attached ${attachedMedia.length} photo/video file(s)`);
      return;
    }
    sendText(input);
  };

  const currentStop = stops[stepIndex] ?? stops[0];

  return (
    <div className={styles.layer} dir={DIRS[locale]} lang={locale}>
      {panelMode !== 'chat' && (
        <div ref={travelerRef} className={styles.traveler} data-bubble-side={bubbleSide} data-v-align={vAlign}>
          <button type="button" onClick={openChooserOrToggle} className={styles.robotFab} aria-label={isAr ? 'بيكو مساعد بيكيا' : 'BIKO assistant'}>
            <BikoWorkerSvg className={styles.robotSvg} />
            <span className={styles.robotTag}>{isAr ? 'بيكو' : 'BIKO'}</span>
          </button>

          {panelMode === 'chooser' && (
            <div className={styles.chooserCard} role="dialog" aria-label={isAr ? 'اختر وضع بيكو' : 'Choose BIKO mode'}>
              <div className={styles.cardHead}>
                <span className={styles.cardTitle}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  {isAr ? 'أهلاً! محتاج إيه من بيكو؟' : 'Hey! How can BIKO help?'}
                </span>
                <button type="button" onClick={() => setPanelMode('closed')} className={styles.miniClose} aria-label={t.closeLabel}>
                  ×
                </button>
              </div>
              <div className={styles.choiceList}>
                <button type="button" onClick={startGuideMode} className={styles.choiceBtn}>
                  <span className={styles.choiceIcon} aria-hidden="true">🧭</span>
                  <span>
                    <strong>{isAr ? 'مرشد الصفحة والتنقل' : 'Interactive Page Guide'}</strong>
                    <small>{isAr ? 'أمشي معاك عند كل نقطة وأشرحلك تعمل إيه' : 'Follow me point-by-point with live instructions'}</small>
                  </span>
                </button>
                <button type="button" onClick={startChatMode} className={styles.choiceBtn}>
                  <span className={styles.choiceIcon} aria-hidden="true">💬</span>
                  <span>
                    <strong>{isAr ? 'الشات بوت الذكي' : 'BIKIA AI ChatBot'}</strong>
                    <small>{isAr ? 'اسألني عن الخامات والمزادات أو ارفع صور' : 'Ask about lots, auctions, or attach media'}</small>
                  </span>
                </button>
              </div>
            </div>
          )}

          {panelMode === 'guide' && (
            <div className={styles.guideCard}>
              <div className={styles.cardHead}>
                <span className={styles.cardTitle}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  {isAr ? currentStop.titleAr : currentStop.titleEn}
                </span>
                <div className={styles.headActions}>
                  <button type="button" onClick={startChatMode} className={styles.switchModeBtn}>
                    {isAr ? 'الشات بوت' : 'ChatBot'}
                  </button>
                  <button type="button" onClick={() => setPanelMode('closed')} className={styles.miniClose} aria-label={t.closeLabel}>
                    ×
                  </button>
                </div>
              </div>
              <p className={styles.guideText}>{isAr ? currentStop.ar : currentStop.en}</p>
              <div className={styles.guideFoot}>
                <span className={styles.stepCount}>{String(stepIndex + 1).padStart(2, '0')} / {String(stops.length).padStart(2, '0')}</span>
                <div className={styles.stepBtns}>
                  <button type="button" onClick={() => goToStop(stepIndex - 1)} className={styles.navStepBtn} disabled={stops.length <= 1}>
                    {isAr ? 'السابق' : 'Prev'}
                  </button>
                  <button type="button" onClick={() => goToStop(stepIndex + 1)} className={styles.navStepBtnPrimary} disabled={stops.length <= 1}>
                    {isAr ? 'النقطة التالية' : 'Next'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {panelMode === 'chat' && (
        <div className={styles.chatHost}>
          <div className={chatStyles.foldStage}>
            <section className={`${chatStyles.foldDevice} ${singlePane ? chatStyles.foldDeviceSingle : ''}`} aria-label={t.title}>
              <div className={chatStyles.foldInnerScreen}>
                <div className={chatStyles.foldPaneStart}>
                  <header className={chatStyles.phoneHeader}>
                    <span className={chatStyles.phoneCameraDot} aria-hidden />
                    <div className={chatStyles.headInfo}>
                      <span className={styles.chatWorkerAvatar} aria-hidden="true">
                        <BikoWorkerSvg className={styles.chatWorkerSvg} />
                      </span>
                      <div>
                        <h2 className={chatStyles.headTitle}>{t.title}</h2>
                        <p className={chatStyles.headSub}>{t.subtitle}</p>
                      </div>
                    </div>
                    <div className={chatStyles.headControls}>
                      <button type="button" className={styles.headerSwitchBtn} onClick={startGuideMode}>
                        {isAr ? 'المرشد' : 'Guide'}
                      </button>
                      <button type="button" className={chatStyles.iconBtn} onClick={() => setSinglePane((v) => !v)} aria-label={t.toggleFoldLabel} title={t.toggleFoldLabel}>
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="5" width="18" height="14" rx="2" />
                          <path d="M12 5v14" />
                        </svg>
                      </button>
                      <button type="button" className={chatStyles.iconBtn} onClick={() => setPanelMode('closed')} aria-label={t.closeLabel}>
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2">
                          <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                        </svg>
                      </button>
                    </div>
                  </header>

                  <div className={chatStyles.messages} ref={listRef}>
                    {messages.map((msg) => (
                      <div key={msg.id} className={msg.from === 'user' ? chatStyles.bubbleUser : chatStyles.bubbleBot}>
                        <FormattedMessage text={msg.text} isUser={msg.from === 'user'} onNavigate={(href) => { setPanelMode('closed'); router.push(href); }} />
                        {Array.isArray(msg.buttons) && msg.buttons.length > 0 && (
                          <div dir={isArabicText(msg.text) ? 'rtl' : 'ltr'} className={styles.msgBtnRow}>
                            {msg.buttons.map((btn) => {
                              const btnId = Array.isArray(btn) ? btn[0] : btn?.id ?? String(btn);
                              const btnLabel = Array.isArray(btn) ? btn[1] : btn?.label ?? String(btn);
                              const btnHref = !Array.isArray(btn) ? btn?.href : null;
                              return (
                                <button key={btnId} type="button" disabled={typing} onClick={() => { if (btnHref) { setPanelMode('closed'); router.push(btnHref); } else { sendText(btnLabel, btnId); } }} className={styles.msgActionBtn}>
                                  <span>{btnLabel}</span>
                                  {btnHref && <span aria-hidden="true">↗</span>}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                    {typing && (
                      <div className={chatStyles.bubbleBot}>
                        <span className={chatStyles.typing} aria-label="Typing">
                          <span />
                          <span />
                          <span />
                        </span>
                      </div>
                    )}
                  </div>

                  <div className={chatStyles.compactChips}>
                    {t.chips.map((chip) => (
                      <button key={chip} type="button" className={chatStyles.compactChip} onClick={() => sendText(chip)}>
                        {chip}
                      </button>
                    ))}
                  </div>

                  {attachedMedia.length > 0 && (
                    <div className={styles.attachedBar}>
                      {attachedMedia.map((m) => (
                        <span key={m.id} className={styles.attachedChip}>
                          {m.kind === 'image' ? <img src={m.url} alt="" className={styles.attachedThumb} /> : <span>🎬</span>}
                          <span className={styles.attachedName}>{m.name}</span>
                        </span>
                      ))}
                      <button type="button" onClick={clearAttached} title={isAr ? 'مسح المرفقات' : 'Clear attachments'} className={styles.clearAttachBtn}>
                        ✕
                      </button>
                    </div>
                  )}

                  <form className={chatStyles.form} onSubmit={onSubmit}>
                    <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple hidden onChange={handleAttachFiles} />
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploadingMedia || typing} title={isAr ? 'إرفاق صور أو فيديو للإعلان' : 'Attach photos or video'} aria-label={isAr ? 'إرفاق صور أو فيديو' : 'Attach photos or video'} className={styles.attachBtn}>
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                      </svg>
                    </button>
                    <input type="text" className={chatStyles.input} value={input} onChange={(event) => setInput(event.target.value)} placeholder={t.placeholder} aria-label={t.placeholder} />
                    <button type="submit" className={chatStyles.sendBtn} disabled={(!input.trim() && attachedMedia.length === 0) || typing || uploadingMedia} aria-label={t.sendLabel}>
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </form>
                </div>

                {!singlePane && <div className={chatStyles.foldHinge} aria-hidden />}

                {!singlePane && (
                  <aside className={chatStyles.foldPaneEnd} aria-label={t.briefTitle}>
                    <div className={chatStyles.briefHeader}>
                      <h3 className={chatStyles.briefTitle}>{t.briefTitle}</h3>
                    </div>
                    <div className={chatStyles.briefSection}>
                      <span className={chatStyles.briefLabel}>{t.promptsTitle}</span>
                      {t.chips.map((chip) => (
                        <button key={chip} type="button" className={chatStyles.promptCard} onClick={() => sendText(chip)}>
                          <span>{chip}</span>
                          <span className={chatStyles.promptArrow} aria-hidden>{isAr ? '←' : '→'}</span>
                        </button>
                      ))}
                    </div>
                    <div className={chatStyles.briefSection}>
                      <span className={chatStyles.briefLabel}>{t.shortcutsTitle}</span>
                      <div className={chatStyles.navGrid}>
                        {t.links.map((item) => (
                          <Link key={item.href} href={item.href} className={chatStyles.navTile} onClick={() => setPanelMode('closed')}>
                            {item.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                    <div className={styles.paneWorkerBox} aria-hidden="true">
                      <BikoWorkerSvg className={styles.paneWorkerSvg} />
                    </div>
                  </aside>
                )}
              </div>
              <div className={chatStyles.foldHomeBar} aria-hidden />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
