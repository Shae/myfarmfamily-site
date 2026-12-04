/** Starter pet board from PetBoardType.starter and CareKind.secondButton. */

export type BoardSection = "Today" | "Meds" | "Weight" | "Notes" | "Board" | "Who has access" | "Profile";

export type PetBoardTile = {
  id: string;
  title: string;
  value: string;
  section: BoardSection;
  wide: boolean;
};

const SECOND: Record<string, string> = {
  dog: "walk",
  cat: "litter",
  horse: "groom",
  cattle: "water",
  goat: "water",
  sheep: "water",
  pig: "water",
  poultry: "water",
  waterfowl: "water",
  rabbit: "water",
  small_mammal: "water",
  bird: "water",
  reptile: "water",
  fish: "water test",
  generic: "water",
};

/** CareKind.templateForType, the words the app matches as whole words. */
export function templateForKind(kind: string): string {
  const text = ` ${kind.toLowerCase().replace(/[^a-z]+/g, " ").trim()} `;
  const has = (...words: string[]) =>
    words.some((word) => text.includes(` ${word} `) || text.includes(` ${word}s `) || text.includes(` ${word}es `));
  if (has("guinea pig", "hamster", "gerbil", "mouse", "mice", "rat", "chinchilla", "ferret", "hedgehog")) return "small_mammal";
  if (has("bird", "parrot", "cockatiel", "budgie", "finch", "pigeon", "dove")) return "bird";
  if (has("cattle", "cow", "bull", "calf", "buffalo")) return "cattle";
  if (has("dog", "puppy")) return "dog";
  if (has("cat", "kitten")) return "cat";
  if (has("horse", "donkey", "mule", "pony")) return "horse";
  if (has("goat")) return "goat";
  if (has("sheep", "lamb", "ewe", "ram")) return "sheep";
  if (has("pig", "hog", "swine")) return "pig";
  if (has("duck", "goose", "geese", "swan")) return "waterfowl";
  if (has("chicken", "hen", "rooster", "turkey", "quail", "poultry")) return "poultry";
  if (has("rabbit", "bunny")) return "rabbit";
  if (has("fish", "betta", "goldfish", "koi")) return "fish";
  if (has("snake", "lizard", "turtle", "gecko", "frog", "reptile")) return "reptile";
  return "generic";
}

export function secondCareButton(kind: string): string {
  return title(SECOND[templateForKind(kind)] ?? "water");
}

/** PetBoardType.animatedFor. Large tiles fill the row; the rest sit half width. */
export function animatedTile(kind: string): { id: string; title: string; value: string; wide: boolean } {
  switch (templateForKind(kind)) {
    case "dog":
      return { id: "squeak", title: "Squeak toy", value: "The toy rests.", wide: true };
    case "cat":
      return { id: "ball", title: "Cat ball", value: "The ball rests.", wide: true };
    case "horse":
      return { id: "shoe", title: "Horseshoe", value: "The shoe hangs still.", wide: false };
    case "cattle":
      return { id: "bell", title: "Cow bell", value: "The bell hangs still.", wide: false };
    case "poultry":
    case "waterfowl":
      return { id: "nest", title: "Egg nest", value: "The eggs rest.", wide: false };
    case "reptile":
      return { id: "lamp", title: "Heat lamp", value: "The lamp hangs still.", wide: true };
    case "fish":
      return { id: "tank", title: "Tank water", value: "The water rests level.", wide: true };
    default:
      return { id: "tag", title: "Id tag", value: "The tag hangs still.", wide: false };
  }
}

export function starterTiles(input: {
  kind: string;
  owner: string;
  weight: string;
  meds: number;
  notes: number;
  noteLine: string;
  facts: string;
  todayDone: number;
  todayTotal: number;
}): PetBoardTile[] {
  const animated = animatedTile(input.kind);
  const fish = templateForKind(input.kind) === "fish";
  const tiles: PetBoardTile[] = [
    {
      id: "today",
      title: "Today",
      value: input.todayTotal > 0 ? `${input.todayDone} of ${input.todayTotal}` : "Nothing due",
      section: "Today",
      wide: false,
    },
    {
      id: "buttons",
      title: "Action buttons",
      value: `Feed · ${secondCareButton(input.kind)}`,
      section: "Today",
      wide: false,
    },
    { id: animated.id, title: animated.title, value: animated.value, section: "Board", wide: animated.wide },
    { id: "owned", title: "Owned by", value: input.owner || "You", section: "Who has access", wide: false },
    { id: "tags", title: "Tags", value: "No tags", section: "Profile", wide: false },
    { id: "meds", title: "Meds", value: input.meds > 0 ? String(input.meds) : "None", section: "Meds", wide: false },
  ];
  if (!fish) {
    tiles.push({
      id: "weight",
      title: "Weight",
      value: input.weight || "None",
      section: "Weight",
      wide: false,
    });
  }
  tiles.push({
    id: "notes",
    title: "Notes",
    value: input.noteLine || (input.notes > 0 ? String(input.notes) : "None"),
    section: "Notes",
    wide: false,
  });
  tiles.push({
    id: "care_facts",
    title: "Care facts",
    value: input.facts || "None",
    section: "Profile",
    wide: true,
  });
  return tiles;
}

function title(kind: string): string {
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}
