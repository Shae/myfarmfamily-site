"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { BrandLogoCard } from "@/components/BrandLogoCard";
import { CustomColorsBuilder } from "@/components/CustomColorsBuilder";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { clearBrandLogo, loadBrandLogo, uploadBrandLogo } from "@/lib/brand-logo";
import {
  applyLook,
  customColorsUnlocked,
  loadCustomThemes,
  softDeleteCustomTheme,
  upsertCustomTheme,
  type SavedCustomTheme,
} from "@/lib/custom-themes";
import { loadUserPrefs } from "@/lib/prefs";
import { readPreview } from "@/lib/preview";
import { loadSessionUserId } from "@/lib/queries";
import { loadStoreWallet } from "@/lib/store-wallet";
import { loadAppliedTheme } from "@/lib/theme/load";
import { seedsFromTokens } from "@/lib/theme/seeds";
import { persistVisitorTheme } from "@/lib/visitor-theme";

export function CustomLooks({
  builder,
  onBuilder,
}: {
  builder: { editId: string | null } | null;
  onBuilder: (next: { editId: string | null } | null) => void;
}) {
  const client = useQueryClient();
  const wallet = useQuery({ queryKey: ["store-wallet"], queryFn: loadStoreWallet });
  const themes = useQuery({ queryKey: ["custom-themes"], queryFn: loadCustomThemes });
  const prefs = useQuery({ queryKey: ["user-prefs"], queryFn: loadUserPrefs });
  const session = useQuery({ queryKey: ["session-user"], queryFn: loadSessionUserId });
  const productIds = wallet.data?.productIds ?? [];
  const entitled = customColorsUnlocked(productIds);
  const logo = useQuery({
    queryKey: ["brand-logo", productIds.join(",")],
    queryFn: () => loadBrandLogo(productIds),
  });
  const applied = prefs.data?.themeId ?? "";
  const [locked, setLocked] = useState(false);
  const [confirm, setConfirm] = useState<SavedCustomTheme | null>(null);
  const [note, setNote] = useState("");

  function openBuilder(editId: string | null) {
    onBuilder({ editId });
  }

  function closeBuilder() {
    onBuilder(null);
  }

  if (builder) {
    const editing = (themes.data ?? []).find((row) => row.id === builder.editId) ?? null;
    return (
      <BuilderGate
        editId={builder.editId}
        editing={editing}
        names={(themes.data ?? []).map((row) => row.name)}
        productIds={productIds}
        onClose={closeBuilder}
        onSaved={() => {
          void client.invalidateQueries({ queryKey: ["custom-themes"] });
          void client.invalidateQueries({ queryKey: ["user-prefs"] });
          closeBuilder();
        }}
      />
    );
  }

  function openCreate() {
    if (readPreview()) {
      setNote("This preview does not save.");
      return;
    }
    if (!entitled) {
      setLocked(true);
      return;
    }
    openBuilder(null);
  }

  async function applyRow(row: SavedCustomTheme) {
    setNote("");
    const result = await applyLook(row.themeId, row.seeds, row.name);
    persistVisitorTheme(row.themeId);
    setNote(result.ok ? `${row.name} · In use` : result.message);
    if (result.ok) void client.invalidateQueries({ queryKey: ["user-prefs"] });
  }

  return (
    <div>
      <p className="mt-4">
        <button type="button" className="btn" disabled={wallet.isLoading} onClick={openCreate}>
          Create Custom Theme
        </button>
      </p>
      {note ? <p className="text-sm text-muted">{note}</p> : null}

      <BrandLogoCard
        logo={logo}
        productIds={productIds}
        signedIn={Boolean(session.data)}
        onLocked={() => setLocked(true)}
        onUpload={async (file) => {
          const result = await uploadBrandLogo(file, productIds);
          if (result.ok) void client.invalidateQueries({ queryKey: ["brand-logo"] });
          return result.message;
        }}
        onClear={async () => {
          const result = await clearBrandLogo(productIds);
          if (result.ok) void client.invalidateQueries({ queryKey: ["brand-logo"] });
          return result.message;
        }}
      />

      <QueryState query={themes} label="custom themes" />
      {(themes.data ?? []).length > 0 ? (
        <section className="mt-4">
          <h2 className="text-lg">My Custom Themes</h2>
          <ul className="m-0 list-none p-0">
            {(themes.data ?? []).map((row) => {
              const inUse = applied === row.themeId;
              return (
                <li key={row.id} className="card mb-3">
                  <div className="mb-2 flex gap-1" aria-hidden="true">
                    {[row.seeds.bar, row.seeds.background, row.seeds.cards, row.seeds.primary, row.seeds.accent, row.seeds.text].map((color, index) => (
                      <span key={`${row.id}-${index}`} className="inline-block h-6 w-6 rounded" style={{ background: color }} />
                    ))}
                  </div>
                  <strong>{inUse ? `${row.name} · In use` : row.name}</strong>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="btn" onClick={() => void applyRow(row)}>
                      Apply
                    </button>
                    <button type="button" className="btn quiet" onClick={() => openBuilder(row.id)}>
                      Edit
                    </button>
                    <button type="button" className="btn danger" onClick={() => setConfirm(row)}>
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {locked ? (
        <FormPopup title="Custom theme builder" onClose={() => setLocked(false)}>
          <p className="font-bold">Your own colors, plus your logo on reports</p>
          <p>Pick the bar, background, card, button, accent and text colors and save them as your own themes. Add your company logo and it shows at the top of every report and pet record you share.</p>
          <p>Not on the web yet. Use the My Farm Family mobile app for now.</p>
          <button type="button" className="btn" onClick={() => setLocked(false)}>
            Close
          </button>
        </FormPopup>
      ) : null}

      {confirm ? (
        <FormPopup title="Delete these colors?" onClose={() => setConfirm(null)}>
          <p>This look will be removed from the account.</p>
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              const row = confirm;
              setConfirm(null);
              void (async () => {
                const result = await softDeleteCustomTheme(row.id);
                if (!result.ok) {
                  setNote(result.message);
                  return;
                }
                if (applied === row.themeId) {
                  const jungle = await applyLook("jungle");
                  persistVisitorTheme("jungle");
                  if (!jungle.ok) setNote(jungle.message);
                }
                void client.invalidateQueries({ queryKey: ["custom-themes"] });
                void client.invalidateQueries({ queryKey: ["user-prefs"] });
              })();
            }}
          >
            Delete
          </button>
          <button type="button" className="btn quiet" onClick={() => setConfirm(null)}>
            Cancel
          </button>
        </FormPopup>
      ) : null}
    </div>
  );
}

function BuilderGate({
  editId,
  editing,
  names,
  productIds,
  onClose,
  onSaved,
}: {
  editId: string | null;
  editing: SavedCustomTheme | null;
  names: string[];
  productIds: readonly string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const applied = useQuery({
    queryKey: ["applied-theme-seeds"],
    queryFn: loadAppliedTheme,
    enabled: !editing,
  });
  if (!editing && applied.isLoading) return <p>Loading custom colors…</p>;
  const start = editing?.seeds ?? (applied.data ? seedsFromTokens(applied.data) : null);
  if (!start) return <p>Couldn't load the current look.</p>;
  return (
    <CustomColorsBuilder
      editId={editId}
      editName={editing?.name ?? ""}
      start={start}
      names={names}
      onClose={onClose}
      onSave={async ({ name, existingId, seeds }) => {
        const saved = await upsertCustomTheme({ id: existingId, name, seeds, productIds });
        if (!saved.ok) return saved;
        const appliedLook = await applyLook(saved.theme.themeId, saved.theme.seeds, saved.theme.name);
        persistVisitorTheme(saved.theme.themeId);
        if (!appliedLook.ok) return appliedLook;
        onSaved();
        return { ok: true };
      }}
    />
  );
}
