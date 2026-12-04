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
  if (key === "harvest") return "apple";
  if (key === "garden") return "carrot";
  const garden = GARDEN[key];
  if (garden) return garden;
  if (key === "weigh" || key === "weight") return "scale";
  if (key === "measure" || key === "measured") return "clipboard";
  if (key === "vet" || key === "vet visit" || key === "appointment") return "stethoscope";
  if (key === "med" || key === "meds" || key === "medication" || key === "medicine") return "pill_bottle";
  if (key === "vaccination") return "syringe";
  if (key === "birthday") return "birthday";
  return "calendar";
}
