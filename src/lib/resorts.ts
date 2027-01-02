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

// Keep Hokkaido, Hiroshima/Shimane, Kyushu, Fukushima, and Nagano groups in a predictable order
const SLUG_ORDER = [
  'sapporo-teine',
  'sapporo-kokusai',
  'sapporo-bankei',
  'sapporo-moiwayama',
  'sapporo-fus',
  'takino-snow-world',
  'otaru-onze',
  'asarigawa-onsen',
  'otaru-tenguyama',
  'kiroro',
  'rusutsu',
  'niseko-united',
  'tomamu',
  'furano',
  'kamui-ski-links',
  'santa-present-park',
  'asahidake',
  'kurodake',
  'hakodate-nanae',
  'osorakan',
  'megahira',
  'mizuho-highland',
  'utopia-saioto',
  'kuju-forest',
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

export interface ResortDisplayName {
  /** 純繁體中文主標（去除尾端括弧原名，例：「恐羅漢滑雪場」） */
  zh: string;
  /** 官方純日文副標（來自 name.ja，例：「恐羅漢スノーパーク」） */
  ja: string;
}

/** 將雪場名稱拆為「純繁中主標」與「官方純日文副標」，供卡片與內頁採兩行層級顯示 */
export function getResortDisplayName(resort: ResortData): ResortDisplayName {
  const rawZh = t(resort.name);
  const zh = rawZh.replace(/[（(][^）)]*[）)]\s*$/, '').trim() || rawZh;
  const ja = resort.name?.ja?.trim() ?? '';
  return { zh, ja };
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

export interface DepartureOriginInfo {
  id: string;
  /** 篩選膠囊用完整標籤（例：廣島出發、福岡出發、郡山站） */
  label: string;
  /** 表格列精簡標籤（例：廣島、福岡、郡山） */
  short: string;
  tone: 'sky' | 'indigo' | 'teal' | 'amber' | 'slate';
}

/** 依出發地點與業者名稱自動判別該交通方案的出發城市／大站（供內頁分組篩選與比價列標籤） */
export function resolveDepartureOrigin(pkg: BusPackage): DepartureOriginInfo {
  const originPart = (pkg.departure_point ?? '').split(/[→⇔]/)[0] ?? '';
  const hay = `${originPart} ${pkg.provider} ${pkg.provider_sub ?? ''}`;

  if (/福岡|博多|天神|小倉/.test(hay)) {
    return { id: 'fukuoka', label: '福岡出發', short: '福岡', tone: 'indigo' };
  }
  if (/豊後中村|九重/.test(hay)) {
    return { id: 'bungo_nakamura', label: 'JR 豊後中村站', short: '豊後中村', tone: 'amber' };
  }
  if (/廣島|広島|宮內串戶|宮内串戸|広電|廣電/.test(hay)) {
    return { id: 'hiroshima', label: '廣島出發', short: '廣島', tone: 'sky' };
  }
  if (/郡山/.test(hay)) {
    return { id: 'koriyama', label: '郡山站', short: '郡山', tone: 'teal' };
  }
  if (/豬苗代|猪苗代/.test(hay)) {
    return { id: 'inawashiro', label: '豬苗代站', short: '豬苗代', tone: 'sky' };
  }
  if (/福島/.test(hay)) {
    return { id: 'fukushima', label: '福島站', short: '福島', tone: 'indigo' };
  }
  if (/飯山/.test(hay)) {
    return { id: 'iiyama', label: '飯山站', short: '飯山', tone: 'indigo' };
  }
  if (/東京|新宿|池袋|橫濱|大宮|千葉/.test(hay)) {
    return { id: 'tokyo', label: '首都圈出發', short: '東京', tone: 'indigo' };
  }
  if (/大阪|新大阪|難波|京都|神戶/.test(hay)) {
    return { id: 'kansai', label: '關西出發', short: '關西', tone: 'amber' };
  }
  if (/名古屋/.test(hay)) {
    return { id: 'nagoya', label: '名古屋出發', short: '名古屋', tone: 'amber' };
  }
  if (/仙台/.test(hay)) {
    return { id: 'sendai', label: '仙台出發', short: '仙台', tone: 'teal' };
  }
  if (/定山溪|定山渓/.test(hay)) {
    return { id: 'jozankei', label: '定山溪出發', short: '定山溪', tone: 'teal' };
  }
  if (/札幌|手稻|手稲|圓山|円山|真駒內|真駒内|新千歲|新千歳/.test(hay)) {
    return { id: 'sapporo', label: '札幌出發', short: '札幌', tone: 'sky' };
  }
  if (/小樽|錢函|銭函/.test(hay)) {
    return { id: 'otaru', label: '小樽出發', short: '小樽', tone: 'teal' };
  }
  if (/旭川/.test(hay)) {
    return { id: 'asahikawa', label: '旭川出發', short: '旭川', tone: 'indigo' };
  }
  if (/富良野/.test(hay)) {
    return { id: 'furano', label: '富良野出發', short: '富良野', tone: 'teal' };
  }
  if (/帶廣|帯広/.test(hay)) {
    return { id: 'obihiro', label: '帶廣出發', short: '帶廣', tone: 'amber' };
  }
  if (/函館|新函館北斗|大沼/.test(hay)) {
    return { id: 'hakodate', label: '函館出發', short: '函館', tone: 'sky' };
  }
  if (/岡山|倉敷/.test(hay)) {
    return { id: 'okayama', label: '岡山出發', short: '岡山', tone: 'amber' };
  }
  return { id: 'other', label: '其他出發地', short: '其他', tone: 'slate' };
}

/** 判別巴士團班次時段（夜行日歸 vs 朝發日歸），供比價列一眼區分 */
export function resolveTripTiming(pkg: BusPackage): { label: string; kind: 'night' | 'morning' } | null {
  const hay = `${pkg.provider} ${pkg.provider_sub ?? ''} ${pkg.badge ?? ''}`;
  if (/夜行|夜発|車中泊/.test(hay)) return { label: '夜行', kind: 'night' };
  if (/朝發|朝発/.test(hay)) return { label: '朝發', kind: 'morning' };
  return null;
}

/** 精簡比價列業者名稱：省略尾端重複的「・雪場線」 */
export function getCompactProviderTitle(provider: string): string {
  return provider
    .replace(
      /・(?:女鹿平|恐羅漢|賽歐托|瑞穗高原|九重|手稻|盤溪|藻岩山|札幌國際|藤野|瀧野|札幌|留壽都|二世古|富良野|神居|天狗山|旭岳|黑岳|七飯|渡假村)線$/,
      ''
    )
    .trim();
}

export interface CompactBusPrice {
  prefix: string;
  num: string;
  suffix: string;
  fullText: string;
  showFullInDetail: boolean;
}

/** 將交通參考價精簡為單行核心價格（例：¥12,800 起、¥11,600、¥4,500 /來回、¥0 免費） */
export function resolveCompactBusPrice(pkg: BusPackage): CompactBusPrice | null {
  const raw = pkg.price_range_jpy?.trim();
  if (!raw) return null;

  const fullText = raw.replace(/(¥[\d,]+)\s*([–—-])\s*¥([\d,]+)/g, '$1$2$3');
  const segments = raw
    .split(/[／/]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const rtSeg =
    pkg.includes_lift_pass === false
      ? segments.find((s) => /來回|往復/.test(s))
      : undefined;
  const targetSeg = rtSeg ?? segments[0] ?? raw;

  const m = targetSeg.match(/^([^\d¥]*)(¥)?([\d,]+)(?:\s*[–—-]\s*¥?([\d,]+))?(.*)$/);
  if (!m) {
    return { prefix: '', num: targetSeg, suffix: '', fullText, showFullInDetail: false };
  }

  const prefix = ((m[1] ?? '').trim() + (m[2] ?? '')).trim();
  const minNum = m[3];
  const hasRange = Boolean(m[4]);
  const unitRaw = (m[5] ?? '').trim();

  let suffix = '';
  if (minNum === '0' && /免費/.test(unitRaw)) {
    suffix = '免費';
  } else if (hasRange) {
    suffix = '起';
  } else if (/來回|往復/.test(unitRaw)) {
    suffix = '/來回';
  } else if (/單程/.test(unitRaw)) {
    suffix = '/單程';
  }

  return {
    prefix,
    num: minNum,
    suffix,
    fullText,
    showFullInDetail: hasRange || segments.length > 1,
  };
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
    /滑雪專車|Snow Liner|巴士團|含票|含雪票/.test(`${b.label} ${b.breakdown}`);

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
  sapporo_city: '札幌市區',
  sapporo_station: '札幌站',
  maruyama_park_station: '圓山公園站',
  makomanai_station: '真駒內站',
  zenibako_station: 'JR 錢函站',
  otaru_station: 'JR 小樽站',
  otaru_chikko_station: 'JR 小樽築港站',
  jozankei_onsen: '定山溪溫泉',
  asahikawa_city: '旭川市區',
  asahikawa_station: 'JR 旭川站',
  asahikawa_airport: '旭川機場',
  furano_city: '富良野市區',
  obihiro_station: 'JR 帶廣站',
  hakodate_station: 'JR 函館站',
  shin_hakodate_hokuto_station: '新函館北斗站',
  onuma_koen_station: 'JR 大沼公園站',
  hiroshima_station: '廣島站',
  hiroshima_bus_center: '廣島巴士中心',
  fukuoka_hakata: '福岡博多',
  kokura_station: '小倉站',
  bungo_nakamura_station: 'JR 豊後中村站',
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

export type RegionTheme = 'hokkaido' | 'hiroshima-shimane' | 'kyushu' | 'fukushima' | 'nagano' | 'default';

/** 縣名對應至首頁顯示的地區分組（廣島與島根合併為「廣島・島根」，大分歸為「九州」） */
const PREFECTURE_TO_REGION_GROUP: Record<string, string> = {
  北海道: '北海道',
  廣島: '廣島・島根',
  島根: '廣島・島根',
  大分: '九州',
  福島: '福島',
  長野: '長野',
};

const REGION_GROUP_ORDER = ['北海道', '廣島・島根', '九州', '福島', '長野'];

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
  if (regionGroup === '北海道') return 'hokkaido';
  if (regionGroup === '廣島・島根') return 'hiroshima-shimane';
  if (regionGroup === '九州') return 'kyushu';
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
  hokkaido: {
    color: '#7c3aed',
    softBg: '#f3e8ff',
    border: '#c4b5fd',
  },
  'hiroshima-shimane': {
    color: '#0284c7',
    softBg: '#e0f2fe',
    border: '#7dd3fc',
  },
  kyushu: {
    color: '#d97706',
    softBg: '#fef3c7',
    border: '#fcd34d',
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
  'sapporo-teine': { x: 391, y: 111 },
  'sapporo-kokusai': { x: 389, y: 120 },
  'sapporo-bankei': { x: 395, y: 115 },
  'sapporo-moiwayama': { x: 397, y: 118 },
  'sapporo-fus': { x: 395, y: 121 },
  'takino-snow-world': { x: 399, y: 123 },
  'otaru-onze': { x: 387, y: 110 },
  'asarigawa-onsen': { x: 383, y: 112 },
  'otaru-tenguyama': { x: 380, y: 109 },
  kiroro: { x: 381, y: 117 },
  rusutsu: { x: 382, y: 127 },
  'niseko-united': { x: 373, y: 124 },
  tomamu: { x: 430, y: 118 },
  furano: { x: 423, y: 101 },
  'kamui-ski-links': { x: 416, y: 82 },
  'santa-present-park': { x: 422, y: 84 },
  asahidake: { x: 434, y: 89 },
  kurodake: { x: 441, y: 81 },
  'hakodate-nanae': { x: 371, y: 152 },
  osorakan: { x: 133, y: 383 },
  megahira: { x: 134, y: 387 },
  'utopia-saioto': { x: 137, y: 379 },
  'mizuho-highland': { x: 142, y: 376 },
  'kuju-forest': { x: 105, y: 432 },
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
  /** 用於跨城市雪場只顯示該城市出發的交通方案（比對 departure_point／provider） */
  packagePattern?: RegExp;
  theme: RegionTheme;
}

/** 「城市出發」頁面的住宿／交通樞紐城市分組 */
export const DEPARTURE_CITIES: DepartureCityConfig[] = [
  {
    id: 'sapporo',
    name: '札幌出發',
    badge: '北海道・市區飯店直達＆近郊粉雪',
    subtitle: '住札幌站、大通或薄野周邊，20–50 分鐘可達市區與近郊雪場，另可搭直達專車日歸留壽都、二世古、富良野、神居與星野 Tomamu。',
    hubs: ['sapporo_city', 'sapporo_station', 'maruyama_park_station', 'makomanai_station'],
    packagePattern: /札幌|手稻|手稲|圓山|円山|真駒內|真駒内/,
    theme: 'hokkaido',
  },
  {
    id: 'otaru',
    name: '小樽出發',
    badge: '北海道・港都住宿串滑 6 大雪場',
    subtitle: '住小樽站或築港周邊，搭公車或直達專車可輕鬆前往天狗山、朝里川溫泉、ONZE、喜樂樂、札幌國際與二世古。',
    hubs: ['otaru_station', 'otaru_chikko_station', 'zenibako_station'],
    packagePattern: /小樽|錢函|銭函/,
    theme: 'hokkaido',
  },
  {
    id: 'asahikawa',
    name: '旭川出發',
    badge: '北海道粉雪帶・道北樞紐',
    subtitle: '住旭川站前或 OMO7 周邊，直達神居、聖塔禮物公園、大雪山旭岳、黑岳、富良野與星野 Tomamu。',
    hubs: ['asahikawa_city', 'asahikawa_station', 'asahikawa_airport'],
    packagePattern: /旭川/,
    theme: 'hokkaido',
  },
  {
    id: 'obihiro',
    name: '帶廣出發',
    badge: '十勝・免費接駁直達 Tomamu',
    subtitle: '住帶廣站周邊，週末假日與跨年旺季可搭星野渡假村免費接駁巴士直達 Tomamu 當天來回。',
    hubs: ['obihiro_station'],
    packagePattern: /帶廣|帯広/,
    theme: 'hokkaido',
  },
  {
    id: 'hakodate',
    name: '函館出發',
    badge: '道南・JR 轉免費接駁直達七飯',
    subtitle: '住函館站周邊，搭 JR 至大沼公園站或新函館北斗站，轉乘官方免費接駁巴士即可前往函館七飯雪樂園。',
    hubs: ['hakodate_station', 'shin_hakodate_hokuto_station', 'onuma_koen_station'],
    packagePattern: /函館|新函館北斗|大沼/,
    theme: 'hokkaido',
  },
  {
    id: 'hiroshima',
    name: '廣島出發',
    badge: '山陽新幹線・廣島市區',
    subtitle: '住廣島站或紙屋町／本通周邊，搭廣交觀光滑雪專車（Snow Liner）直達或廣電路線巴士／高速巴士日歸滑雪。',
    hubs: ['hiroshima_station', 'hiroshima_bus_center'],
    packagePattern: /廣島|広島|宮內串戶|宮内串戸|広電|廣電/,
    theme: 'hiroshima-shimane',
  },
  {
    id: 'fukuoka',
    name: '福岡出發',
    badge: '九州・博多朝發＆夜行（部分經小倉）',
    subtitle: '住福岡博多・天神或小倉周邊，可朝發直達大分九重森林公園，或搭夜行／朝發滑雪巴士前往廣島人氣雪場。',
    hubs: ['fukuoka_hakata', 'kokura_station'],
    packagePattern: /福岡|博多|天神|小倉/,
    theme: 'kyushu',
  },
  {
    id: 'koriyama',
    name: '郡山站出發',
    badge: '東北新幹線・福島樞紐',
    subtitle: '從東京搭東北新幹線約 80 分鐘抵郡山站，可直搭貓魔／格蘭德科巴士、豬苗代免費接駁，或轉磐越西線。',
    hubs: ['koriyama_station', 'inawashiro_station', 'fukushima_station', 'aizuwakamatsu_station'],
    packagePattern: /郡山|豬苗代|猪苗代|會津|会津|福島/,
    theme: 'fukushima',
  },
  {
    id: 'iiyama',
    name: '飯山站出發',
    badge: '北陸新幹線・北信州樞紐',
    subtitle: '從東京搭北陸新幹線不到 2 小時抵飯山站，免預約搭 25–30 分鐘接駁／急行巴士直達野澤溫泉與斑尾高原。',
    hubs: ['iiyama_station'],
    packagePattern: /飯山/,
    theme: 'nagano',
  },
];

export interface CityMapConfig {
  /** 地圖膠囊簡短標籤（例：廣島、福岡、郡山站、飯山站） */
  shortName: string;
  /** 出發城市／新幹線大站座標（viewBox 48 24 480 486） */
  pinX: number;
  pinY: number;
  /** 外拉膠囊標籤中心座標 */
  labelX: number;
  labelY: number;
}

export const CITY_MAP_CONFIG: Record<string, CityMapConfig> = {
  sapporo: {
    shortName: '札幌',
    pinX: 396,
    pinY: 115,
    labelX: 292,
    labelY: 91,
  },
  otaru: {
    shortName: '小樽',
    pinX: 384,
    pinY: 111,
    labelX: 292,
    labelY: 134,
  },
  asahikawa: {
    shortName: '旭川',
    pinX: 424,
    pinY: 82,
    labelX: 300,
    labelY: 48,
  },
  obihiro: {
    shortName: '帶廣',
    pinX: 444,
    pinY: 123,
    labelX: 468,
    labelY: 162,
  },
  hakodate: {
    shortName: '函館',
    pinX: 372,
    pinY: 156,
    labelX: 292,
    labelY: 177,
  },
  hiroshima: {
    shortName: '廣島',
    pinX: 143,
    pinY: 391,
    labelX: 120,
    labelY: 312,
  },
  fukuoka: {
    shortName: '福岡',
    pinX: 86,
    pinY: 421,
    labelX: 205,
    labelY: 468,
  },
  iiyama: {
    shortName: '飯山站',
    pinX: 308,
    pinY: 312,
    labelX: 242,
    labelY: 230,
  },
  koriyama: {
    shortName: '郡山站',
    pinX: 369,
    pinY: 290,
    labelX: 458,
    labelY: 282,
  },
};

export interface RegionMapConfig {
  /** 地圖上地區核心點位與外拉膠囊標籤座標（viewBox 0 0 560 540） */
  pinX: number;
  pinY: number;
  labelX: number;
  labelY: number;
  subtitle: string;
}

export const REGION_MAP_CONFIG: Record<string, RegionMapConfig> = {
  北海道: {
    pinX: 395,
    pinY: 115,
    labelX: 292,
    labelY: 96,
    subtitle: '札幌市區直達接駁與地鐵轉公車雪場',
  },
  '廣島・島根': {
    pinX: 137,
    pinY: 381,
    labelX: 122,
    labelY: 312,
    subtitle: '廣島出發日歸巴士與山陰高原雪場',
  },
  九州: {
    pinX: 105,
    pinY: 432,
    labelX: 205,
    labelY: 468,
    subtitle: '博多日歸直達九重森林公園與筋湯溫泉',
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
