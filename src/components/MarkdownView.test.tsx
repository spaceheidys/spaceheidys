import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import MarkdownView from "./MarkdownView";

describe("MarkdownView", () => {
  it("never turns a crafted link into a running attribute", () => {
    const { container } = render(<MarkdownView source={'[x](https://a.test/"onmouseover="alert(1)) <img src=x onerror=alert(1)>'} />);
    expect(container.querySelector("[onmouseover], img")).toBeNull();
    expect(container.querySelector("a")?.getAttribute("href")).toContain("https://a.test/");
  });
  it("keeps the usual formatting", () => {
    const { container } = render(<MarkdownView source={"# Title\n- **bold** and *soft* `code` [site](https://a.test/)"} />);
    expect(container.querySelector("li")?.textContent).toBe("bold and soft code site");
    for (const tag of ["strong", "em", "code", "a"]) expect(container.querySelector(tag)).not.toBeNull();
  });
});
