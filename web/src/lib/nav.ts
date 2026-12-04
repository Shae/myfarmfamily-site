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
  { id: "plants", label: "Plants", href: "/app/section/plants/", built: false },
  { id: "contacts", label: "Contacts", href: "/app/section/contacts/", built: false },
  { id: "calendar", label: "Calendar", href: "/app/calendar/", built: true },
  { id: "harvest", label: "Harvest", href: "/app/section/harvest/", built: false },
  { id: "log-many", label: "Log for many", href: "/app/section/log-many/", built: false },
  { id: "supplies", label: "Supplies", href: "/app/section/supplies/", built: false },
  { id: "money", label: "Money", href: "/app/section/money/", built: false },
  { id: "messages", label: "Messages", href: "/app/section/messages/", built: false },
  { id: "gallery", label: "My Gallery", href: "/app/section/gallery/", built: false },
  { id: "transfers", label: "Transfers", href: "/app/section/transfers/", built: false },
];

export const DRAWER_FEEDBACK: DrawerItem[] = [
  { id: "feedback", label: "Send feedback", href: "/app/section/feedback/", built: false },
];

export const DRAWER_ACCOUNT: DrawerItem[] = [
  { id: "access", label: "Access", href: "/app/section/access/", built: false },
  { id: "store", label: "Store", href: "/app/section/store/", built: false },
  { id: "account", label: "Account", href: "/app/account/", built: true },
  { id: "settings", label: "Settings", href: "/app/section/settings/", built: false },
  { id: "about", label: "About", href: "/app/section/about/", built: false },
  { id: "misc", label: "Misc", href: "/app/section/misc/", built: false },
];

export const COMING_SOON = [...DRAWER, ...DRAWER_FEEDBACK, ...DRAWER_ACCOUNT].filter((item) => !item.built);

export function comingSoonBySlug(slug: string): DrawerItem | undefined {
  return COMING_SOON.find((item) => item.href.endsWith(`/${slug}/`));
}
