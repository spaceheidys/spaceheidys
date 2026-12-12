export const CARD_SLOTS = ["left", "top", "right"] as const;
export type CardSlot = typeof CARD_SLOTS[number];
export interface SpreadCard { front: string; back: string; turned: boolean }
export type CardSpread = Partial<Record<CardSlot, SpreadCard>>;
export const isCardDrag = (x: number, y: number) => Math.hypot(x, y) >= 8;
export const spreadFull = (spread: CardSpread) => CARD_SLOTS.every(slot => Boolean(spread[slot]));
export const spreadComplete = (spread: CardSpread) => CARD_SLOTS.every(slot => spread[slot]?.turned === true);
export function placeSpreadCard(spread: CardSpread, slot: CardSlot, card: SpreadCard): CardSpread {
  return spread[slot] ? spread : { ...spread, [slot]: { ...card, turned: false } };
}
export function turnSpreadCard(spread: CardSpread, slot: CardSlot): CardSpread {
  const card = spread[slot];
  return !spreadFull(spread) || !card || card.turned ? spread : { ...spread, [slot]: { ...card, turned: true } };
}

/** Which stage line the table shows: 1, 2 or 3 cards placed; 0 means the ordinary line. */
export const spreadStageFor = (placedCount: number, spreadEnabled: boolean) =>
  spreadEnabled && placedCount >= 1 && placedCount <= 3 ? placedCount : 0;

const STAGE_DEFAULTS: Record<number, [string, string]> = {
  1: ["cards_wisdom_one", "Lay three upon the table"],
  2: ["cards_wisdom_two", "In stillness, the path reveals itself"],
  3: ["cards_wisdom_three", "Three have spoken. The path opens to the right"],
};

export const spreadStageTextFor = (stage: number, get: (key: string) => string) => {
  const entry = STAGE_DEFAULTS[stage];
  return entry ? get(entry[0]) || entry[1] : "";
};

// stage lines: 1, 2 and 3 cards
