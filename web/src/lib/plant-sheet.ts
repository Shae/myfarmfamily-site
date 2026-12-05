/**
 * Plant type Data tab.
 * PlantTypeFragment.paintSheet / fieldRow reads the template order.
 * PetTemplates.plantFor falls back to plant_default.
 * Field labels and choice options are the live plant_default template.
 * PlantPetSafetyMatch.scientificName uses the type profile, then the starter.
 */

export type SheetLine = { section: string; label: string; value: string };

type Choice = { id: string; label: string };

const CHOICES: Record<string, Choice[]> = {
  category: [
    { id: "vegetable", label: "Vegetable" },
    { id: "herb", label: "Herb" },
    { id: "fruit", label: "Fruit" },
    { id: "berry", label: "Berry" },
    { id: "tree", label: "Tree" },
    { id: "flower-edible", label: "Flower" },
    { id: "microgreens", label: "Microgreens & sprouts" },
    { id: "other", label: "Other" },
  ],
  life_cycle: [
    { id: "annual", label: "Annual" },
    { id: "biennial", label: "Biennial" },
    { id: "perennial", label: "Perennial" },
  ],
  rotation_group: [
    { id: "brassica", label: "Brassica" },
    { id: "solanaceae", label: "Nightshade" },
    { id: "cucurbit", label: "Cucurbit" },
    { id: "legume", label: "Legume" },
    { id: "allium", label: "Allium" },
    { id: "umbellifer", label: "Umbellifer / carrot family" },
    { id: "chenopod", label: "Beet family" },
    { id: "asteraceae", label: "Aster family" },
    { id: "poaceae", label: "Grass / corn" },
    { id: "rose", label: "Rose family" },
    { id: "mint", label: "Mint family" },
    { id: "other", label: "Other" },
  ],
  nutrient_need: [
    { id: "light", label: "Light" },
    { id: "medium", label: "Medium" },
    { id: "heavy", label: "Heavy" },
  ],
  sun: [
    { id: "full", label: "Full sun" },
    { id: "full_or_part", label: "Full sun or part shade" },
    { id: "part", label: "Part shade" },
    { id: "shade", label: "Shade" },
  ],
  water: [
    { id: "low", label: "Low" },
    { id: "med", label: "Medium" },
    { id: "high", label: "High" },
  ],
  support: [
    { id: "none", label: "None" },
    { id: "cage", label: "Cage" },
    { id: "stake", label: "Stake" },
    { id: "trellis", label: "Trellis" },
    { id: "pole", label: "Pole" },
  ],
  growth_habit: [
    { id: "determinate", label: "Determinate" },
    { id: "indeterminate", label: "Indeterminate" },
    { id: "semi-determinate", label: "Semi-determinate" },
    { id: "bush", label: "Bush" },
    { id: "pole", label: "Pole" },
    { id: "vining", label: "Vining" },
    { id: "upright", label: "Upright" },
    { id: "spreading", label: "Spreading" },
    { id: "clumping", label: "Clumping" },
  ],
  fruit_size: [
    { id: "tiny", label: "Tiny" },
    { id: "small", label: "Small" },
    { id: "medium", label: "Medium" },
    { id: "large", label: "Large" },
    { id: "very_large", label: "Very large" },
  ],
  dtm_from: [
    { id: "seed", label: "Sowing" },
    { id: "transplant", label: "Transplant" },
  ],
  start_method: [
    { id: "direct_sow", label: "Direct sow" },
    { id: "start_indoors", label: "Start indoors" },
    { id: "transplant", label: "Transplant / plant out" },
    { id: "either", label: "Either direct sow or start indoors" },
  ],
  frost_tolerance: [
    { id: "tender", label: "Tender" },
    { id: "half_hardy", label: "Half-hardy" },
    { id: "hardy", label: "Hardy" },
  ],
  pollination: [
    { id: "self", label: "Self-fertile" },
    { id: "needs_partner", label: "Needs a second variety" },
    { id: "needs_pollinators", label: "Needs insect pollinators" },
    { id: "wind", label: "Wind-pollinated" },
  ],
  harvest_unit: [
    { id: "lb", label: "Pounds" },
    { id: "oz", label: "Ounces" },
    { id: "each", label: "Each" },
    { id: "bunch", label: "Bunch" },
    { id: "pint", label: "Pint" },
    { id: "quart", label: "Quart" },
    { id: "stem", label: "Stem" },
  ],
};

const FIELDS: { section: string; id: string; label: string }[] = [
  ["Identity", "common_name", "Common name"],
  ["Identity", "scientific_name", "Scientific name"],
  ["Identity", "variety", "Variety / cultivar"],
  ["Identity", "description", "Description"],
  ["Identity", "category", "Category"],
  ["Identity", "family", "Botanical family"],
  ["Identity", "life_cycle", "Life cycle"],
  ["Identity", "rotation_group", "Rotation group"],
  ["Identity", "nutrient_need", "Feeder class"],
  ["Identity", "edible_parts", "Edible parts"],
  ["Identity", "notes", "Notes"],
  ["Growing", "sun", "Sun"],
  ["Growing", "water", "Water"],
  ["Growing", "soil", "Soil"],
  ["Growing", "ph_min", "pH from"],
  ["Growing", "ph_max", "pH to"],
  ["Growing", "spacing_in_row_in_min", "In-row spacing from"],
  ["Growing", "spacing_in_row_in_max", "In-row spacing to"],
  ["Growing", "spacing_rows_in_min", "Row spacing from"],
  ["Growing", "spacing_rows_in_max", "Row spacing to"],
  ["Growing", "sow_depth_in_min", "Sow depth from"],
  ["Growing", "sow_depth_in_max", "Sow depth to"],
  ["Growing", "thin_to_in", "Thin to"],
  ["Growing", "plants_per_sqft", "Plants per square foot"],
  ["Growing", "height_in_min", "Height from"],
  ["Growing", "height_in_max", "Height to"],
  ["Growing", "spread_in_min", "Spread from"],
  ["Growing", "spread_in_max", "Spread to"],
  ["Growing", "support", "Support"],
  ["Growing", "growth_habit", "Growth habit"],
  ["Growing", "fruit_color", "Fruit color"],
  ["Growing", "fruit_size", "Fruit size"],
  ["Timing", "days_to_germination_min", "Days to sprout from"],
  ["Timing", "days_to_germination_max", "Days to sprout to"],
  ["Timing", "days_to_maturity_min", "Days to maturity from"],
  ["Timing", "days_to_maturity_max", "Days to maturity to"],
  ["Timing", "dtm_from", "Maturity counted from"],
  ["Timing", "start_method", "Usual start"],
  ["Timing", "weeks_indoor_before", "Start indoors, weeks before last frost"],
  ["Timing", "transplant_offset_weeks", "Transplant, weeks from last frost"],
  ["Timing", "direct_sow_offset_weeks", "Direct sow, weeks from last frost"],
  ["Timing", "frost_tolerance", "Frost tolerance"],
  ["Timing", "fall_crop_allowed", "Fall crop"],
  ["Timing", "weeks_before_first_frost", "Fall start, weeks before first frost"],
  ["Timing", "harvest_period_days", "Harvest window"],
  ["Timing", "succession_interval_days", "Succession interval"],
  ["Timing", "harvest_season_start_month", "Typical harvest season from (month)"],
  ["Timing", "harvest_season_end_month", "Typical harvest season to (month)"],
  ["Climate", "zone_min", "USDA zone from"],
  ["Climate", "zone_max", "USDA zone to"],
  ["Climate", "min_soil_temp_f", "Minimum soil temperature to sow"],
  ["Climate", "years_to_bearing_min", "Years to first harvest from"],
  ["Climate", "years_to_bearing_max", "Years to first harvest to"],
  ["Climate", "chill_hours_min", "Chill hours from"],
  ["Climate", "chill_hours_max", "Chill hours to"],
  ["Climate", "pollination", "Pollination"],
  ["Climate", "seed_viability_years", "Seed stays good about"],
  ["Companions", "companions", "Good companions"],
  ["Companions", "avoid", "Avoid planting with"],
  ["Companions", "beneficials", "Beneficials that help"],
  ["Care notes", "watering_notes", "Watering"],
  ["Care notes", "feeding_notes", "Feeding"],
  ["Care notes", "pruning_support_notes", "Pruning and support"],
  ["Care notes", "harvest_signs", "Harvest signs"],
  ["Care notes", "harvest_tips", "Harvest tips"],
  ["Care notes", "storage", "Storage"],
  ["Care notes", "typical_yield", "Typical yield (note)"],
  ["Pests and diseases", "pests_text", "Pests"],
  ["Pests and diseases", "diseases_text", "Diseases"],
  ["Suggested care", "care_water", "Water"],
  ["Suggested care", "care_fertilize", "Fertilize"],
  ["Suggested care", "care_weed", "Weed"],
  ["Suggested care", "care_prune", "Prune"],
  ["Suggested care", "care_pest_check", "Pest check"],
  ["Suggested care", "care_mulch", "Mulch"],
  ["Suggested care", "care_thin", "Thin"],
  ["Suggested care", "default_care", "Other care"],
  ["Harvest", "harvest_unit", "Default harvest unit"],
  ["Harvest", "produce_item", "Produce name"],
].map(([section, id, label]) => ({ section, id, label }));

const FIELD_IDS = new Set(FIELDS.map((field) => field.id));

/** strings_board.xml board_value_empty. PlantTypeFragment.fieldRow uses this when the value is blank. */
export const EMPTY_FIELD = "—";

export function mergedProfile(type: Record<string, unknown>, starter: Record<string, unknown> | null): Record<string, unknown> {
  const base = objectOf(starter?.profile_fields);
  const overlay = objectOf(type.profile_fields);
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(overlay)) {
    if (present(value)) merged[key] = value;
  }
  if (!present(merged.scientific_name) && text(starter?.scientific_name)) merged.scientific_name = text(starter?.scientific_name);
  if (!present(merged.common_name) && text(starter?.common_name)) merged.common_name = text(starter?.common_name);
  return merged;
}

export function scientificName(type: Record<string, unknown>, starter: Record<string, unknown> | null): string {
  return displayRaw(mergedProfile(type, starter).scientific_name);
}

export function sheetLines(type: Record<string, unknown>, starter: Record<string, unknown> | null): SheetLine[] {
  const profile = mergedProfile(type, starter);
  const lines: SheetLine[] = [];
  for (const field of FIELDS) {
    const value = displayField(field.id, profile[field.id]) || EMPTY_FIELD;
    lines.push({ section: field.section, label: field.label, value });
  }
  for (const [key, raw] of Object.entries(profile)) {
    if (FIELD_IDS.has(key)) continue;
    const value = displayRaw(raw);
    if (value) lines.push({ section: "Identity", label: key.replace(/_/g, " "), value });
  }
  return lines;
}

export function varietyNote(type: Record<string, unknown>, starter: Record<string, unknown> | null): string {
  if (text(type.variety_slug)) return "";
  const name = text(starter?.common_name) || text(type.name);
  if (!name) return "";
  return `Using general ${name} info. We couldn't find details specific to this variety.`;
}

function displayField(id: string, raw: unknown): string {
  const value = unwrap(raw);
  if (value == null) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return careLine(value);
  const textValue = String(value).trim();
  if (!textValue) return "";
  const choice = CHOICES[id]?.find((option) => option.id === textValue);
  return choice?.label ?? textValue;
}

function displayRaw(raw: unknown): string {
  const value = unwrap(raw);
  if (value == null || typeof value === "object") return "";
  return String(value).trim();
}

function careLine(value: object): string {
  const row = value as { n?: unknown; unit?: unknown };
  const count = Number(row.n);
  const unit = text(row.unit);
  if (!unit || !Number.isFinite(count) || count <= 0) return "";
  return count === 1 ? `Every ${unit}` : `Every ${count} ${unit}s`;
}

function unwrap(raw: unknown): unknown {
  if (raw && typeof raw === "object" && "v" in raw && !("n" in raw)) {
    return (raw as { v: unknown }).v;
  }
  return raw;
}

function present(raw: unknown): boolean {
  const value = unwrap(raw);
  if (value == null) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return true;
  return typeof value === "object";
}

function objectOf(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
