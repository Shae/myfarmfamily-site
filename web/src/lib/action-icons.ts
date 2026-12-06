/**
 * ActionIcons.defaultKey and GardenCareKinds.icon at 415d6522.
 * The row icon is this key. Calendar is only what defaultKey itself returns
 * when the kind has no mapped icon.
 */

const GARDEN: Record<string, string> = {
  water: "garden_watering_can",
  fertilize: "garden_compost_tumbler",
  weed: "garden_hoe",
  prune: "garden_pruning_shears",
  "pest check": "garden_pump_sprayer",
  thin: "garden_dibber",
  mulch: "garden_row_cover",
  nutrients: "garden_drip_line",
  "ph check": "garden_soil_test_kit",
  "water change": "tank_water_bucket",
  "top up reservoir": "garden_rain_barrel",
  mist: "spray_bottle",
  misted: "spray_bottle",
  "turn the pot": "garden_seedling_pot",
  repot: "garden_seedling_pot",
};

export function defaultKey(kind: string | null | undefined): string {
  const key = (kind ?? "").trim().toLowerCase();
  if (key === "walk") return "dog_walk";
  if (key === "bath") return "bath";
  if (key === "feed") return "food_bowl";
  if (key === "water" || key === "watered") return "water_bowl";
  if (key.includes("stall")) return "pitchfork";
  if (key === "mist" || key === "misted") return "spray_bottle";
  if (key === "water test" || key === "water tested") return "aquarium";
  if (key === "clean" || key === "cleaned") return "broom";
  if (key === "check" || key === "checked") return "clipboard";
  if (key === "play") return "tennis_ball";
  if (key === "groom" || key === "grooming") return "brush";
  if (key === "litter") return "litter_box";
  if (key === "nail") return "nail_clipper";
  if (key === "harvest") return "harvest_basket";
  if (key === "garden") return "carrot";
  const garden = GARDEN[key];
  if (garden) return garden;
  if (key === "weigh" || key === "weight") return "scale";
  if (key === "measure" || key === "measured") return "clipboard";
  if (key === "vet" || key === "vet visit" || key === "appointment") return "stethoscope";
  const harvest = harvestDefault(key);
  if (harvest) return harvest;
  if (key === "med" || key === "meds" || key === "medication" || key === "medicine") return "pill_bottle";
  if (key === "vaccination") return "syringe";
  if (key === "birthday") return "birthday";
  return "calendar";
}

/** ActionIcons.harvestDefault at 415d6522. Empty when the kind is not a harvest. */
export function harvestDefault(kind: string): string {
  const key = kind.trim().toLowerCase();
  if (key === "eggs" || key === "egg") return "eggs_three";
  if (key === "milk") return "milk_bottle";
  if (key === "honey") return "honey_jar";
  if (key.includes("wool") || key === "fiber" || key === "fibre" || key === "fleece") return "wool_ball";
  if (key === "meat" || key === "beef" || key === "pork" || key === "chicken") return "meat_steak";
  if (key === "fish") return "fish_whole";
  if (key === "feathers" || key === "feather") return "feather_single";
  if (key === "fur" || key === "pelt" || key === "hide") return "fur_pelt";
  if (key === "cheese") return "other_cheese_wedge";
  if (key === "butter") return "other_butter";
  if (key.includes("compost") || key.includes("manure")) return "compost_pile_steam";
  if (key === "candle" || key === "beeswax") return "other_candle";
  if (key === "leather") return "other_leather";
  if (key === "antler" || key === "antlers") return "other_antlers";
  return "";
}

/** Every key defaultKey can return. A missing glyph fails the icon test. */
export const ACTION_ICON_KEYS = [
  "dog_walk",
  "bath",
  "food_bowl",
  "water_bowl",
  "pitchfork",
  "spray_bottle",
  "aquarium",
  "broom",
  "clipboard",
  "tennis_ball",
  "brush",
  "litter_box",
  "nail_clipper",
  "harvest_basket",
  "carrot",
  "garden_compost_tumbler",
  "garden_hoe",
  "garden_pruning_shears",
  "garden_pump_sprayer",
  "garden_dibber",
  "garden_row_cover",
  "garden_drip_line",
  "garden_soil_test_kit",
  "tank_water_bucket",
  "garden_rain_barrel",
  "garden_seedling_pot",
  "scale",
  "stethoscope",
  "eggs_three",
  "milk_bottle",
  "honey_jar",
  "wool_ball",
  "meat_steak",
  "fish_whole",
  "feather_single",
  "fur_pelt",
  "other_cheese_wedge",
  "other_butter",
  "compost_pile_steam",
  "other_candle",
  "other_leather",
  "other_antlers",
  "pill_bottle",
  "syringe",
  "birthday",
  "calendar",
] as const;

/** ActionIcons.humanize: a kind heading, not the raw key. */
export function kindLabel(kind: string | null | undefined): string {
  const raw = (kind ?? "").trim().toLowerCase();
  if (!raw) return "Other";
  if (raw === "ph check") return "pH check";
  return raw
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
