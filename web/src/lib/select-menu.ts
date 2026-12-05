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

/** The menu is at least the field wide, and wide enough for the longest option on one line. */
export function selectMenuSize(input: {
  fieldLeft: number;
  fieldWidth: number;
  optionWidths: number[];
  viewportWidth: number;
}): { left: number; width: number } {
  const longest = input.optionWidths.reduce((max, width) => Math.max(max, width), 0);
  const content = Math.max(input.fieldWidth, longest);
  const margin = 8;
  const width = Math.min(content, Math.max(input.fieldWidth, input.viewportWidth - margin * 2));
  let left = input.fieldLeft;
  if (left + width > input.viewportWidth - margin) left = Math.max(margin, input.viewportWidth - margin - width);
  return { left, width };
}
