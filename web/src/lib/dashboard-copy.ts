/** Word for word from strings_dashboard.xml and strings_dashboard_info.xml at 093decf5. */
export const COPY = {
  today: "Today's progress",
  todayLogs: "Today's Logs",
  fact: "Random fact of the day",
  alerts: "Alerts",
  zoo: "My Zoo",
  zooFamily: "My Family Zoo",
  stalls: "Stalls",
  garden: "My Garden",
  locations: "Places and Access",
  money: "Money This Month",
  supplies: "Supplies",
  account: "Account",
  dialCare: "Care",
  dialMeds: "Meds",
  dialEvents: "Events",
  dialGarden: "Garden",
  logsEmpty: "Nothing logged yet today.",
  alertsEmpty: "All quiet.",
  stallsEmpty: "No stalls in use.",
  gardenEmpty: "No plantings yet.",
  locationsEmpty: "No Places yet.",
  moneyEmpty: "No costs or sales this month.",
  suppliesEmpty: "No supplies yet. Add them from Supplies.",
  suppliesLoading: "Loading supplies…",
  spent: "Spent",
  sales: "Sales",
  net: "Net",
  getMore: "Get more",
  store: "Store",
  wallet: "Wallet:\u00A0",
  tokensUnknown: "Tokens",
  available: "Available keys",
  areas: "Areas",
  addAnimal: "Add animal",
  info: {
    today:
      "Today's progress. Farm is pet care, meds, and events. Garden is watering, feeding, windows, and frost for your plantings. Tap a dial to see what's left.\n\nMine only, at the top right of the card: when checked, care and meds show only items assigned to you (or to your kid profile). Calendar events are never filtered. Kid profiles start with it checked. The choice is remembered per person on this device.",
    todayLogs:
      "Everything logged or checked off today, across all your animals, newest first. Tap a row to open that log. A log for many animals shows as one row.",
    fact: "A random animal fact, picked for the kinds of animals you keep. Tap the card to read more or get a new one.",
    alerts: "Things that need your attention, like overdue care or expiring access. Tap a row to open it.",
    stalls:
      "Your animals grouped by type. Each square is a type with its count. Faded squares with a + are open stalls you can fill. Outlined squares are animals in your care that belong to someone else; a small badge in the corner shows your role.",
    garden:
      "Your plant types that are in the ground, with how many plants of each. The bar is plant types used of the ones you have. Tap a square to open that type, the bar to open Plants, + to add a type, or the calendar to open the garden calendar. Hide or reorder it like other cards. It stays hidden while Garden is locked.",
    locations:
      "Your Places (home, farm or other property). Each row is a Place; tap one to open it. Access icons under the name show who can help there. Other places are shared with you.\n\nUnder them, each Place with Areas (barn, coop, pasture) shows how many Areas it has and how many animals are in them; tap a line, or Areas, to open them.\n\nAvailable at the bottom is open keys on your account.",
    money: "What you spent and sold this month, from Costs and sales. Net is sales minus spending. Tap to open Costs and sales.",
    supplies:
      "How many supplies are running low and how many items are on your shopping list, across the Places you can see supplies for. Tap Low supply to open Supplies, or Shopping list to open it.",
    account: "Your plan and how much storage you're using. The wallet line is your token balance. Tap storage for details, or Store to open the shop.",
  },
} as const;

export function suppliesLow(count: number): string {
  return count === 1 ? "Low supply: 1 item" : `Low supply: ${count} items`;
}

export function suppliesShopping(count: number): string {
  return count === 1 ? "Shopping list: 1 item" : `Shopping list: ${count} items`;
}

export function storageLine(used: string, capacity: string): string {
  return `Storage ${used} of ${capacity}`;
}
