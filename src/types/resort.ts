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

export interface BusPackage {
  provider: string;
  mode?: TransportMode;
  badge?: string;
  scope_label?: string;
  departure_point: string;
  price_range_jpy: string | null;
  includes_lift_pass: boolean | null;
  includes_rental: boolean | null;
  availability_note: string;
  schedule_summary?: string;
  url: string;
  info_url?: string;
  timetable_url?: string;
  timetables?: TimetableLink[];
  is_pr: boolean;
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
  access_type: AccessType[];
  departure_hubs: string[];
  last_verified: string | null;
  official_url: string;
  budget_summary?: BudgetOption[];
  bus_packages: BusPackage[];
  gotchas: GotchaItem[];
  ticket_deals: TicketDeal[];
  patrol_urls: PatrolUrl[];
}
