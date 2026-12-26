# Public empty states and not-found pages

**Goal:** Every public page that can be empty or missing tells the shopper what happened and gives a useful next step. No bare Next.js 404, no plain-text `Not Found`, no hero that says "Browse 0 offers".

**Why now:** After demo merchants were disabled, staging showed the default 404 for old store links, an almost blank home page, and one-line gray text elsewhere. Network ingest changes daily, so stores and coupons will appear and disappear on their own. Empty is a normal state, not an edge case.

**Scope:** Public routes under `src/app/(public)/[market]/`, the root not-found, and `/go/[id]`. Admin empty states are out of scope.

---

## 1. Current behavior (audit, 26 Dec 2026)

| Surface | Trigger | Today |
|---|---|---|
| Any unknown URL | no route | Default Next.js 404 (unbranded, no header/footer) |
| `/{market}/store/{slug}` | unknown slug | `notFound()` → default 404 |
| `/{market}/store/{slug}` | merchant `isActive = false` | Same 404 as unknown |
| `/{market}/store/{slug}` | merchant active, 0 live offers | Hero "0 active offers", stats 0/0/—, tabs, "No active offers right now." |
| Store tabs | Codes or Deals filter empty | Same "No active offers right now." (wrong — there *are* offers) |
| `/{market}/category/{slug}` | unknown slug | default 404 |
| `/{market}/category/{slug}` | 0 offers | "No deals in this category" |
| `/{market}/categories` | none live | "No categories with live deals yet." |
| `/{market}/stores` | none | "No stores found." |
| `/{market}/stores?q=` | search misses | Same "No stores found." — does not repeat the query or suggest anything |
| `/{market}/deals` | none | Hero "Browse 0 active offers…", body "No active offers yet." |
| `/{market}` home | no featured | Featured section hidden entirely |
| Home | no exclusive | "No exclusive codes right now. Browse all deals" |
| Home | no trending | "No trending offers at the moment. Check back soon." |
| Home | no banners / posts | Hidden |
| Home | whole catalog empty | Two empty cards on a blank page |
| `/{market}/trending` | none | "No trending offers yet." |
| `/{market}/blog` | none | "No posts yet." |
| `/{market}/blog/{slug}` | draft/unknown | default 404 |
| Invalid market (`/zz`) | inactive/unknown | default 404 |
| `/go/{id}` | offer missing / expired / disabled | plain-text `Not Found` 404 |
| Header Top Stores strip | none | Hidden |
| Footer Top stores | none | Heading with only "All stores" |

Two root problems:

1. **There is no `not-found.tsx` anywhere.** Every `notFound()` falls through to the framework default, outside the site layout.
2. **Home modules depend on `isFeatured` / `isExclusive` / `clickCount`.** Network offers are none of those on day one, so home looks empty even when Deals has real coupons.

---

## 2. Principles

1. **Say what happened, in shopper words.** "Lebara has no live codes right now", not "No active offers".
2. **Always give a next step.** Every empty or missing view has at least one link that leads somewhere with content.
3. **Prefer real content over an empty box.** Fall back to recent live offers or popular stores before showing an empty message.
4. **Correct status codes.** Truly missing → 404. Store we used to list → still useful page, `noindex`. Never 200 for a page with nothing on it *and* index it.
5. **One component, one tone.** A shared `EmptyState` so every empty view looks and reads the same.
6. **Don't lie.** No "Check back soon" unless we really refresh (we do — daily 06:00 UTC ingest — so we can say "we refresh deals daily").

---

## 3. Shared building blocks

### 3.1 `EmptyState` component — `src/components/public/EmptyState.tsx`

Props:

- `icon` (Material icon name)
- `title` (short, required)
- `description` (one sentence, optional)
- `actions`: up to 2 links `{ label, href, variant: "primary" | "secondary" }`
- `size`: `"page"` (centered, roomy) | `"section"` (fits inside a card)
- `children`: optional slot for a suggestion list

Replaces every inline `<p className="text-on-surface-variant">No …</p>` on public pages.

### 3.2 Suggestion helpers — `src/lib/catalog/fallbacks.ts`

Small, tested functions so pages don't each invent their own fallback queries:

- `listFallbackStores({ market, excludeSlug?, limit })` — popular active merchants with ≥1 live offer.
- `listFallbackOffers({ market, limit })` — recent live offers (same filter as `listRecentOffers`).
- `findSimilarStores({ market, q, limit })` — for search misses: prefix/contains match, then fallback to popular.

All reuse the existing active-offer window (`status = active`, start/end window, `merchant.isActive`).

### 3.3 Copy table — `src/lib/ui/empty-copy.ts`

All empty/not-found strings in one place (title, description, CTA labels) so tone stays consistent and they are easy to change once Stitch copy lands.

---

## 4. Fixes by surface

### 4.1 Global not-found (P0)

**Add `src/app/(public)/[market]/not-found.tsx`** — renders inside the market layout (header, top stores, footer stay).

- Title: "We couldn't find that page"
- Description: "The link may be old, or the page has moved."
- Header search is already there; add an inline store search box.
- Actions: **Browse stores**, **See today's deals**
- Suggestion row: up to 6 popular stores (`listFallbackStores`).

**Add `src/app/not-found.tsx`** (root, for paths outside a market) — same message, links to `/us`. Keep it light: no DB queries so it can't fail.

Also covers: invalid market segment, unknown category slug, unknown blog slug.

### 4.2 Store page — unknown vs. no longer listed (P0)

Split the single `notFound()` into two cases in `getStorePageData`:

| Case | Response | UI |
|---|---|---|
| Slug never existed | 404 → market not-found (4.1) with "Did you mean…" from `findSimilarStores(slug)` | |
| Merchant exists but `isActive = false` (e.g. Nike after demo cleanup, or a network programme we left) | **200 + `robots: noindex`** | "We're not featuring {Store} right now" · "We don't have working codes for {Store} at the moment." · Actions: **Similar stores**, **All deals** · suggestion grid of 6 stores |

Rationale: old Nike/Adidas links exist in caches, sitemaps, and shoppers' history. A branded page with alternatives is more useful than a dead end. `noindex` keeps it out of search.

Sitemap (`src/app/sitemap.ts`) must already exclude inactive merchants — add a test to lock that.

### 4.3 Store page — active store with 0 live offers (P0)

Today the page shows "0 active offers", stats "0 / 0 / —", and an empty tab list. That reads like a broken page.

- **Hide** the stats row and the All/Codes/Deals tabs when there are 0 offers.
- Hero line: "No live codes right now" instead of "0 active offers".
- Body `EmptyState` (section):
  - Title: "No working {Store} codes right now"
  - Description: "Codes expire often. We check {Store} every day and add new ones as soon as they're live."
  - Actions: **Visit {Store}** (outbound site link — not tracked, it's the merchant home), **Browse other stores**
- Below: "Shoppers also check" — 3–6 fallback stores.
- `robots: noindex` while empty (thin-content page). Indexable again once it has ≥1 offer.
- Optional (P2): "Recently expired" collapsed list (last 3 expired offers, greyed, no CTA) so shoppers see the store is real. Needs a small query; skip if it complicates TDD.

### 4.4 Store page — filter tab empty (P1)

When offers exist but the chosen tab has none:

- Message: "No {codes|deals} for {Store} right now." + inline button **Show all {n} offers** (switches tab back to All).
- Disable or hide a tab with 0 items and show counts on tabs: `All (4) · Codes (2) · Deals (2)`. Then this state can't happen by clicking; it's only reachable by default ordering.

### 4.5 Home page (P0)

Home is the most-seen page and currently depends on editorial flags network offers never set.

Module fallbacks:

| Module | Primary source | Fallback when empty | If fallback is also empty |
|---|---|---|---|
| Top Verified (featured) | `isFeatured` | **Latest live offers** (`listFallbackOffers`, 3) with heading "Latest coupons" | hide section |
| Exclusive Partner Codes | `isExclusive` | hide the card (don't advertise exclusives we don't have) and let Trending take full width | — |
| Trending | `clickCount` desc | Recent offers, heading stays "Trending" only if clickCount>0 exists; otherwise "New today" | section `EmptyState` |
| Banners / blog | — | hidden (unchanged) | — |

**Whole-catalog empty (no live offers in this market):** replace the module grid with a single page-size `EmptyState`:

- Title: "No live deals in {Market} right now"
- Description: "We refresh coupons every day. New {Market} stores are being added."
- Actions: **Browse stores**, **Browse categories**
- Shoppers stay in their market — no links to other regions (decision 4).

This is the exact state staging US could hit if the three US network stores have no live codes on a given day.

### 4.6 Deals page (P0)

- Hero must not say "Browse 0 active offers". When 0: "Fresh deals are on the way" + "We refresh coupons daily."
- Body: page `EmptyState` (same copy as 4.5) with **Browse stores** and **Browse categories**.
- When only a handful (<4), no change — just show them.

### 4.7 Stores directory and search (P1)

- **No stores in market:** same copy as 4.5, in-market links only.
- **Search miss (`?q=`):**
  - Title: "No stores match "{q}""
  - Description: "Check the spelling, or try one of these."
  - `findSimilarStores` results, then popular stores.
  - Action: **Clear search** (link to `/stores`).
- Fix copy "Browse merchants with active US offers." to use the actual market name.

### 4.8 Categories (P1)

- **Categories index empty:** "Categories are coming soon" + **See all deals**.
- **Category with 0 offers:** keep 200 but `noindex`; `EmptyState` "No {Category} deals right now" + **Browse other categories** + 3 fallback offers.
- Consider hiding 0-offer categories from the index and footer (`listPublicCategories` probably already filters — verify with a test).

### 4.9 Trending page (P1)

- If no offers have clicks yet, show recent offers under "New this week" rather than an empty page; keep heading honest.
- Truly empty → `EmptyState` + **See all deals**.

### 4.10 Blog (P2)

- Index empty: "Savings guides are coming soon" + **Browse stores**.
- Search/category filter miss: "No guides match "{q}"" + **Clear filters**.
- Unknown post slug → market not-found (4.1).

### 4.11 `/go/{id}` dead offer (P0)

Today: plain-text `Not Found`. This is the worst one — the shopper clicked a button on our site (or an old share link) and lands on a blank white page.

New behavior (no open redirect risk — destinations are internal paths only):

| Case | Response |
|---|---|
| Offer exists, merchant active, offer expired/disabled | **302 → `/{market}/store/{slug}?expired=1`** |
| Offer exists, merchant inactive | 302 → `/{market}/store/{slug}` (lands on 4.2 "not featuring" page) |
| Offer id unknown | 302 → `/{market}/deals?expired=1` (default market) |

No click is recorded in these cases. `Cache-Control: no-store` stays.

Store page reads `?expired=1` and shows a dismissible notice at the top: "That code has expired. Here are {Store}'s current offers." Deals page shows "That deal is no longer available. Here's what's live now."

This changes the Plan 1 money-path contract ("404 for disabled offer"); approved in §6.

### 4.12 Chrome around empty pages (P2)

- Footer "Top stores" with no stores: hide the heading, keep **All stores** link under Categories or company links.
- Header Top Stores strip: keep hidden (fine).

---

## 5. SEO and status codes

| Page state | Status | robots |
|---|---|---|
| Unknown URL / slug | 404 | — |
| Inactive merchant page | 200 | `noindex, follow` |
| Active store, 0 offers | 200 | `noindex, follow` |
| Category, 0 offers | 200 | `noindex, follow` |
| Search results page | 200 | `noindex, follow` (already true? verify) |
| Deals/Home empty | 200 | index (these are hub pages) |

`generateMetadata` on store/category returns `robots` based on offer count. Sitemap excludes inactive merchants and 0-offer stores/categories.

---

## 6. Decisions (agreed 26 Dec 2026)

1. **Inactive store:** branded 200 + `noindex` "not featuring" page with similar stores.
2. **`/go` dead offer:** 302 to the store page (or Deals) with an expired notice. Update Plan 1 `/go` tests accordingly.
3. **Home fallback:** fill "Top Verified" with latest live offers under "Latest coupons".
4. **Other markets:** **no** cross-region suggestions. Empty pages link only within the shopper's market.

---

## 7. Build order (TDD)

Each step: failing test first (Vitest unit/integration; Playwright for page states), then implementation.

| Step | Work | Tests | Priority |
|---|---|---|---|
| 1 | `EmptyState` component + `empty-copy.ts` | RTL render: title/description/actions | P0 |
| 2 | `fallbacks.ts` (`listFallbackStores`, `listFallbackOffers`, `findSimilarStores`) | Integration against test DB: active window, inactive merchants excluded, market isolation | P0 |
| 3 | Root + market `not-found.tsx` | E2E: `/us/store/does-not-exist` → 404 status, header present, "Browse stores" link | P0 |
| 4 | Store page: inactive vs unknown split; 0-offer state; noindex | Integration on `getStorePageData` return shape; E2E inactive store shows alternatives, noindex meta | P0 |
| 5 | `/go` redirects for dead offers | Update `/go` integration tests: expired → 302 internal, no click row, unknown → deals | P0 |
| 6 | Home module fallbacks + whole-catalog empty | Unit on module-selection helper; E2E with only non-featured offers seeded | P0 |
| 7 | Deals hero/body empty copy | E2E empty market | P0 |
| 8 | Store tab counts + filter-empty | RTL on `StoreOfferBoard` | P1 |
| 9 | Stores search miss + market copy | E2E `?q=zzz` | P1 |
| 10 | Categories, trending, blog empty states | E2E / RTL | P1–P2 |
| 11 | Sitemap + robots rules | Unit on sitemap builder, metadata | P1 |
| 12 | Footer empty polish | RTL | P2 |

Coverage gate stays ≥80% on `src/lib/**`; new helpers live in `src/lib/catalog/fallbacks.ts` and `src/lib/ui/empty-copy.ts`.

## 8. Verification on staging

After deploy, walk these URLs and screenshot each:

- `/us/store/nike` (inactive) · `/us/store/does-not-exist` · `/zz` · `/random-path`
- An active store with 0 live offers (temporarily disable its offers on staging, or pick one after expiry)
- `/us/store/eye-oo` → Codes tab and Deals tab
- `/us` with demo disabled (featured fallback visible)
- `/us/stores?q=zzz` · `/us/categories` · a 0-offer category · `/us/trending` · `/us/blog?q=zzz`
- `/go/<expired offer id>` and `/go/00000000-0000-0000-0000-000000000000`

Pass = every one has header/footer, a plain-language message, at least one link with content behind it, and the status/robots from §5.

## 9. Out of scope

- Visual redesign beyond the shared `EmptyState` (Stitch owns that).
- "Notify me when {Store} has codes" email capture (no shopper accounts in this phase).
- Admin empty states.
