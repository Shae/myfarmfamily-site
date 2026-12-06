import { FarmIcon } from "@/components/FarmIcon";

/** Drawer ids to the app drawable converted in FarmIcon. */
const ICONS: Record<string, string> = {
  dashboard: "home",
  animals: "dog",
  plants: "seedling",
  contacts: "contacts",
  calendar: "calendar",
  harvest: "basket",
  "log-many": "logmany",
  supplies: "sack",
  money: "payments",
  messages: "messages",
  gallery: "gallery",
  transfers: "transfers",
  feedback: "report",
  access: "access",
  store: "gift",
  account: "person",
  settings: "settings",
  stork: "stork",
  about: "about",
  misc: "misc",
};

export function NavIcon({ id }: { id: string }) {
  return <FarmIcon name={ICONS[id] ?? "more"} size={22} className="shrink-0" />;
}
