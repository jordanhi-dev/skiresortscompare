export interface LocalizedText {
  'zh-TW': string;
  ja?: string;
}

export type VerificationStatus = 'verified' | 'ai_draft' | 'placeholder';

export type ResortCategory = 'bus_package' | 'shuttle_tips';

export type AccessType =
  | 'shuttle_from_station'
  | 'bus_package'
  | 'route_bus'
  | 'train_plus_shuttle';

export type GotchaSeverity = 'high' | 'medium' | 'low';

export interface TimetableLink {
  label: string;
  url: string;
}

export type TransportMode = 'tour_bus' | 'public_transit';

/** 租借方案狀態：true=基本價已含、'optional'=可加購含租借全套／選項、'discount'=參團享雪場租借折扣、false=完全不含、null=待核對 */
export type RentalOption = boolean | 'optional' | 'discount' | null;

export interface ScheduleRow {
  /** 'out' = 去程徽章, 'back' = 回程徽章, '' = 接續上一段轉乘（左側縮排對齊） */
  dir?: 'out' | 'back' | '';
  /** 班次、車種或乘車段名稱（例：高速【75】、轉免費接駁、廣島站發） */
  via: string;
  /** 固定格式時間（例：08:18 → 09:21） */
  time: string;
  /** 起訖地點或簡短說明（例：廣島巴士中心 → 戶河內 IC） */
  route?: string;
}

export interface ScheduleTripList {
  dir: 'out' | 'back';
  /** 起訖說明（例：JR 豬苗代站 → 雪場） */
  label: string;
  /** 不換行班次膠囊（例：["09:15 → 09:35", "10:10 → 10:30"]） */
  times: string[];
}

export interface ScheduleGroup {
  /** 分組標籤（例：假日・跨年、平日、每日運行、週末假日限定） */
  label: string;
  /** 分段／單班對齊列（與 trips 擇一填寫） */
  rows?: ScheduleRow[];
  /** 多班次膠囊清單（與 rows 擇一填寫） */
  trips?: ScheduleTripList[];
  /** 該分組專屬備註（例：該日型的中途停靠時間，會隨假日／平日頁籤切換） */
  note?: string;
}

export interface BusPackage {
  provider: string;
  /** 標題下方次要日文原名或票種副標（選填，避免主標題過長斷行） */
  provider_sub?: string;
  mode?: TransportMode;
  badge?: string;
  scope_label?: string;
  departure_point: string;
  price_range_jpy: string | null;
  /** 展開詳情列「票價」欄專用明細（例：各段單程拆解、套票原價對比、S/A/B 分級價與純車資） */
  price_detail?: string;
  includes_lift_pass: boolean | null;
  includes_rental: RentalOption;
  availability_note: string;
  /** 結構化時刻表分組（支援假日／平日切換與對齊排表） */
  schedule_groups?: ScheduleGroup[];
  /** 時刻表底部細灰備註（例：車程、停開日、時刻表版本） */
  schedule_note?: string;
  schedule_summary?: string;
  /** 該交通方案專屬的實測體驗膠囊標籤（選填，顯示於時刻表下方，例：實車偏空、接駁準時） */
  review_tags?: string[];
  url: string;
  info_url?: string;
  timetable_url?: string;
  timetables?: TimetableLink[];
  is_pr: boolean;
}

export type PitfallLevel = 'critical' | 'warning';

export interface PitfallItem {
  /** 警示等級：critical（重大避坑・淡紅）或 warning（注意提醒・淡黃，預設） */
  level?: PitfallLevel;
  /** 歸屬方案（選填）：留空代表雪場共通（顯示於頁首膠囊列）；與 bus_packages[].scope_label 相符則顯示於該方案時刻表下方膠囊列 */
  applies_to?: string;
  /** 簡短膠囊文字（建議 4–10 字，直接顯示為膠囊標籤，例：須戶外收板、預約系統常額滿、回程空等 1.5h） */
  tag: string;
  /** 客觀陳述的一至兩句完整說明（統整顯示於頁面最下方注意事項區塊） */
  text: string;
  /** 資訊來源（選填，例：實測、網友回報、時刻表核對、官方規範） */
  source?: string;
  /** 確認年月（選填，格式 YYYY-MM，例：2027-01） */
  date?: string;
}

export interface GotchaItem {
  severity: GotchaSeverity;
  applies_to?: string;
  tag: string;
  title: string;
  detail: string;
  source_url: string;
}

export interface TicketDeal {
  title: string;
  platform: string;
  min_price_jpy?: string;
  deal_tag?: string;
  /** 優惠販售或適用截止日（YYYY-MM-DD，依日本時間 JST 含當日有效；逾期後前端自動移至「已截止」折疊區） */
  expires_at?: string | null;
  condition: string;
  url: string;
  is_pr: boolean;
}

export interface BudgetOption {
  label: string;
  mode?: TransportMode;
  total_jpy: string;
  breakdown: string;
}

export interface PatrolUrl {
  label: string;
  url: string;
  check_type: 'diff' | 'manual';
}

export interface ResortData {
  slug: string;
  status: VerificationStatus;
  category: ResortCategory;
  region: LocalizedText;
  name: LocalizedText;
  tagline?: LocalizedText;
  highlights?: string[];
  /** 客觀、功能導向的實測體驗膠囊標籤（選填，建議 3–5 個，例：當天來回順暢、接駁準時、雪板好放） */
  review_tags?: string[];
  access_type: AccessType[];
  departure_hubs: string[];
  last_verified: string | null;
  official_url: string;
  budget_summary?: BudgetOption[];
  /** 實測／現場避坑警告（選填，醒目顯示於交通方案比較上方） */
  pitfalls?: PitfallItem[];
  bus_packages: BusPackage[];
  gotchas: GotchaItem[];
  ticket_deals: TicketDeal[];
  patrol_urls: PatrolUrl[];
}
