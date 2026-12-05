/**
 * Display labels for stored plant enums.
 * Planting.java methods/stages/status; strings_garden.xml planting_method_* and growing_method_*.
 * GrowingMethod.java codes: soil, container, raised_bed, greenhouse, indoor, hydroponic.
 */

const LABELS: Record<string, string> = {
  direct_sow: "Direct sow",
  start_indoors: "Start indoors",
  transplant: "Transplant",
  bought_start: "Bought start",
  existing: "Already growing",
  soil: "Soil",
  container: "Container",
  raised_bed: "Raised bed",
  greenhouse: "Greenhouse",
  indoor: "Indoor / House plant",
  hydroponic: "Hydroponic",
  active: "Active",
  done: "Done",
  failed: "Failed",
  plants: "plants",
  seeds: "seeds",
  "row-ft": "row-ft",
  "sq-ft": "sq-ft",
};

export function enumLabel(value: string): string {
  const raw = value.trim();
  if (!raw) return "";
  const known = LABELS[raw] ?? LABELS[raw.toLowerCase()];
  if (known) return known;
  if (raw.includes("_")) {
    return raw
      .split("_")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }
  return raw;
}
