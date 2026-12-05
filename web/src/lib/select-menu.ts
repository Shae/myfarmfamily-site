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
