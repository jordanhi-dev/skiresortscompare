import type {
  AccessType,
  BusPackage,
  LocalizedText,
  ResortCategory,
  ResortData,
  TransportMode,
  VerificationStatus,
} from '../types/resort';

const resortModules = import.meta.glob<ResortData>(
  ['../data/resorts/*.json', '!../data/resorts/schema.json'],
  { eager: true, import: 'default' }
);

// Keep Hiroshima/Shimane, Fukushima, and Nagano groups in a predictable order
const SLUG_ORDER = [
  'osorakan',
  'megahira',
  'mizuho-highland',
  'utopia-saioto',
  'nekoma-mountain',
  'inawashiro',
  'grandeco',
  'nozawa-onsen',
  'madarao',
];

export function getAllResorts(): ResortData[] {
  return Object.values(resortModules).sort((a, b) => {
    const ia = SLUG_ORDER.indexOf(a.slug);
    const ib = SLUG_ORDER.indexOf(b.slug);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.slug.localeCompare(b.slug);
  });
}

export function t(text: LocalizedText | null | undefined, fallback = '待核對'): string {
  if (!text) return fallback;
  const val = text['zh-TW']?.trim();
  return val && val.length > 0 ? val : fallback;
}

export function formatVerifiedDate(date: string | null | undefined): string {
  if (!date || date.trim() === '') return '待核對';
  return date;
}

export function formatTriState(val: boolean | null | undefined): string {
  if (val === true) return '含';
  if (val === false) return '不含';
  return '待核對';
}

export const CATEGORY_LABELS: Record<ResortCategory, string> = {
  bus_package: '巴士套票',
  shuttle_tips: '接駁注意事項',
};

export const TRANSPORT_MODE_LABELS: Record<TransportMode, string> = {
  tour_bus: '滑雪巴士團',
  public_transit: '大眾交通＋接駁',
};

/** 統一判斷交通方案屬於「滑雪巴士團」或「大眾交通＋接駁」 */
export function resolveTransportMode(pkg: BusPackage): TransportMode {
  if (pkg.mode === 'tour_bus' || pkg.mode === 'public_transit') return pkg.mode;
  return pkg.includes_lift_pass === true ? 'tour_bus' : 'public_transit';
}

/** 依交通分類取得該雪場對應的一日總花費參考（供城市出發頁篩選動態切換） */
export function getBudgetTotalForMode(
  resort: ResortData,
  mode: TransportMode | ''
): string | null {
  const items = resort.budget_summary ?? [];
  if (items.length === 0) {
    const matchingPkg = mode
      ? resort.bus_packages.find((p) => resolveTransportMode(p) === mode)
      : resort.bus_packages[0];
    return matchingPkg?.price_range_jpy?.split(/[／/]/)[0].trim() ?? null;
  }

  if (!mode) return items[0].total_jpy;

  // 1. Explicit mode field match
  const explicit = items.find((b) => b.mode === mode);
  if (explicit) return explicit.total_jpy;

  // 2. Fallback heuristic based on label/breakdown
  const isTourBudget = (b: { label: string; breakdown: string }) =>
    /滑雪專車|Snow Liner|巴士團|含票/.test(`${b.label} ${b.breakdown}`);

  const matched =
    mode === 'tour_bus'
      ? items.find((b) => isTourBudget(b))
      : items.find((b) => !isTourBudget(b));

  if (matched) return matched.total_jpy;

  // 3. Fallback to first matching package's price
  const matchingPkg = resort.bus_packages.find((p) => resolveTransportMode(p) === mode);
  if (matchingPkg?.price_range_jpy) {
    return matchingPkg.price_range_jpy.split(/[／/]/)[0].trim();
  }

  return items[0].total_jpy;
}

export const ACCESS_TYPE_LABELS: Record<AccessType, string> = {
  shuttle_from_station: '車站接駁',
  bus_package: '巴士套票',
  route_bus: '路線巴士',
  train_plus_shuttle: '鐵路＋接駁',
};

export const DEPARTURE_HUB_LABELS: Record<string, string> = {
  hiroshima_station: '廣島站',
  hiroshima_bus_center: '廣島巴士中心',
  koriyama_station: '郡山站',
  aizuwakamatsu_station: '會津若松站',
  inawashiro_station: '豬苗代站',
  fukushima_station: '福島站',
  iiyama_station: '飯山站',
  tokyo_shinjuku: '東京／新宿',
};

export function getDepartureLabel(hub: string): string {
  return DEPARTURE_HUB_LABELS[hub] ?? hub;
}

export const STATUS_LABELS: Record<VerificationStatus, string> = {
  verified: '已核對',
  ai_draft: 'AI 整理（待核對）',
  placeholder: '待核對',
};

export type RegionTheme = 'hiroshima-shimane' | 'fukushima' | 'nagano' | 'default';

/** 縣名對應至首頁顯示的地區分組（廣島與島根合併為「廣島・島根」） */
const PREFECTURE_TO_REGION_GROUP: Record<string, string> = {
  廣島: '廣島・島根',
  島根: '廣島・島根',
  福島: '福島',
  長野: '長野',
};

const REGION_GROUP_ORDER = ['廣島・島根', '福島', '長野'];

/** 從 region["zh-TW"] 擷取縣名，例如「廣島・廿日市市」→「廣島」 */
export function getPrefecture(resort: ResortData): string {
  const full = t(resort.region, '');
  const [pref] = full.split('・');
  return pref || full;
}

/** 取得首頁與麵包屑使用的地區分組，例如「廣島」「島根」→「廣島・島根」 */
export function getRegionGroup(resort: ResortData): string {
  const pref = getPrefecture(resort);
  return PREFECTURE_TO_REGION_GROUP[pref] ?? pref;
}

/** 取得排序後的地區分組清單 */
export function getAvailableRegionGroups(resorts: ResortData[]): string[] {
  const unique = Array.from(new Set(resorts.map((r) => getRegionGroup(r))));
  return unique.sort((a, b) => {
    const ia = REGION_GROUP_ORDER.indexOf(a);
    const ib = REGION_GROUP_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'zh-Hant');
  });
}

export function getRegionTheme(regionGroup: string): RegionTheme {
  if (regionGroup === '廣島・島根') return 'hiroshima-shimane';
  if (regionGroup === '福島') return 'fukushima';
  if (regionGroup === '長野') return 'nagano';
  return 'default';
}

export interface RegionThemeStyle {
  color: string;
  softBg: string;
  border: string;
}

export const REGION_THEME_STYLES: Record<RegionTheme, RegionThemeStyle> = {
  'hiroshima-shimane': {
    color: '#0284c7',
    softBg: '#e0f2fe',
    border: '#7dd3fc',
  },
  fukushima: {
    color: '#0f766e',
    softBg: '#ccfbf1',
    border: '#5eead4',
  },
  nagano: {
    color: '#4338ca',
    softBg: '#e0e7ff',
    border: '#a5b4fc',
  },
  default: {
    color: '#0369a1',
    softBg: '#e0f2fe',
    border: '#bae6fd',
  },
};

/** 各雪場於日本 SVG 地圖（viewBox 0 0 560 540）上的相對座標 */
export interface MapPoint {
  x: number;
  y: number;
}

export const RESORT_MAP_POINTS: Record<string, MapPoint> = {
  osorakan: { x: 133, y: 383 },
  megahira: { x: 134, y: 387 },
  'utopia-saioto': { x: 137, y: 379 },
  'mizuho-highland': { x: 142, y: 376 },
  'nozawa-onsen': { x: 310, y: 309 },
  madarao: { x: 306, y: 311 },
  'nekoma-mountain': { x: 353, y: 287 },
  inawashiro: { x: 356, y: 288 },
  grandeco: { x: 357, y: 284 },
};

export interface DepartureCityConfig {
  id: string;
  name: string;
  badge: string;
  subtitle: string;
  hubs: string[];
  theme: RegionTheme;
}

/** 「城市出發」頁面的住宿／交通樞紐城市分組 */
export const DEPARTURE_CITIES: DepartureCityConfig[] = [
  {
    id: 'hiroshima',
    name: '廣島出發',
    badge: '山陽新幹線・廣島市區',
    subtitle: '住廣島站或紙屋町／本通周邊，搭廣交觀光滑雪專車（Snow Liner）直達或廣電路線巴士／高速巴士日歸滑雪。',
    hubs: ['hiroshima_station', 'hiroshima_bus_center'],
    theme: 'hiroshima-shimane',
  },
  {
    id: 'koriyama',
    name: '郡山站出發',
    badge: '東北新幹線・福島樞紐',
    subtitle: '從東京搭東北新幹線約 80 分鐘抵郡山站，可直搭貓魔／格蘭德科巴士、豬苗代免費接駁，或轉磐越西線。',
    hubs: ['koriyama_station', 'inawashiro_station', 'fukushima_station', 'aizuwakamatsu_station'],
    theme: 'fukushima',
  },
  {
    id: 'iiyama',
    name: '飯山站出發',
    badge: '北陸新幹線・北信州樞紐',
    subtitle: '從東京搭北陸新幹線不到 2 小時抵飯山站，免預約搭 25–30 分鐘接駁／急行巴士直達野澤溫泉與斑尾高原。',
    hubs: ['iiyama_station'],
    theme: 'nagano',
  },
];

export interface RegionMapConfig {
  /** 地圖上地區核心點位與外拉膠囊標籤座標（viewBox 0 0 560 540） */
  pinX: number;
  pinY: number;
  labelX: number;
  labelY: number;
  subtitle: string;
}

export const REGION_MAP_CONFIG: Record<string, RegionMapConfig> = {
  '廣島・島根': {
    pinX: 137,
    pinY: 381,
    labelX: 122,
    labelY: 312,
    subtitle: '廣島出發日歸巴士與山陰高原雪場',
  },
  長野: {
    pinX: 310,
    pinY: 309,
    labelX: 242,
    labelY: 230,
    subtitle: '北陸新幹線飯山站銜接溫泉雪場',
  },
  福島: {
    pinX: 355,
    pinY: 288,
    labelX: 462,
    labelY: 282,
    subtitle: '郡山・會津磐梯粉雪與免費接駁',
  },
};
