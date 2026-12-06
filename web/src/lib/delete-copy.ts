/**
 * Delete-confirm wording copied from the app at 415d6522.
 * strings.xml, strings_areas.xml, strings_money.xml, strings_supplies.xml.
 */

/** locations_delete + locations_delete_confirm. %1$s is the Place name. */
export function placeDeleteCopy(name: string): { title: string; message: string } {
  return {
    title: "Delete",
    message: `Delete ${name}? Pets there will be unassigned.`,
  };
}

/**
 * areas_delete_title, and areas_delete_body or areas_delete_body_subs.
 * AreaUi uses the subs body when the area has children.
 */
export function areaDeleteCopy(name: string, hasSubAreas: boolean): { title: string; message: string } {
  return {
    title: "Delete this Area?",
    message: hasSubAreas
      ? `Animals in ${name} go back to just the Place. Its sub-areas move up one level. Logs stay.`
      : `Animals in ${name} go back to just the Place. Their logs stay.`,
  };
}

/** property_map_delete_title, property_map_this_shape, property_map_delete_message. */
export function propertyMapDeleteCopy(name: string): { title: string; message: string } {
  const label = name.trim() ? name.trim() : "this shape";
  return {
    title: `Delete ${label}?`,
    message: "This removes the drawing from the map. The Area stays.",
  };
}

/** money_refund_whole / money_refund_line / money_field_item / money_refund_delete. */
export const REFUND_WHOLE = "Whole sale";
export const REFUND_ONE_ITEM = "One item";
export const REFUND_ITEM = "Item";
export const REFUND_REMOVE = "Remove refund";

/** supplies_remove. The confirm under it stays supplies_remove_title / supplies_remove_body. */
export const SUPPLIES_REMOVE = "Remove";
