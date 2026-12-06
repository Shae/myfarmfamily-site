"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode, Suspense } from "react";
import { BedDesigner } from "@/components/BedDesigner";
import { FarmIcon } from "@/components/FarmIcon";
import { GardenCalendar } from "@/components/GardenCalendar";
import { SeasonBuilder } from "@/components/SeasonBuilder";
import { SeasonPlanner } from "@/components/SeasonPlanner";
import { PlacesBoard } from "@/components/PlacesView";
import { PlantsBoard } from "@/components/PlantsView";
import { FormPopup } from "@/components/FormPopup";
import { KeysScreen } from "@/components/KeysScreen";
import { PropertyMapView } from "@/components/PropertyMap";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { SettingsView } from "@/components/SettingsView";
import { StoreView } from "@/components/StoreView";
import { TextField } from "@/components/TextField";
import { ContactsScreen, GalleryScreen, MessagesScreen, TransfersScreen } from "@/components/PeopleScreens";
import { HarvestScreen } from "@/components/HarvestScreen";
import { LogManyScreen } from "@/components/LogManyScreen";
import { MoneyScreen } from "@/components/MoneyScreen";
import { StorkWatch } from "@/components/StorkWatch";
import { SuppliesScreen } from "@/components/SuppliesScreen";
import { loadPlaceNames } from "@/lib/queries";
import {
  loadAreas,
  loadFeedbackReplies,
  loadMyFeedback,
  textOf,
  type Bag,
} from "@/lib/farm-records";
import { withPreview } from "@/lib/preview";
import { saveFeedback } from "@/lib/writes";

type Area = { id: string; name: string; location_id: string | null; parent_id: string | null };

export function FarmSection({ slug }: { slug: string }) {
  switch (slug) {
    case "plants":
      return <PlantsScreen />;
    case "garden-calendar":
      return <GardenCalendar />;
    case "season-planner":
      return <SeasonPlanner />;
    case "season-builder":
      return (
        <Suspense fallback={<p>Loading…</p>}>
          <SeasonBuilder />
        </Suspense>
      );
    case "bed-designer":
      return <BedDesigner />;
    case "places":
      return <PlacesScreen />;
    case "property-map":
      return <PropertyMapView />;
    case "contacts":
      return <ContactsScreen />;
    case "harvest":
      return <HarvestScreen />;
    case "log-many":
      return <LogManyScreen />;
    case "supplies":
      return <SuppliesScreen />;
    case "money":
      return <MoneyScreen />;
    case "messages":
      return <MessagesScreen />;
    case "gallery":
      return <GalleryScreen />;
    case "transfers":
      return <TransfersScreen />;
    case "stork":
      return <StorkWatch />;
    case "feedback":
      return <FeedbackScreen />;
    case "access":
      return <KeysScreen />;
    case "store":
      return <StoreScreen />;
    case "settings":
      return <SettingsView />;
    case "about":
      return <AboutScreen />;
    case "misc":
      return <MiscScreen />;
    default:
      return (
        <Screen title="Not found">
          <p>That screen is not in My Farm Family.</p>
        </Screen>
      );
  }
}

function FieldList({ rows }: { rows: Array<[string, string]> }) {
  const shown = rows.filter(([, value]) => value.trim());
  if (shown.length === 0) return null;
  return (
    <dl className="field-list">
      {shown.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}


function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div data-screen={title.toLowerCase().replace(/\s+/g, "-")}>
      <h1 className="mt-0 text-3xl font-bold">{title}</h1>
      {children}
    </div>
  );
}

function Empty({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="mff-empty card">
      <FarmIcon name={icon} size={52} />
      <p>{text}</p>
    </div>
  );
}

function Note({ text }: { text: string }) {
  return text ? <p className="text-sm text-muted">{text}</p> : null;
}

function RecordScreen({
  title,
  icon,
  empty,
  queryKey,
  load,
  titleOf,
  detailOf,
  missing,
}: {
  title: string;
  icon: string;
  empty: string;
  queryKey: string;
  load: () => Promise<Bag>;
  titleOf: (row: Record<string, unknown>) => string;
  detailOf: (row: Record<string, unknown>) => string;
  missing?: string;
}) {
  const query = useQuery({ queryKey: [queryKey], queryFn: load });
  return (
    <Screen title={title}>
      <QueryState query={query} label={title.toLowerCase()} />
      {missing ? <Note text={missing} /> : null}
      {query.data && query.data.error ? <p className="card">{query.data.error}</p> : null}
      {query.data && !query.data.error && query.data.rows.length === 0 ? <Empty icon={icon} text={empty} /> : null}
      <ul className="grid gap-3 p-0">
        {(query.data?.rows ?? []).map((row) => (
          <li key={String(row.id)} className="card list-none">
            <strong>{titleOf(row)}</strong>
            {detailOf(row) ? <div className="text-sm text-muted">{detailOf(row)}</div> : null}
          </li>
        ))}
      </ul>
    </Screen>
  );
}

function PlantsScreen() {
  return <PlantsBoard />;
}

function PlacesScreen() {
  return (
    <Screen title="Places">
      <p>
        <Link href={withPreview("/app/section/property-map/")} prefetch={false}>Property map</Link>
      </p>
      <PlacesBoard />
    </Screen>
  );
}

function AreaTree({ areas, parent, depth, focusId }: { areas: Area[]; parent: string | null; depth: number; focusId?: string }) {
  if (depth > 3) return null;
  const rows = areas.filter((area) => (area.parent_id ?? null) === parent);
  if (rows.length === 0) return parent === null ? <p className="text-sm text-muted">No Areas yet.</p> : null;
  return (
    <ul className={depth === 0 ? "m-0 list-none p-0" : "nest-list list-none"}>
      {rows.map((area) => (
        <li key={area.id} id={`area-${area.id}`}>
          <span className="inline-flex items-center gap-2" style={area.id === focusId ? { fontWeight: 700 } : undefined}>
            <FarmIcon name={area.name ? "barn" : "home"} size={18} />
            {area.name}
          </span>
          <AreaTree areas={areas} parent={area.id} depth={depth + 1} focusId={focusId} />
        </li>
      ))}
    </ul>
  );
}

function StoreScreen() {
  return <StoreView />;
}

function FeedbackScreen() {
  const query = useQuery({ queryKey: ["feedback"], queryFn: loadMyFeedback });
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("suggestion");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  const [picked, setPicked] = useState("");
  const replies = useQuery({
    queryKey: ["feedback-replies", picked],
    queryFn: () => loadFeedbackReplies(picked),
    enabled: Boolean(picked),
  });
  return (
    <Screen title="Send feedback">
      <p>
        <button type="button" className="btn" onClick={() => setOpen(true)}>Send feedback</button>
      </p>
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      {(query.data?.rows ?? []).length === 0 && query.data && !query.data.error ? <p>No feedback yet.</p> : null}
      {(query.data?.rows ?? []).map((row) => {
        const id = String(row.id);
        return (
          <article key={id} className="card">
            <button type="button" className="text-left" onClick={() => setPicked(picked === id ? "" : id)}>
              <strong>{textOf(row, ["title"])}</strong>
              <div className="text-sm text-muted">{textOf(row, ["kind"])} · {textOf(row, ["status"])}</div>
            </button>
            {picked === id ? (
              <div>
                <p>{textOf(row, ["body"])}</p>
                {(replies.data?.rows ?? []).map((reply) => (
                  <p key={String(reply.id)} className="text-sm">{textOf(reply, ["body"])}</p>
                ))}
              </div>
            ) : null}
          </article>
        );
      })}
      {message ? <p>{message}</p> : null}
      {open ? (
        <FormPopup title="Send feedback" onClose={() => setOpen(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void saveFeedback({ kind, title, body }).then((result) => {
                setMessage(result.ok ? "Sent." : result.message);
                if (result.ok) {
                  setTitle("");
                  setBody("");
                  setOpen(false);
                  void client.invalidateQueries({ queryKey: ["feedback"] });
                }
              });
            }}
          >
            <SelectField
              label="Kind"
              value={kind}
              onChange={setKind}
              options={[
                { value: "bug", label: "Bug" },
                { value: "suggestion", label: "Suggestion" },
              ]}
            />
            <TextField label="Title" value={title} onChange={setTitle} />
            <TextField label="Details" value={body} onChange={setBody} multiline />
            <button type="submit" className="btn mt-3">Send</button>
          </form>
        </FormPopup>
      ) : null}
    </Screen>
  );
}

function AboutScreen() {
  return (
    <Screen title="About">
      <article className="card max-w-lg">
        <h2 className="mt-0 text-2xl" style={{ color: "var(--mff-mark)" }}>Shae Klusman</h2>
        <p>Pet facts were living in texts, scraps of paper, and somebody’s head. House cats and farm animals deserve the same notebook — something a kid can open and a Pet Sitter can trust. My Farm Family is that place.</p>
        <p>
          <Link href="/privacy/">Privacy policy</Link>
        </p>
        <p className="text-sm text-muted">© 2026 Shae Klusman</p>
        <h3>Plant data sources</h3>
        <p className="text-sm text-muted">Plant names and data: USDA PLANTS Database (public domain).</p>
        <p className="text-sm text-muted">Worldwide plant names: GBIF Backbone Taxonomy (CC BY 4.0).</p>
        <p className="mb-0 text-sm text-muted">Plant lookups also use iNaturalist.</p>
      </article>
    </Screen>
  );
}

function MiscScreen() {
  const router = useRouter();
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
  useEffect(() => {
    if (process.env.NODE_ENV === "production") router.replace(withPreview("/app/"));
  }, [router]);
  if (process.env.NODE_ENV === "production") return null;
  return (
    <Screen title="Misc">
      <ul className="grid gap-3 p-0">
        <li className="card list-none">
          <Link href={withPreview("/app/section/places/")}>Places and nested Areas</Link>
          <div className="text-sm text-muted">{places.data ? `${places.data.places.length} places` : ""}</div>
        </li>
        <li className="card list-none">
          <Link href={withPreview("/app/section/stork/")}>Stork Watch</Link>
        </li>
        <li className="card list-none">
          <Link href={withPreview("/app/calendar/")}>Calendar</Link>
        </li>
      </ul>
    </Screen>
  );
}

export function PlaceScope({
  places,
  areas,
  placeId,
  areaId,
  onPlace,
  onArea,
}: {
  places: { id: string; name: string }[];
  areas: Area[];
  placeId: string;
  areaId: string;
  onPlace: (id: string) => void;
  onArea: (id: string) => void;
}) {
  const inPlace = areas.filter((area) => area.location_id === placeId);
  return (
    <div className="place-scope">
      <SelectField
        label="Place"
        value={placeId}
        options={[{ value: "all", label: "All places" }, ...places.map((place) => ({ value: place.id, label: place.name }))]}
        onChange={onPlace}
      />
      {placeId !== "all" ? (
        <SelectField
          label="Area"
          value={areaId}
          options={[{ value: "all", label: "All areas" }, ...inPlace.map((area) => ({ value: area.id, label: area.name }))]}
          onChange={onArea}
        />
      ) : null}
    </div>
  );
}

export function useAreaRows() {
  return useQuery({
    queryKey: ["areas"],
    queryFn: async () => {
      const bag = await loadAreas();
      return (bag.rows as unknown as Area[]) ?? [];
    },
  });
}
