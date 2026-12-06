/** Where a SelectField menu sits so it can leave a scrolling popup. */

const ITEM = 40;
const GAP = 4;
const CHROME = 8;
const MAX = 320;
const FLOOR = 80;

export function placeSelectMenu(input: {
  fieldTop: number;
  fieldBottom: number;
  viewportHeight: number;
  itemCount: number;
}): { top: number; maxHeight: number; placement: "below" | "above" } {
  const wanted = Math.min(MAX, Math.max(1, input.itemCount) * ITEM + CHROME);
  const below = input.viewportHeight - input.fieldBottom - GAP - 8;
  const above = input.fieldTop - GAP - 8;
  const placement = below >= wanted || below >= above ? "below" : "above";
  const room = Math.max(FLOOR, placement === "below" ? below : above);
  const maxHeight = Math.min(wanted, room);
  const top = placement === "below"
    ? input.fieldBottom + GAP
    : Math.max(8, input.fieldTop - GAP - maxHeight);
  return { top, maxHeight, placement };
}

/** 16px of viewport margin on each side. Past this cap, the option ellipsizes. */
export const SELECT_MENU_MARGIN = 16;

/**
 * Menu width is the longest option, at least the anchor, and never wider than
 * the viewport minus 16px on each side. The left edge shifts so the menu stays inside.
 */
export function selectMenuSize(input: {
  fieldLeft: number;
  fieldWidth: number;
  optionWidths: number[];
  viewportWidth: number;
}): { left: number; width: number; capped: boolean } {
  const longest = input.optionWidths.reduce((max, width) => Math.max(max, width), 0);
  const wanted = Math.max(input.fieldWidth, longest);
  const cap = Math.max(0, input.viewportWidth - SELECT_MENU_MARGIN * 2);
  const width = Math.min(wanted, cap);
  const limit = input.viewportWidth - SELECT_MENU_MARGIN;
  let left = input.fieldLeft;
  if (left + width > limit) left = Math.max(SELECT_MENU_MARGIN, limit - width);
  if (left < SELECT_MENU_MARGIN) left = SELECT_MENU_MARGIN;
  return { left, width, capped: wanted > width };
}
