import { TYPE_GLYPHS } from "@/components/type-glyphs";

/** PlantIcons.ALIASES: a stored library name to the drawable that actually exists. */
const PLANT_ALIASES: Record<string, string> = {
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

const GROUPS = new Set(["mammal", "bird", "reptile", "amphibian", "fish", "insect", "invertebrate", "unknown"]);

export function hasGlyph(name: string): boolean {
  return Boolean(TYPE_GLYPHS[name]?.d);
}

/**
 * AnimalTypeIcons.forFact: the fact's type, else its group, else the bulb.
 * An unknown type does not borrow another animal.
 */
export function factGlyph(typeId?: string | null, groupKey?: string | null): string {
  const id = (typeId ?? "").trim().toLowerCase().replace(/-/g, "_");
  const group = (groupKey ?? "").trim().toLowerCase();
  if (id && hasGlyph(`type_${id}`)) return `type_${id}`;
  if (id && !group) return "fact";
  if (group && GROUPS.has(group) && hasGlyph(`group_${group}`)) return `group_${group}`;
  return "fact";
}

/** AnimalTypeIcons.forType: drawable names use underscores (guinea_pig), type ids use hyphens. */
export function animalGlyph(typeId: string, group: string): string | null {
  const id = typeId.trim();
  if (id.toLowerCase() === "epet") return hasGlyph("epet") ? "epet" : null;
  const slug = id.toLowerCase().replace(/-/g, "_");
  if (slug && hasGlyph(`type_${slug}`)) return `type_${slug}`;
  const groupKey = group.trim().toLowerCase();
  if (GROUPS.has(groupKey) && hasGlyph(`group_${groupKey}`)) return `group_${groupKey}`;
  if (hasGlyph("group_unknown")) return "group_unknown";
  return null;
}

/** PlantIcons.key, then the seedling pot when the type has no drawable. */
export function plantGlyph(icon: string): string {
  const raw = icon.trim().toLowerCase();
  const base = raw.startsWith("garden_") ? raw.slice("garden_".length) : raw;
  const alias = PLANT_ALIASES[base];
  const tries = alias ? [`garden_${alias}`, `garden_${base}`] : raw.startsWith("garden_") ? [raw, `garden_${base}`] : [`garden_${base}`];
  for (const name of tries) {
    if (hasGlyph(name)) return name;
  }
  return hasGlyph("garden_seedling_pot") ? "garden_seedling_pot" : "seedling";
}

export function typeSlug(value: string): string {
  return value.trim().toLowerCase().replace(/[\s_]+/g, "-");
}

/** AnimalListFilter.typeKey: animal type id, then species id, then the type string. */
export function animalTypeKey(pet: {
  animal_type_id?: string | null;
  species_id?: string | null;
  type?: string | null;
  is_epet?: boolean | null;
}): string {
  if (pet.is_epet) return "ePet";
  const typeId = (pet.animal_type_id ?? "").trim();
  if (typeId) return typeId;
  const speciesId = (pet.species_id ?? "").trim();
  if (speciesId) return speciesId;
  const type = (pet.type ?? "").trim();
  if (type.toLowerCase() === "epet") return "ePet";
  return type;
}
