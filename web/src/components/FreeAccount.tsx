"use client";

import { useEffect, useState } from "react";
import { PlanTable } from "@/components/PlanTable";
import { BrandButton } from "@/components/BrandMark";
import { cloudSyncPrice, loadUserFunction, storageView, walletView, type StorageView, type WalletView } from "@/lib/free-account";
import { formatBytes } from "@/lib/format";
import { loadPlanCatalog } from "@/lib/plan-catalog";
import { getSupabase } from "@/lib/supabase";
import { PLAY_STORE_URL } from "@/lib/site";
import { profileNamePatch } from "@/lib/auth-account";
import type { Household } from "@/lib/types";

export type FreeAccountInfo = {
  id: string;
  displayName: string;
  firstName: string;
  lastName: string;
  nickname: string;
  memberNumber: string;
  avatarPath: string;
  email: string;
  plan: string;
  effectivePlan: string;
  cloudSync: boolean;
  storedLabel: string;
  preview: boolean;
  token: string;
};

export function FreeAccount({ info }: { info: FreeAccountInfo }) {
  const name = info.displayName || info.firstName || info.nickname || "there";
  const [storage, setStorage] = useState<StorageView | null>(null);
  const [wallet, setWallet] = useState<WalletView | null>(null);
  const [pets, setPets] = useState<string[]>([]);
  const [plants, setPlants] = useState<number | null>(null);
  const [avatar, setAvatar] = useState("");
  const [cloudPrice, setCloudPrice] = useState("");
  const [names, setNames] = useState({
    display_name: info.displayName,
    first_name: info.firstName,
    last_name: info.lastName,
    nickname: info.nickname,
  });
  const [saved, setSaved] = useState("");

  useEffect(() => {
    void loadPlanCatalog(true).then((rows) => setCloudPrice(cloudSyncPrice(rows)));
    if (info.preview || !info.token) return;
    void loadUserFunction("storage-usage-get", info.token, "?detail=1").then((raw) => setStorage(storageView(raw)));
    void loadUserFunction("store-wallet-get", info.token).then((raw) => setWallet(walletView(raw)));
    const db = getSupabase();
    void db.from("pets").select("name").order("name").limit(24).then(({ data }) => {
      if (Array.isArray(data)) setPets(data.map((row) => String((row as { name?: string }).name || "")).filter(Boolean));
    });
    void db.from("plant_types").select("id", { count: "exact", head: true }).then(({ count }) => {
      if (typeof count === "number") setPlants(count);
    });
    if (info.avatarPath) {
      void db.storage.from("avatars").createSignedUrl(info.avatarPath, 60 * 30).then(({ data }) => {
        if (data?.signedUrl) setAvatar(data.signedUrl);
      });
    }
  }, [info.preview, info.token, info.avatarPath]);

  const cap = storage?.cap || info.storedLabel;
  const used = storage?.used;
  const price = cloudPrice;

  return (
    <article data-screen="free" className="mx-auto max-w-3xl">
      <p className="m-0 text-sm font-bold uppercase tracking-wide text-muted">My Farm Family</p>
      <div className="mt-3 flex items-center gap-4">
        {avatar ? <img src={avatar} alt="" className="h-16 w-16 rounded-full object-cover" /> : <span className="avatar">{name.slice(0, 1)}</span>}
        <h1 className="serif m-0 text-4xl text-barn">Hello, {name}</h1>
      </div>
      <p>
        This is your Free account. A Free account does not sync. New changes stay on the device you made them on until you start storing your data on our servers.
        A Cloud Backed Account{price ? `, ${price} on the plan list,` : ""} is the first subscription that syncs your farm. Plus, Family, and Business do too.
      </p>
      <dl className="card grid gap-3 sm:grid-cols-2">
        <Field label="Name" value={[info.displayName, info.firstName, info.lastName].filter(Boolean).join(" · ")} />
        <Field label="Nickname" value={info.nickname} />
        <Field label="Member number" value={info.memberNumber} />
        <Field label="Email" value={info.email} />
        <Field label="Plan" value={titleCase(info.plan || "free")} />
        <Field label="Effective plan" value={titleCase(info.effectivePlan || info.plan || "free")} />
        <Field label="Sync" value={info.cloudSync ? "On with your MFF Subscription" : "Off until you store data on our servers"} />
        <Field label="Storage" value={used ? `${used} of ${cap}` : cap} />
        <Field label="Wallet" value={wallet ? `${wallet.tokens} tokens` : ""} />
        <Field label="Unlocks" value={wallet && wallet.unlocks.length ? wallet.unlocks.join(", ") : ""} />
      </dl>
      {pets.length > 0 ? (
        <p>
          <strong>Animals on the server.</strong> {pets.join(", ")}
          {storage?.pets != null && storage.pets > pets.length ? ` · ${storage.pets} in the storage count` : ""}
        </p>
      ) : null}
      {plants != null && plants > 0 ? <p><strong>Plant types on the server.</strong> {plants}</p> : null}
      <form
        className="card"
        onSubmit={(event) => {
          event.preventDefault();
          if (info.preview) {
            setSaved("This preview does not save.");
            return;
          }
          const patch = profileNamePatch(names);
          void getSupabase().from("profiles").update(patch).eq("id", info.id).then(({ error }) => {
            setSaved(error ? "Couldn't save that name." : "Saved.");
          });
        }}
      >
        <h2 className="serif mt-0 text-2xl">Name</h2>
        <p className="text-sm text-muted">Display name, first name, last name, and nickname. Plan and age stay on the server.</p>
        <NameField label="Display name" value={names.display_name} onChange={(value) => setNames({ ...names, display_name: value })} />
        <NameField label="First name" value={names.first_name} onChange={(value) => setNames({ ...names, first_name: value })} />
        <NameField label="Last name" value={names.last_name} onChange={(value) => setNames({ ...names, last_name: value })} />
        <NameField label="Nickname" value={names.nickname} onChange={(value) => setNames({ ...names, nickname: value })} />
        <button type="submit" className="btn mt-2">Save name</button>
        {saved ? <p>{saved}</p> : null}
      </form>
      <h2 className="serif text-3xl">Upgrade in the mobile app</h2>
      <p>Open the My Farm Family mobile app and choose any MFF Subscription. After that account starts storing the farm on our servers, it shows up here with sync on.</p>
      <p className="flex flex-wrap items-center gap-2">
        <BrandButton brand="play" label="Upgrade in the mobile app" href={PLAY_STORE_URL} />
        <BrandButton brand="apple" label="App Store coming soon" disabled />
      </p>
      <div className="card" data-slot="web-upgrade">
        <button type="button" className="btn" disabled>
          Upgrade on the web, coming soon
        </button>
      </div>
      <PlanTable initial={null} />
    </article>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="m-0 font-bold">{value}</dd>
    </div>
  );
}

function NameField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="mt-2 block">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" />
    </label>
  );
}

function titleCase(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function storageFallback(household: Household | null): string {
  const cap = household?.storage?.capacity_bytes;
  const used = household?.storage?.bytes_used;
  if (used == null && cap == null) return "";
  if (cap == null) return formatBytes(used);
  return `${formatBytes(used)} of ${formatBytes(cap)}`;
}
