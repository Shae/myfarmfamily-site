/**
 * Public feature copy. Facts come from the app at main:
 * FeatureKey, strings_feature_sales, strings_stork, strings_welcome,
 * strings_dashboard_info, and the drawer menu. Not invented reviews.
 */

export type Feature = {
  slug: string;
  title: string;
  nav: string;
  problem: string;
  summary: string;
  how: string[];
  source: string;
  mock: "today" | "garden" | "harvest" | "stork" | "transfer" | "theme" | "family" | "supplies" | "money" | "places" | "cloud" | "calendar" | "messages" | "gallery";
};

export const FEATURES: Feature[] = [
  {
    slug: "animals",
    title: "Animals, care, and schedules",
    nav: "Animals",
    problem: "Feeding, meds, and grooming live in different notes, and a missed dose is easy to miss.",
    summary:
      "Every animal has a page for everyday care and logs. Today's progress counts care, meds, and events that are due, and a log marks that slot done.",
    how: [
      "Add an animal, pick its kind and breed, and keep weight, health, and care on one page.",
      "Care plans repeat daily, weekly, or after they're done. Medications are their own ring.",
      "Log for one animal or for many in an Area at once.",
      "Identify can suggest a kind from a photo. You choose the answer.",
    ],
    source: "Drawer Animals; dashboard Today's progress; strings_dashboard_info; FeatureKey identify.species",
    mock: "today",
  },
  {
    slug: "garden",
    title: "Garden",
    nav: "Garden",
    problem: "Planting dates, frost, and watering sit in a different app from the animals they share a yard with.",
    summary:
      "Garden is the plant side of the same farm. Plant types come from a library, with room for your own notes and varieties, and the dashboard shows what is in the ground.",
    how: [
      "A Plants list with search and archive.",
      "Copy a type from the plant library, or start blank.",
      "An info sheet for sun, days to harvest, and variety.",
      "Twelve plant types to start, plus packs. Reset one field back to the library.",
    ],
    source: "strings_feature_sales fs_garden_*; drawer Plants; FeatureKey garden",
    mock: "garden",
  },
  {
    slug: "harvest",
    title: "Harvest",
    nav: "Harvest",
    problem: "Eggs, milk, and honey get counted on a chalkboard that nobody photographs.",
    summary:
      "Log what the animals and the garden produce, see totals by pet and Place, and keep sales and costs beside the production.",
    how: [
      "Log eggs, milk, honey, wool, meat, and more in a few taps.",
      "Totals by pet, group, and Place, by week, month, or year.",
      "Sales and costs side by side.",
      "Harvest reminders on your schedule, and a production report you can share.",
    ],
    source: "strings_feature_sales fs_harvest_*; drawer Harvest; FeatureKey harvest",
    mock: "harvest",
  },
  {
    slug: "breeding",
    title: "Stork Watch",
    nav: "Stork Watch",
    problem: "Due dates for a bred doe, ewe, or dog live in a calendar that does not know her last breeding.",
    summary:
      "Stork Watch follows one pregnancy. Logging one mother and father stays free. Stork Watch adds the checks, readings, appointments, and due window around it. It is not medical advice.",
    how: [
      "Possible means bred and not checked yet. Expecting means a check said pregnant. Due soon is the last tenth of the pregnancy.",
      "Dates come from her type's usual gestation, or a vet date you set.",
      "Log ultrasound, palpation, blood, milk, x-ray, or what you saw. Log temperature and progesterone.",
      "The dashboard breeding card lists overdue first, then confirmed, then unconfirmed.",
    ],
    source: "strings_stork stork_info_body; strings_feature_sales fs_stork_*; FeatureKey stork_watch",
    mock: "stork",
  },
  {
    slug: "transfers",
    title: "Pet transfers",
    nav: "Transfers",
    problem: "A sold or rehomed animal arrives with a paper and none of the logs the next person needs.",
    summary:
      "Built for breeders sending an animal to a new home. The history that should go with her travels too, the new family welcomes her, and you can keep your own copy of the records without using a pet slot.",
    how: [
      "Start a transfer from the animal. The other person accepts it in Messages.",
      "Logs, notes, medications, and health records can travel with the animal.",
      "Keep a cloud copy of a transferred pet for good, including photos and documents, without a pet slot.",
      "A local QR pack is available without the live-share unlock.",
    ],
    source: "Drawer Transfers; strings_feature_sales fs_archive_*; FeatureKey share.live and stub_cloud_archive",
    mock: "transfer",
  },
  {
    slug: "customize",
    title: "Colors, layout, and your logo",
    nav: "Customization",
    problem: "A barn app that only comes in one green does not look like your farm on a report.",
    summary:
      "Pick a color set and the app repaints right away. Rearrange the dashboard. A custom theme can use your colors and put your logo on the reports you share.",
    how: [
      "Welcome asks you to tap a color set. More themes live in Settings.",
      "Edit dashboard hides, shows, and reorders cards. The choice follows the person to the website.",
      "Custom themes pick the bar, background, card, button, accent, and text.",
      "Your logo shows at the top of PDF and web reports and pet records.",
    ],
    source: "strings_welcome welcome_theme_*; strings_feature_sales fs_colors_*; dashboard edit",
    mock: "theme",
  },
  {
    slug: "family",
    title: "Family, seats, and sharing",
    nav: "Family",
    problem: "One person holds the notebook, and everyone else texts them for the feeding list.",
    summary:
      "A Family plan shares the farm. Each person gets a seat with the access you choose. Sitters and vets can have a timed key that ends on its own.",
    how: [
      "Personal, Family, or Farm-business at setup. You can change it as the farm grows.",
      "Family, vet, sitter, and general keys. Open keys show on Places and Access.",
      "A child account stays on the phone, where a parent's controls already are.",
      "Invites show up in Messages.",
    ],
    source: "strings_welcome welcome_account_type_*; SeatKind; drawer Access and Messages",
    mock: "family",
  },
  {
    slug: "supplies",
    title: "Supplies",
    nav: "Supplies",
    problem: "You find out the feed is gone when the bowl is empty.",
    summary:
      "Supplies live at a Place. See what you have, how long it should last, and what is low. The shopping list is the things you still need to buy.",
    how: [
      "Low supply and the shopping list show on the dashboard for the Places you can see.",
      "Scan a barcode or read a label to fill in a supply.",
      "When a feeding or a med uses a supply, the amount can go down as you log.",
      "Check items off at the store and restock in a tap.",
    ],
    source: "strings_dashboard_info supplies; drawer Supplies; FeatureKey supplies",
    mock: "supplies",
  },
  {
    slug: "money",
    title: "Money",
    nav: "Money",
    problem: "Feed, vet bills, and egg money never land in the same month.",
    summary:
      "Money This Month is what you spent and sold, from Costs and sales. Net is sales minus spending.",
    how: [
      "Spent and sales sit on one card, with a rule and then the net.",
      "Amounts are kept in cents and shown in US dollars on the website.",
      "Harvest sales can sit beside production.",
    ],
    source: "strings_dashboard dashboard_money_*; drawer Money",
    mock: "money",
  },
  {
    slug: "places",
    title: "Places and Access",
    nav: "Places",
    problem: "Home, the barn, and a friend's pasture are one long list of names.",
    summary:
      "A Place is where animals live: home, the farm, or another property. Areas inside it are barns, coops, pastures, and pens. Access under the name shows who can help there.",
    how: [
      "Most people keep the name Home, or use the farm's name.",
      "Areas can sit inside other Areas.",
      "Available keys at the bottom of the card are open seats on the account.",
      "Mini maps on Places are part of Plus.",
    ],
    source: "strings_welcome welcome_place_*; strings_dashboard_info locations; FeatureKey maps.preview",
    mock: "places",
  },
  {
    slug: "cloud",
    title: "Cloud backup and plans",
    nav: "Plans",
    problem: "A phone in a puddle should not be the only copy of ten years of records.",
    summary:
      "The phone saves first, including in the barn with no signal, and syncs when you are back online. Free keeps a short cloud copy. Cloud and higher keep the farm the website can open.",
    how: [
      "Free: a short cloud copy, about 60 days and one thumbnail. Longer history is in the Store.",
      "Plus: sync across phones, photos and documents, live share, 365 days of history, and the pregnancy tracker.",
      "The website needs Cloud or higher. Free-plan animals stay on the phone.",
      "Purchases are in the store on the phone. The website does not take a card.",
    ],
    source: "strings_welcome welcome_free_backup_warn; strings_feature_sales fs_plus_*; website plan gate",
    mock: "cloud",
  },
  {
    slug: "calendar",
    title: "Calendar",
    nav: "Calendar",
    problem: "Care, vet visits, and frost dates are three calendars.",
    summary:
      "The calendar puts care, meds, appointments, and events on one agenda. Public events on this site can be added to your own calendar too.",
    how: [
      "Today's events are their own ring on the dashboard.",
      "Appointments you add for a pregnancy show on Stork Watch and on the calendar.",
      "On the website, events done today come from the same day's count as the phone.",
    ],
    source: "Drawer Calendar; dashboard Events ring; today_events_ring",
    mock: "calendar",
  },
  {
    slug: "messages",
    title: "Messages",
    nav: "Messages",
    problem: "An invite, a transfer, and a note from the vet arrive as three texts.",
    summary: "Messages is where invites and transfers show up. Accept an invite there, then finish setup.",
    how: [
      "Invites from a family member or farm partner land in Messages.",
      "A transfer the other person sends is accepted there too.",
      "Unread messages can show on the dashboard alerts.",
    ],
    source: "Drawer Messages; strings_welcome welcome_join_hint",
    mock: "messages",
  },
  {
    slug: "gallery",
    title: "My Gallery",
    nav: "Gallery",
    problem: "The good photos of the lambs stay on one phone.",
    summary: "My Gallery holds photos of the animals. A shared gallery lets the people who love them see those photos too. Full photos in the cloud are part of a paid plan. A thumbnail is free.",
    how: [
      "Photos stay with the animal and in the gallery.",
      "Cloud photos are a Store unlock. The free copy keeps a thumbnail.",
      "A shared gallery is for the people you choose, not the whole internet.",
    ],
    source: "Drawer My Gallery; FeatureKey cloud.photos",
    mock: "gallery",
  },
];

export type MinorTool = { title: string; body: string; source: string };

export const MINOR_TOOLS: MinorTool[] = [
  {
    title: "Random fact of the day",
    body: "One animal fact, picked for the kinds you keep. It is a free gift in the Store. Tap the card to read more or get a new one. The website shows the fact and does not write your history.",
    source: "strings_dashboard_info random fact; FeatureKey random_facts",
  },
  {
    title: "Dose calculator",
    body: "Work out a dose from the animal's latest weight and the medicine's strength. The math is shown so you can check it with your vet. You can log that dose onto the animal's meds. Always follow the dose your vet gives you.",
    source: "strings_feature_sales fs_dose_*; FeatureKey dose_calc",
  },
  {
    title: "Identify",
    body: "Not sure of the kind? Snap a photo and Identify suggests what it might be. You choose the answer. Free includes a few uses. The Store unlock makes it unlimited.",
    source: "FeatureKey identify.species",
  },
  {
    title: "Barcode and label scan",
    body: "Scan a barcode or read a label with the camera to fill in a supply.",
    source: "Supplies scan flow described on the supplies screens",
  },
  {
    title: "Text size",
    body: "Welcome includes a slider until the sample is easy to read. It applies when you move on, and you can change it later in Settings.",
    source: "strings_welcome welcome_text_*",
  },
  {
    title: "Mini maps",
    body: "Plus includes mini maps on Places and animals, and a time zone from an address you enter.",
    source: "strings_feature_sales fs_plus_get_maps; privacy page Google Maps note",
  },
];

export type Wish = { wish: string; answer: string; href: string };

export const WISHES: Wish[] = [
  {
    wish: "I wish the goats and the tomatoes lived in the same place.",
    answer: "The dashboard is one farm: animals, garden, harvest, and the day's care together.",
    href: "/features/",
  },
  {
    wish: "I wish I had an easy way to send my pet's important info to a sitter.",
    answer: "Give a sitter or vet a timed key for the animals and records they need. It ends on its own.",
    href: "/features/family/",
  },
  {
    wish: "I wish I knew which ewes were due without a notebook.",
    answer: "Stork Watch follows each pregnancy, with a due window and a dashboard card.",
    href: "/features/breeding/",
  },
  {
    wish: "I wish selling a bred doe didn't mean the buyer started from zero.",
    answer: "Transfer the animal with the history that should go with it, and keep your own copy if you want.",
    href: "/features/transfers/",
  },
  {
    wish: "I wish the feed sack told me it was low before the bowl was empty.",
    answer: "Supplies track what you have at each Place, what is low, and the shopping list.",
    href: "/features/supplies/",
  },
  {
    wish: "I wish the reports looked like our farm, not a generic green app.",
    answer: "Pick a theme, or build one from your colors, and put your logo on the reports.",
    href: "/features/customize/",
  },
];

export function featureBySlug(slug: string): Feature | undefined {
  return FEATURES.find((feature) => feature.slug === slug);
}
