"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { SeasonChart } from "@/components/SeasonChart";
import { frostUsable, gardenPlace, loadGardenSource, type GardenType } from "@/lib/garden-calendar";
import { kidSessionRestricted } from "@/lib/dial-sheet";
import { loadSeedLots, loadUnlockProducts, textOf } from "@/lib/farm-records";
import { kidFeatureHidden } from "@/lib/key-session";
import { lookupAttribution, nameHits, speciesSheet, varietySheet, type NameHit, type SpeciesSheet } from "@/lib/plant-lookup";
import { readPreview, withPreview } from "@/lib/preview";
import { loadPlan, loadPowers, loadProfile, loadSessionUserId } from "@/lib/queries";
import { getSupabase } from "@/lib/supabase";
import { saveAreaRecord, savePlantType } from "@/lib/writes";
import { applyDate, nudgeDate } from "@/lib/season-builder-dates";
import { SeasonBuilderDraft } from "@/lib/season-builder-draft";
import {
  dotIndex,
  ensureMethod,
  ensureStart,
  hasChoices,
  isFirst,
  isLast,
  nextStep,
  pickMethod,
  previousStep,
  setPlace,
  STEP_BEDS,
  STEP_CALENDAR,
  STEP_METHOD,
  STEP_PLANT,
  PLACE_GREENHOUSE,
  PLACE_GROW_ROOM,
  PLACE_OUTSIDE,
} from "@/lib/season-builder-flow";
import { fromDraft } from "@/lib/season-builder-save";
import { forDraft, isProblem, isViable } from "@/lib/season-builder-viability";
import {
  areasForPlace,
  computeWindows,
  greenhouseStretchNote,
  methodCards,
  toPlanBands,
} from "@/lib/season-builder-windows";
import { lookupFrostForPostal, saveMergedFrost, saveSeasonBatch } from "@/lib/season-io";
import { capToStock, defaultMode, MODE_FREE, MODE_STOCK } from "@/lib/season-need";
import { plantingBands } from "@/lib/season-plan";
import { todayIso } from "@/lib/season-dates";
import { addedSnackText, gardenUnlocked, METHOD_LABELS, METHOD_NOTES, ROOM_METHOD_LABELS, ROOM_METHOD_NOTES, writePendingSnack } from "@/lib/season-view";
import { ornamental } from "@/lib/season-plan";

const STEPS = ["Pick a plant", "How will you plant it?", "Your season", "Where does it go?"];

export function SeasonBuilder() {
  const source = useQuery({ queryKey: ["garden-calendar"], queryFn: loadGardenSource });
  const seeds = useQuery({ queryKey: ["seed-lots"], queryFn: loadSeedLots });
  const client = useQueryClient();
  const router = useRouter();
  const params = useSearchParams();
  const kid = useGardenKidLocked();
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const unlocks = useQuery({ queryKey: ["unlock-products"], queryFn: loadUnlockProducts });
  const draftRef = useRef(new SeasonBuilderDraft());
  const [, bump] = useState(0);
  const [step, setStep] = useState(STEP_PLANT);
  const [search, setSearch] = useState("");
  const [hits, setHits] = useState<NameHit[]>([]);
  const [credit, setCredit] = useState("");
  const [sheet, setSheet] = useState<SpeciesSheet | null>(null);
  const [variety, setVariety] = useState("");
  const [message, setMessage] = useState("");
  const [discard, setDiscard] = useState(false);
  const [zip, setZip] = useState("");
  const draft = draftRef.current;
  const data = source.data;
  const today = todayIso();
  const openGarden = gardenUnlocked(plan.data?.plan, unlocks.data ?? [], Boolean(plan.data?.unlock_all));
  const place = data ? gardenPlace(data.places) : undefined;
  const type = data?.types.find((item) => item.id === draft.plantTypeId);
  const fields = type?.fields ?? sheet?.fields ?? {};
  const isOrnamental = ornamental(type ? { id: type.id, name: type.name, category: type.category, templateId: type.templateId, fields: type.fields } : null);
  const snap = computeWindows(fields, place?.frost, draft.method, draft.category || type?.category, draft.packetDays, false, draft.growRoom, draft.greenhouse, isOrnamental, today);
  const cards = methodCards(fields, place?.frost, draft.category || type?.category, draft.packetDays, false, draft.growRoom, draft.greenhouse, isOrnamental, today);
  const beds = areasForPlace(data?.areas ?? [], draft.place());
  const lots = (seeds.data?.rows ?? []).filter((row) => String(row.plant_type_id ?? "") === draft.plantTypeId);
  const viability = forDraft(draft, snap);

  useEffect(() => {
    const typeId = params.get("type") ?? "";
    const date = params.get("date") ?? "";
    const method = params.get("method") ?? "";
    if (typeId) draft.plantTypeId = typeId;
    if (date) draft.startedOn = date;
    if (method) pickMethod(draft, method);
    if (typeId) setStep(STEP_METHOD);
    bump((n) => n + 1);
  }, [params, draft]);

  function paint() {
    bump((n) => n + 1);
  }

  if (kid) {
    return (
      <div data-screen="season-builder">
        <h1 className="mt-0 text-3xl font-bold">Build my season</h1>
        <p>That screen is not in My Farm Family.</p>
      </div>
    );
  }

  function goBack() {
    if (isFirst(step)) {
      if (hasChoices(draft)) setDiscard(true);
      else router.push(withPreview("/app/section/garden-calendar/"));
      return;
    }
    setStep(previousStep(step));
  }

  function goNext() {
    if (step === STEP_METHOD) {
      ensureMethod(draft, cards);
      ensureStart(draft, snap, today);
      draft.generate(fields, "");
    }
    if (step === STEP_CALENDAR) draft.generate(fields, "");
    setStep(nextStep(step));
    paint();
  }

  async function save() {
    setMessage("");
    if (!draft.rows().length) draft.generate(fields, "");
    const userId = (await loadSessionUserId()) ?? "";
    const batch = fromDraft(draft, fields, userId, today);
    if (!batch.plantings.length) {
      setMessage("Pick a plant and a date first.");
      return;
    }
    const result = await saveSeasonBatch(batch.plantings);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    void client.invalidateQueries({ queryKey: ["garden-calendar"] });
    writePendingSnack({
      text: addedSnackText(result.ids.length),
      undoIds: result.ids,
      placeInBeds: batch.plantings.some((row) => row.areaId),
    });
    router.push(withPreview("/app/section/garden-calendar/"));
  }

  return (
    <div data-screen="season-builder">
      <h1 className="mt-0 text-3xl font-bold">Build my season</h1>
      <p className="text-muted">Pick one plant, how you will plant it, and the good dates for your area. Nothing is saved until you tap Add to my season. You can undo that save.</p>
      <QueryState query={source} label="Build my season" />
      {!openGarden ? <p className="card">Garden is locked on this plan. Unlock it in the My Farm Family app.</p> : null}
      <div className="mff-season-dots" aria-hidden="true">
        {STEPS.map((label, index) => (
          <span key={label} className={dotIndex(step) >= index ? "is-on" : ""}>{index + 1}</span>
        ))}
      </div>
      <h2>{STEPS[dotIndex(step)]}</h2>
      {step === STEP_PLANT ? (
        <PlantStep
          types={data?.types ?? []}
          search={search}
          setSearch={setSearch}
          hits={hits}
          credit={credit}
          sheet={sheet}
          variety={variety}
          setVariety={setVariety}
          message={message}
          onLookup={async () => {
            setMessage("");
            if (!search.trim()) return;
            if (readPreview()) {
              setMessage("This preview does not look up plant names.");
              return;
            }
            const { data: body, error } = await getSupabase().functions.invoke("plant-name-lookup", { body: { q: search } });
            if (error) {
              setMessage("Couldn't look up that name.");
              return;
            }
            setHits(nameHits(body));
            setCredit(lookupAttribution(body));
            if (nameHits(body).length === 0) setMessage("No names matched.");
          }}
          onPickType={(typeRow) => {
            draft.plantTypeId = typeRow.id;
            draft.plantName = typeRow.name;
            draft.category = typeRow.category;
            paint();
          }}
          onPickHit={async (hit) => {
            if (readPreview()) {
              setSheet(speciesSheet({ name: hit.common || hit.name, scientific_name: hit.name }, hit));
              return;
            }
            const { data: body, error } = await getSupabase().functions.invoke("plant-species-pull", { body: { botanical_name: hit.name, mode: "lookup" } });
            if (error) {
              setMessage("Couldn't open that plant sheet.");
              return;
            }
            setSheet(speciesSheet(body, hit));
          }}
          onPullVariety={async () => {
            if (!sheet || !variety.trim()) return;
            if (readPreview()) {
              setSheet({ ...sheet, fields: { ...sheet.fields, variety: variety.trim() } });
              return;
            }
            const { data: body, error } = await getSupabase().functions.invoke("plant-variety-pull", {
              body: { crop_slug: sheet.starterId, variety_name: variety.trim(), mode: "lookup" },
            });
            if (error) {
              setMessage("Couldn't look up that variety.");
              return;
            }
            const found = varietySheet(body);
            if (!found) {
              setMessage("That variety isn't in the library.");
              return;
            }
            setSheet({ ...sheet, fields: { ...sheet.fields, ...found.fields, variety: found.name || variety.trim() } });
          }}
          onSaveType={async () => {
            if (!sheet) return;
            const id = crypto.randomUUID();
            const result = await savePlantType({
              id,
              name: sheet.name,
              category: sheet.category,
              icon: sheet.icon,
              starterId: sheet.starterId,
              speciesKey: sheet.scientific.toLowerCase(),
              varietySlug: variety.trim(),
              profile: sheet.fields,
            });
            if (!result.ok) {
              setMessage(result.message);
              return;
            }
            draft.plantTypeId = id;
            draft.plantName = sheet.name;
            draft.category = sheet.category;
            void client.invalidateQueries({ queryKey: ["garden-calendar"] });
            paint();
          }}
          chosenId={draft.plantTypeId}
        />
      ) : null}
      {step === STEP_METHOD ? (
        <MethodStep
          draft={draft}
          cards={cards}
          areas={data?.areas ?? []}
          onPlace={(value) => {
            setPlace(draft, value, data?.areas ?? []);
            ensureMethod(draft, methodCards(fields, place?.frost, draft.category, draft.packetDays, false, draft.growRoom, draft.greenhouse, isOrnamental, today));
            paint();
          }}
          onMethod={(value) => {
            pickMethod(draft, value);
            paint();
          }}
          stretch={greenhouseStretchNote()}
        />
      ) : null}
      {step === STEP_CALENDAR ? (
        <CalendarStep
          draft={draft}
          snap={snap}
          fields={fields}
          type={type}
          viability={viability}
          zip={zip}
          setZip={setZip}
          place={place}
          onDate={(day) => {
            applyDate(draft, 0, day, today, fields, snap.span, snap);
            paint();
          }}
          onNudge={(days) => {
            nudgeDate(draft, 0, days, today, fields, snap.span, snap);
            paint();
          }}
          onLookup={async () => {
            const found = await lookupFrostForPostal(zip || place?.postal || "");
            if (found.error) {
              setMessage(found.error);
              return;
            }
            if (place) await saveMergedFrost(place, found.frost);
            void client.invalidateQueries({ queryKey: ["garden-calendar"] });
            paint();
          }}
          paint={paint}
        />
      ) : null}
      {step === STEP_BEDS ? (
        <BedsStep
          draft={draft}
          beds={beds}
          lots={lots}
          places={data?.places ?? []}
          onPaint={paint}
          onAddBed={async (locationId, name, typeId) => {
            const result = await saveAreaRecord({ locationId, name, typeId });
            if (!result.ok) setMessage(result.message);
            else void client.invalidateQueries({ queryKey: ["garden-calendar"] });
          }}
        />
      ) : null}
      {message ? <p>{message}</p> : null}
      {viability.some(isProblem) ? <p className="text-sm">This date falls in a frost.</p> : null}
      {viability.some((row) => !isViable(row) && !isProblem(row)) ? <p className="text-sm text-muted">Start date is outside the usual planting window for your area.</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn ghost" onClick={goBack}>Back</button>
        {isLast(step) ? (
          <button type="button" className="btn" onClick={() => void save()}>Add to my season</button>
        ) : (
          <button type="button" className="btn" disabled={step === STEP_PLANT && !draft.plantTypeId} onClick={goNext}>
            {step === STEP_PLANT ? "Next: how you will plant it" : step === STEP_METHOD ? "Next: pick a date" : "Next: pick a bed"}
          </button>
        )}
      </div>
      {discard ? (
        <FormPopup title="Discard this plant?" onClose={() => setDiscard(false)}>
          <p>Your choices so far will be lost.</p>
          <button type="button" className="btn ghost" onClick={() => setDiscard(false)}>Keep working</button>
          <button type="button" className="btn" onClick={() => router.push(withPreview("/app/section/garden-calendar/"))}>Discard</button>
        </FormPopup>
      ) : null}
    </div>
  );
}

function PlantStep(props: {
  types: GardenType[];
  search: string;
  setSearch: (value: string) => void;
  hits: NameHit[];
  credit: string;
  sheet: SpeciesSheet | null;
  variety: string;
  setVariety: (value: string) => void;
  message: string;
  onLookup: () => void;
  onPickType: (type: GardenType) => void;
  onPickHit: (hit: NameHit) => void;
  onPullVariety: () => void;
  onSaveType: () => void;
  chosenId: string;
}) {
  const q = props.search.trim().toLowerCase();
  const shown = props.types.filter((type) => !q || type.name.toLowerCase().includes(q));
  return (
    <div>
      <TextField label="Search plants or seeds" value={props.search} onChange={props.setSearch} />
      <button type="button" className="btn ghost" onClick={props.onLookup}>Look up</button>
      {props.credit ? <p className="text-sm text-muted">{props.credit}</p> : null}
      <div className="grid gap-2">
        {shown.map((type) => (
          <button key={type.id} type="button" className={type.id === props.chosenId ? "card is-picked" : "card"} onClick={() => props.onPickType(type)}>
            <strong>{type.name}</strong>
          </button>
        ))}
      </div>
      {props.hits.map((hit) => (
        <button key={hit.name} type="button" className="card" onClick={() => props.onPickHit(hit)}>
          <strong>{hit.common || hit.name}</strong>
          <span className="block text-sm text-muted">{hit.name}</span>
        </button>
      ))}
      {props.sheet ? (
        <>
          <p>{props.sheet.name} · {props.sheet.scientific}</p>
          <TextField label="Variety" value={props.variety} onChange={props.setVariety} />
          <button type="button" className="btn ghost" onClick={props.onPullVariety}>Look up variety</button>
          <button type="button" className="btn" onClick={props.onSaveType}>Use this plant</button>
        </>
      ) : null}
    </div>
  );
}

function MethodStep({
  draft,
  cards,
  onPlace,
  onMethod,
  stretch,
}: {
  draft: SeasonBuilderDraft;
  cards: { method: string; dimmed: boolean; dimReason: string; best: boolean }[];
  areas: unknown[];
  onPlace: (place: string) => void;
  onMethod: (method: string) => void;
  stretch: string;
}) {
  const room = draft.growRoom;
  return (
    <div>
      <h3>Where will it grow?</h3>
      <button type="button" className={draft.place() === PLACE_OUTSIDE ? "card is-picked" : "card"} onClick={() => onPlace(PLACE_OUTSIDE)}>
        <strong>Outside garden</strong>
        <p className="text-sm text-muted">Outdoor beds, follows your frost dates. Seeds started indoors for later planting out go here (use Start inside, move out later).</p>
      </button>
      <button type="button" className={draft.place() === PLACE_GREENHOUSE ? "card is-picked" : "card"} onClick={() => onPlace(PLACE_GREENHOUSE)}>
        <strong>Greenhouse</strong>
        <p className="text-sm text-muted">Natural daylight, little or no heat. Follows your seasons, stretched a few weeks.</p>
        <p className="text-sm text-muted">{stretch}</p>
      </button>
      <button type="button" className={draft.place() === PLACE_GROW_ROOM ? "card is-picked" : "card"} onClick={() => onPlace(PLACE_GROW_ROOM)}>
        <strong>Grow room</strong>
        <p className="text-sm text-muted">Grows there the whole time, start to harvest</p>
      </button>
      <h3>How will you plant it?</h3>
      {cards.map((card) => {
        const labels = room ? ROOM_METHOD_LABELS : METHOD_LABELS;
        const notes = room ? ROOM_METHOD_NOTES : METHOD_NOTES;
        return (
          <button
            key={card.method}
            type="button"
            className={draft.method === card.method ? "card is-picked" : "card"}
            onClick={() => onMethod(card.method)}
          >
            <strong>{labels[card.method] ?? card.method}{card.best ? " · suggested" : ""}</strong>
            <p className="text-sm text-muted">{notes[card.method]}</p>
            {card.dimmed && card.dimReason ? <p className="text-sm text-muted">{card.dimReason}</p> : null}
          </button>
        );
      })}
    </div>
  );
}

function CalendarStep({
  draft,
  snap,
  fields,
  type,
  viability,
  zip,
  setZip,
  place,
  onDate,
  onNudge,
  onLookup,
  paint,
}: {
  draft: SeasonBuilderDraft;
  snap: ReturnType<typeof computeWindows>;
  fields: unknown;
  type?: GardenType;
  viability: ReturnType<typeof forDraft>;
  zip: string;
  setZip: (value: string) => void;
  place?: { id: string; postal: string; frost: { lastSpring: string; firstFall: string } };
  onDate: (day: string) => void;
  onNudge: (days: number) => void;
  onLookup: () => void;
  paint: () => void;
}) {
  const startedOn = draft.startedOn;
  const method = draft.method;
  const harvestStart = draft.rows()[0]?.harvestStart ?? "";
  const harvestEnd = draft.rows()[0]?.harvestEnd ?? "";
  const groups = useMemo(() => {
    if (!startedOn) return [];
    const planting = {
      id: "preview",
      label: draft.plantName,
      typeId: draft.plantTypeId,
      areaId: "",
      startedOn,
      method,
      harvestStart,
      harvestEnd,
      stage: "Planned",
      status: "active",
      seriesId: "",
      seriesIndex: 0,
      archived: false,
      removed: false,
    };
    return [{
      plantTypeId: draft.plantTypeId,
      plantName: draft.plantName || "Planting",
      iconKey: "",
      plantings: [{
        plantingId: "preview",
        bedName: "",
        variety: "",
        offsetWeeks: 0,
        seriesId: "",
        seriesIndex: 0,
        bands: plantingBands(planting, type ? { id: type.id, name: type.name, category: type.category, templateId: type.templateId, fields: type.fields } : null, fields),
        contentDescription: draft.plantName,
        plantName: draft.plantName,
      }],
    }];
  }, [startedOn, method, harvestStart, harvestEnd, draft.plantName, draft.plantTypeId, fields, type]);
  return (
    <div>
      {snap.needsFrost ? (
        <section className="card mb-4">
          <p>Set frost dates on a Location, or look them up from a ZIP code.</p>
          <TextField label="ZIP" value={zip} onChange={setZip} />
          <button type="button" className="btn" onClick={onLookup}>Look up frost</button>
        </section>
      ) : null}
      <p className="text-sm text-muted">Drag the bar, tap the date, or use minus and plus one day. Today is the earliest date. This screen plans plantings; it does not mark them as already in the ground.</p>
      <div className="card overflow-x-auto">
        <SeasonChart
          span={snap.span}
          groups={groups}
          frost={snap.frost}
          windows={toPlanBands(snap.windows)}
          collapsed={new Set()}
          today={todayIso()}
          drag
          onToggle={() => {}}
          onOpen={() => {}}
          onShift={(_, days) => onNudge(days)}
          onWindow={onDate}
        />
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <button type="button" className="btn ghost" onClick={() => onNudge(-1)} aria-label="Minus one day">−</button>
        <TextField label="Plant on" value={draft.startedOn} onChange={onDate} />
        <button type="button" className="btn ghost" onClick={() => onNudge(1)} aria-label="Plus one day">+</button>
      </div>
      <label className="mt-4 block">
        <input
          type="checkbox"
          checked={draft.stairStep}
          onChange={(event) => {
            draft.stairStep = event.target.checked;
            draft.generate(fields, "");
            paint();
          }}
        />
        {" "}Stair-step it
      </label>
      <p className="text-sm text-muted">Plant the same crop more than once, a few weeks apart, so harvests keep coming.</p>
      {draft.stairStep ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <TextField label="Every N weeks" value={String(draft.everyWeeks)} onChange={(value) => { draft.everyWeeks = Number(value) || 1; draft.generate(fields, ""); paint(); }} />
          <TextField label="Times" value={String(draft.times)} onChange={(value) => { draft.times = Number(value) || 2; draft.generate(fields, ""); paint(); }} />
        </div>
      ) : null}
      {place && frostUsable(place.frost as never) ? (
        <p className="text-sm text-muted">These windows are for your area and the {snap.openYear} season, not for planting today.</p>
      ) : null}
    </div>
  );
}

function BedsStep({
  draft,
  beds,
  lots,
  places,
  onPaint,
  onAddBed,
}: {
  draft: SeasonBuilderDraft;
  beds: { id: string; name: string; locationId: string; typeId: string }[];
  lots: Record<string, unknown>[];
  places: { id: string; name: string }[];
  onPaint: () => void;
  onAddBed: (locationId: string, name: string, typeId: string) => void;
}) {
  const [newName, setNewName] = useState("");
  const [newPlace, setNewPlace] = useState(places[0]?.id ?? "");
  const options = [{ value: "", label: "No bed yet" }, ...beds.map((bed) => ({ value: bed.id, label: bed.name }))];
  const lotOptions = [{ value: "", label: "No seed lot" }, ...lots.map((lot) => ({ value: String(lot.id), label: textOf(lot, ["brand", "lot_code"], "Seed lot") }))];
  const stockLots = lots.map((lot) => ({
    form: String(lot.form ?? ""),
    unit: String(lot.unit ?? ""),
    qtyOnHand: lot.qty_on_hand == null ? null : Number(lot.qty_on_hand),
    archived: Boolean(lot.archived_at),
    removed: Boolean(lot.removed_at),
  }));
  if (!draft.stockMode) draft.stockMode = defaultMode(stockLots, draft.method);
  return (
    <div>
      {draft.rows().map((row, index) => (
        <div key={row.index} className="card mb-2">
          <strong>Planting {index + 1}</strong>
          <p className="text-sm text-muted">{row.startedOn}</p>
          <SelectField
            label="Bed"
            value={row.areaId}
            onChange={(value) => {
              draft.setArea(index, value);
              onPaint();
            }}
            options={options}
          />
          {index > 0 ? (
            <button type="button" className="btn ghost" onClick={() => { draft.sameAsAbove(index); onPaint(); }}>Same as above</button>
          ) : null}
        </div>
      ))}
      <SelectField label="Seed lot" value={draft.seedLotId} onChange={(value) => { draft.seedLotId = value; onPaint(); }} options={lotOptions} />
      <SelectField
        label="Stock"
        value={draft.stockMode}
        onChange={(value) => { draft.stockMode = value; onPaint(); }}
        options={[{ value: MODE_STOCK, label: "Use what I have" }, { value: MODE_FREE, label: "Plan freely" }]}
      />
      <TextField
        label="Count"
        value={String(draft.plantCount)}
        onChange={(value) => {
          const n = Math.max(1, Number(value) || 1);
          draft.plantCount = draft.stockMode === MODE_STOCK ? Math.max(1, capToStock(n, stockLots, draft.method) || n) : n;
          onPaint();
        }}
      />
      <h3>Add a bed</h3>
      <SelectField label="Place" value={newPlace} onChange={setNewPlace} options={places.map((item) => ({ value: item.id, label: item.name }))} />
      <TextField label="New bed name" value={newName} onChange={setNewName} />
      <button
        type="button"
        className="btn ghost"
        onClick={() => {
          if (!newPlace || !newName.trim()) return;
          const typeId = draft.growRoom ? "area_room" : draft.greenhouse ? "area_greenhouse" : "area_garden_bed";
          onAddBed(newPlace, newName.trim(), typeId);
          setNewName("");
        }}
      >
        Add bed
      </button>
    </div>
  );
}

function useGardenKidLocked() {
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const profile = useQuery({ queryKey: ["profile", me.data], queryFn: () => loadProfile(me.data ?? ""), enabled: Boolean(me.data) });
  const powers = useQuery({ queryKey: ["powers"], queryFn: loadPowers });
  return kidFeatureHidden("drawer_plants", kidSessionRestricted(profile.data, powers.data));
}
