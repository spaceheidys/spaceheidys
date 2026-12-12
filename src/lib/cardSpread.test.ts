import { describe, it, expect } from "vitest";
import { isCardDrag, placeSpreadCard, turnSpreadCard, spreadFull, spreadComplete, spreadStageFor, spreadStageTextFor, type CardSpread } from "./cardSpread";
const card = { front: "chosen-image", back: "back", turned: false };
function filled() {
  let spread: CardSpread = {};
  for (const slot of ["left", "top", "right"] as const) spread = placeSpreadCard(spread, slot, card);
  return spread;
}
describe("three-card spread", () => {
  it("keeps clicks and small pointer movements as ordinary card flips", () => {
    expect(isCardDrag(0, 0)).toBe(false);
    expect(isCardDrag(3, 4)).toBe(false);
    expect(isCardDrag(8, 0)).toBe(true);
  });
  it("hides the deck only when all three places are filled", () => {
    expect(spreadFull(placeSpreadCard({}, "left", card))).toBe(false);
    expect(spreadFull(filled())).toBe(true);
  });
  it("keeps the chosen image and does not replace occupied places", () => {
    const spread = placeSpreadCard({}, "top", card);
    expect(spread.top?.front).toBe("chosen-image");
    expect(placeSpreadCard(spread, "top", { ...card, front: "other" })).toBe(spread);
  });
  it("waits for all three cards to turn before returning the deck", () => {
    let spread = turnSpreadCard(filled(), "left");
    spread = turnSpreadCard(spread, "right");
    expect(spreadComplete(spread)).toBe(false);
    expect(spreadComplete(turnSpreadCard(spread, "top"))).toBe(true);
  });
  it("does not turn pinned cards while the deck is still being dealt", () => {
    const spread = placeSpreadCard({}, "left", card);
    expect(turnSpreadCard(spread, "left")).toBe(spread);
  });
  it("shows a stage line for one, two and three placed cards only", () => {
    expect(spreadStageFor(0, true)).toBe(0);
    expect(spreadStageFor(1, true)).toBe(1);
    expect(spreadStageFor(2, true)).toBe(2);
    expect(spreadStageFor(3, true)).toBe(3);
    expect(spreadStageFor(3, false)).toBe(0);
  });
  it("uses the saved line for each stage and the 3/3 fallback when it is empty", () => {
    const saved = (key: string) => (key === "cards_wisdom_three" ? "SAVED THREE" : "");
    expect(spreadStageTextFor(1, saved)).toBe("Lay three upon the table");
    expect(spreadStageTextFor(2, saved)).toBe("In stillness, the path reveals itself");
    expect(spreadStageTextFor(3, saved)).toBe("SAVED THREE");
    expect(spreadStageTextFor(3, () => "")).toBe("Three have spoken. The path opens to the right");
    expect(spreadStageTextFor(0, saved)).toBe("");
  });
});
