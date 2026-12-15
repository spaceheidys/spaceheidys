export const NAV_FONT_SIZE_KEY = "nav_buttons_font_size";
export const NAV_JP_FONT_SIZE_KEY = "nav_buttons_jp_font_size";
export const NAV_FONT_MIN = 10;
export const NAV_FONT_MAX = 24;

export function navFontSize(value: string | number) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0
    ? Math.max(NAV_FONT_MIN, Math.min(NAV_FONT_MAX, Math.round(number)))
    : NAV_FONT_MIN;
}

// Rooms keep their previous look until a separate Japanese size is saved.
export function navJapaneseFontSize(value: string | number, nameSize: number) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return navFontSize(nameSize + 2);
  return navFontSize(number);
}
