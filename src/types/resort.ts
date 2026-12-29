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

export interface BusPackage {
  provider: string;
  departure_point: string;
  price_range_jpy: string | null;
  includes_lift_pass: boolean | null;
  includes_rental: boolean | null;
  availability_note: string;
  url: string;
  timetable_url?: string;
  is_pr: boolean;
}

export interface GotchaItem {
  severity: GotchaSeverity;
  tag: string;
  title: string;
  detail: string;
  source_url: string;
}

export interface TicketDeal {
  title: string;
  platform: string;
  condition: string;
  url: string;
  is_pr: boolean;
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
  access_type: AccessType[];
  departure_hubs: string[];
  last_verified: string | null;
  official_url: string;
  bus_packages: BusPackage[];
  gotchas: GotchaItem[];
  ticket_deals: TicketDeal[];
  patrol_urls: PatrolUrl[];
}
