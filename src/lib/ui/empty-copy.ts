/** "nike-shoes_2" → "nike shoes 2", for "search instead" links on missing pages. */
export function slugToSearchQuery(slug: string): string {
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    // keep raw slug
  }
  return decoded
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}
