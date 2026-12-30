import type { BusPackage, ResortData, TicketDeal } from '../types/resort';
import {
  resolveDepartureOrigin,
  resolveTransportMode,
  resolveTripTiming,
  type DepartureOriginInfo,
} from './resorts';

export interface BudgetRowView {
  item: string;
  price: string;
}

export interface BudgetCardView {
  label: string;
  total: string;
  isBest?: boolean;
  isRange?: boolean;
  rows: BudgetRowView[];
  /** 若此卡代表特定出發地總覽，點擊可連動篩選左側列表 */
  filterOriginId?: string;
  /** 供計算排序用（不顯示於畫面） */
  minVal: number;
}

export interface DynamicBudgetModel {
  isMultiOrigin: boolean;
  origins: { id: string; label: string; short: string }[];
  overview: { contextLabel: string; cards: BudgetCardView[] };
  byOrigin: Record<string, { contextLabel: string; cards: BudgetCardView[] }>;
  byPlan: Record<number, { contextLabel: string; cards: BudgetCardView[] }>;
}

/** 精簡區間金額中重複的第二個「¥」（例：¥10,000–¥11,300 → ¥10,000–11,300） */
export function compactYenRange(text: string): string {
  return text.replace(/(¥[\d,]+)\s*([–—-])\s*¥([\d,]+)/g, '$1$2$3');
}

function formatYen(val: number): string {
  return `¥${val.toLocaleString('en-US')}`;
}

function formatYenRange(min: number, max: number, approx = false): string {
  const prefix = approx ? '約 ' : '';
  if (min === max) return `${prefix}${formatYen(min)}`;
  return `${prefix}${formatYen(min)}–${max.toLocaleString('en-US')}`;
}

/** 將「廣電巴士來回 ¥1,500 ＋ 早鳥 1 日券 ¥4,000–¥4,900」拆成對齊加總列 */
export function parseBudgetRows(breakdown: string): BudgetRowView[] {
  return breakdown
    .split(/\s+＋\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(.+?)\s+(¥[\d,]+(?:\s*[–—-]\s*¥?[\d,]+)?(?:[^\s]*)?)$/);
      if (m) return { item: m[1].trim(), price: compactYenRange(m[2].trim()) };
      return { item: part, price: '' };
    });
}

function parseFirstMinPrice(text: string | null | undefined): number {
  if (!text) return Infinity;
  const m = text.match(/¥\s*([\d,]+)/);
  return m ? Number(m[1].replace(/,/g, '')) : Infinity;
}

/** 解析金額片段的最小／最大值（例：¥10,000–¥11,300 → { min: 10000, max: 11300 }） */
function parsePriceRangeSegment(seg: string): { min: number; max: number } | null {
  const m = seg.match(/¥\s*([\d,]+)(?:\s*[–—-]\s*¥?\s*([\d,]+))?/);
  if (!m) return null;
  const min = Number(m[1].replace(/,/g, ''));
  const max = m[2] ? Number(m[2].replace(/,/g, '')) : min;
  return { min, max };
}

/** 取得該雪場單買 1 日雪票的最低價（排除含巴士換算票、2 日券與純折抵券） */
function getLowestStandaloneTicket(deals: TicketDeal[]): {
  label: string;
  min: number;
  max: number;
  priceText: string;
} | null {
  const todayJst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  let best: { label: string; min: number; max: number; priceText: string } | null = null;

  for (const deal of deals) {
    if (deal.expires_at && todayJst > deal.expires_at) continue;
    const minStr = deal.min_price_jpy?.trim() ?? '';
    if (/換算|2日|滿額|折\s*¥|19-22歲|雪マジ/.test(minStr)) continue;
    if (/換算雪票|2\s*日實卡|雪マジ/.test(deal.title)) continue;

    const parsedMin = parseFirstMinPrice(minStr || deal.title);
    if (!Number.isFinite(parsedMin)) continue;

    // 檢查標題是否同時列了平日／假日價（例：平日 ¥4,000／全日 ¥4,900、平日 ¥5,100／假日 ¥6,300）
    let maxVal = parsedMin;
    const pairMatch = deal.title.match(
      /平日\s*¥([\d,]+)\s*[／/]\s*(?:假日|全日)\s*¥([\d,]+)/
    );
    if (pairMatch) {
      const a = Number(pairMatch[1].replace(/,/g, ''));
      const b = Number(pairMatch[2].replace(/,/g, ''));
      if (a === parsedMin && b > a) maxVal = b;
    }

    let shortLabel = '預售 1 日券';
    if (/會員/.test(deal.platform)) shortLabel = '會員 1 日券';
    else if (/LINE/.test(deal.platform)) shortLabel = 'LINE 折後券';
    else if (/券後/.test(minStr)) shortLabel = '樂天券後 1 日券';
    else if (/旅宿|住宿/.test(deal.platform)) shortLabel = '房客折扣 1 日券';
    else if (deal.deal_tag === '早鳥') shortLabel = '早鳥 1 日券';
    else if (deal.deal_tag === '原價') shortLabel = '官方 1 日券';

    if (!best || parsedMin < best.min) {
      best = {
        label: shortLabel,
        min: parsedMin,
        max: maxVal,
        priceText: formatYenRange(parsedMin, maxVal),
      };
    }
  }

  return best;
}

/** 精簡方案名稱供側欄明細列顯示（避免 20 字長標題擠壓側欄） */
function getShortPlanLabel(pkg: BusPackage): string {
  const name = pkg.provider;
  if (/廣交觀光/.test(name)) return '廣交來回';
  if (/奧利安旅遊/.test(name)) return '奧利安夜行';
  if (/捷特旅行朝發/.test(name)) return '捷特朝發';
  if (/捷特旅行夜行/.test(name)) return '捷特夜行';
  if (/廣電巴士/.test(name)) return '廣電巴士來回';
  if (/漁火號/.test(name)) return '漁火號來回';
  if (/福島交通/.test(name)) return '郡山直達來回';
  if (/會津巴士/.test(name)) return '會津巴士來回';
  if (/長電巴士/.test(name)) return '長電巴士來回';
  if (/野澤溫泉直達/.test(name)) return '野澤直達來回';
  if (/免費接駁/.test(name)) return '免費接駁巴士';
  return name.split(/[・（(]/)[0].trim();
}

/** 為單一 bus_package 建立即時一日總花費試算卡（含雪票直接呈現，不含雪票自動加最低單日雪票） */
function buildSinglePlanCard(
  pkg: BusPackage,
  lowestTicket: ReturnType<typeof getLowestStandaloneTicket>
): BudgetCardView {
  const origin = resolveDepartureOrigin(pkg);
  const timing = resolveTripTiming(pkg);
  const shortName = getShortPlanLabel(pkg);
  const segments = (pkg.price_range_jpy ?? '')
    .split(/[／/]/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (pkg.includes_lift_pass === true) {
    const firstSeg = segments[0] ?? '';
    const parsed = parsePriceRangeSegment(firstSeg);
    const total = parsed
      ? formatYenRange(parsed.min, parsed.max)
      : compactYenRange(firstSeg.replace(/（[^）]*）/g, '').trim()) || '待核對';
    const labelPrefix = timing ? `${origin.short}${timing.label}` : `${origin.short}直達`;
    return {
      label: `${labelPrefix}（含雪票）`,
      total,
      isBest: true,
      isRange: /[–—-]/.test(total),
      rows: [{ item: `${shortName}（含 1 日券）`, price: total }],
      minVal: parsed?.min ?? Infinity,
    };
  }

  // Transport only: prefer round-trip segment if present
  const rtSeg = segments.find((s) => /來回|往復/.test(s)) ?? segments[0] ?? '';
  const transitParsed = parsePriceRangeSegment(rtSeg);
  const isFree = transitParsed?.min === 0;
  const transitPriceText = transitParsed
    ? formatYenRange(transitParsed.min, transitParsed.max)
    : '待核對';

  const rows: BudgetRowView[] = [{ item: shortName, price: transitPriceText }];

  if (transitParsed && lowestTicket) {
    rows.push({ item: lowestTicket.label, price: lowestTicket.priceText });
    const sumMin = transitParsed.min + lowestTicket.min;
    const sumMax = transitParsed.max + lowestTicket.max;
    const total = formatYenRange(sumMin, sumMax, sumMin !== sumMax);
    return {
      label: isFree ? `${origin.short}接駁＋雪票` : `${origin.short}轉乘＋雪票`,
      total,
      isBest: true,
      isRange: /[–—-]/.test(total),
      rows,
      minVal: sumMin,
    };
  }

  return {
    label: `${origin.short}方案`,
    total: transitPriceText,
    isBest: true,
    isRange: /[–—-]/.test(transitPriceText),
    rows,
    minVal: transitParsed?.min ?? Infinity,
  };
}

/** 判斷既有手寫 budget_summary 屬於哪個出發地（未多城市時歸屬該雪場主出發地） */
function inferCuratedBudgetOrigin(
  item: { label: string; breakdown: string },
  primaryOriginId: string
): string {
  const hay = `${item.label} ${item.breakdown}`;
  if (/豊後中村/.test(hay)) return 'bungo_nakamura';
  if (/福岡|博多|小倉|天神|奧利安|捷特/.test(hay)) return 'fukuoka';
  if (/廣島|廣電|廣交|漁火/.test(hay)) return 'hiroshima';
  if (/豬苗代/.test(hay)) return 'inawashiro';
  if (/郡山|會津/.test(hay)) return 'koriyama';
  if (/福島站/.test(hay)) return 'fukushima';
  if (/飯山/.test(hay)) return 'iiyama';
  return primaryOriginId;
}

/**
 * 建構雪場內頁右側「一日總花費參考」的動態資料模型（方案 C）：
 * - overview：預設顯示（多出發地時列出各出發地最省起價且可點擊篩選；單出發地保留完整精選對比）
 * - byOrigin：點選特定出發地篩選時，只顯示該出發地的最佳組合（至多 2 筆）
 * - byPlan：展開特定交通方案時，即時顯示該方案的一日總花費試算（不含雪票自動補上最低單日雪票）
 */
export function buildDynamicBudgetModel(resort: ResortData): DynamicBudgetModel {
  const lowestTicket = getLowestStandaloneTicket(resort.ticket_deals);

  const planInfos = resort.bus_packages.map((pkg, idx) => ({
    pkg,
    idx,
    origin: resolveDepartureOrigin(pkg),
    mode: resolveTransportMode(pkg),
    timing: resolveTripTiming(pkg),
    card: buildSinglePlanCard(pkg, lowestTicket),
  }));

  // Distinct origins in appearance order
  const originMap = new Map<string, DepartureOriginInfo>();
  for (const p of planInfos) {
    if (!originMap.has(p.origin.id)) originMap.set(p.origin.id, p.origin);
  }
  const origins = Array.from(originMap.values());
  const primaryOriginId = origins[0]?.id ?? 'other';

  // Whether origins represent truly different cities (vs same-price free shuttles like Inawashiro)
  const curatedCards: (BudgetCardView & { originId: string })[] = (
    resort.budget_summary ?? []
  ).map((b, i) => {
    const displayTotal = compactYenRange(b.total_jpy);
    return {
      label: b.label,
      total: displayTotal,
      isBest: i === 0,
      isRange: /[–—-]/.test(displayTotal),
      rows: parseBudgetRows(b.breakdown),
      minVal: parseFirstMinPrice(displayTotal),
      originId: inferCuratedBudgetOrigin(b, primaryOriginId),
    };
  });

  // Build per-plan map
  const byPlan: DynamicBudgetModel['byPlan'] = {};
  for (const p of planInfos) {
    byPlan[p.idx] = {
      contextLabel: '目前查看方案',
      cards: [p.card],
    };
  }

  // Build per-origin map
  const byOrigin: DynamicBudgetModel['byOrigin'] = {};
  for (const origin of origins) {
    const originPlans = planInfos.filter((p) => p.origin.id === origin.id);
    const matchingCurated = curatedCards.filter((c) => c.originId === origin.id);

    let cards: BudgetCardView[] = [];

    if (matchingCurated.length > 0 && originPlans.length <= matchingCurated.length) {
      cards = matchingCurated.map((c, idx) => ({
        label: c.label,
        total: c.total,
        isBest: idx === 0,
        isRange: c.isRange,
        rows: c.rows,
        minVal: c.minVal,
      }));
    } else if (matchingCurated.length > 0) {
      // Combine curated cards (e.g. Hiroshima transit + tour bus) cleanly
      cards = matchingCurated.map((c, idx) => ({
        label: c.label,
        total: c.total,
        isBest: idx === 0,
        isRange: c.isRange,
        rows: c.rows,
        minVal: c.minVal,
      }));
    } else {
      // Auto-select up to 2 representative plans for this origin (e.g. cheapest morning + cheapest night, or cheapest 2)
      const sorted = [...originPlans].sort((a, b) => a.card.minVal - b.card.minVal);
      const picked: typeof sorted = [];
      const morningBest = sorted.find((p) => p.timing?.kind === 'morning');
      const nightBest = sorted.find((p) => p.timing?.kind === 'night');
      if (morningBest && nightBest) {
        picked.push(morningBest, nightBest);
      } else {
        picked.push(...sorted.slice(0, 2));
      }
      const hasBothTimings = Boolean(morningBest && nightBest);
      cards = picked.map((p, idx) => ({
        ...p.card,
        label:
          idx === 0
            ? p.timing
              ? `${p.timing.label}最省`
              : '最省方案'
            : hasBothTimings && p.timing
              ? `${p.timing.label}最省`
              : getShortPlanLabel(p.pkg),
        isBest: idx === 0,
      }));
    }

    byOrigin[origin.id] = {
      contextLabel: origin.label,
      cards,
    };
  }

  // Build overview (State 1):
  // If multiple origins have distinct city pricing (like Hiroshima + Fukuoka, or Koriyama + Inawashiro on Grandeco),
  // show 1 best card per origin so travelers immediately compare cities;
  // if all curated cards share same ¥0/¥3,300 (like Inawashiro's 3 free shuttles), keep curated overview.
  const distinctCityPrices = new Set(
    origins.map((o) => byOrigin[o.id]?.cards[0]?.total ?? '')
  );
  const useMultiOriginOverview = origins.length >= 2 && distinctCityPrices.size >= 2;

  let overviewCards: BudgetCardView[];
  let overviewContext: string;

  if (useMultiOriginOverview) {
    overviewContext = '各出發地最省';
    overviewCards = origins
      .map((origin) => {
        const bestCard = byOrigin[origin.id]?.cards[0];
        if (!bestCard) return null;
        const isSmallStationShuttle =
          origin.id === 'bungo_nakamura' || origin.id === 'inawashiro';
        return {
          ...bestCard,
          label: isSmallStationShuttle ? `${origin.label}接駁` : `${origin.label}最省`,
          filterOriginId: origin.id,
          isBest: false,
        };
      })
      .filter((c): c is NonNullable<typeof c> => Boolean(c));

    // Mark the overall cheapest origin card as best
    if (overviewCards.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < overviewCards.length; i++) {
        if (overviewCards[i].minVal < overviewCards[bestIdx].minVal) bestIdx = i;
      }
      overviewCards[bestIdx].isBest = true;
    }
  } else {
    overviewContext = origins.length === 1 ? origins[0].label : '全部出發地';
    overviewCards =
      curatedCards.length > 0
        ? curatedCards.map((c, idx) => ({
            label: c.label,
            total: c.total,
            isBest: idx === 0,
            isRange: c.isRange,
            rows: c.rows,
            minVal: c.minVal,
          }))
        : planInfos.slice(0, 2).map((p, idx) => ({ ...p.card, isBest: idx === 0 }));
  }

  return {
    isMultiOrigin: origins.length >= 2,
    origins: origins.map((o) => ({ id: o.id, label: o.label, short: o.short })),
    overview: {
      contextLabel: overviewContext,
      cards: overviewCards,
    },
    byOrigin,
    byPlan,
  };
}
