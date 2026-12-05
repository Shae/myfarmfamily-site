/** Drawer from app/src/main/res/menu/drawer_menu.xml at 093decf5, same order and titles. */
export type DrawerItem = {
  id: string;
  label: string;
  href: string;
  built: boolean;
};

export const DRAWER: DrawerItem[] = [
  { id: "dashboard", label: "Dashboard", href: "/app/", built: true },
  { id: "animals", label: "Animals", href: "/app/animals/", built: true },
  { id: "plants", label: "Plants", href: "/app/section/plants/", built: true },
  { id: "contacts", label: "Contacts", href: "/app/section/contacts/", built: true },
  { id: "calendar", label: "Calendar", href: "/app/calendar/", built: true },
  { id: "stork", label: "Stork Watch", href: "/app/section/stork/", built: true },
  { id: "harvest", label: "Harvest", href: "/app/section/harvest/", built: true },
  { id: "log-many", label: "Log for many", href: "/app/section/log-many/", built: true },
  { id: "supplies", label: "Supplies", href: "/app/section/supplies/", built: true },
  { id: "money", label: "Money", href: "/app/section/money/", built: true },
  { id: "messages", label: "Messages", href: "/app/section/messages/", built: true },
  { id: "gallery", label: "My Gallery", href: "/app/section/gallery/", built: true },
  { id: "transfers", label: "Transfers", href: "/app/section/transfers/", built: true },
];

export const DRAWER_FEEDBACK: DrawerItem[] = [
  { id: "feedback", label: "Send feedback", href: "/app/section/feedback/", built: true },
];

export const DRAWER_ACCOUNT: DrawerItem[] = [
  { id: "access", label: "Access", href: "/app/section/access/", built: true },
  { id: "store", label: "Store", href: "/app/section/store/", built: true },
  { id: "account", label: "Account", href: "/app/account/", built: true },
  { id: "settings", label: "Settings", href: "/app/section/settings/", built: true },
  { id: "about", label: "About", href: "/app/section/about/", built: true },
  { id: "misc", label: "Misc", href: "/app/section/misc/", built: true },
];

export const COMING_SOON = [...DRAWER, ...DRAWER_FEEDBACK, ...DRAWER_ACCOUNT].filter((item) => !item.built);

export function comingSoonBySlug(slug: string): DrawerItem | undefined {
  return COMING_SOON.find((item) => item.href.endsWith(`/${slug}/`));
}
