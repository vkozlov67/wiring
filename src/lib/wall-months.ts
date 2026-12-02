export type MonthGroup<T> = { year: number; month: number; posts: T[] };

export function groupWallByMonth<T extends { created_at: number }>(posts: T[]): MonthGroup<T>[] {
  const groups: MonthGroup<T>[] = [];
  for (const post of posts) {
    const date = new Date(post.created_at * 1000);
    const year = date.getFullYear();
    const month = date.getMonth();
    const last = groups.at(-1);
    if (last && last.year === year && last.month === month) last.posts.push(post);
    else groups.push({ year, month, posts: [post] });
  }
  return groups;
}

/** A past year is marked once, at the first month where that year begins. */
export function wallYearMarker(year: number, previousYear: number | null, nowYear: number): boolean {
  return year !== nowYear && year !== previousYear;
}

export function wallPostedAt(seconds: number, now = new Date(), locale = "ru-RU"): string {
  const date = new Date(seconds * 1000);
  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (date.getFullYear() !== now.getFullYear()) options.year = "numeric";
  const day = date.toLocaleDateString(locale, options);
  const time = date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}
