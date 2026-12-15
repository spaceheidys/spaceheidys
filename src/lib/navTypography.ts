export const NAV_FONT_SIZE_KEY = "nav_buttons_font_size";
export const NAV_FONT_MIN = 10;
export const NAV_FONT_MAX = 24;

export function navFontSize(value: string | number) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0
    ? Math.max(NAV_FONT_MIN, Math.min(NAV_FONT_MAX, Math.round(number)))
    : NAV_FONT_MIN;
}