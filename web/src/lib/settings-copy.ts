/**
 * Settings strings from the app at 415d6522.
 * strings.xml, strings_settings.xml, strings_garden.xml, strings_bulk.xml.
 */

export const SETTINGS_BLOCKED_EMPTY = "You have not blocked anyone.";
export const TRASH_GRACE_LABEL = "Pending removal grace (days)";
export const TRASH_GRACE_HELP =
  "Removed pets stay recoverable this many days. Default 7. Changing this does not move pets already in pending removal.";
export const SETTINGS_REMINDERS_HELP = "Timed events ping at that time. All-day events ping at 8:00 in the morning.";
export const SETTINGS_USE_LOCATION_HELP =
  "Optional. When on, garden screens pick the nearest of your Locations (about 2 km) and can fill frost dates from your zip. Never required. Coordinates are not stored.";
export const SETTINGS_TEXT_SIZE_HELP = "One step is about one point larger. This applies to every word in the app.";
export const SETTINGS_ALERTS_HELP = "Choose which dashboard alerts you want, and how soon they appear.";
export const SETTINGS_LOG_MANY_CONFIRM_HELP = "After a group log, show a summary of what was saved.";

/** pet_v2_people_title / pet_v2_cared_for, pet_v2_add_person, pet_v2_give_access. */
export const PET_PEOPLE_TITLE = "Who has access";
export const PET_PEOPLE_ADD = "Add person";
export const PET_PEOPLE_GIVE = "Give access";

/** access_history, access_history_empty, access_history_label. */
export const ACCESS_HISTORY = "History";
export const ACCESS_HISTORY_EMPTY = "No used keys yet.";
export const ACCESS_HISTORY_LABEL = "Show records from the last…";

/** breeding_delete, breeding_delete_confirm. */
export const BREEDING_DELETE = "Delete this record";
export const BREEDING_DELETE_CONFIRM = "Delete this breeding record?";

/** sup_shop_remove, sup_shop_remove_q. %1$s is the item name. */
export const SHOP_REMOVE = "Remove";
export function shopRemoveQuestion(name: string): string {
  return `Take ${name} off the list?`;
}

/** event_type_add, event_type_add_title, event_location_placeholder, past_events. */
export const EVENT_TYPE_ADD = "+ Add new type";
export const EVENT_TYPE_ADD_TITLE = "New type";
export const EVENT_LOCATION_PLACEHOLDER = "Add address";
export const PAST_EVENTS = "Past events";

/** money_paid_amount is the amount field; money_refund_reason is Reason. money_refund_line labels the scope dropdown. */
export const MONEY_REFUND_REASON = "Reason";
export const MONEY_PAID_AMOUNT = "Amount paid";
export const MONEY_MARK_UNPAID = "Mark unpaid";
