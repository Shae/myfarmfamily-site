"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { TextField } from "@/components/TextField";
import { formatBytes, formatDay, planTitle, titleCaseToken } from "@/lib/format";
import { loadUserFunction, storageView } from "@/lib/free-account";
import { loadLocations, textOf } from "@/lib/farm-records";
import { loadHousehold, loadPlan, loadProfile, loadSessionUserId } from "@/lib/queries";
import { readPreview, withPreview } from "@/lib/preview";
import { getSupabase, readDb } from "@/lib/supabase";
import { loadStoreWallet } from "@/lib/store-wallet";
import type { ProfileRow } from "@/lib/types";
import { emptyPlace, type PlaceDraft } from "@/lib/place-records";
import { deleteMyAccount, saveAccountPhoto, saveDisplayName, saveMyContact } from "@/lib/writes";
import { PlaceForm } from "@/components/PlacesView";

function accountPlan(plan: string | null | undefined, title: string | null | undefined): string {
  return planTitle(plan, title);
}

const PRODUCTS: Record<string, string> = {
  plan_cloud: "Cloud Backed Account",
  plan_plus: "Plus plan",
  plan_family: "Family plan",
  plan_business: "Business plan",
  family_seat_monthly: "Extra family key",
  storage_addon_monthly: "Storage add-on",
};

type Mine = ProfileRow & {
  phones?: { value?: string }[] | null;
  emails?: { value?: string }[] | null;
  addresses?: { formatted?: string; street?: string }[] | null;
};

export function AccountView() {
  const client = useQueryClient();
  const user = useQuery({ queryKey: ["user"], queryFn: loadSessionUserId });
  const profile = useQuery({
    queryKey: ["profile", user.data],
    queryFn: () => loadProfile(user.data || ""),
    enabled: Boolean(user.data),
  });
  const email = useQuery({
    queryKey: ["signin-email"],
    queryFn: async () => {
      if (readPreview()) return "shae@example.com";
      const { data } = await readDb().auth.getUser();
      return data.user?.email ?? "";
    },
  });
  const household = useQuery({ queryKey: ["household"], queryFn: loadHousehold });
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const wallet = useQuery({ queryKey: ["store-wallet"], queryFn: loadStoreWallet });
  const places = useQuery({ queryKey: ["locations"], queryFn: loadLocations });
  const mine = profile.data as Mine | undefined;
  const photo = useQuery({
    queryKey: ["account-photo", mine?.avatar_path],
    queryFn: async () => {
      if (!mine?.avatar_path) return null;
      const { data } = await getSupabase().storage.from("avatars").createSignedUrl(mine.avatar_path, 60 * 30);
      return data?.signedUrl ?? null;
    },
    enabled: Boolean(mine?.avatar_path) && !readPreview(),
  });
  const [nameOpen, setNameOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [buy, setBuy] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const seats = household.data?.family_seats;
  const storage = household.data?.storage;
  const breakdown = useQuery({
    queryKey: ["storage-detail"],
    queryFn: async () => {
      if (readPreview()) return null;
      const { data } = await readDb().auth.getSession();
      const token = data.session?.access_token ?? "";
      return storageView(await loadUserFunction("storage-usage-get", token, "?detail=1"));
    },
  });
  const used = storage?.bytes_used ?? 0;
  const cap = storage?.capacity_bytes ?? plan.data?.storage_bytes ?? 0;
  const pct = cap > 0 ? Math.min(100, Math.round((used / cap) * 100)) : 0;
  const phone = firstValue(mine?.phones);
  const mail = firstValue(mine?.emails);
  const address = firstAddress(mine?.addresses);

  return (
    <div data-screen="account">
      <h1 className="mt-0 text-3xl font-bold">Account</h1>
      <QueryState query={household} label="your account" />
      <section className="card">
        <h2 className="serif mt-0 text-2xl">Account</h2>
        <div className="account-photo">
          {photo.data ? <img src={photo.data} alt="" /> : <span className="account-photo-face">Photo</span>}
          <button type="button" className="account-photo-edit" aria-label="Edit photo" onClick={() => setPhotoOpen(true)}>
            <CameraIcon />
          </button>
        </div>
        <p className="text-sm text-muted">This name is what other people see.</p>
        <div className="account-row">
          <p className="text-2xl">{mine?.display_name || "Your name"}</p>
          <button type="button" className="account-icon" aria-label="Edit name" onClick={() => setNameOpen(true)}>
            <PencilIcon />
          </button>
        </div>
        {mine?.member_number ? (
          <div className="account-row">
            <div>
              <p className="mb-0 text-sm text-muted">Member number</p>
              <p>{mine.member_number}</p>
            </div>
            <button
              type="button"
              className="account-icon"
              aria-label={copied ? "Copied" : "Copy member number"}
              onClick={() => {
                void navigator.clipboard?.writeText(mine.member_number).then(() => setCopied(true));
              }}
            >
              <CopyIcon />
            </button>
          </div>
        ) : null}
        {email.data ? (
          <div className="account-row">
            <div>
              <p className="mb-0 text-sm text-muted">Sign-in email</p>
              <p>{email.data}</p>
            </div>
            <button type="button" className="btn quiet" onClick={() => setContactOpen(true)}>My contact</button>
          </div>
        ) : (
          <button type="button" className="btn quiet mt-2" onClick={() => setContactOpen(true)}>My contact</button>
        )}
        {phone || mail || address ? (
          <p className="text-sm text-muted">{[phone, mail, address].filter(Boolean).join(" · ")}</p>
        ) : null}
      </section>

      <section className="card mt-4">
        <h2 className="serif mt-0 text-2xl">Places</h2>
        <p className="text-sm text-muted">A Place is a home, barn, or other spot you keep animals.</p>
        {(places.data?.rows ?? []).length === 0 ? <p>No Places yet.</p> : null}
        <ul className="m-0 list-none p-0">
          {(places.data?.rows ?? []).map((row) => (
            <li key={String(row.id)} className="mb-1">{textOf(row, ["name"], "Place")}</li>
          ))}
        </ul>
        <button type="button" className="btn" onClick={() => setPlaceOpen(true)}>Add a Place</button>
        <p className="mb-0"><Link href={withPreview("/app/section/places/")}>Open Places</Link></p>
      </section>

      <section className="card mt-4">
        <h2 className="serif mt-0 text-2xl">Animal slots</h2>
        <p className="m-0 text-lg">
          {accountPlan(plan.data?.plan ?? household.data?.plan, plan.data?.title)}
          {" · "}
          {plan.data?.pet_unlimited ? "Unlimited animals" : plan.data ? `${plan.data.pet_slots} animal slots` : ""}
        </p>
        <p className="mb-1 mt-3 font-bold">Tokens</p>
        <p className="m-0">{wallet.data?.balance == null ? "Tokens are still loading." : wallet.data.balance}</p>
        <p className="mt-3">
          {formatBytes(used)} of {formatBytes(cap)}
        </p>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--mff-track)]" aria-hidden>
          <div className="h-full bg-leaf" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-sm text-muted">
          {storage?.pool_role === "member" ? "This meter is the household pool." : "This meter is your account."}
        </p>
        {breakdown.data && breakdown.data.parts.length > 0 ? (
          <ul className="m-0 list-none p-0">
            {breakdown.data.parts.map((part) => (
              <li key={part.key} className="flex justify-between gap-3 text-sm">
                <span>{part.label}</span>
                <span>{formatBytes(part.bytes)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="flex flex-wrap gap-2">
          <button type="button" className="btn quiet" onClick={() => setBuy("Upgrade")}>Upgrade</button>
          <button type="button" className="btn quiet" onClick={() => setBuy("AI uses")}>AI uses</button>
          <button type="button" className="btn quiet" onClick={() => setBuy("Slot pack")}>Slot pack</button>
          {household.data?.role === "member" ? (
            <button type="button" className="btn quiet" onClick={() => setBuy("Family split")}>Family split</button>
          ) : null}
        </p>
        {seats?.household_active ? (
          <p className="mb-0 text-sm text-muted">
            Family keys: {seats.included ?? 0} included
            {seats.extra_active ? ` · ${seats.extra_active} extra` : ""}
            {seats.paused_members ? ` · ${seats.paused_members} paused` : ""}
          </p>
        ) : null}
      </section>

      <section className="card mt-4">
        <h2 className="serif mt-0 text-2xl">Subscriptions</h2>
        {(household.data?.subscriptions ?? []).length === 0 ? <p>No active subscription on the server.</p> : null}
        <ul className="m-0 list-none p-0">
          {(household.data?.subscriptions ?? []).map((sub) => (
            <li key={sub.subscription_id ?? sub.product_id} className="mb-2">
              <strong>{PRODUCTS[sub.product_id ?? ""] ?? titleCaseToken(sub.product_id ?? "Subscription")}</strong>
              <div className="text-sm text-muted">
                {titleCaseToken(sub.status ?? "active")}
                {sub.current_period_end ? ` · Renews ${formatDay(sub.current_period_end)}` : ""}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-6">
        <button type="button" className="btn quiet" style={{ color: "var(--mff-danger)" }} onClick={() => setDeleteOpen(true)}>
          Delete account
        </button>
      </p>
      <p>
        <button type="button" className="btn quiet" onClick={() => void logOut()}>Log out</button>
      </p>

      {nameOpen ? <NamePopup initial={mine?.display_name ?? ""} onClose={() => setNameOpen(false)} onSaved={() => void client.invalidateQueries({ queryKey: ["profile"] })} /> : null}
      {contactOpen && mine ? <ContactPopup mine={mine} onClose={() => setContactOpen(false)} onSaved={() => void client.invalidateQueries({ queryKey: ["profile"] })} /> : null}
      {photoOpen ? <PhotoPopup onClose={() => setPhotoOpen(false)} onSaved={() => void client.invalidateQueries({ queryKey: ["profile"] })} /> : null}
      {placeOpen ? <PlacePopup onClose={() => setPlaceOpen(false)} onSaved={() => void client.invalidateQueries({ queryKey: ["locations"] })} /> : null}
      {buy ? (
        <FormPopup title={buy} onClose={() => setBuy("")}>
          <p>
            {buy === "Family split"
              ? "Not on the web yet. Use the My Farm Family mobile app for now."
              : `${buy} is bought in the My Farm Family mobile app.`}
          </p>
        </FormPopup>
      ) : null}
      {deleteOpen ? <DeletePopup onClose={() => setDeleteOpen(false)} /> : null}
    </div>
  );
}

function NamePopup({ initial, onClose, onSaved }: { initial: string; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(initial);
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="Name" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveDisplayName(name).then((result) => {
            setMessage(result.ok ? "" : result.message);
            if (result.ok) {
              onSaved();
              onClose();
            }
          });
        }}
      >
        <TextField label="Name" value={name} onChange={setName} />
        <button type="submit" className="btn mt-3">Save</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function ContactPopup({ mine, onClose, onSaved }: { mine: Mine; onClose: () => void; onSaved: () => void }) {
  const [first, setFirst] = useState(mine.first_name ?? "");
  const [last, setLast] = useState(mine.last_name ?? "");
  const [nickname, setNickname] = useState(mine.nickname ?? "");
  const [phone, setPhone] = useState(firstValue(mine.phones));
  const [email, setEmail] = useState(firstValue(mine.emails));
  const [address, setAddress] = useState(firstAddress(mine.addresses));
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="My contact" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveMyContact({
            firstName: first,
            lastName: last,
            nickname,
            phones: phone.trim() ? [{ label: "mobile", value: phone.trim() }] : [],
            emails: email.trim() ? [{ label: "home", value: email.trim() }] : [],
            addresses: address.trim() ? [{ label: "home", street: address.trim(), formatted: address.trim() }] : [],
            websites: [],
          }).then((result) => {
            setMessage(result.ok ? "" : result.message);
            if (result.ok) {
              onSaved();
              onClose();
            }
          });
        }}
      >
        <TextField label="First name" value={first} onChange={setFirst} />
        <TextField label="Last name" value={last} onChange={setLast} />
        <TextField label="Nickname" value={nickname} onChange={setNickname} />
        <TextField label="Phone" value={phone} onChange={setPhone} type="tel" />
        <TextField label="Email" value={email} onChange={setEmail} type="email" />
        <TextField label="Address" value={address} onChange={setAddress} multiline />
        <button type="submit" className="btn mt-3">Save</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function PhotoPopup({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="Photo" onClose={onClose}>
      <form
        className="mff-file"
        onSubmit={(event) => {
          event.preventDefault();
          if (!file) {
            setMessage("Choose a photo.");
            return;
          }
          void saveAccountPhoto(file).then((result) => {
            setMessage(result.ok ? "" : result.message);
            if (result.ok) {
              onSaved();
              onClose();
            }
          });
        }}
      >
        <label className="btn quiet">
          Choose a photo
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const next = event.target.files?.[0] ?? null;
              setFile(next);
              setPreview(next ? URL.createObjectURL(next) : "");
            }}
          />
        </label>
        {preview ? <img src={preview} alt="Chosen photo" /> : null}
        <button type="submit" className="btn">Save</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function PlacePopup({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [draft, setDraft] = useState<PlaceDraft>(emptyPlace());
  return (
    <PlaceForm
      draft={draft}
      onChange={setDraft}
      onClose={onClose}
      onSaved={() => {
        onSaved();
        onClose();
      }}
    />
  );
}

function DeletePopup({ onClose }: { onClose: () => void }) {
  const [typed, setTyped] = useState("");
  const [message, setMessage] = useState("");
  return (
    <FormPopup title="Delete account" onClose={onClose}>
      <p>This deletes the account. Type DELETE to confirm. Local data stays until the server says it is gone.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void deleteMyAccount(typed).then((result) => setMessage(result.ok ? "Deleted." : result.message));
        }}
      >
        <TextField label="Confirm" value={typed} onChange={setTyped} />
        <button type="submit" className="btn mt-3" disabled={typed !== "DELETE"}>Delete account</button>
        {message ? <p>{message}</p> : null}
      </form>
    </FormPopup>
  );
}

function CameraIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 8h3l2-2h6l2 2h3v11H4z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 20h4l10-10-4-4L4 16z" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M4 16V4h12" />
    </svg>
  );
}

function firstValue(rows: { value?: string }[] | null | undefined): string {
  const value = rows?.[0]?.value;
  return typeof value === "string" ? value : "";
}

function firstAddress(rows: { formatted?: string; street?: string }[] | null | undefined): string {
  const row = rows?.[0];
  return row?.formatted || row?.street || "";
}

async function logOut() {
  if (readPreview()) {
    window.sessionStorage.removeItem("mff_preview");
    window.location.href = "/";
    return;
  }
  await readDb().auth.signOut();
  window.location.href = "/";
}
