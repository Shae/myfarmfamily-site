"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { FarmIcon, hasActionIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { loadAreas, loadPetSafety, loadPlantCatalog, loadPlantPool, loadPlantStarter, loadPlantVariety, loadPlantings, loadSeedLots, textOf } from "@/lib/farm-records";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { kidFeatureHidden } from "@/lib/key-session";
import { plantIconKey } from "@/lib/plant-icons";
import { activePlantingCounts, plantList, type PlantRow } from "@/lib/plant-list";
import { lookupAttribution, nameHits, speciesSheet, varietySheet, type NameHit, type SpeciesSheet } from "@/lib/plant-lookup";
import { buildNeedList, needDateLine, type NeedLot, type NeedPlanting, type NeedType } from "@/lib/plant-needs";
import { plantSlotLine } from "@/lib/plant-pool";
import { enumLabel } from "@/lib/plant-labels";
import { PET_SAFETY_LINES, safetyForName, safetyLine, safetyRows, safetyWarns } from "@/lib/plant-safety";
import { scientificName, sheetLines, varietyNote } from "@/lib/plant-sheet";
import { readPreview, withPreview } from "@/lib/preview";
import { loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { getSupabase } from "@/lib/supabase";
import { pullPlantStarterUpdates, savePlanting, savePlantType, stampPlant, type PlantingDraft } from "@/lib/writes";

const METHODS = [
  { value: "direct_sow", label: "Direct sow" },
  { value: "start_indoors", label: "Start indoors" },
  { value: "transplant", label: "Transplant" },
  { value: "bought_start", label: "Bought start" },
  { value: "existing", label: "Already growing" },
];

const STAGES = ["Planned", "Sown", "Sprouted", "Transplanted", "Established", "Growing", "Flowering", "Fruiting", "Harvesting", "Done", "Failed"].map((label) => ({ value: label, label }));

export function PlantsBoard() {
  const kid = useKidLocked();
  const params = useSearchParams();
  const router = useRouter();
  const client = useQueryClient();
  const types = useQuery({ queryKey: ["plant-catalog"], queryFn: loadPlantCatalog });
  const plantings = useQuery({ queryKey: ["plantings"], queryFn: loadPlantings });
  const pool = useQuery({ queryKey: ["plant-pool"], queryFn: loadPlantPool });
  const safety = useQuery({ queryKey: ["plant-safety"], queryFn: loadPetSafety });
  const seeds = useQuery({ queryKey: ["seed-lots"], queryFn: loadSeedLots });
  const areas = useQuery({ queryKey: ["areas"], queryFn: loadAreas });
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<"archive" | "trash" | null>(null);

  if (kid) {
    return (
      <div data-screen="plants">
        <h1 className="mt-0 text-3xl font-bold">Plants</h1>
        <p>That screen is not in My Farm Family.</p>
      </div>
    );
  }

  const rows = types.data?.rows ?? [];
  const plantingRows = plantings.data?.rows ?? [];
  const view = params.get("view") ?? "";
  const popup = params.get("popup") ?? "";
  const typeId = (params.get("type") ?? "").trim();
  const plantingId = (params.get("planting") ?? params.get("id") ?? "").trim();
  const tab = params.get("tab") === "current" ? "current" : "data";
  const typeRow = rows.find((row) => String(row.id ?? "") === typeId);
  const planting = plantingRows.find((row) => String(row.id ?? "") === plantingId);
  const activeRows = rows.filter((row) => !stamp(row, "archived_at") && !stamp(row, "removed_at"));
  const slot = plantSlotLine(pool.data?.pool ?? null, activeRows.length);
  const canAdd = !kidFeatureHidden("add_plant_type", false);

  function go(query: Record<string, string>) {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value) next.set(key, value);
    }
    const suffix = next.toString();
    router.push(withPreview(suffix ? `/app/section/plants/?${suffix}` : "/app/section/plants/"));
  }

  async function refresh() {
    await client.invalidateQueries({ queryKey: ["plant-catalog"] });
    await client.invalidateQueries({ queryKey: ["plantings"] });
    await client.invalidateQueries({ queryKey: ["plant-pool"] });
  }

  return (
    <div data-screen="plants">
      <h1 className="mt-0 text-3xl font-bold">{titleFor(view, typeRow, planting)}</h1>
      {planting ? (
        <PlantingPage
          row={planting}
          typeName={textOf(rows.find((item) => String(item.id) === String(planting.plant_type_id)) ?? {}, ["name"], "Plant")}
          onEdit={() => go({ planting: plantingId, popup: "edit" })}
          onArchive={() => setConfirm("archive")}
          onTrash={() => setConfirm("trash")}
        />
      ) : typeRow ? (
        <TypePage
          row={typeRow}
          tab={tab}
          plantings={plantingRows.filter((item) => String(item.plant_type_id ?? "") === typeId)}
          safety={safetyRows(safety.data?.rows ?? [])}
          onTab={(next) => go({ type: typeId, tab: next })}
          onPlanting={(id) => go({ planting: id })}
          onEdit={() => go({ type: typeId, popup: "edit-type" })}
          onAddPlanting={() => go({ type: typeId, popup: "edit", planting: "" })}
          onArchive={() => setConfirm("archive")}
          onTrash={() => setConfirm("trash")}
        />
      ) : (
        <ListPage
          view={view}
          slot={view === "archived" || view === "pending" ? "" : slot}
          rows={rowsFor(view, rows)}
          plantings={plantingRows}
          seeds={seeds.data?.rows ?? []}
          safety={safetyRows(safety.data?.rows ?? [])}
          search={search}
          canAdd={canAdd}
          onOpen={(id) => go({ type: id })}
          onSearch={() => go({ popup: "search", view })}
          onAdd={() => go({ popup: "add" })}
          onView={(next) => go({ view: next })}
          menuOpen={params.get("menu") === "1"}
          onMenu={() => go({ menu: "1", view })}
          onMenuClose={() => go(view ? { view } : {})}
        />
      )}
      {note ? <p>{note}</p> : null}
      {types.data?.error ? <p className="card">{types.data.error}</p> : null}
      {popup === "search" ? (
        <FormPopup title="Search plants" onClose={() => go(view ? { view } : {})}>
          <TextField label="Plant name" value={search} onChange={setSearch} />
        </FormPopup>
      ) : null}
      {popup === "add" && canAdd ? (
        <AddTypePopup
          onClose={() => go({})}
          onSaved={async (message) => {
            setNote(message);
            await refresh();
            go({});
          }}
        />
      ) : null}
      {popup === "edit" && types.data && plantings.data && (!plantingId || planting) ? (
        <PlantingPopup
          key={plantingId || "new"}
          row={planting}
          types={activeRows}
          areas={areas.data?.rows ?? []}
          typeId={typeId || textOf(planting ?? {}, ["plant_type_id"])}
          onClose={() => go(plantingId ? { planting: plantingId } : typeId ? { type: typeId, tab: "current" } : {})}
          onSaved={async (message) => {
            setNote(message);
            await refresh();
            go(plantingId ? { planting: plantingId } : {});
          }}
        />
      ) : null}
      {popup === "edit-type" && typeRow ? (
        <TypePopup
          row={typeRow}
          onClose={() => go({ type: typeId, tab })}
          onSaved={async (message) => {
            setNote(message);
            await refresh();
            go({ type: typeId, tab });
          }}
        />
      ) : null}
      {confirm ? (
        <FormPopup title={confirm === "trash" ? "Delete" : "Archive"} onClose={() => setConfirm(null)}>
          <p>{confirm === "trash" ? "Move this to trash? It stays in Pending until you restore it." : "Archive this? You can restore it from Archived plants."}</p>
          <button
            type="button"
            className={confirm === "trash" ? "btn danger" : "btn ghost"}
            onClick={() => {
              const table = planting ? "plantings" : "plant_types";
              const id = planting ? plantingId : typeId;
              void stampPlant(table, id, confirm).then(async (result) => {
                setNote(result.ok ? "" : result.message);
                setConfirm(null);
                if (result.ok) {
                  await refresh();
                  go(confirm === "trash" ? { view: "pending" } : { view: "archived" });
                }
              });
            }}
          >
            {confirm === "trash" ? "Delete" : "Archive"}
          </button>
        </FormPopup>
      ) : null}
    </div>
  );
}

function ListPage({
  view,
  slot,
  rows,
  plantings,
  seeds,
  safety,
  search,
  canAdd,
  onOpen,
  onSearch,
  onAdd,
  onView,
  menuOpen,
  onMenu,
  onMenuClose,
}: {
  view: string;
  slot: string;
  rows: Record<string, unknown>[];
  plantings: Record<string, unknown>[];
  seeds: Record<string, unknown>[];
  safety: ReturnType<typeof safetyRows>;
  search: string;
  canAdd: boolean;
  onOpen: (id: string) => void;
  onSearch: () => void;
  onAdd: () => void;
  onView: (view: string) => void;
  menuOpen: boolean;
  onMenu: () => void;
  onMenuClose: () => void;
}) {
  const counts = activePlantingCounts(plantings);
  const items = plantList(rows.map(plantRow), counts, search);
  const shown = items.some((item) => item.kind === "row");
  const needs = buildNeedList(plantings.map(needPlanting), seeds.map(needLot), needTypes(rows), todayIso());
  return (
    <>
      {slot ? <p className="text-sm text-muted" data-slot-label>{slot}</p> : null}
      <div className="plant-toolbar">
        <button type="button" className="btn quiet" aria-label="Search plants" onClick={onSearch}>Search</button>
        {canAdd ? <button type="button" className="btn" onClick={onAdd}>Add a plant type</button> : null}
        <span className="relative">
          <button type="button" className="btn quiet" aria-label="More" aria-expanded={menuOpen} onClick={onMenu}>⋮</button>
          {menuOpen ? (
            <>
              <button type="button" className="mini-menu-scrim" aria-label="Close menu" onClick={onMenuClose} />
              <div className="mini-menu" role="menu" data-menu="plants">
                <Link href={withPreview("/app/section/garden-calendar/")} role="menuitem">Calendar</Link>
                <button type="button" role="menuitem" onClick={() => onView("seeds")}>Plant stock</button>
                <button type="button" role="menuitem" onClick={() => onView("needs")}>Need list</button>
                <button type="button" role="menuitem" onClick={() => onView("archived")}>Archived plant types</button>
                <button type="button" role="menuitem" onClick={() => onView("pending")}>Pending removal</button>
              </div>
            </>
          ) : null}
        </span>
      </div>
      {view !== "archived" && view !== "pending" && view !== "seeds" ? (
        <button type="button" className="card plant-row" onClick={() => onView("needs")}>
          <FarmIcon name="garden_seed_packet" size={32} />
          <span>
            <strong className="block text-lg">Need list</strong>
            <span className="block text-sm text-muted">{needs.length === 0 ? "Nothing short for scheduled plantings." : `${needs.length} short`}</span>
          </span>
        </button>
      ) : null}
      {view === "needs" ? <NeedList groups={needs} /> : null}
      {view === "seeds" ? <SeedList rows={seeds} /> : null}
      {view !== "needs" && view !== "seeds" ? (
        <>
          {!shown ? <p className="card">{search ? "No plants match that search." : emptyCopy(view)}</p> : null}
          <div className="plant-grid">
            {items.map((item) =>
              item.kind === "header" ? (
                <h2 key={item.title} className="plant-span">{item.title}</h2>
              ) : (
                <button key={item.id} type="button" className="plant-card card" onClick={() => onOpen(item.id)}>
                  <FarmIcon name={iconFor(rows.find((row) => String(row.id) === item.id))} size={32} />
                  <span className="min-w-0 flex-1 text-left">
                    <strong className="block text-lg">{item.title}</strong>
                    {item.secondary ? <span className="block text-sm text-muted">{item.secondary}</span> : null}
                  </span>
                  {safetyWarns(safetyForName(safety, scientificOf(rows.find((row) => String(row.id) === item.id) ?? {}))) ? (
                    <span className="text-sm">Pet safety</span>
                  ) : null}
                  {item.active > 0 ? <span className="text-sm text-muted">{item.active}</span> : null}
                </button>
              ),
            )}
          </div>
        </>
      ) : null}
    </>
  );
}

function TypePage({
  row,
  tab,
  plantings,
  safety,
  onTab,
  onPlanting,
  onEdit,
  onAddPlanting,
  onArchive,
  onTrash,
}: {
  row: Record<string, unknown>;
  tab: "data" | "current";
  plantings: Record<string, unknown>[];
  safety: ReturnType<typeof safetyRows>;
  onTab: (tab: "data" | "current") => void;
  onPlanting: (id: string) => void;
  onEdit: () => void;
  onAddPlanting: () => void;
  onArchive: () => void;
  onTrash: () => void;
}) {
  const starterId = textOf(row, ["starter_id"]);
  const slug = textOf(row, ["variety_slug"]);
  const starter = useQuery({
    queryKey: ["plant-starter", starterId],
    queryFn: () => loadPlantStarter(starterId),
    enabled: Boolean(starterId),
  });
  const variety = useQuery({
    queryKey: ["plant-variety", starterId, slug],
    queryFn: () => loadPlantVariety(starterId, slug),
    enabled: Boolean(starterId && slug),
  });
  const current = plantings.filter((item) => !stamp(item, "archived_at") && !stamp(item, "removed_at"));
  const lines = sheetLines(row, starter.data ?? null);
  const note = varietyNote(row, starter.data ?? null);
  const matched = safetyForName(safety, scientificName(row, starter.data ?? null));
  const reports = reportPairs(variety.data?.field_sources);
  const sections = lines.reduce<{ title: string; lines: typeof lines }[]>((groups, line) => {
    const last = groups[groups.length - 1];
    if (last && last.title === line.section) last.lines.push(line);
    else groups.push({ title: line.section, lines: [line] });
    return groups;
  }, []);
  return (
    <>
      <div className="mff-segment" role="group" aria-label="Plant type">
        <button type="button" aria-pressed={tab === "data"} onClick={() => onTab("data")}>Data</button>
        <button type="button" aria-pressed={tab === "current"} onClick={() => onTab("current")}>Current</button>
      </div>
      <p className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={onEdit}>Edit</button>
        <button type="button" className="btn ghost" onClick={onArchive}>Archive</button>
        <button type="button" className="btn danger" onClick={onTrash}>Delete</button>
        {tab === "current" ? <button type="button" className="btn ghost" onClick={onAddPlanting}>Add a planting</button> : null}
      </p>
      {tab === "data" ? (
        <div data-plant-tab="data">
          <p className="flex items-center gap-3">
            <FarmIcon name={iconFor(row)} size={32} />
            <span>{note || textOf(row, ["variety_slug"]) || "No variety yet"}</span>
          </p>
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl">{section.title}</h2>
              <dl className="grid gap-2">
                {section.lines.map((field) => (
                  <div key={`${section.title}-${field.label}`}>
                    <dt className="text-sm text-muted">{field.label}</dt>
                    <dd className="m-0">{field.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          {reports.length > 0 ? (
            <>
              <h2 className="text-xl">Field reports</h2>
              <dl>
                {reports.map((field) => (
                  <div key={field.label}>
                    <dt className="text-sm text-muted">{field.label}</dt>
                    <dd className="m-0">{field.value}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : null}
          <section data-pet-safety>
            <h2 className="text-xl">Pet safety</h2>
            {matched.map((item) => {
              const line = safetyLine(item);
              if (!line) return null;
              return (
                <article key={item.species} className="card">
                  <strong>{line}</strong>
                  {item.parts ? <p className="m-0">{item.parts}</p> : null}
                  {item.signs ? <p className="m-0">{item.signs}</p> : null}
                  {item.sourceName ? <p className="m-0 text-sm text-muted">{item.sourceName}</p> : null}
                </article>
              );
            })}
            {PET_SAFETY_LINES.map((line) => <p key={line} className="text-sm text-muted">{line}</p>)}
          </section>
        </div>
      ) : (
        <div data-plant-tab="current">
          {current.length === 0 ? <p className="card">No current plantings.</p> : null}
          {current.map((item) => (
            <button key={String(item.id)} type="button" className="plant-row card" onClick={() => onPlanting(String(item.id))}>
              <span className="text-left">
                <strong className="block text-lg">{textOf(item, ["label"], "Planting")}</strong>
                <span className="block text-sm text-muted">{[enumLabel(textOf(item, ["stage"])), enumLabel(textOf(item, ["method"]))].filter(Boolean).join(" · ")}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function PlantingPage({
  row,
  typeName,
  onEdit,
  onArchive,
  onTrash,
}: {
  row: Record<string, unknown>;
  typeName: string;
  onEdit: () => void;
  onArchive: () => void;
  onTrash: () => void;
}) {
  const fields = [
    ["Plant", typeName],
    ["Stage", enumLabel(textOf(row, ["stage"]))],
    ["Status", enumLabel(textOf(row, ["status"]))],
    ["Method", enumLabel(textOf(row, ["method"]))],
    ["Started", textOf(row, ["started_on"])],
    ["Count", textOf(row, ["count_start"])],
    ["Unit", enumLabel(textOf(row, ["unit"]))],
    ["Harvest", [textOf(row, ["expected_harvest_start"]), textOf(row, ["expected_harvest_end"])].filter(Boolean).join(" – ")],
    ["Growing method", enumLabel(textOf(row, ["growing_method"]))],
    ["Target harvest", textOf(row, ["target_harvest_on"])],
    ["Notes", textOf(row, ["notes"])],
  ].filter((field) => field[1]);
  return (
    <div data-screen="planting">
      <p className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={onEdit}>Edit</button>
        <button type="button" className="btn ghost" onClick={onArchive}>Archive</button>
        <button type="button" className="btn danger" onClick={onTrash}>Delete</button>
      </p>
      <dl className="grid gap-2">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="m-0">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function NeedList({ groups }: { groups: ReturnType<typeof buildNeedList> }) {
  const today = todayIso();
  if (groups.length === 0) return <p className="card">Nothing short for scheduled plantings.</p>;
  return (
    <div>
      {groups.map((group) => (
        <article key={group.key} className="card">
          <strong>{[group.name, group.variety].filter(Boolean).join(" ")}</strong>
          <p className="m-0 text-sm text-muted">{group.shortfall} {group.unit} short · {group.onHand} on hand</p>
          {group.plantings.map((row) => (
            <p key={row.id} className="m-0 text-sm">{row.label} · {needDateLine(today, row.plantOn)}</p>
          ))}
        </article>
      ))}
    </div>
  );
}

function SeedList({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) return <p className="card">No seeds on hand.</p>;
  return (
    <div>
      {rows.map((row) => (
        <article key={String(row.id)} className="card">
          <strong>{textOf(row, ["brand", "lot_code"], "Seed lot")}</strong>
          <p className="m-0 text-sm text-muted">{[textOf(row, ["form"]), textOf(row, ["qty_on_hand"]), textOf(row, ["unit"])].filter(Boolean).join(" · ")}</p>
        </article>
      ))}
    </div>
  );
}

function AddTypePopup({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void }) {
  const [query, setQuery] = useState(readPreview() ? "Tomato" : "");
  const [hits, setHits] = useState<NameHit[]>([]);
  const [credit, setCredit] = useState("");
  const [sheet, setSheet] = useState<SpeciesSheet | null>(null);
  const [variety, setVariety] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (readPreview()) void lookup();
    // Preview screenshots open this popup already filled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function lookup() {
    setMessage("");
    if (readPreview()) {
      const data = {
        attribution: "Names from the USDA PLANTS Database (public domain)",
        results: [{ name: "Solanum lycopersicum", common: "Tomato", rank: "species", starter_id: "tomato" }],
      };
      setHits(nameHits(data));
      setCredit(lookupAttribution(data));
      return;
    }
    const { data, error } = await getSupabase().functions.invoke("plant-name-lookup", { body: { q: query } });
    if (error) {
      setMessage("Couldn't look up that name.");
      return;
    }
    setHits(nameHits(data));
    setCredit(lookupAttribution(data));
    if (nameHits(data).length === 0) setMessage("No names matched.");
  }
  async function pick(hit: NameHit) {
    setMessage("");
    if (readPreview()) {
      setSheet({
        name: "Tomato",
        starterId: "tomato",
        icon: "tomato",
        category: "vegetable",
        scientific: hit.name,
        fields: { common_name: "Tomato", scientific_name: hit.name },
      });
      return;
    }
    const { data, error } = await getSupabase().functions.invoke("plant-species-pull", { body: { botanical_name: hit.name, mode: "lookup" } });
    if (error) {
      setMessage("Couldn't open that plant sheet.");
      return;
    }
    const next = speciesSheet(data, hit);
    const starter = next.starterId ? await loadPlantStarter(next.starterId) : null;
    if (starter) {
      next.name = textOf(starter, ["name"], next.name);
      next.icon = textOf(starter, ["icon"]) || next.icon;
      next.category = textOf(starter, ["category"]) || next.category;
      const profile = starter.profile_fields;
      if (profile && typeof profile === "object") next.fields = { ...(profile as Record<string, unknown>), ...next.fields };
    }
    setSheet(next);
  }
  async function pullVariety() {
    if (!sheet || !variety.trim()) return;
    if (readPreview()) {
      setSheet({ ...sheet, fields: { ...sheet.fields, variety: variety.trim() } });
      return;
    }
    const { data, error } = await getSupabase().functions.invoke("plant-variety-pull", {
      body: { crop_slug: sheet.starterId, variety_name: variety.trim(), mode: "lookup" },
    });
    if (error) {
      setMessage("Couldn't look up that variety.");
      return;
    }
    const found = varietySheet(data);
    if (!found) {
      setMessage("That variety isn't in the library.");
      return;
    }
    setSheet({ ...sheet, fields: { ...sheet.fields, ...found.fields, variety: found.name || variety.trim() } });
  }
  return (
    <FormPopup title="Add a plant type" onClose={onClose}>
      <div data-popup="add-type">
        <TextField label="Plant name" value={query} onChange={setQuery} />
        <button type="button" className="btn" onClick={() => void lookup()}>Look up</button>
        {credit ? <p className="text-sm text-muted">{credit}</p> : null}
        {hits.map((hit) => (
          <button key={hit.name} type="button" className="plant-row card" onClick={() => void pick(hit)}>
            <span className="text-left">
              <strong className="block">{hit.common || hit.name}</strong>
              <span className="block text-sm text-muted">{hit.name}</span>
            </span>
          </button>
        ))}
        {sheet ? (
          <>
            <p>{sheet.name} · {sheet.scientific}</p>
            <TextField label="Variety" value={variety} onChange={setVariety} />
            <button type="button" className="btn ghost" onClick={() => void pullVariety()}>Look up variety</button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                void savePlantType({
                  name: sheet.name,
                  category: sheet.category,
                  icon: sheet.icon,
                  starterId: sheet.starterId,
                  speciesKey: sheet.scientific.toLowerCase(),
                  varietySlug: variety.trim(),
                  profile: sheet.fields,
                }).then((result) => {
                  if (!result.ok) setMessage(result.message);
                  else {
                    void pullPlantStarterUpdates();
                    onSaved("Plant type saved.");
                  }
                });
              }}
            >
              Add type
            </button>
          </>
        ) : null}
        {message ? <p>{message}</p> : null}
      </div>
    </FormPopup>
  );
}

function PlantingPopup({
  row,
  types,
  areas,
  typeId,
  onClose,
  onSaved,
}: {
  row?: Record<string, unknown>;
  types: Record<string, unknown>[];
  areas: Record<string, unknown>[];
  typeId: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [draft, setDraft] = useState<PlantingDraft>({
    id: row ? String(row.id) : undefined,
    plantTypeId: typeId,
    label: textOf(row ?? {}, ["label"]),
    areaId: textOf(row ?? {}, ["area_id"]),
    method: textOf(row ?? {}, ["method"]) || "direct_sow",
    stage: textOf(row ?? {}, ["stage"]) || "Planned",
    countStart: Number(row?.count_start ?? 1) || 1,
    unit: textOf(row ?? {}, ["unit"]) || "plants",
    startedOn: textOf(row ?? {}, ["started_on"]),
    expectedHarvestStart: textOf(row ?? {}, ["expected_harvest_start"]),
    expectedHarvestEnd: textOf(row ?? {}, ["expected_harvest_end"]),
    growingMethod: textOf(row ?? {}, ["growing_method"]),
    targetHarvestOn: textOf(row ?? {}, ["target_harvest_on"]),
    notes: textOf(row ?? {}, ["notes"]),
    seriesId: textOf(row ?? {}, ["series_id"]),
    seriesIndex: Number(row?.series_index ?? 0) || 0,
  });
  const [message, setMessage] = useState("");
  function set<K extends keyof PlantingDraft>(key: K, value: PlantingDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }
  return (
    <FormPopup title={row ? "Edit planting" : "Add a planting"} onClose={onClose}>
      <div data-popup="edit-planting">
        <SelectField label="Plant type" value={draft.plantTypeId} onChange={(value) => set("plantTypeId", value)} options={[{ value: "", label: "Plant type" }, ...types.map((item) => ({ value: String(item.id), label: textOf(item, ["name"]) }))]} />
        <TextField label="Label" value={draft.label ?? ""} onChange={(value) => set("label", value)} />
        <SelectField label="Area" value={draft.areaId ?? ""} onChange={(value) => set("areaId", value)} options={[{ value: "", label: "No area" }, ...areas.map((item) => ({ value: String(item.id), label: textOf(item, ["name"]) }))]} />
        <SelectField label="Method" value={draft.method ?? ""} onChange={(value) => set("method", value)} options={keepValue(METHODS, draft.method ?? "")} />
        <SelectField label="Stage" value={draft.stage ?? ""} onChange={(value) => set("stage", value)} options={keepValue(STAGES, draft.stage ?? "")} />
        <TextField label="Count" type="number" value={String(draft.countStart ?? "")} onChange={(value) => set("countStart", Number(value))} />
        <TextField label="Unit" value={draft.unit ?? ""} onChange={(value) => set("unit", value)} />
        <TextField label="Started" type="date" value={draft.startedOn ?? ""} onChange={(value) => set("startedOn", value)} />
        <TextField label="Harvest start" type="date" value={draft.expectedHarvestStart ?? ""} onChange={(value) => set("expectedHarvestStart", value)} />
        <TextField label="Harvest end" type="date" value={draft.expectedHarvestEnd ?? ""} onChange={(value) => set("expectedHarvestEnd", value)} />
        <TextField label="Growing method" value={draft.growingMethod ?? ""} onChange={(value) => set("growingMethod", value)} />
        <TextField label="Target harvest" value={draft.targetHarvestOn ?? ""} onChange={(value) => set("targetHarvestOn", value)} />
        <TextField label="Notes" value={draft.notes ?? ""} onChange={(value) => set("notes", value)} multiline />
        <button type="button" className="btn" onClick={() => void savePlanting(draft).then((result) => result.ok ? onSaved("Planting saved.") : setMessage(result.message))}>Save</button>
        {message ? <p>{message}</p> : null}
      </div>
    </FormPopup>
  );
}

function TypePopup({ row, onClose, onSaved }: { row: Record<string, unknown>; onClose: () => void; onSaved: (message: string) => void }) {
  const [name, setName] = useState(textOf(row, ["name"]));
  const [category, setCategory] = useState(textOf(row, ["category"]));
  const [card, setCard] = useState(textOf(row, ["card_name"]));
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="Edit plant type" onClose={onClose}>
      <TextField label="Name" value={name} onChange={setName} />
      <TextField label="Category" value={category} onChange={setCategory} />
      <TextField label="Card name" value={card} onChange={setCard} />
      <button
        type="button"
        className="btn"
        onClick={() => void savePlantType({
          id: String(row.id),
          name,
          category,
          icon: textOf(row, ["icon"]),
          starterId: textOf(row, ["starter_id"]),
          varietySlug: textOf(row, ["variety_slug"]),
          speciesKey: textOf(row, ["species_key"]),
          cardName: card,
          profile: row.profile_fields && typeof row.profile_fields === "object" ? row.profile_fields as Record<string, unknown> : {},
        }).then((result) => result.ok ? onSaved("Plant type saved.") : setMessage(result.message))}
      >
        Save
      </button>
      {message ? <p>{message}</p> : null}
    </FormPopup>
  );
}

function useKidLocked() {
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({ queryKey: ["profile", me.data], queryFn: () => loadProfile(me.data ?? ""), enabled: Boolean(me.data) });
  const powers = useQuery({ queryKey: ["powers"], queryFn: loadPowers });
  return kidFeatureHidden("drawer_plants", kidSessionRestricted(profile.data, powers.data));
}

function plantRow(row: Record<string, unknown>): PlantRow {
  const profile = row.profile_fields;
  return {
    id: String(row.id ?? ""),
    name: textOf(row, ["name"]),
    category: textOf(row, ["category"]),
    profile: profile && typeof profile === "object" ? profile as Record<string, unknown> : null,
  };
}

function iconFor(row: Record<string, unknown> | undefined): string {
  return plantIconKey(textOf(row ?? {}, ["icon"]), hasActionIcon);
}

function scientificOf(row: Record<string, unknown>): string {
  const profile = row.profile_fields;
  if (profile && typeof profile === "object") {
    const named = (profile as Record<string, unknown>).scientific_name;
    if (typeof named === "string" && named.trim()) return named.trim();
  }
  return textOf(row, ["species_key"]);
}

function stamp(row: Record<string, unknown>, key: string): boolean {
  const value = row[key];
  return typeof value === "string" && value.trim() !== "";
}

function rowsFor(view: string, rows: Record<string, unknown>[]): Record<string, unknown>[] {
  if (view === "archived") return rows.filter((row) => stamp(row, "archived_at") && !stamp(row, "removed_at"));
  if (view === "pending") return rows.filter((row) => stamp(row, "removed_at"));
  return rows.filter((row) => !stamp(row, "archived_at") && !stamp(row, "removed_at"));
}

function titleFor(view: string, typeRow: Record<string, unknown> | undefined, planting: Record<string, unknown> | undefined): string {
  if (planting) return textOf(planting, ["label"], "Planting");
  if (typeRow) return textOf(typeRow, ["name"], "Plant");
  if (view === "archived") return "Archived plants";
  if (view === "pending") return "Pending removal";
  if (view === "needs") return "Need list";
  if (view === "seeds") return "Seeds";
  return "Plants";
}

function emptyCopy(view: string): string {
  if (view === "archived") return "No archived plants.";
  if (view === "pending") return "No plants pending removal.";
  return "No plant types yet.";
}

function reportPairs(sources: unknown): { label: string; value: string }[] {
  if (!sources || typeof sources !== "object") return [];
  return Object.entries(sources as Record<string, unknown>).flatMap(([key, raw]) => {
    const value = fieldText(raw);
    return value ? [{ label: key.replace(/_/g, " "), value }] : [];
  });
}

function fieldText(raw: unknown): string {
  if (typeof raw === "string" || typeof raw === "number") return String(raw).trim();
  if (raw && typeof raw === "object" && "v" in raw) {
    const value = (raw as { v: unknown }).v;
    if (typeof value === "string" || typeof value === "number") return String(value).trim();
  }
  return "";
}

function needPlanting(row: Record<string, unknown>): NeedPlanting {
  return {
    id: String(row.id ?? ""),
    plantTypeId: textOf(row, ["plant_type_id"]),
    label: textOf(row, ["label"]),
    method: textOf(row, ["method"]),
    stage: textOf(row, ["stage"]),
    status: textOf(row, ["status"]),
    countStart: Number(row.count_start ?? 0) || 0,
    startedOn: textOf(row, ["started_on"]),
    seriesId: textOf(row, ["series_id"]),
    archived: stamp(row, "archived_at"),
    removed: stamp(row, "removed_at"),
  };
}

function needLot(row: Record<string, unknown>): NeedLot {
  const qty = row.qty_on_hand;
  return {
    plantTypeId: textOf(row, ["plant_type_id"]),
    form: textOf(row, ["form"]),
    unit: textOf(row, ["unit"]),
    qtyOnHand: qty == null || qty === "" ? null : Number(qty),
    archived: stamp(row, "archived_at"),
    removed: stamp(row, "removed_at"),
  };
}

function needTypes(rows: Record<string, unknown>[]): Map<string, NeedType> {
  return new Map(rows.map((row) => [String(row.id), { name: textOf(row, ["name"]), variety: textOf(row, ["variety_slug"]) }]));
}

function keepValue(options: { value: string; label: string }[], value: string) {
  if (!value || options.some((option) => option.value === value)) return options;
  return [{ value, label: enumLabel(value) }, ...options];
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
