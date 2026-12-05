"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FormPopup } from "@/components/FormPopup";
import { loadPlan } from "@/lib/queries";
import { displayTierName } from "@/lib/format";
import { loadStoreProducts, monthlyPrice, PLAN_PRODUCTS, storeBannerTitle } from "@/lib/store-products";
import { loadStoreWallet } from "@/lib/store-wallet";
import { THEMES } from "@/lib/theme";

const TILES = [
  { id: "tokens", title: "Tokens", body: "Gift tokens from store-wallet-get." },
  { id: "stalls", title: "Stalls", body: "Animal slots on the current plan." },
  { id: "looks", title: "Looks", body: "Free looks are included. Paid looks stay locked here." },
  { id: "unlocks", title: "Unlocks", body: "One-time unlocks that a plan includes." },
  { id: "identify", title: "Identify", body: "Species Identify uses that come with the plan." },
  { id: "access", title: "Access", body: "Family keys and general keys included with the plan." },
] as const;

export function StoreView() {
  const wallet = useQuery({ queryKey: ["store-wallet"], queryFn: loadStoreWallet });
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const products = useQuery({ queryKey: ["store-products"], queryFn: loadStoreProducts });
  const [tile, setTile] = useState<(typeof TILES)[number]["id"] | "restore" | "">("");
  const prices = new Map((products.data ?? []).map((row) => [row.productId, row.cents]));
  const balance = wallet.data?.balance;

  return (
    <div data-screen="store">
      <h1 className="mt-0 text-3xl font-bold">Store</h1>
      <section className="card" style={{ background: "var(--mff-bar)", color: "var(--mff-on-bar)" }}>
        <h2 className="mt-0 text-2xl">{storeBannerTitle(plan.data?.plan) || "Store"}</h2>
        <p>{balance == null ? "Tokens are still loading." : `${balance} tokens`}</p>
        <p className="mb-0 text-sm">Buying, restoring, and spending tokens is done in the My Farm Family app on a phone.</p>
      </section>
      <p className="kicker mt-4">Shop</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {TILES.map((item) => (
          <button key={item.id} type="button" className="card text-left" onClick={() => setTile(item.id)}>
            <strong className="block text-lg">{item.title}</strong>
            <span className="text-sm text-muted">{tileLine(item.id, balance, plan.data?.pet_slots, plan.data?.pet_unlimited)}</span>
          </button>
        ))}
      </div>
      <p>
        <button type="button" className="btn quiet" onClick={() => setTile("restore")}>Restore</button>
      </p>
      <h2 className="serif text-2xl">Plans</h2>
      <ul className="m-0 list-none p-0">
        {PLAN_PRODUCTS.map((row) => {
          const price = monthlyPrice(prices.get(row.id));
          return (
            <li key={row.id} className="card mb-3">
              <strong>{displayTierName(row.name)}</strong>
              <div className="text-sm text-muted">{price || "Price comes from store_products. It stays blank until that row answers."}</div>
            </li>
          );
        })}
      </ul>
      <h2 className="serif text-2xl">Looks</h2>
      <ul className="m-0 list-none p-0">
        {THEMES.map((theme) => (
          <li key={theme.id} className="mb-1">
            {theme.title} · {theme.free ? "Included" : "Locked"}
          </li>
        ))}
      </ul>
      {(wallet.data?.entries ?? []).length > 0 ? (
        <>
          <h2 className="serif text-2xl">Token ledger</h2>
          <ul>
            {wallet.data?.entries.map((entry) => (
              <li key={entry.id}>{entry.label}{entry.amount ? ` · ${entry.amount}` : ""}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-muted">store-wallet-get did not include a ledger on this read.</p>
      )}
      {tile ? (
        <FormPopup title={tile === "restore" ? "Restore" : TILES.find((item) => item.id === tile)?.title ?? "Store"} onClose={() => setTile("")}>
          <p>
            {tile === "restore"
              ? "Restoring a purchase is done in the My Farm Family app on a phone."
              : "This page only shows what you already have. Spending tokens or buying is done in the My Farm Family app on a phone."}
          </p>
        </FormPopup>
      ) : null}
    </div>
  );
}

function tileLine(id: string, balance: number | null | undefined, slots: number | undefined, unlimited: boolean | undefined): string {
  if (id === "tokens") return balance == null ? "Buy token packs" : `${balance} tokens`;
  if (id === "stalls") return unlimited ? "Unlimited stalls" : slots != null ? `${slots} stalls` : "More pet stalls";
  if (id === "looks") return "Themes, 1 token each";
  if (id === "unlocks") return "Harvest, care facts…";
  if (id === "identify") return "Species photo ID";
  if (id === "access") return "Pet Sitter & vet keys";
  return "";
}
