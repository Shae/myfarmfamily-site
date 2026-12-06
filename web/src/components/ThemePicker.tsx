"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CardMark } from "@/components/CardMark";
import { FormPopup } from "@/components/FormPopup";
import { readPreview, withPreview } from "@/lib/preview";
import { loadUserPrefs, saveTheme, type UserPrefs } from "@/lib/prefs";
import { loadPlan } from "@/lib/queries";
import { loadStoreWallet } from "@/lib/store-wallet";
import { themeById, type ThemeTokens } from "@/lib/theme";
import { applyTheme } from "@/lib/theme/load";
import {
  LOOK_LOCKED_COPY,
  LOOK_STORE_PATH,
  SYSTEM_SWATCH_KEYS,
  THEMES_SYSTEM_SHEET_BODY,
  THEMES_SYSTEM_SHEET_TITLE,
  THEMES_USE_SYSTEM,
  lookNameWithInUse,
  pickLook,
  systemRowCaption,
  systemThemes,
} from "@/lib/theme/look-picker";
import { persistVisitorTheme, readVisitorThemeId } from "@/lib/visitor-theme";

export function ThemePicker({ bare = false }: { bare?: boolean }) {
  const client = useQueryClient();
  const preview = Boolean(readPreview());
  const prefs = useQuery({ queryKey: ["user-prefs"], queryFn: loadUserPrefs, enabled: !preview });
  const wallet = useQuery({ queryKey: ["store-wallet"], queryFn: loadStoreWallet });
  const plan = useQuery({ queryKey: ["plan"], queryFn: loadPlan });
  const [sheet, setSheet] = useState(false);
  const [locked, setLocked] = useState<ThemeTokens | null>(null);
  const [pending, setPending] = useState("");
  const [message, setMessage] = useState("");
  const [localId, setLocalId] = useState("");
  const saved = prefs.data?.themeId ?? "";
  const applied = preview ? localId : saved || localId;

  useEffect(() => {
    if (preview && !localId) setLocalId(readVisitorThemeId() ?? "jungle");
  }, [preview, localId]);

  async function pick(choice: ThemeTokens) {
    const action = pickLook({
      themeId: choice.id,
      appliedId: applied,
      free: choice.free,
      productIds: wallet.data?.productIds ?? [],
      plan: plan.data?.plan ?? "",
    });
    if (action === "noop") {
      setSheet(false);
      return;
    }
    if (action === "store") {
      setLocked(choice);
      return;
    }
    setPending(choice.id);
    setMessage("");
    try {
      if (!preview) {
        const savedLook = await saveTheme(choice.id);
        const next = savedLook.themeId.startsWith("custom:")
          ? { ...choice, id: savedLook.themeId }
          : themeById(savedLook.themeId);
        applyTheme(next);
        persistVisitorTheme(savedLook.themeId);
        setLocalId(savedLook.themeId);
        client.setQueryData(["user-prefs"], (old: UserPrefs | undefined) =>
          old
            ? { ...old, themeId: savedLook.themeId }
            : { themeId: savedLook.themeId, themeUpdatedAt: null, layout: null, layoutUpdatedAt: null },
        );
        void client.invalidateQueries({ queryKey: ["user-prefs"] });
      } else {
        applyTheme(choice);
        persistVisitorTheme(choice.id);
        setLocalId(choice.id);
      }
      setSheet(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't save that look.");
    } finally {
      setPending("");
    }
  }

  return (
    <div data-screen={bare ? undefined : "settings"}>
      {bare ? null : <h1 className="mt-0 text-3xl font-bold text-ink">Settings</h1>}
      <button type="button" className="card card-go mt-4 w-full text-left" onClick={() => setSheet(true)}>
        <strong className="block">{THEMES_USE_SYSTEM}</strong>
        <span className="text-sm text-muted">{systemRowCaption(applied)}</span>
        <CardMark />
      </button>
      {sheet ? (
        <FormPopup title={THEMES_SYSTEM_SHEET_TITLE} onClose={() => setSheet(false)} listenEscape={!locked}>
          <p className="mt-0 text-sm text-sheet-hint">{THEMES_SYSTEM_SHEET_BODY}</p>
          <ul className="m-0 list-none p-0">
            {systemThemes().map((theme) => (
              <li key={theme.id}>
                <button
                  type="button"
                  className="flex min-h-14 w-full items-center gap-4 py-2.5 text-left"
                  disabled={pending === theme.id}
                  onClick={() => void pick(theme)}
                >
                  <SwatchBand theme={theme} />
                  <span className="font-bold">{lookNameWithInUse(theme.title, theme.id, applied)}</span>
                </button>
              </li>
            ))}
          </ul>
        </FormPopup>
      ) : null}
      {locked ? (
        <FormPopup title={locked.title} onClose={() => setLocked(null)} front>
          <p>{LOOK_LOCKED_COPY}</p>
          <p className="text-sm text-sheet-hint">Buying and spending tokens is done in the My Farm Family mobile app.</p>
          <Link className="btn" href={withPreview(LOOK_STORE_PATH)} onClick={() => setLocked(null)}>
            Open Store
          </Link>
        </FormPopup>
      ) : null}
      {message ? <p className="mb-0 mt-3 text-sm text-muted">{message}</p> : null}
    </div>
  );
}

function SwatchBand({ theme }: { theme: ThemeTokens }) {
  return (
    <span
      className="inline-flex h-7 w-[132px] shrink-0 overflow-hidden rounded"
      style={{ background: "var(--mff-card)", boxShadow: "inset 0 0 0 1px var(--mff-stroke)" }}
      aria-hidden="true"
    >
      {SYSTEM_SWATCH_KEYS.map((key) => (
        <span key={key} className="h-full flex-1" style={{ background: theme[key] }} />
      ))}
    </span>
  );
}
