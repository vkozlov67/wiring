export type ProfilePhoto = {
  id: number;
  url: string;
  is_primary?: boolean;
};

export type ProfileUser = {
  id?: number;
  name?: string;
  name_change_available_at?: number;
  age?: number | string | null;
  city?: string;
  gender?: string;
  looking_for?: string;
  height?: number | string | null;
  job?: string;
  bio?: string;
  communication?: string;
  intent?: string;
  intents?: string[];
  neuro?: string[];
  vibe?: string[];
  /** Visibility exclusions for active vibe IDs only; diagnosis IDs are ignored. */
  hide_tags?: string[];
  seek_min_age?: number;
  seek_max_age?: number;
  seek_place?: string;
  prompts?: Array<{ id: string; answer: string }>;
  photos?: ProfilePhoto[];
  photo?: string;
  albums?: Array<{ photos?: ProfilePhoto[] }>;
  plus?: boolean;
  plus_until?: number;
  guest?: boolean;
  needs_profile?: boolean;
  needs_profile_setup?: boolean;
  needs_special_consent?: boolean;
  needs_photo_consent?: boolean;
  ref_url?: string;
  ref_days?: number;
  ref_count?: number;
  notify_enabled?: boolean;
  notify_push?: boolean;
  jev_feed_unlocked?: boolean;
  jev_feed_beta?: boolean;
  jev_feed_available?: boolean;
  jev_feed_enabled?: boolean;
  blog_enabled?: boolean;
  [key: string]: unknown;
};

export type CatalogItem = { id: string; label: string; hint?: string; tip?: string; expand?: string; blurb?: string };
export type PlaceBlock = { country: string; cities: string[] };

export type ProfileCatalog = {
  neuro?: CatalogItem[];
  vibe?: CatalogItem[];
  intents?: CatalogItem[];
  genders?: CatalogItem[];
  looking_for?: CatalogItem[];
  prompts?: CatalogItem[];
  places?: PlaceBlock[];
  city_search?: Record<string, string[]>;
  country_search?: Record<string, string[]>;
};

export type ProfileHostBridge = {
  user: ProfileUser;
  catalog: ProfileCatalog;
  basePath: string;
  hrefFor: (view: string, params?: Record<string, string | number>) => string;
  navigate: (view: string, params?: Record<string, string | number>) => void;
  api: (path: string, init?: RequestInit) => Promise<any>;
  toast: (message: string) => void;
  uploadPhoto: (file: File, rightsConsent?: boolean) => Promise<{ photo?: { id: number } }>;
  refreshUser: () => Promise<ProfileUser>;
  setPrimaryPhoto: (id: number) => Promise<void>;
  deletePhoto: (id: number) => Promise<void>;
  onUserUpdated: (user: ProfileUser) => void;
  onLogout: () => void;
  onThemeSelect?: (theme: string) => void;
  refreshFeed?: () => Promise<unknown>;
  armFilePickerHistoryGuard?: () => void;
  disarmFilePickerHistoryGuard?: () => void;
};
