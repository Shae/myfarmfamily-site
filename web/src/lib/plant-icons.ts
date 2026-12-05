/** PlantIcons.key. Stored names are bare ("tomato"); glyphs are "garden_tomato". */

const PREFIX = "garden_";
export const DEFAULT_PLANT_ICON = "garden_seedling_pot";

const ALIASES: Record<string, string> = {
  bean_lima: "lima_beans",
  chives_garlic: "garlic_chives",
  chard: "swiss_chard",
  olive: "olive_tree",
  shallot: "shallots",
  lime: "lime_slice",
  kiwi_hardy: "kiwi",
  peanut: "peanuts",
  jerusalem_artichoke: "sunchoke",
  pepper_hot: "chili_pepper",
  pea_shelling: "pea_pod",
  onion_green: "scallions",
  cabbage_napa: "napa_cabbage",
  blackberry: "blackberry_cane",
  bean_pole: "pole_beans",
  cherry: "cherries",
  radicchio: "radicchio_half",
  elderberry: "elderberries",
  nectarine: "nectarine_branch",
  currant: "currants",
  echinacea: "coneflower",
  cantaloupe: "melon",
  cowpea: "black_eyed_peas",
  onion_bulb: "onion",
  bean_bush: "bush_bean",
  corn_sweet: "corn",
  squash_winter: "butternut_squash",
  pecan: "pecans",
  squash_summer: "zucchini",
  bean_fava: "fava_bean",
  corn_popcorn: "popcorn",
  pea_snap: "snap_pea",
  almond: "almonds",
  pea_snow: "snow_pea_vine",
  avocado: "avocado_half",
  blueberry: "blueberries",
  pepper_sweet: "bell_pepper",
  grape: "grapes",
  apple: "apple_half",
  carrot: "carrot_bunch",
};

export function plantIconKey(icon: string | null | undefined, registered: (key: string) => boolean): string {
  const raw = (icon ?? "").trim().toLowerCase();
  if (!raw) return DEFAULT_PLANT_ICON;
  if (raw.startsWith(PREFIX) && registered(raw)) return raw;
  const base = raw.startsWith(PREFIX) ? raw.slice(PREFIX.length) : raw;
  const alias = ALIASES[base];
  const tries = alias ? [`${PREFIX}${alias}`, `${PREFIX}${base}`] : [`${PREFIX}${base}`];
  for (const key of tries) {
    if (registered(key)) return key;
  }
  return DEFAULT_PLANT_ICON;
}
