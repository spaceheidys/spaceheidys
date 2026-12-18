import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import NewAchievementStars from "./NewAchievementStars";
import { unlockAchievement } from "@/lib/achievements";
import { SITE_MAP_TOGGLE } from "@/lib/siteMap";

afterEach(() => { cleanup(); localStorage.clear(); });

describe("new achievement stars", () => {
  it("opens the MAP when a star is clicked", () => {
    unlockAchievement("lvlup", true, () => "");
    const onToggle = vi.fn();
    window.addEventListener(SITE_MAP_TOGGLE, onToggle);
    render(<NewAchievementStars />);
    fireEvent.click(screen.getByRole("button", { name: /1 new achievements/i }));
    window.removeEventListener(SITE_MAP_TOGGLE, onToggle);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("does not trigger the logo click behind the stars", () => {
    unlockAchievement("lvlup", true, () => "");
    const onLogo = vi.fn();
    render(<span onClick={onLogo}>ビコ・ク<NewAchievementStars /></span>);
    fireEvent.click(screen.getByRole("button", { name: /1 new achievements/i }));
    expect(onLogo).not.toHaveBeenCalled();
  });
});
