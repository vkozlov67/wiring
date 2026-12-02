export type BlogUser = {
  id?: number;
  name?: string;
  photo?: string;
  plus?: boolean | number;
  guest?: boolean;
} | null;

export type BlogPost = {
  id: number;
  user_id: number;
  name: string;
  age?: number;
  city?: string;
  photo?: string;
  body: string;
  created_at: number;
  own?: boolean;
};

export type BlogHostBridge = {
  user: BlogUser;
  basePath: string;
  hrefFor: (view: string, params?: Record<string, string | number>) => string;
  navigate: (view: string, params?: Record<string, string | number>) => void;
  api: (path: string, init?: RequestInit) => Promise<{ posts?: BlogPost[] }>;
  toast: (message: string) => void;
  onThemeSelect?: (theme: string) => void;
  onLogout: () => void;
};
