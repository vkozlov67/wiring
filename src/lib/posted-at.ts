import { tr } from "@/lib/i18n";

export function postedAt(seconds: number): string {
  const delta = Math.max(0, Math.floor(Date.now() / 1000) - seconds);
  if (delta < 60) return tr("только что");
  if (delta < 3600) return tr("{0} мин", Math.floor(delta / 60));
  if (delta < 86400) return tr("{0} ч", Math.floor(delta / 3600));
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(new Date(seconds * 1000));
}
