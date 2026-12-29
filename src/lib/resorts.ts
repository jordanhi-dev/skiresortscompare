import type {
  AccessType,
  LocalizedText,
  ResortCategory,
  ResortData,
  VerificationStatus,
} from '../types/resort';

const resortModules = import.meta.glob<ResortData>(
  ['../data/resorts/*.json', '!../data/resorts/schema.json'],
  { eager: true, import: 'default' }
);

// Keep Hiroshima/Shimane group then Fukushima/Aizu group in a predictable order
const SLUG_ORDER = [
  'osorakan',
  'megahira',
  'mizuho-highland',
  'utopia-saioto',
  'nekoma-mountain',
  'inawashiro',
  'nozawa-onsen',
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

/** 從 region["zh-TW"] 擷取縣／大區前綴供地區篩選使用，例如「廣島・廿日市」→「廣島」 */
export function getRegionGroup(resort: ResortData): string {
  const full = t(resort.region, '');
  const [group] = full.split('・');
  return group || full;
}
