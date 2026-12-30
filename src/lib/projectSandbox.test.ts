import { describe, expect, it } from "vitest";
import { PROJECT_SANDBOX, PROJECT_SAVE_LIMIT, PROJECT_SAVE_MESSAGE, buildProjectDocument, readSaveMessage } from "./projectSandbox";

describe("project isolation", () => {
  it("never gives a project access to the site itself", () => {
    expect(PROJECT_SANDBOX).not.toMatch(/allow-same-origin|allow-top-navigation/);
  });

  it("starts the project with its saved data before its own code", () => {
    const page = buildProjectDocument("<!doctype html><head><script>own()</script></head>", { note: "</script><b>" });
    expect(page.indexOf("localStorage")).toBeLessThan(page.indexOf("own()"));
    expect(page).not.toContain("</script><b>");
  });

  it("accepts only plain text saves within the limit", () => {
    expect(readSaveMessage({ type: PROJECT_SAVE_MESSAGE, data: { a: "1" } })).toEqual({ a: "1" });
    expect(readSaveMessage({ type: PROJECT_SAVE_MESSAGE, data: { a: 1 } })).toBeNull();
    expect(readSaveMessage({ type: PROJECT_SAVE_MESSAGE, data: { a: "x".repeat(PROJECT_SAVE_LIMIT) } })).toBeNull();
    expect(readSaveMessage({ type: "other", data: { a: "1" } })).toBeNull();
  });
});
