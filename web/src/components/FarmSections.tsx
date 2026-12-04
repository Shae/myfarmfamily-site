"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useMemo, type ReactNode } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { QueryState } from "@/components/QueryState";
import { ThemePicker } from "@/components/ThemePicker";
import { CareLogButtons } from "@/components/CareLogSheet";
import { loadCarePlans, loadPets, loadPlaceNames } from "@/lib/queries";
import {
  loadAreas,
  loadBreedings,
  loadContacts,
  loadExpenses,
  loadGalleries,
  loadHarvest,
  loadKeys,
  loadLocations,
  loadMessages,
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

type Area = { id: string; name: string; location_id: string | null; parent_id: string | null };

export function FarmSection({ slug }: { slug: string }) {
  switch (slug) {
    case "plants":
      return <PlantsScreen />;
    case "places":
      return <PlacesScreen />;
    case "contacts":
      return <RecordScreen title="Contacts" icon="contacts" empty="No contacts yet." queryKey="contacts" load={loadContacts} titleOf={(row) => textOf(row, ["name"], "Contact")} detailOf={(row) => textOf(row, ["role", "phone", "email"])} />;
    case "harvest":
      return <HarvestScreen />;
    case "log-many":
      return <LogManyScreen />;
    case "supplies":
      return <SuppliesScreen />;
    case "money":
      return <MoneyScreen />;
    case "messages":
      return <RecordScreen title="Messages" icon="messages" empty="No messages yet." queryKey="messages" load={loadMessages} titleOf={(row) => textOf(row, ["body"], "Message")} detailOf={(row) => textOf(row, ["created_at"])} />;
    case "gallery":
      return <RecordScreen title="My Gallery" icon="gallery" empty="No albums yet." queryKey="galleries" load={loadGalleries} titleOf={(row) => textOf(row, ["title", "name"], "Album")} detailOf={() => ""} />;
    case "transfers":
      return <RecordScreen title="Transfers" icon="transfers" empty="No transfers yet." queryKey="transfers" load={loadTransfers} titleOf={(row) => textOf(row, ["status"], "Transfer")} detailOf={(row) => textOf(row, ["created_at"])} missing="Accepting a transfer still happens in the app, from the message, the email link, or the QR code." />;
    case "stork":
      return <RecordScreen title="Stork Watch" icon="stork" empty="No females bred right now." queryKey="breedings" load={loadBreedings} titleOf={(row) => textOf(row, ["status"], "Breeding")} detailOf={(row) => [textOf(row, ["due_on"]) && `Due ${textOf(row, ["due_on"])}`, textOf(row, ["bred_on"]) && `Bred ${textOf(row, ["bred_on"])}`].filter(Boolean).join(" · ")} />;
    case "feedback":
      return <FeedbackScreen />;
    case "access":
      return <KeysScreen />;
    case "store":
      return <StoreScreen />;
    case "settings":
      return <ThemePicker />;
    case "about":
      return <AboutScreen />;
    case "misc":
      return <MiscScreen />;
    default:
      return <RecordScreen title="This screen" icon="more" empty="Nothing here yet." queryKey="empty" load={async () => ({ rows: [], error: "" })} titleOf={() => ""} detailOf={() => ""} />;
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
  const types = useQuery({ queryKey: ["plant-types"], queryFn: loadPlantTypes });
  const plantings = useQuery({ queryKey: ["plantings"], queryFn: loadPlantings });
  const names = new Map((types.data?.rows ?? []).map((row) => [String(row.id), textOf(row, ["name"])]));
  return (
    <Screen title="Plants">
      <QueryState query={types} label="plants" />
      {types.data?.error ? <p className="card">{types.data.error}</p> : null}
      {types.data && !types.data.error && types.data.rows.length === 0 ? <Empty icon="seedling" text="No plant types yet." /> : null}
      <ul className="grid gap-3 p-0 md:grid-cols-2">
        {(types.data?.rows ?? []).map((row) => (
          <li key={String(row.id)} className="card list-none">
            <strong>{textOf(row, ["name"], "Plant")}</strong>
            <div className="text-sm text-muted">{textOf(row, ["category"])}</div>
          </li>
        ))}
      </ul>
      <h2 className="serif text-2xl">In the ground</h2>
      {plantings.data?.error ? <p className="card">{plantings.data.error}</p> : null}
      {plantings.data && !plantings.data.error && plantings.data.rows.length === 0 ? <Empty icon="leaf" text="No plantings yet." /> : null}
      <ul className="grid gap-3 p-0">
        {(plantings.data?.rows ?? []).map((row) => (
          <li key={String(row.id)} className="card list-none">
            <strong>{textOf(row, ["label"]) || names.get(String(row.plant_type_id)) || "Planting"}</strong>
            <div className="text-sm text-muted">
              {[textOf(row, ["stage"]), textOf(row, ["status"]), row.count_now != null ? `${row.count_now} ${textOf(row, ["unit"], "plants")}` : ""]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">Adding a type, drawing a bed, and the garden calendar stay on the phone for now. This list is the live copy.</p>
    </Screen>
  );
}

function PlacesScreen() {
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const areas = useQuery({ queryKey: ["areas"], queryFn: loadAreas });
  const tree = useMemo(() => {
    const rows = (areas.data?.rows ?? []) as unknown as Area[];
    return rows;
  }, [areas.data]);
  return (
    <Screen title="Places">
      <QueryState query={places} label="places" />
      {places.data?.error ? <p className="card">{places.data.error}</p> : null}
      {places.data && !places.data.error && places.data.rows.length === 0 ? <Empty icon="home" text="No Places yet." /> : null}
      {(places.data?.rows ?? []).map((place) => (
        <section key={String(place.id)} className="card mb-3">
          <h2 className="serif mt-0 text-2xl">{textOf(place, ["name"], "Place")}</h2>
          <AreaTree areas={tree.filter((area) => area.location_id === place.id)} parent={null} depth={0} />
        </section>
      ))}
      <p className="text-sm text-muted">Areas nest up to four levels. Adding and editing a Place stays on the phone.</p>
    </Screen>
  );
}

function AreaTree({ areas, parent, depth }: { areas: Area[]; parent: string | null; depth: number }) {
  if (depth > 3) return null;
  const rows = areas.filter((area) => (area.parent_id ?? null) === parent);
  if (rows.length === 0) return parent === null ? <p className="text-sm text-muted">No Areas yet.</p> : null;
  return (
    <ul className={depth === 0 ? "m-0 list-none p-0" : "nest-list list-none"}>
      {rows.map((area) => (
        <li key={area.id}>
          <span className="inline-flex items-center gap-2">
            <FarmIcon name={area.name ? "barn" : "home"} size={18} />
            {area.name}
          </span>
          <AreaTree areas={areas} parent={area.id} depth={depth + 1} />
        </li>
      ))}
    </ul>
  );
}

function HarvestScreen() {
  const query = useQuery({ queryKey: ["harvest"], queryFn: loadHarvest });
  return (
    <Screen title="Harvest">
      <QueryState query={query} label="harvest" />
      {query.data?.error ? <p className="card">{query.data.error}</p> : null}
      {query.data && !query.data.error && query.data.rows.length === 0 ? <Empty icon="basket" text="No harvest yet." /> : null}
      <ul className="grid gap-3 p-0">
        {(query.data?.rows ?? []).map((row) => {
          const item = (row.harvest_items ?? {}) as Record<string, unknown>;
          const name = textOf(item, ["name"], "Harvest");
          const qty = row.original_qty ?? row.quantity;
          const unit = textOf(row, ["original_unit"]) || textOf(item, ["unit"]);
          return (
            <li key={String(row.id)} className="card list-none">
              <strong>{name}</strong>
              <div className="text-sm text-muted">
                {[qty != null ? `${qty} ${unit}` : "", textOf(item, ["product_type"]), row.created_at ? formatDay(String(row.created_at)) : ""]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}

function SuppliesScreen() {
  const items = useQuery({ queryKey: ["supplies"], queryFn: loadSupplies });
  const shop = useQuery({ queryKey: ["shopping"], queryFn: loadShopping });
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
              <div className="text-sm text-muted">
                {Number.isFinite(amount) ? `${amount} ${textOf(row, ["unit"])}` : "Amount not set"}
                {runningLow ? " · Low" : ""}
              </div>
            </li>
          );
        })}
      </ul>
      <h2 className="serif text-2xl">Shopping list</h2>
      {shop.data?.error ? <p className="card">{shop.data.error}</p> : null}
      {(shop.data?.rows ?? []).map((row) => (
        <p key={String(row.id)} className="card">
          {textOf(row, ["name"], "Item")}
          {row.checked === true ? " · checked" : ""}
        </p>
      ))}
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
        <p key={String(row.id)} className="card">{textOf(row, ["note"], "Cost")} · {money(row.amount_cents)} · {textOf(row, ["spent_on"])}</p>
      ))}
      <h2 className="serif text-2xl">Sales</h2>
      {(sales.data?.rows ?? []).map((row) => (
        <p key={String(row.id)} className="card">{textOf(row, ["note"], "Sale")} · {money(row.amount_cents)} · {textOf(row, ["sold_on"])}</p>
      ))}
      {expenses.data?.error ? <p className="card">{expenses.data.error}</p> : null}
      {sales.data?.error ? <p className="card">{sales.data.error}</p> : null}
    </Screen>
  );
}

function LogManyScreen() {
  const pets = useQuery({ queryKey: ["pets"], queryFn: loadPets });
  const plans = useQuery({ queryKey: ["plans"], queryFn: loadCarePlans });
  const names = new Map((pets.data ?? []).map((pet) => [pet.id, pet.name]));
  const rows = (plans.data ?? []).filter((plan) => plan.pet_id);
  return (
    <Screen title="Log for many">
      <QueryState query={plans} label="care" />
      {rows.length === 0 && plans.data ? <Empty icon="logmany" text="No care schedules to log." /> : null}
      <ul className="grid gap-2 p-0">
        {rows.map((plan) => (
          <li key={plan.id} className="card list-none">
            <div className="app-todo">
              <span>
                <strong>{plan.title || titleCaseToken(plan.kind)}</strong>
                <span className="block text-sm text-muted">{names.get(plan.pet_id || "") || "Animal"}</span>
              </span>
              <CareLogButtons
                petId={plan.pet_id || ""}
                kind={plan.kind}
                title={plan.title || plan.kind}
                planCloudId={plan.id}
                dueAt={new Date().toISOString()}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">One circle at a time. A single batch for every animal on a schedule is still the phone's Log for many.</p>
    </Screen>
  );
}

function KeysScreen() {
  const keys = useQuery({ queryKey: ["keys"], queryFn: loadKeys });
  const open = (keys.data?.rows ?? []).filter((row) => !row.consumed_at && !row.disabled_at && !row.transferred_at);
  return (
    <Screen title="Access">
      <QueryState query={keys} label="keys" />
      {keys.data?.error ? <p className="card">{keys.data.error}</p> : null}
      <h2 className="serif text-2xl">Available keys</h2>
      {open.length === 0 && keys.data && !keys.data.error ? <Empty icon="access" text="No open keys." /> : null}
      <ul className="grid gap-3 p-0">
        {open.map((row) => (
          <li key={String(row.id ?? row.kind)} className="card list-none">
            <strong>{textOf(row, ["label"], titleCaseToken(textOf(row, ["kind"], "key")))}</strong>
            <div className="text-sm text-muted">{titleCaseToken(textOf(row, ["kind"]))} key</div>
          </li>
        ))}
      </ul>
      <p>
        <Link href={withPreview("/app/account/")}>Family keys on Account</Link>
      </p>
      <p className="text-sm text-muted">Handing someone a key, and kid access, are set up in the app.</p>
    </Screen>
  );
}

function StoreScreen() {
  return (
    <Screen title="Store">
      <article className="card max-w-lg">
        <h2 className="serif mt-0 text-2xl">Purchases stay in the app</h2>
        <p>Cloud, Plus, Family, Business, extra family keys, storage, and themes are bought in the app. The website reads the plan you already have.</p>
        <p className="mb-0">
          <a href={PLAY_STORE_URL}>Open the app</a>
        </p>
      </article>
    </Screen>
  );
}

function FeedbackScreen() {
  return (
    <Screen title="Send feedback">
      <article className="card max-w-lg">
        <p>Write the farm. The same address the app uses.</p>
        <p className="mb-0">
          <a href="mailto:support@myfarmfamily.org">support@myfarmfamily.org</a>
        </p>
      </article>
    </Screen>
  );
}

function AboutScreen() {
  return (
    <Screen title="About">
      <article className="card max-w-lg">
        <p>My Farm Family keeps the animals, the garden, and the people who help as one family.</p>
        <p className="mb-0">The website is the desktop view of the same account. The phone is where you add, buy, and take the farm outside.</p>
      </article>
    </Screen>
  );
}

function MiscScreen() {
  const places = useQuery({ queryKey: ["places"], queryFn: loadPlaceNames });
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
      <label>
        Place{" "}
        <select value={placeId} onChange={(event) => onPlace(event.target.value)}>
          <option value="all">All places</option>
          {places.map((place) => (
            <option key={place.id} value={place.id}>
              {place.name}
            </option>
          ))}
        </select>
      </label>
      {placeId !== "all" ? (
        <label>
          Area{" "}
          <select value={areaId} onChange={(event) => onArea(event.target.value)}>
            <option value="all">All areas</option>
            {inPlace.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </label>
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
