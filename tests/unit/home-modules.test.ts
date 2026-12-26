import { describe, expect, it } from "vitest";
import { pickHomeModules } from "@/lib/ui/home-modules";
import { slugToSearchQuery } from "@/lib/ui/empty-copy";

const offer = (id: string, clickCount = 0) => ({ id, clickCount });

describe("pickHomeModules", () => {
  it("uses featured offers when present", () => {
    const m = pickHomeModules({
      featured: [offer("f1")],
      recent: [offer("r1")],
      exclusive: [offer("e1")],
      trending: [offer("t1", 5)],
    });
    expect(m.top).toEqual({ heading: "Featured coupons", offers: [offer("f1")] });
    expect(m.showExclusive).toBe(true);
    expect(m.trending).toEqual({ heading: "Trending offers", offers: [offer("t1", 5)] });
    expect(m.catalogEmpty).toBe(false);
  });

  it("falls back to latest coupons when nothing is featured", () => {
    const m = pickHomeModules({ featured: [], recent: [offer("r1")], exclusive: [], trending: [offer("t1", 2)] });
    expect(m.top).toEqual({ heading: "Latest coupons", offers: [offer("r1")] });
    expect(m.showExclusive).toBe(false);
  });

  it("shows 'New today' instead of trending when nothing has clicks", () => {
    const m = pickHomeModules({ featured: [], recent: [offer("r1")], exclusive: [], trending: [offer("t1", 0)] });
    expect(m.trending).toEqual({ heading: "New today", offers: [offer("r1")] });
  });

  it("flags an empty catalog", () => {
    const m = pickHomeModules({ featured: [], recent: [], exclusive: [], trending: [] });
    expect(m.top).toBeNull();
    expect(m.trending).toBeNull();
    expect(m.catalogEmpty).toBe(true);
  });
});

describe("slugToSearchQuery", () => {
  it("turns a url slug into words", () => {
    expect(slugToSearchQuery("nike-shoes_2")).toBe("nike shoes 2");
    expect(slugToSearchQuery("%20")).toBe("");
  });
});
