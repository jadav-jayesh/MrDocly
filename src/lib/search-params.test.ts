import { describe, expect, it } from "vitest";
import { nextSearchQuery } from "./search-params";

describe("nextSearchQuery", () => {
  it("sets the search param", () => {
    expect(nextSearchQuery("", "q", "asha")).toBe("q=asha");
  });

  it("keeps every other param, so a tab or filter survives typing", () => {
    const next = nextSearchQuery("role=admin&filter=pending", "q", "asha");
    const params = new URLSearchParams(next);
    expect(params.get("role")).toBe("admin");
    expect(params.get("filter")).toBe("pending");
    expect(params.get("q")).toBe("asha");
  });

  it("drops the param entirely when the box is cleared", () => {
    expect(nextSearchQuery("role=admin&q=asha", "q", "")).toBe("role=admin");
  });

  it("resets pagination — page 3 of the old result set addresses nothing", () => {
    expect(nextSearchQuery("q=as&page=3", "q", "asha")).toBe("q=asha");
  });

  it("resets pagination when clearing too", () => {
    expect(nextSearchQuery("q=asha&page=2", "q", "")).toBe("");
  });

  it("replaces rather than appends an existing value", () => {
    expect(nextSearchQuery("q=old", "q", "new")).toBe("q=new");
  });

  it("encodes values that would otherwise break the query string", () => {
    const next = nextSearchQuery("", "q", "a&b=c d");
    expect(new URLSearchParams(next).get("q")).toBe("a&b=c d");
  });
});
