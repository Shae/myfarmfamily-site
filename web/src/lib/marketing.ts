/**
 * Public feature copy. Facts come from the app:
 * FeatureKey, strings_feature_sales, strings_stork, strings_welcome,
 * strings_dashboard_info, and the drawer menu. Not invented reviews.
 *
 * Headline chosen for the home page, with the alternates Shae can swap in.
 */
export const HEADLINE = "Your fur babies. Your green thumb. Your quiet place.";

export const HEADLINE_OPTIONS = [
  HEADLINE,
  "Your farm family.",
  "The family you come home to.",
  "Love them, feed them, and grow them. One family.",
  "Everything you love on this place, held as one family.",
];

export type Feature = {
  slug: string;
  title: string;
  nav: string;
  forYou: string;
  scenes: string[];
  how: string[];
  sections: { title: string; body: string }[];
  faqs: { q: string; a: string }[];
  source: string;
  mock: "today" | "garden" | "harvest" | "stork" | "transfer" | "theme" | "family" | "supplies" | "money" | "places" | "cloud" | "calendar" | "messages" | "gallery";
};

export const FEATURES: Feature[] = [
  {
    slug: "animals",
    title: "Animals, care, and schedules",
    nav: "Animals",
    forYou: "The 6am feeding, the pill, and the grooming live on one page, so a missed dose is harder to miss.",
    scenes: [
      "It is still dark. The goats want hay, and the dog is waiting on the pill you swore you would not forget.",
      "Saturday grooming for the pony used to live in a note on the fridge. Now it is a plan that comes back when it is due.",
    ],
    how: [
      "Add an animal, pick its kind and breed, and keep weight, health, and care on one page.",
      "Care plans repeat daily, weekly, or after they're done. Medications are their own ring.",
      "Log for one animal or for many in an Area at once.",
      "Identify can suggest a kind from a photo. You choose the answer.",
    ],
    sections: [
      {
        title: "Today's progress",
        body: "The dashboard counts care, meds, and events that are due. A log marks that slot done. The rings are the morning, not a spreadsheet.",
      },
      {
        title: "One animal, or the whole pen",
        body: "Log for one pet, or for many animals in an Area at once, when the whole barn eats together.",
      },
    ],
    faqs: [
      {
        q: "Does everyday care need a Store unlock?",
        a: "No. Feeding, meds, and the day's rings are part of looking after the animals. Garden, Harvest, Stork Watch, Supplies, and the dose calculator are the unlocks.",
      },
      {
        q: "What if I'm not sure of the kind?",
        a: "Identify can suggest a kind from a photo. You choose the answer. Free includes a few uses. The Store unlock makes it unlimited.",
      },
    ],
    source: "Drawer Animals; dashboard Today's progress; strings_dashboard_info; FeatureKey identify.species",
    mock: "today",
  },
  {
    slug: "garden",
    title: "Garden",
    nav: "Garden",
    forYou: "The tomato you have been waiting on lives with the animals who share the yard.",
    scenes: [
      "You checked the tomatoes every evening. The day one finally colors up, it belongs in the same family as the goats, not in a different app.",
      "A houseplant on the kitchen sill and a greenhouse out back use the same plant list. The farm is whatever size yours is.",
    ],
    how: [
      "A Plants list with search and archive.",
      "Copy a type from the plant library, or start blank.",
      "An info sheet for sun, days to harvest, and variety.",
      "Twelve plant types to start, plus packs. Reset one field back to the library.",
    ],
    sections: [
      {
        title: "The plant side of the same farm",
        body: "Plant types come from a library, with room for your own notes and varieties. The dashboard shows what is in the ground.",
      },
      {
        title: "From one sill to a greenhouse",
        body: "Start with a houseplant. The same list still holds a greenhouse. You do not outgrow the page.",
      },
    ],
    faqs: [
      {
        q: "Is the garden included?",
        a: "Garden is a Store unlock. The animals and their everyday care work without it.",
      },
      {
        q: "Can I change a library plant?",
        a: "Yes. Notes and varieties are yours. You can reset one field back to the library.",
      },
    ],
    source: "strings_feature_sales fs_garden_*; drawer Plants; FeatureKey garden",
    mock: "garden",
  },
  {
    slug: "harvest",
    title: "Harvest",
    nav: "Harvest",
    forYou: "The eggs from this morning and the tomato that finally came in get counted, not lost on a chalkboard.",
    scenes: [
      "Twelve eggs in the basket, and the one tomato you have been talking to for weeks. Both belong in the same week.",
      "Milk from Bella, honey from the hive, wool at shearing. The totals sit by pet and by Place, next to what you sold and what it cost.",
    ],
    how: [
      "Log eggs, milk, honey, wool, meat, and more in a few taps.",
      "Totals by pet, group, and Place, by week, month, or year.",
      "Sales and costs side by side.",
      "Harvest reminders on your schedule, and a production report you can share.",
    ],
    sections: [
      {
        title: "What the family produced",
        body: "Log what the animals and the garden produce. See totals by pet and Place, and keep sales and costs beside the production.",
      },
      {
        title: "A report you can hand to someone",
        body: "The production report is shareable. Reminders follow the schedule you set.",
      },
    ],
    faqs: [
      {
        q: "Is Harvest included?",
        a: "Harvest is a Store unlock. You can still look after the animals without it.",
      },
      {
        q: "Does it know the difference between the hens and the garden?",
        a: "Totals break out by pet, group, and Place, by week, month, or year.",
      },
    ],
    source: "strings_feature_sales fs_harvest_*; drawer Harvest; FeatureKey harvest",
    mock: "harvest",
  },
  {
    slug: "breeding",
    title: "Stork Watch",
    nav: "Stork Watch",
    forYou: "You know which ewe is close, without a notebook and a knot in your stomach.",
    scenes: [
      "The litter you have waited months for. She was bred, then a check said pregnant, and the due window is the last thing you look at before bed.",
      "A doe, an ewe, or a dog. The dates come from her type's usual gestation, or from a vet date you set.",
    ],
    how: [
      "Possible means bred and not checked yet. Expecting means a check said pregnant. Due soon is the last tenth of the pregnancy.",
      "Dates come from her type's usual gestation, or a vet date you set.",
      "Log ultrasound, palpation, blood, milk, x-ray, or what you saw. Log temperature and progesterone.",
      "The dashboard breeding card lists overdue first, then confirmed, then unconfirmed.",
    ],
    sections: [
      {
        title: "One pregnancy, followed",
        body: "Logging one mother and father stays free. Stork Watch adds the checks, readings, appointments, and due window around it.",
      },
      {
        title: "Not medical advice",
        body: "The window is a reminder of the dates you entered. It is not a diagnosis, and it does not replace your vet.",
      },
    ],
    faqs: [
      {
        q: "What do the words mean?",
        a: "Possible: bred, not checked yet. Expecting: a check said pregnant. Due soon: the last tenth of the pregnancy. Delivered is the end of that watch.",
      },
      {
        q: "Is Stork Watch included?",
        a: "Stork Watch is a Store unlock. Logging one mother and father stays free.",
      },
    ],
    source: "strings_stork stork_info_body; strings_feature_sales fs_stork_*; FeatureKey stork_watch",
    mock: "stork",
  },
  {
    slug: "transfers",
    title: "Pet transfers",
    nav: "Transfers",
    forYou: "A puppy goes to the new family with the whole history attached, not a scrap of paper.",
    scenes: [
      "You raised her. The new family should not start from zero: the logs, the notes, the medications, and the health records can travel with her.",
      "You can keep your own copy, including photos and documents, without using up a pet slot.",
    ],
    how: [
      "Start a transfer from the animal. Send it as a message in the app, by email, or show a QR code. They accept on the confirm screen.",
      "Logs, notes, medications, and health records can travel with the animal.",
      "Keep a cloud copy of a transferred pet for good, including photos and documents, without a pet slot.",
      "A local QR pack is available without the live-share unlock.",
    ],
    sections: [
      {
        title: "Built for breeders",
        body: "When an animal goes to a new home, the history that should go with her goes too. The new family welcomes her. You are not left holding only a memory and a paper.",
      },
      {
        title: "A pack, even without live share",
        body: "A local QR pack is there without the live-share unlock. Live share is the paid way to send it. The cloud archive keeps your copy without a pet slot.",
      },
    ],
    faqs: [
      {
        q: "How does the other person receive it?",
        a: "By a message in the app, by email, or by scanning the QR code. They accept on the confirm screen. Invites to join a family are the ones that land in Messages.",
      },
      {
        q: "Do I lose my records when she leaves?",
        a: "You can keep a cloud copy for good, including photos and documents, without a pet slot. That archive is the Store unlock named for it.",
      },
    ],
    source: "Drawer Transfers; strings_feature_sales fs_archive_*; FeatureKey share.live and stub_cloud_archive",
    mock: "transfer",
  },
  {
    slug: "customize",
    title: "Colors, layout, and your logo",
    nav: "Customization",
    forYou: "The reports look like your place: your colors, your cards, your logo.",
    scenes: [
      "Jungle green is not your barn. You tap a color set at welcome, and the whole app repaints.",
      "The dashboard cards move into the order of your morning. Your logo sits at the top of the PDF and the web report.",
    ],
    how: [
      "Welcome asks you to tap a color set. More themes live in Settings.",
      "Edit dashboard hides, shows, and reorders cards. The choice follows the person to the website.",
      "Custom themes pick the bar, background, card, button, accent, and text.",
      "Your logo shows at the top of PDF and web reports and pet records.",
    ],
    sections: [
      {
        title: "A look with a name",
        body: "The color sets are the app's own: Jungle, Barn, Crazy Cat Lady, Pink Paws, and the rest. A custom theme uses six colors you pick.",
      },
      {
        title: "The morning, in your order",
        body: "Hide, show, and reorder the dashboard cards. That layout follows you to the website.",
      },
    ],
    faqs: [
      {
        q: "Are all the color sets free?",
        a: "Some looks are free. Extra themes and custom colors are the Store unlocks themes.extra and custom_colors.",
      },
      {
        q: "Where does the logo show?",
        a: "At the top of PDF and web reports, and on pet records.",
      },
    ],
    source: "strings_welcome welcome_theme_*; strings_feature_sales fs_colors_*; dashboard edit",
    mock: "theme",
  },
  {
    slug: "family",
    title: "Family, keys, and sharing",
    nav: "Family",
    forYou: "Hand the dog to a sitter without writing a three-page note.",
    scenes: [
      "You are gone for the weekend. The sitter gets a key that ends on its own, with the animals and the records they actually need.",
      "A partner or a vet. Personal, Family, or Farm-business at setup, and you can change it as the place grows.",
    ],
    how: [
      "Personal, Family, or Farm-business at setup. You can change it as the farm grows.",
      "Family, vet, sitter, and general keys. Open keys show on Places and Access.",
      "Invites show up in Messages.",
    ],
    sections: [
      {
        title: "A key, not a shared password",
        body: "Each person gets a key with the access you choose. Open keys show on Places and Access.",
      },
    ],
    faqs: [
      {
        q: "How does someone join?",
        a: "The invite shows up in Messages. They accept it there, then finish setup.",
      },
      {
        q: "Does a sitter key last forever?",
        a: "A timed key ends on its own. You choose who it is for: family, vet, sitter, or a general key.",
      },
    ],
    source: "strings_welcome welcome_account_type_*; SeatKind; drawer Access and Messages",
    mock: "family",
  },
  {
    slug: "kids",
    title: "Kid Access",
    nav: "Kid Access",
    forYou: "A parent picks what a child sees, and what is off is simply not on the screen.",
    scenes: [
      "The same farm can look like a picture book for a child and a full record for you. A PIN turns Kid mode on and off.",
      "Shared is a kitchen tablet: unlock with the PIN to work, then it locks itself back to kid.",
    ],
    how: [
      "Settings, Kid mode. The household picks Adult, Kid, or Shared. Google does not tell the app someone's age at download.",
      "The PIN is four to eight digits, stored as a hash on the phone. It is needed to open the page once set, and to switch out of Kid.",
      "Unchecked items are hidden, not greyed out. There is no lock message.",
      "Animals and the Parents page stay in the menu. Profile stays on an animal even if every other tab is off.",
    ],
    sections: [
      {
        title: "What a parent sets up",
        body: "Who the device is for, the PIN, and when a shared tablet locks again: off, when the screen turns off, 5 minutes, or 30 minutes. Tabs on an animal and menu rows can be turned off one by one.",
      },
      {
        title: "What a child can do",
        body: "Whatever the parent leaves on. Log Given / Skip can be turned on when they help with chores. Animals they already added still show. The record still opens.",
      },
      {
        title: "What stays off unless a parent turns it on",
        body: "Adding animals, contacts, or calendar events. Editing the profile, medications, and vets. Adding care tasks, notes, or photos. The dose calculator and Identify. Transfers, sharing, grants, and moving a pet to another account. Archive, delete, and deceased. Account and billing, Messages, and feedback. Adding, renaming, or deleting Places and Areas. Signing out of the cloud account. Care facts pulls, unless that toggle is on.",
      },
    ],
    faqs: [
      {
        q: "Does a child see a message that something is off?",
        a: "No. What is off is not on the screen.",
      },
      {
        q: "Where is this set?",
        a: "In the app, under Kid mode. The PIN stays on the phone.",
      },
    ],
    source: "strings_kid.xml kid_why, kid_actions, kid_drawer, kid_tabs",
    mock: "family",
  },
  {
    slug: "supplies",
    title: "Supplies",
    nav: "Supplies",
    forYou: "The feed sack speaks up before the bowl is empty.",
    scenes: [
      "You used to find out at the bowl. Now the low-supply line and the shopping list are on the dashboard, for the Places you can see.",
      "Scan the barcode on the bag, or read the label with the camera, and the supply fills in.",
    ],
    how: [
      "Low supply and the shopping list show on the dashboard for the Places you can see.",
      "Scan a barcode or read a label to fill in a supply.",
      "When a feeding or a med uses a supply, the amount can go down as you log.",
      "Check items off at the store and restock in a tap.",
    ],
    sections: [
      {
        title: "At the Place, not in a junk drawer",
        body: "Supplies live at a Place. You see what you have, how long it should last, and what is low.",
      },
      {
        title: "The shopping list is the gap",
        body: "It is the things you still need to buy. Check them off at the store and restock in a tap.",
      },
    ],
    faqs: [
      {
        q: "Is Supplies included?",
        a: "Supplies is a Store unlock.",
      },
      {
        q: "Does feeding use up the bag?",
        a: "When a feeding or a med uses a supply, the amount can go down as you log.",
      },
    ],
    source: "strings_dashboard_info supplies; drawer Supplies; FeatureKey supplies",
    mock: "supplies",
  },
  {
    slug: "money",
    title: "Money",
    nav: "Money",
    forYou: "The vet bill and the egg money finally land in the same month.",
    scenes: [
      "Feed, the vet, and a dozen eggs sold to a neighbor. Spent and sales sit on one card. Net is sales minus spending.",
      "Harvest sales can sit beside what the family actually produced.",
    ],
    how: [
      "Spent and sales sit on one card, with a rule and then the net.",
      "Amounts are kept in cents and shown in US dollars on the website.",
      "Harvest sales can sit beside production.",
    ],
    sections: [
      {
        title: "Money This Month",
        body: "What you spent and what you sold, from Costs and sales. The card shows the rule, then the net.",
      },
      {
        title: "Next to the harvest",
        body: "Sales and costs already sit beside production in Harvest. Money is that same honesty for the month.",
      },
    ],
    faqs: [
      {
        q: "What currency does the website show?",
        a: "Amounts are kept in cents and shown in US dollars on the website.",
      },
      {
        q: "Is this a tax filing?",
        a: "No. It is the month's spending and sales, so the egg money and the vet bill are in one place.",
      },
    ],
    source: "strings_dashboard dashboard_money_*; drawer Money",
    mock: "money",
  },
  {
    slug: "places",
    title: "Places and Access",
    nav: "Places",
    forYou: "Home, the barn, and the quiet pasture each know who belongs there.",
    scenes: [
      "Most people keep the name Home, or use the farm's name. Areas inside it are the barn, the coop, the pasture, the pen.",
      "The card shows who can help there. Open keys on the account sit at the bottom.",
    ],
    how: [
      "Most people keep the name Home, or use the farm's name.",
      "Areas can sit inside other Areas.",
      "Available keys at the bottom of the card are open keys on the account.",
      "Mini maps on Places are part of Plus.",
    ],
    sections: [
      {
        title: "The place of peace has a name",
        body: "A Place is where the animals live: home, the farm, or another property. Access under the name is the people who can help there.",
      },
      {
        title: "Areas inside areas",
        body: "A barn can hold a stall. A pasture can hold a pen. The list is allowed to be as nested as the real place.",
      },
    ],
    faqs: [
      {
        q: "Do I have to call it a farm?",
        a: "No. Most people keep the name Home, or use the farm's name.",
      },
      {
        q: "Are the maps included?",
        a: "Mini maps on Places and animals are part of Plus, along with a time zone from an address you enter.",
      },
    ],
    source: "strings_welcome welcome_place_*; strings_dashboard_info locations; FeatureKey maps.preview",
    mock: "places",
  },
  {
    slug: "cloud",
    title: "Cloud backup and plans",
    nav: "Plans",
    forYou: "A phone in a puddle is not the only copy of this family.",
    scenes: [
      "The barn has no signal. The phone still saves. It syncs when you are back online.",
      "Free keeps a short cloud copy, about 60 days and one thumbnail. Cloud and higher are what the website can open.",
    ],
    how: [
      "Free: a short cloud copy, about 60 days and one thumbnail. Longer history is in the Store.",
      "Plus: sync across phones, photos and documents, live share, 365 days of history, and the pregnancy tracker.",
      "The website needs Cloud or higher. Free-plan animals stay on the phone.",
      "Purchases are in the store on the phone. The website does not take a card.",
    ],
    sections: [
      {
        title: "The phone first",
        body: "Records are saved on the phone, including with no signal. The cloud is the second copy, not the only one.",
      },
      {
        title: "What the website can open",
        body: "Cloud or higher. Free-plan animals stay on the phone. Purchases happen in the store on the phone. This website does not take a card.",
      },
    ],
    faqs: [
      {
        q: "What does Free keep?",
        a: "About 60 days and one thumbnail. Plus keeps 365 days of history, photos and documents, live share, sync across phones, and the pregnancy tracker.",
      },
      {
        q: "Can I buy a plan here?",
        a: "No. Purchases are in the store on the phone.",
      },
    ],
    source: "strings_welcome welcome_free_backup_warn; strings_feature_sales fs_plus_*; website plan gate",
    mock: "cloud",
  },
  {
    slug: "calendar",
    title: "Calendar",
    nav: "Calendar",
    forYou: "The frost date and the vet visit land on the same day.",
    scenes: [
      "Care, a hoof trim, and the night you were told to cover the tomatoes. One agenda.",
      "An appointment you add for a pregnancy shows on Stork Watch and on the calendar.",
    ],
    how: [
      "Today's events are their own ring on the dashboard.",
      "Appointments you add for a pregnancy show on Stork Watch and on the calendar.",
      "On the website, events done today come from the same day's count as the phone.",
    ],
    sections: [
      {
        title: "The day's third ring",
        body: "Care, meds, and events. Events are the appointments and the things that are not a feeding.",
      },
      {
        title: "Public events, too",
        body: "Events published on this site can be added to your own calendar. That is separate from the private agenda inside the app.",
      },
    ],
    faqs: [
      {
        q: "Does the website match the phone's count?",
        a: "Events done today on the website come from the same day's count as the phone.",
      },
      {
        q: "Where do pregnancy appointments show?",
        a: "On Stork Watch and on the calendar.",
      },
    ],
    source: "Drawer Calendar; dashboard Events ring; today_events_ring",
    mock: "calendar",
  },
  {
    slug: "messages",
    title: "Messages",
    nav: "Messages",
    forYou: "The invite, the transfer, and the note from the vet stop getting lost in texts.",
    scenes: [
      "Someone in the family sends an invite. It lands in Messages. You accept it there, then finish setup.",
      "A note can ride along with a transfer and show in Messages if they have an account. The transfer itself is also a QR code or an email.",
    ],
    how: [
      "Invites from a family member or farm partner land in Messages.",
      "A transfer note can show in Messages. Accepting the pets is the confirm screen, the email link, or the QR scan.",
      "Unread messages can show on the dashboard alerts.",
    ],
    sections: [
      {
        title: "The door in",
        body: "Joining a family starts in Messages. The welcome strings say so: accept the invite there, then finish setup.",
      },
      {
        title: "The door for an animal",
        body: "A message can travel with the transfer. The handoff itself is that message, an email, or a QR code.",
      },
    ],
    faqs: [
      {
        q: "Is this a group chat?",
        a: "It is where invites and transfers show up, and unread ones can show on the dashboard alerts.",
      },
      {
        q: "Can I join from the website?",
        a: "The invite is accepted in the app's Messages. The website is the Cloud-or-higher door for the farm after you are in.",
      },
    ],
    source: "Drawer Messages; strings_welcome welcome_join_hint",
    mock: "messages",
  },
  {
    slug: "gallery",
    title: "My Gallery",
    nav: "Gallery",
    forYou: "The lamb photos are not stuck on one phone.",
    scenes: [
      "April's lambs, still wobbly. The people who love them can see the photos you chose to share.",
      "A thumbnail is free. Full photos in the cloud are part of a paid plan.",
    ],
    how: [
      "Photos stay with the animal and in the gallery.",
      "Cloud photos are a Store unlock. The free copy keeps a thumbnail.",
      "A shared gallery is for the people you choose, not the whole internet.",
    ],
    sections: [
      {
        title: "With the animal",
        body: "A photo belongs to that animal and also sits in My Gallery, so you are not hunting through a camera roll.",
      },
      {
        title: "Shared, not public",
        body: "A shared gallery is for the people you choose. It is not a public page.",
      },
    ],
    faqs: [
      {
        q: "Are full photos free?",
        a: "A thumbnail is free. Full photos and documents in the cloud are a paid unlock.",
      },
      {
        q: "Who can see a shared gallery?",
        a: "The people you choose, not the whole internet.",
      },
    ],
    source: "Drawer My Gallery; FeatureKey cloud.photos",
    mock: "gallery",
  },
];

export type MinorTool = { title: string; forYou: string; body: string; source: string };

export const MINOR_TOOLS: MinorTool[] = [
  {
    title: "Random fact of the day",
    forYou: "One small wonder about the kinds you keep, waiting on the dashboard.",
    body: "It is a free gift in the Store. Tap the card to read more or get a new one. The fact is picked for the kinds you keep. The website can show a sample of the card. It does not write your history.",
    source: "strings_dashboard_info random fact; FeatureKey random_facts",
  },
  {
    title: "Dose calculator",
    forYou: "The math, shown, so you can check it against what your vet told you.",
    body: "Weight in pounds or kilograms, and the medicine's strength. The screen shows the arithmetic. You can log that dose onto the animal's meds. Always follow the dose your vet gives you. The calculator is a Store unlock.",
    source: "strings_feature_sales fs_dose_*; FeatureKey dose_calc",
  },
  {
    title: "Identify",
    forYou: "Not sure of the kind? A photo can suggest one. You still choose.",
    body: "Free includes a few uses. The Store unlock makes it unlimited.",
    source: "FeatureKey identify.species",
  },
  {
    title: "Barcode and label scan",
    forYou: "Point the camera at the bag instead of typing the whole label.",
    body: "Scan a barcode or read a label to fill in a supply.",
    source: "Supplies scan flow described on the supplies screens",
  },
  {
    title: "Text size",
    forYou: "Make the sample easy to read before you ever add an animal.",
    body: "Welcome includes a slider. It applies when you move on, and you can change it later in Settings.",
    source: "strings_welcome welcome_text_*",
  },
  {
    title: "Mini maps",
    forYou: "See the Place, and let an address set the time zone.",
    body: "Plus includes mini maps on Places and animals, and a time zone from an address you enter.",
    source: "strings_feature_sales fs_plus_get_maps; privacy page Google Maps note",
  },
];

export type Wish = { wish: string; answer: string; href: string };

export const WISHES: Wish[] = [
  {
    wish: "I wish the goats and the tomatoes lived in the same place.",
    answer: "The dashboard is one family: animals, garden, harvest, and the day's care together.",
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
