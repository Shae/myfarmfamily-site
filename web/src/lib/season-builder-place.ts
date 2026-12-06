/** Where-it-grows codes and allowed start methods. Pure. */

import { METHOD_BOUGHT, METHOD_DIRECT, METHOD_START_INDOORS } from "./season-dates";

export const PLACE_OUTSIDE = "outside";
export const PLACE_GREENHOUSE = "greenhouse";
export const PLACE_GROW_ROOM = "grow_room";

export function normalizePlace(place: string | null | undefined): string {
  if (place === PLACE_GREENHOUSE || place === PLACE_GROW_ROOM) return place;
  return PLACE_OUTSIDE;
}

export function methods(growRoom: boolean): string[] {
  return methodsFor(growRoom ? PLACE_GROW_ROOM : PLACE_OUTSIDE, true);
}

export function methodsFor(place: string | null | undefined, indoorStartOffered: boolean): string[] {
  const p = normalizePlace(place);
  if (p === PLACE_GROW_ROOM) return [METHOD_DIRECT, METHOD_BOUGHT];
  if (p === PLACE_GREENHOUSE && !indoorStartOffered) return [METHOD_DIRECT, METHOD_BOUGHT];
  return [METHOD_DIRECT, METHOD_START_INDOORS, METHOD_BOUGHT];
}
