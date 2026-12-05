"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BedDesigner } from "@/components/BedDesigner";
import { FarmIcon } from "@/components/FarmIcon";
import { GardenCalendar } from "@/components/GardenCalendar";
import { activePlantingCounts, plantList, plantSlotLabel, type PlantRow } from "@/lib/plant-list";
import { contactList, contactMeta, type ContactListItem } from "@/lib/contact-list";
import { inboxRows } from "@/lib/message-list";
import { harvestBoard } from "@/lib/harvest-list";
import { FormPopup } from "@/components/FormPopup";
import { KeysScreen } from "@/components/KeysScreen";
import { PropertyMapView } from "@/components/PropertyMap";
import { QueryState } from "@/components/QueryState";
import { SelectField } from "@/components/SelectField";
import { SettingsView } from "@/components/SettingsView";
import { PhotoUpload } from "@/components/PhotoUpload";
import { loadCarePlans, loadPets, loadPlaceNames, loadSessionUserId } from "@/lib/queries";
import {
  loadAreas,
  loadBreedings,
  loadContacts,
  loadExpenses,
  loadGalleryPhotos,
  loadHarvest,
  loadHarvestItems,
  loadLocations,
  loadMessagePeople,
  loadFeedbackReplies,
  loadMessages,
  loadMyFeedback,
  loadPlantings,
  loadPlantTypes,
  loadSales,
  loadShopping,
  loadSupplies,
  loadTransfers,
  money,
  textOf,
  type Bag,
} from "@/lib/farm-records";
import { withPreview } from "@/lib/preview";
import { formatDay, titleCaseToken } from "@/lib/format";
import { PLAY_STORE_URL } from "@/lib/site";
import { saveCareLogBulk } from "@/lib/care-log";
import { acceptTransfer, markMessageRead, restockSupply, saveArea, saveBreeding, saveContact, saveEvent, saveExpense, saveFeedback, saveHarvest, savePlace, savePlanting, savePlantType, saveSale, sendMessage, setShopping } from "@/lib/writes";
import { readPreview } from "@/lib/preview";
import { readConfirmAfterLog } from "@/lib/device-settings";
import { readDb } from "@/lib/supabase";

type Area = { id: string; name: string; location_id: string | null; parent_id: string | null };

export function FarmSection({ slug }: { slug: string }) {
  switch (slug) {
    case "plants":
      return <PlantsScreen />;
    case "garden-calendar":
      return <GardenCalendar />;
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
      return <StorkScreen />;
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

function contactItem(row: Record<string, unknown>): ContactListItem {
  const name = contactName(row);
  const type = textOf(row, ["type"]);
  const relation = textOf(row, ["relation"]);
  const pending = /pending/i.test(textOf(row, ["connect_status"]));
  const search = [name, type, relation, textOf(row, ["company"]), textOf(row, ["phone"]), textOf(row, ["email"]), textOf(row, ["nickname"])]
    .join(" ")
    .toLowerCase();
  return {
    id: String(row.id ?? ""),
    name,
    meta: contactMeta({ type, relation, pending }),
    favorite: row.favorite === true,
    type,
    search,
  };
}

function contactFields(row: Record<string, unknown>): Array<[string, string]> {
  return [
    ["Nickname", textOf(row, ["nickname"])],
    ["Type", textOf(row, ["type"])],
    ["Relation", textOf(row, ["relation"])],
    ["Job", textOf(row, ["job_title"])],
    ["Department", textOf(row, ["department"])],
    ["Company", textOf(row, ["company"])],
    ["Phone", joinList(row.phone, row.phones)],
    ["Email", joinList(row.email, row.emails)],
    ["Address", joinList(row.address, row.addresses)],
    ["Web", joinList("", row.websites)],
    ["Birthday", textOf(row, ["birthday"])],
    ["Account", textOf(row, ["account_number"])],
    ["Document", textOf(row, ["doc_name"])],
    ["Linked", textOf(row, ["linked_user_id"]) ? "Linked to an account" : textOf(row, ["connect_status"])],
    ["Notes", textOf(row, ["notes"])],
  ];
}

function contactName(row: Record<string, unknown>): string {
  const built = [textOf(row, ["name_prefix"]), textOf(row, ["first_name"]), textOf(row, ["middle_name"]), textOf(row, ["last_name"]), textOf(row, ["name_suffix"])]
    .filter(Boolean)
    .join(" ");
  return built || textOf(row, ["name"], "Contact");
}

function joinList(single: unknown, many: unknown): string {
  const extra = jsonValues(many);
  const first = single == null ? "" : String(single).trim();
  return [first, ...extra.filter((item) => item !== first)].filter(Boolean).join(", ");
}

function jsonValues(value: unknown): string[] {
  const parsed = typeof value === "string" && value.trim().startsWith("[") ? safeJson(value) : value;
  if (!Array.isArray(parsed)) return [];
  return parsed.map((item) => {
    if (typeof item === "string") return item.trim();
    if (item && typeof item === "object") return textOf(item as Record<string, unknown>, ["value", "number", "email", "address", "url"]);
    return "";
  }).filter(Boolean);
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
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
  const params = useSearchParams();
  const plantingId = (params.get("id") ?? "").trim();
  const types = useQuery({ queryKey: ["plant-types"], queryFn: loadPlantTypes });
  const plantings = useQuery({ queryKey: ["plantings"], queryFn: loadPlantings });
  const planting = (plantings.data?.rows ?? []).find((row) => String(row.id ?? "") === plantingId);
  const typeFilter = (params.get("type") ?? (planting ? String(planting.plant_type_id ?? "") : "")).trim();
  const [query, setQuery] = useState("");
  const rows = (types.data?.rows ?? []).map(plantRow).filter((row) => !typeFilter || row.id === typeFilter);
  const active = activePlantingCounts(plantings.data?.rows ?? []);
  const items = plantList(rows, active, query);
  const shown = items.some((item) => item.kind === "row");
  return (
    <Screen title="Plants">
      <p className="text-sm text-muted">{plantSlotLabel(rows.length, null)}</p>
      <p>
        <Link href={withPreview("/app/section/garden-calendar/")}>Garden calendar</Link>
        {" · "}
        <Link href={withPreview("/app/section/bed-designer/")}>Bed designer</Link>
      </p>
      <QueryState query={types} label="plants" />
      {plantingId ? (
        <p className="text-sm text-muted">
          {planting ? `Planting: ${textOf(planting, ["label"], "Planting")}` : plantings.data ? "That planting isn't on this list." : null}
        </p>
      ) : null}
      {types.data?.error ? <p className="card">{types.data.error}</p> : null}
      <label className="mb-3 block">
        Search
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search plants" className={fieldClass()} />
      </label>
      {types.data && !types.data.error && !shown ? <Empty icon="seedling" text={query ? "No plants match that search." : "No plant types yet."} /> : null}
      <div>
        {items.map((item) =>
          item.kind === "header" ? (
            <h2 key={item.title} className="mb-1 mt-3 text-sm text-muted">{item.title}</h2>
          ) : (
            <article key={item.id} className="plant-row card">
              <FarmIcon name="seedling" size={32} />
              <span className="min-w-0 flex-1">
                <strong className="block text-lg">{item.title}</strong>
                {item.secondary ? <span className="block text-sm text-muted">{item.secondary}</span> : null}
              </span>
              {item.active > 0 ? <span className="text-sm text-muted">{item.active}</span> : null}
            </article>
          ),
        )}
      </div>
      <PlantForms types={types.data?.rows ?? []} areas={[]} />
    </Screen>
  );
}

function plantRow(row: Record<string, unknown>): PlantRow {
  const profile = row.profile_fields;
  return {
    id: String(row.id ?? ""),
    name: textOf(row, ["name"]),
    category: textOf(row, ["category"]),
    profile: profile && typeof profile === "object" ? (profile as Record<string, unknown>) : null,
  };
}

function PlacesScreen() {
  const params = useSearchParams();
  const focusArea = (params.get("area") ?? "").trim();
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const areas = useQuery({ queryKey: ["areas"], queryFn: loadAreas });
  const tree = useMemo(() => {
    const rows = (areas.data?.rows ?? []) as unknown as Area[];
    return rows;
  }, [areas.data]);
  useEffect(() => {
    if (!focusArea) return;
    document.getElementById(`area-${focusArea}`)?.scrollIntoView({ block: "center" });
  }, [focusArea, tree]);
  const areaKnown = !focusArea || tree.some((area) => area.id === focusArea);
  return (
    <Screen title="Places">
      <p>
        <Link href={withPreview("/app/section/property-map/")}>Property map</Link>
      </p>
      <QueryState query={places} label="places" />
      {focusArea && areas.data && !areaKnown ? <p className="text-sm text-muted">That area isn't on this list.</p> : null}
      {places.data?.error ? <p className="card">{places.data.error}</p> : null}
      {places.data && !places.data.error && places.data.rows.length === 0 ? <Empty icon="home" text="No Places yet." /> : null}
      {(places.data?.rows ?? []).map((place) => (
        <section key={String(place.id)} className="card mb-3">
          <h2 className="serif mt-0 text-2xl">{textOf(place, ["display_name", "name"], "Place")}</h2>
          <FieldList
            rows={[
              ["Kind", textOf(place, ["kind", "primary_type"])],
              ["Legal name", textOf(place, ["legal_name"])],
              ["Address", [textOf(place, ["formatted_address"]), textOf(place, ["city"]), textOf(place, ["region"]), textOf(place, ["postal"]), textOf(place, ["country"])].filter(Boolean).join(", ")],
              ["Phone", textOf(place, ["international_phone"])],
              ["Email", textOf(place, ["email"])],
              ["Website", textOf(place, ["website"])],
              ["Time zone", textOf(place, ["timezone"])],
              ["Gate notes", textOf(place, ["gate_notes"])],
              ["Emergency", [textOf(place, ["emergency_contact_name"]), textOf(place, ["emergency_contact_phone"])].filter(Boolean).join(" · ")],
            ]}
          />
          <AreaTree areas={tree.filter((area) => area.location_id === place.id)} parent={null} depth={0} focusId={focusArea} />
        </section>
      ))}
      <PlaceForms places={places.data?.rows ?? []} areas={tree} />
      <p className="text-sm text-muted">Areas nest up to four levels.</p>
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

function HarvestScreen() {
  const query = useQuery({ queryKey: ["harvest"], queryFn: loadHarvest });
  const board = harvestBoard(
    (query.data?.rows ?? []).map((row) => {
      const item = (row.harvest_items ?? {}) as Record<string, unknown>;
      const qty = row.original_qty ?? row.quantity;
      return {
        id: String(row.id),
        name: textOf(item, ["name"], "Harvest"),
        quantity: typeof qty === "number" ? qty : qty == null || qty === "" ? null : Number(qty),
        unit: textOf(row, ["original_unit"]) || textOf(item, ["unit"]),
        source: textOf(row, ["pet_name", "source_type"]),
        at: textOf(row, ["happened_at", "created_at"]),
      };
    }),
  );
  return (
    <Screen title="Harvest">
      <QueryState query={query} label="harvest" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      {query.data && !query.data.error && query.data.rows.length === 0 ? <Empty icon="basket" text="No harvest yet." /> : null}
      <div className="dash-flow">
        {board.cells.map((cell) => (
          <div key={cell.name} className="dash-square dash-garden-cell" aria-label={`${cell.name}, ${cell.total} ${cell.unit}`.trim()}>
            <span>{cell.name}</span>
            <span className="dash-count">{[cell.total, cell.unit].filter(Boolean).join(" ")}</span>
          </div>
        ))}
      </div>
      {board.recent.length > 0 ? <h2 className="serif text-2xl">Recent</h2> : null}
      {board.recent.map((row) => (
        <article key={row.id} className="plant-row card">
          <span className="min-w-0 flex-1">
            <strong className="block text-lg">{row.name}</strong>
            <span className="block text-sm text-muted">{[row.qty, row.source, row.at ? formatDay(row.at) : ""].filter(Boolean).join(" · ")}</span>
          </span>
        </article>
      ))}
      <HarvestForm />
    </Screen>
  );
}

function SuppliesScreen() {
  const items = useQuery({ queryKey: ["supplies"], queryFn: loadSupplies });
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const shop = useQuery({
    queryKey: ["shopping", (places.data?.rows ?? []).map((row) => String(row.id)).join(",")],
    queryFn: () => loadShopping((places.data?.rows ?? []).map((row) => String(row.id))),
    enabled: Boolean(places.data),
  });
  return (
    <Screen title="Supplies">
      <QueryState query={items} label="supplies" />
      {items.data?.error ? <p className="card">{items.data.error}</p> : null}
      {items.data && !items.data.error && items.data.rows.length === 0 ? <Empty icon="sack" text="No supplies yet." /> : null}
      <ul className="grid gap-3 p-0">
        {(items.data?.rows ?? []).map((row) => {
          const amount = Number(row.amount);
          const low = Number(row.low_value);
          const runningLow = Number.isFinite(amount) && Number.isFinite(low) && amount <= low;
          return (
            <li key={String(row.id)} className="card list-none">
              <strong>{textOf(row, ["name"], "Supply")}</strong>
              <FieldList
                rows={[
                  ["Category", textOf(row, ["category"])],
                  ["Brand", textOf(row, ["brand"])],
                  ["On hand", Number.isFinite(amount) ? `${amount} ${textOf(row, ["unit"])}`.trim() : "Amount not set"],
                  ["Bag", row.bag_size != null && Number(row.bag_size) > 0 ? String(row.bag_size) : ""],
                  ["Low when", runningLow ? `At or under ${low} ${textOf(row, ["low_mode"])}`.trim() : ""],
                  ["Barcode", textOf(row, ["barcode"])],
                  ["Product", textOf(row, ["product_url"])],
                ]}
              />
            </li>
          );
        })}
      </ul>
      <h2 className="serif text-2xl">Shopping list</h2>
      {shop.data?.error ? <p className="card">{shop.data.error}</p> : null}
      {(shop.data?.rows ?? []).map((row) => (
        <p key={String(row.id)} className="card">
          {textOf(row, ["name"], "Item")}
          {row.qty ? ` · ${row.qty}` : ""}
          {row.checked === true ? " · checked" : ""}
          <span className="ml-2">
            <button type="button" className="btn" onClick={() => void setShopping(String(row.id), row.checked ? "uncheck" : "check")}>
              {row.checked ? "Uncheck" : "Check"}
            </button>
            <button type="button" className="btn" onClick={() => void setShopping(String(row.id), "bought")}>Bought</button>
          </span>
        </p>
      ))}
      <RestockForm items={items.data?.rows ?? []} />
    </Screen>
  );
}

function MoneyScreen() {
  const expenses = useQuery({ queryKey: ["expenses"], queryFn: loadExpenses });
  const sales = useQuery({ queryKey: ["sales"], queryFn: loadSales });
  const spent = (expenses.data?.rows ?? []).reduce((sum, row) => sum + Number(row.amount_cents ?? 0), 0);
  const sold = (sales.data?.rows ?? []).reduce((sum, row) => sum + Number(row.amount_cents ?? 0), 0);
  return (
    <Screen title="Money">
      <QueryState query={expenses} label="money" />
      <div className="card mb-4">
        <div className="mff-bar-row"><span>Spent</span><span>{money(spent)}</span></div>
        <div className="mff-bar-row"><span>Sales</span><span>{money(sold)}</span></div>
        <div className="mff-rule" />
        <div className="mff-bar-row mff-net"><span>Net</span><span>{money(sold - spent)}</span></div>
      </div>
      <h2 className="serif text-2xl">Costs</h2>
      {(expenses.data?.rows ?? []).map((row) => (
        <article key={String(row.id)} className="card">
          <h3 className="mt-0">{textOf(row, ["note"], "Cost")} · {money(row.amount_cents)}</h3>
          <FieldList
            rows={[
              ["Date", textOf(row, ["spent_on"])],
              ["Category", textOf(row, ["category"])],
              ["Vendor", textOf(row, ["vendor"])],
              ["Animal", textOf(row, ["pet_name"])],
              ["Scope", textOf(row, ["scope"])],
              ["Tax", Number(row.tax_cents) ? money(row.tax_cents) : ""],
              ["Farm share", Number(row.farm_cents) ? money(row.farm_cents) : ""],
              ["Personal", Number(row.personal_cents) ? money(row.personal_cents) : ""],
            ]}
          />
        </article>
      ))}
      <h2 className="serif text-2xl">Sales</h2>
      {(sales.data?.rows ?? []).map((row) => (
        <article key={String(row.id)} className="card">
          <h3 className="mt-0">{textOf(row, ["item_name", "note"], "Sale")} · {money(row.amount_cents)}</h3>
          <FieldList
            rows={[
              ["Date", textOf(row, ["sold_on"])],
              ["Kind", textOf(row, ["kind"])],
              ["Quantity", row.quantity != null ? `${row.quantity} ${textOf(row, ["unit"])}`.trim() : ""],
              ["Buyer", textOf(row, ["buyer_name"])],
              ["Paid", textOf(row, ["paid_status"])],
              ["Invoice", textOf(row, ["invoice_no"])],
              ["Note", textOf(row, ["note"])],
            ]}
          />
        </article>
      ))}
      {expenses.data?.error ? <p className="card">{expenses.data.error}</p> : null}
      {sales.data?.error ? <p className="card">{sales.data.error}</p> : null}
      <MoneyForms />
    </Screen>
  );
}

function LogManyScreen() {
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans });
  const animals = (pets.data ?? []).filter((pet) => !pet.deceased && !pet.archived);
  const kinds = [...new Set((plans.data ?? []).map((plan) => plan.kind.trim().toLowerCase()).filter(Boolean))];
  return (
    <Screen title="Log for many">
      <QueryState query={pets} label="animals" />
      <p className="text-sm text-muted">Pick the actions, then the animals, then confirm. One batch.</p>
      <BatchLog pets={animals.map((pet) => ({ id: pet.id, name: pet.name }))} kinds={kinds.length > 0 ? kinds : ["feed"]} />
    </Screen>
  );
}

function StoreScreen() {
  return (
    <Screen title="Store">
      <article className="card max-w-lg">
        <h2 className="serif mt-0 text-2xl">Purchases stay in the app</h2>
        <p>Subscriptions, extra Family keys, storage, and themes are bought in the app. The website reads the subscription you already have.</p>
        <p className="mb-0">
          <a href={PLAY_STORE_URL}>Open the app</a>
        </p>
      </article>
    </Screen>
  );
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
            <label className="mt-3 block">
              Title
              <input value={title} onChange={(event) => setTitle(event.target.value)} className={fieldClass()} />
            </label>
            <label className="mt-3 block">
              Details
              <textarea value={body} onChange={(event) => setBody(event.target.value)} className={fieldClass()} />
            </label>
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

function fieldClass() {
  return "mff-input";
}

function PlantForms({ types }: { types: Record<string, unknown>[]; areas: unknown[] }) {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [typeId, setTypeId] = useState("");
  const [label, setLabel] = useState("");
  const [message, setMessage] = useState("");
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <form className="card" onSubmit={(event) => { event.preventDefault(); void savePlantType(name, "").then((result) => { setMessage(result.ok ? "Plant type saved." : result.message); if (result.ok) void client.invalidateQueries({ queryKey: ["plant-types"] }); }); }}>
        <h3 className="mt-0">Add a plant type</h3>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Tomato" className={fieldClass()} />
        <button type="submit" className="btn mt-2">Add type</button>
      </form>
      <form className="card" onSubmit={(event) => { event.preventDefault(); void savePlanting({ plantTypeId: typeId, label, count: 1 }).then((result) => { setMessage(result.ok ? "Planting saved." : result.message); if (result.ok) void client.invalidateQueries({ queryKey: ["plantings"] }); }); }}>
        <h3 className="mt-0">Add a planting</h3>
        <SelectField label="Plant type" value={typeId} onChange={setTypeId} options={[{ value: "", label: "Plant type" }, ...types.map((row) => ({ value: String(row.id), label: textOf(row, ["name"]) }))]} />
        <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Window box" className={fieldClass()} />
        <button type="submit" className="btn mt-2">Add planting</button>
      </form>
      {message ? <p>{message}</p> : null}
    </div>
  );
}

function PlaceForms({ places, areas }: { places: Record<string, unknown>[]; areas: Area[] }) {
  const client = useQueryClient();
  const [placeName, setPlaceName] = useState("");
  const [locationId, setLocationId] = useState("");
  const [areaName, setAreaName] = useState("");
  const [parentId, setParentId] = useState("");
  const [message, setMessage] = useState("");
  const inPlace = areas.filter((area) => area.location_id === locationId);
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <form className="card" onSubmit={(event) => { event.preventDefault(); void savePlace(placeName).then((result) => { setMessage(result.ok ? "Place saved." : result.message); if (result.ok) void client.invalidateQueries({ queryKey: ["locations"] }); }); }}>
        <h3 className="mt-0">Add a Place</h3>
        <input value={placeName} onChange={(event) => setPlaceName(event.target.value)} className={fieldClass()} />
        <button type="submit" className="btn mt-2">Add Place</button>
      </form>
      <form className="card" onSubmit={(event) => { event.preventDefault(); void saveArea({ locationId, name: areaName, typeId: "barn", parentId: parentId || null }).then((result) => { setMessage(result.ok ? "Area saved." : result.message); if (result.ok) void client.invalidateQueries({ queryKey: ["areas"] }); }); }}>
        <h3 className="mt-0">Add an Area</h3>
        <SelectField label="Place" value={locationId} onChange={setLocationId} options={[{ value: "", label: "Place" }, ...places.map((place) => ({ value: String(place.id), label: textOf(place, ["name"]) }))]} />
        <SelectField label="Parent" value={parentId} onChange={setParentId} options={[{ value: "", label: "No parent" }, ...inPlace.map((area) => ({ value: area.id, label: area.name }))]} />
        <input value={areaName} onChange={(event) => setAreaName(event.target.value)} placeholder="Barn" className={fieldClass()} />
        <button type="submit" className="btn mt-2">Add Area</button>
      </form>
      {message ? <p>{message}</p> : null}
    </div>
  );
}

function RestockForm({ items }: { items: Record<string, unknown>[] }) {
  const [id, setId] = useState("");
  const [amount, setAmount] = useState("1");
  const [message, setMessage] = useState("");
  return (
    <form className="card mt-3" onSubmit={(event) => { event.preventDefault(); void restockSupply(id, Number(amount)).then((result) => setMessage(result.ok ? "Restocked." : result.message)); }}>
      <h3 className="mt-0">Restock</h3>
      <SelectField label="Supply" value={id} onChange={setId} options={[{ value: "", label: "Supply" }, ...items.map((row) => ({ value: String(row.id), label: textOf(row, ["name"], "Supply") }))]} />
      <input value={amount} onChange={(event) => setAmount(event.target.value)} className={fieldClass()} />
      <button type="submit" className="btn mt-2">Add to the amount</button>
      {message ? <p>{message}</p> : null}
    </form>
  );
}

function BatchLog({ pets, kinds }: { pets: { id: string; name: string }[]; kinds: string[] }) {
  const [step, setStep] = useState(0);
  const [actions, setActions] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const labels = actions.map((kind) => titleCaseToken(kind));
  function toggle(list: string[], id: string, set: (next: string[]) => void) {
    set(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }
  return (
    <form
      className="card mt-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (step === 0) {
          if (actions.length === 0) {
            setMessage("Choose at least one action.");
            return;
          }
          setMessage("");
          setStep(1);
          return;
        }
        if (step === 1) {
          if (picked.length === 0) {
            setMessage("Choose at least one animal.");
            return;
          }
          setMessage("");
          setStep(2);
          return;
        }
        const when = new Date().toISOString();
        const label = labels.join(", ") || "Care";
        void Promise.all(actions.map((kind) => saveCareLogBulk(picked, kind, label, when, label, Boolean(readPreview())))).then((results) => {
          const failed = results.find((result) => !result.ok);
          setMessage(failed && !failed.ok ? failed.message : readConfirmAfterLog() ? `Logged ${label} for ${picked.length}.` : "Logged.");
        });
      }}
    >
      <h3 className="mt-0">{step === 0 ? "What" : step === 1 ? "Who" : "Confirm"}</h3>
      {step === 0
        ? kinds.map((kind) => (
            <label key={kind} className="mr-3">
              <input type="checkbox" checked={actions.includes(kind)} onChange={() => toggle(actions, kind, setActions)} /> {titleCaseToken(kind)}
            </label>
          ))
        : null}
      {step === 1
        ? pets.map((pet) => (
            <label key={pet.id} className="mr-3">
              <input type="checkbox" checked={picked.includes(pet.id)} onChange={() => toggle(picked, pet.id, setPicked)} /> {pet.name}
            </label>
          ))
        : null}
      {step === 2 ? (
        <p>
          {labels.join(", ")} for {pets.filter((pet) => picked.includes(pet.id)).map((pet) => pet.name).join(", ")}
        </p>
      ) : null}
      <div className="mt-3 flex gap-2">
        {step > 0 ? (
          <button type="button" className="btn" onClick={() => { setMessage(""); setStep((value) => value - 1); }}>
            Back
          </button>
        ) : null}
        <button type="submit" className="btn">{step === 2 ? "Log" : "Next"}</button>
      </div>
      {message ? <p>{message}</p> : null}
    </form>
  );
}

function GalleryScreen() {
  const photos = useQuery({ queryKey: ["gallery"], queryFn: loadGalleryPhotos });
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const names = new Map((pets.data ?? []).map((pet) => [pet.id, pet.name]));
  return (
    <Screen title="My Gallery">
      <PhotoUpload pets={(pets.data ?? []).map((pet) => ({ id: pet.id, name: pet.name }))} />
      <QueryState query={photos} label="photos" />
      {photos.data?.error ? <p className="card">{photos.data.error}</p> : null}
      {(photos.data?.rows ?? []).length === 0 && photos.data && !photos.data.error ? <Empty icon="gallery" text="No photos yet." /> : null}
      <ul className="tile-grid">
        {(photos.data?.rows ?? []).map((row) => (
          <GalleryPhoto
            key={String(row.id)}
            path={textOf(row, ["storage_path"])}
            when={textOf(row, ["created_at"])}
            who={names.get(textOf(row, ["pet_id"])) || ""}
            shared={row.is_shared === true}
          />
        ))}
      </ul>
    </Screen>
  );
}

function GalleryPhoto({ path, when, who, shared }: { path: string; when: string; who: string; shared: boolean }) {
  const photo = useQuery({
    queryKey: ["gallery-photo", path],
    queryFn: () => readDb().petPhotoUrl(path),
    enabled: Boolean(path) && !readPreview(),
  });
  return (
    <li className="card list-none">
      {photo.data ? <img src={photo.data} alt="" className="h-28 w-full rounded-lg object-cover" /> : <FarmIcon name="gallery" size={36} />}
      <div className="text-sm text-muted">{[who, when ? formatDay(when) : "Photo", shared ? "Shared" : ""].filter(Boolean).join(" · ")}</div>
    </li>
  );
}

function ContactsScreen() {
  const query = useQuery({ queryKey: ["contacts"], queryFn: loadContacts });
  const client = useQueryClient();
  const [id, setId] = useState<string | undefined>();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [relation, setRelation] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [find, setFind] = useState("");
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const items = (query.data?.rows ?? []).map(contactItem);
  const types = [...new Set(items.map((item) => item.type).filter(Boolean))];
  const shown = contactList(items, find, filter);
  const byId = new Map((query.data?.rows ?? []).map((row) => [String(row.id), row]));
  return (
    <Screen title="Contacts">
      <QueryState query={query} label="contacts" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      <label className="mb-2 block">
        Search
        <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Search" className={fieldClass()} />
      </label>
      <div className="mb-3 flex flex-wrap gap-2">
        {[["all", "All"], ...(items.some((item) => item.favorite) ? [["favorites", "Favorites"]] : []), ...types.map((type) => [type, type])].map(([key, label]) => (
          <button key={key} type="button" className="btn" aria-pressed={filter === key} onClick={() => setFilter(key ?? "all")}>
            {label}
          </button>
        ))}
      </div>
      {query.data && !query.data.error && shown.every((item) => item.kind !== "row") ? <Empty icon="person" text={find || filter !== "all" ? "No contacts match." : "No contacts yet."} /> : null}
      {shown.map((entry) =>
        entry.kind === "header" ? (
          <h2 key={entry.title} className="mb-1 mt-3 text-sm text-muted">{entry.title}</h2>
        ) : (
          <article key={entry.item.id} className="plant-row card flex-wrap">
            <button type="button" className="flex min-w-0 flex-1 items-center gap-4 text-left" onClick={() => setOpenId(openId === entry.item.id ? null : entry.item.id)}>
              <span className="avatar">{entry.item.name.slice(0, 1)}</span>
              <span className="min-w-0">
                <strong className="block text-lg">{entry.item.name}</strong>
                {entry.item.meta ? <span className="block text-sm text-muted">{entry.item.meta}</span> : null}
              </span>
            </button>
            {openId === entry.item.id && byId.get(entry.item.id) ? (
              <div className="basis-full">
                <FieldList rows={contactFields(byId.get(entry.item.id) as Record<string, unknown>)} />
                <button
                  type="button"
                  className="btn ml-2"
                  onClick={() => {
                    const row = byId.get(entry.item.id) as Record<string, unknown>;
                    setId(entry.item.id);
                    setName(textOf(row, ["name"]));
                    setPhone(textOf(row, ["phone"]));
                    setEmail(textOf(row, ["email"]));
                    setCompany(textOf(row, ["company"]));
                    setRelation(textOf(row, ["relation"]));
                    setNotes(textOf(row, ["notes"]));
                  }}
                >
                  Edit
                </button>
              </div>
            ) : null}
          </article>
        ),
      )}
      <form className="card" onSubmit={(event) => { event.preventDefault(); void saveContact({ id, name, phone, email, company, relation, notes }).then((result) => { setMessage(result.ok ? "Saved." : result.message); if (result.ok) { setId(undefined); setName(""); setPhone(""); setEmail(""); setCompany(""); setRelation(""); setNotes(""); void client.invalidateQueries({ queryKey: ["contacts"] }); } }); }}>
        <h3 className="mt-0">{id ? "Edit contact" : "Add a contact"}</h3>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className={fieldClass()} />
        <input value={company} onChange={(event) => setCompany(event.target.value)} placeholder="Company" className={fieldClass()} />
        <input value={relation} onChange={(event) => setRelation(event.target.value)} placeholder="Vet, farrier, neighbor" className={fieldClass()} />
        <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone" className={fieldClass()} />
        <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" className={fieldClass()} />
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Notes" className={fieldClass()} />
        <button type="submit" className="btn mt-2">Save</button>
        {message ? <p>{message}</p> : null}
      </form>
    </Screen>
  );
}

function MessagesScreen() {
  const query = useQuery({ queryKey: ["messages"], queryFn: loadMessages });
  const people = useQuery({ queryKey: ["message-people"], queryFn: loadMessagePeople });
  const me = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const client = useQueryClient();
  const [to, setTo] = useState("");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const names = new Map((people.data ?? []).map((person) => [person.id, person.name]));
  const rows = inboxRows(
    (query.data?.rows ?? []).map((row) => ({
      id: String(row.id),
      title: textOf(row, ["title"]),
      body: textOf(row, ["body"]),
      kind: textOf(row, ["kind"]),
      senderId: textOf(row, ["sender_id"]),
      recipientId: textOf(row, ["recipient_id"]),
      read: Boolean(textOf(row, ["read_at"])),
      at: textOf(row, ["created_at"]),
    })),
    names,
    me.data ?? "",
    (at) => (at ? formatDay(at) : ""),
  );
  const opened = rows.find((row) => row.id === open) ?? null;
  return (
    <Screen title="Messages">
      <QueryState query={query} label="messages" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      {query.data && !query.data.error && rows.length === 0 ? <Empty icon="person" text="No messages yet." /> : null}
      {rows.map((row) => (
        <button
          key={row.id}
          type="button"
          className={row.unread ? "plant-row card w-full text-left font-bold" : "plant-row card w-full text-left"}
          onClick={() => {
            setOpen(open === row.id ? null : row.id);
            if (row.otherId) setTo(row.otherId);
          }}
        >
          <span className="min-w-0 flex-1">
            <strong className="block text-lg">{row.title}</strong>
            {row.meta ? <span className="block text-sm font-normal text-muted">{row.meta}</span> : null}
            {row.preview ? <span className="block font-normal">{row.preview}</span> : null}
          </span>
          {row.unread ? <span className="dash-count" aria-label="Unread" /> : null}
        </button>
      ))}
      {opened && opened.unread ? (
        <p>
          <button type="button" className="btn" onClick={() => void markMessageRead(opened.id).then(() => client.invalidateQueries({ queryKey: ["messages"] }))}>
            Mark read
          </button>
        </p>
      ) : null}
      <form className="card" onSubmit={(event) => { event.preventDefault(); void sendMessage(to, body).then((result) => { setMessage(result.ok ? "Sent." : result.message); if (result.ok) { setBody(""); void client.invalidateQueries({ queryKey: ["messages"] }); } }); }}>
        <h3 className="mt-0">Send{to ? ` to ${names.get(to) ?? "them"}` : ""}</h3>
        <SelectField label="To" value={to} onChange={setTo} options={[{ value: "", label: "To" }, ...(people.data ?? []).map((person) => ({ value: person.id, label: person.name }))]} />
        <textarea value={body} onChange={(event) => setBody(event.target.value)} className={fieldClass()} />
        <button type="submit" className="btn mt-2" disabled={!to}>Send</button>
        {message ? <p>{message}</p> : null}
      </form>
    </Screen>
  );
}

function TransfersScreen() {
  const query = useQuery({ queryKey: ["transfers"], queryFn: loadTransfers });
  const [message, setMessage] = useState("");
  return (
    <Screen title="Transfers">
      <QueryState query={query} label="transfers" />
      <p className="text-sm text-muted">A message, an email link, or a QR code can still start a transfer. Pending ones can be accepted here.</p>
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      {(query.data?.rows ?? []).map((row) => (
        <article key={String(row.id)} className="card">
          <h3 className="mt-0">{textOf(row, ["status"], "Transfer")}</h3>
          <FieldList
            rows={[
              ["Method", textOf(row, ["method"])],
              ["Email", textOf(row, ["recipient_email"])],
              ["Message", textOf(row, ["message"])],
              ["Started", textOf(row, ["created_at"]) ? formatDay(textOf(row, ["created_at"])) : ""],
              ["Resolved", textOf(row, ["resolved_at"]) ? formatDay(textOf(row, ["resolved_at"])) : ""],
            ]}
          />
          {textOf(row, ["status"]) === "pending" ? (
            <button type="button" className="btn" onClick={() => void acceptTransfer(String(row.id)).then((result) => setMessage(result.ok ? "Accepted." : result.message))}>Accept</button>
          ) : null}
        </article>
      ))}
      {message ? <p>{message}</p> : null}
    </Screen>
  );
}

function MoneyForms() {
  const [spentOn, setSpentOn] = useState("");
  const [cents, setCents] = useState("");
  const [note, setNote] = useState("");
  const [soldOn, setSoldOn] = useState("");
  const [item, setItem] = useState("");
  const [saleCents, setSaleCents] = useState("");
  const [message, setMessage] = useState("");
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <form className="card" onSubmit={(event) => { event.preventDefault(); void saveExpense({ spentOn, amountCents: Number(cents) * 100, note, category: "other" }).then((result) => setMessage(result.ok ? "Cost saved." : result.message)); }}>
        <h3 className="mt-0">Add a cost</h3>
        <input type="date" value={spentOn} onChange={(event) => setSpentOn(event.target.value)} className={fieldClass()} />
        <input value={cents} onChange={(event) => setCents(event.target.value)} placeholder="Dollars" className={fieldClass()} />
        <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Note" className={fieldClass()} />
        <button type="submit" className="btn mt-2">Save cost</button>
      </form>
      <form className="card" onSubmit={(event) => { event.preventDefault(); void saveSale({ soldOn, itemName: item, amountCents: Number(saleCents) * 100 }).then((result) => setMessage(result.ok ? "Sale saved." : result.message)); }}>
        <h3 className="mt-0">Add a sale</h3>
        <input type="date" value={soldOn} onChange={(event) => setSoldOn(event.target.value)} className={fieldClass()} />
        <input value={item} onChange={(event) => setItem(event.target.value)} placeholder="Eggs" className={fieldClass()} />
        <input value={saleCents} onChange={(event) => setSaleCents(event.target.value)} placeholder="Dollars" className={fieldClass()} />
        <button type="submit" className="btn mt-2">Save sale</button>
      </form>
      {message ? <p>{message}</p> : null}
    </div>
  );
}

function StorkScreen() {
  const query = useQuery({ queryKey: ["breedings"], queryFn: loadBreedings });
  const client = useQueryClient();
  const [message, setMessage] = useState("");
  const [editId, setEditId] = useState("");
  const editing = (query.data?.rows ?? []).find((row) => String(row.id) === editId);
  return (
    <Screen title="Stork Watch">
      <QueryState query={query} label="breedings" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      {(query.data?.rows ?? []).length === 0 && query.data && !query.data.error ? <Empty icon="stork" text="No females bred right now." /> : null}
      {(query.data?.rows ?? []).map((row) => {
        const start = textOf(row, ["due_start"]);
        const end = textOf(row, ["due_end"]);
        const due = start && end && start !== end ? `${start}–${end}` : start || end || "—";
        return (
          <article key={String(row.id)} className="card mb-2">
            <strong>{textOf(row, ["female_name"], textOf(row, ["status"], "Breeding"))}</strong>
            <div className="text-sm text-muted">{textOf(row, ["status"])} · Due {due}</div>
            <button type="button" className="btn mt-2" onClick={() => setEditId(String(row.id))}>Edit</button>
          </article>
        );
      })}
      {editing ? (
        <StorkEdit
          row={editing}
          onClose={() => setEditId("")}
          onSaved={(text) => {
            setMessage(text);
            setEditId("");
            void client.invalidateQueries({ queryKey: ["breedings"] });
          }}
        />
      ) : null}
      {message ? <p>{message}</p> : null}
    </Screen>
  );
}

function StorkEdit({
  row,
  onClose,
  onSaved,
}: {
  row: Record<string, unknown>;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [status, setStatus] = useState(textOf(row, ["status"], "possible"));
  const [dueStart, setDueStart] = useState(textOf(row, ["due_start"]).slice(0, 10));
  const [dueEnd, setDueEnd] = useState(textOf(row, ["due_end"]).slice(0, 10));
  const [bredStart, setBredStart] = useState(textOf(row, ["bred_start"]).slice(0, 10));
  return (
    <FormPopup title="Stork Watch" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveBreeding(String(row.id), {
            status,
            due_start: dueStart || undefined,
            due_end: dueEnd || undefined,
            bred_start: bredStart || undefined,
          }).then((result) => onSaved(result.ok ? "Saved." : result.message));
        }}
      >
        <SelectField
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "possible", label: "Possible" },
            { value: "confirmed", label: "Confirmed" },
            { value: "lost", label: "Lost" },
            { value: "delivered", label: "Delivered" },
          ]}
        />
        <label className="mt-3 block">
          Bred start
          <input type="date" value={bredStart} onChange={(event) => setBredStart(event.target.value)} className={fieldClass()} />
        </label>
        <label className="mt-3 block">
          Due start
          <input type="date" value={dueStart} onChange={(event) => setDueStart(event.target.value)} className={fieldClass()} />
        </label>
        <label className="mt-3 block">
          Due end
          <input type="date" value={dueEnd} onChange={(event) => setDueEnd(event.target.value)} className={fieldClass()} />
        </label>
        <button type="submit" className="btn mt-3">Save</button>
      </form>
    </FormPopup>
  );
}

function HarvestForm() {
  const items = useQuery({ queryKey: ["harvest-items"], queryFn: loadHarvestItems });
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [message, setMessage] = useState("");
  return (
    <form className="card mt-3" onSubmit={(event) => { event.preventDefault(); void saveHarvest({ itemId, quantity: Number(qty) }).then((result) => setMessage(result.ok ? "Logged." : result.message)); }}>
      <h3 className="mt-0">Log a harvest</h3>
      <SelectField label="Item" value={itemId} onChange={setItemId} options={[{ value: "", label: "Item" }, ...(items.data?.rows ?? []).map((row) => ({ value: String(row.id), label: textOf(row, ["name"]) }))]} />
      <input value={qty} onChange={(event) => setQty(event.target.value)} className={fieldClass()} />
      <button type="submit" className="btn mt-2">Log</button>
      {message ? <p>{message}</p> : null}
    </form>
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
