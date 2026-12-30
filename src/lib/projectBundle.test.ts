import { describe, expect, it } from "vitest";
import { bundleProject, findProjectEntry, type ProjectFiles } from "./projectBundle";

const bytes = (files: Record<string, string>): ProjectFiles =>
  Object.fromEntries(Object.entries(files).map(([path, text]) => [path, new TextEncoder().encode(text)]));

describe("project uploads", () => {
  it("opens the index page nearest to the top of a ZIP", () => {
    expect(findProjectEntry(bytes({ "app/old/index.html": "", "app/index.html": "", "app/other.html": "" }))).toBe("app/index.html");
    expect(findProjectEntry(bytes({ "readme.md": "" }))).toBeNull();
  });

  it("packs scripts, styles and images so the page needs no other files", () => {
    const { html, missing } = bundleProject(bytes({
      "app/index.html": `<head><link rel="stylesheet" href="css/a.css"><script src="/js/a.js"></script></head><img src="img/b.png">`,
      "app/css/a.css": `body{background:url(../img/b.png)}`,
      "app/js/a.js": `const s="</script>";const cost="$&";new Worker("/js/w.js")`,
      "app/js/w.js": "postMessage(1)",
      "app/img/b.png": "png",
    }), "app/index.html");
    expect(missing).toEqual([]);
    expect(html).not.toMatch(/a\.css|a\.js|w\.js|b\.png/);
    expect(html).toContain(`url("data:image/png;base64,`);
    expect(html).toContain(`const s="<\\/script>";const cost="$&"`);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });

  it("reports linked files that are not in the upload", () => {
    expect(bundleProject(bytes({ "index.html": `<script src="gone.js"></script><script src="https://cdn.test/x.js"></script>` }), "index.html").missing)
      .toEqual(["gone.js"]);
  });
});
