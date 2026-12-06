"use client";

import { useEffect, useRef, useState } from "react";
import { FarmIcon } from "@/components/FarmIcon";
import { FormPopup } from "@/components/FormPopup";
import { QueryState } from "@/components/QueryState";
import { logoMessage, logoVisible, type BrandLogoState } from "@/lib/brand-logo";
import { customColorsUnlocked } from "@/lib/custom-themes";
import { readPreview } from "@/lib/preview";

export function BrandLogoCard({
  logo,
  productIds,
  signedIn,
  onUpload,
  onClear,
  onLocked,
}: {
  logo: { data?: BrandLogoState; isLoading: boolean; isError: boolean; error: Error | null };
  productIds: readonly string[];
  signedIn: boolean;
  onUpload: (file: File) => Promise<string>;
  onClear: () => Promise<string>;
  onLocked: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const entitled = customColorsUnlocked(productIds);
  const state = logo.data;
  const shown = state && logoVisible(state.entitled, state.path) ? state.url : null;
  const cached = Boolean(state?.path);
  const preview = Boolean(readPreview());

  useEffect(() => {
    return () => {
      if (state?.url) URL.revokeObjectURL(state.url);
    };
  }, [state?.url]);

  function subcopy() {
    if (!entitled && cached) return "Part of the Custom theme builder. Your logo is kept but hidden until you unlock it again.";
    if (shown) return "On your reports. Tap to change or remove it.";
    return "Shows at the top of your PDF and web reports. PNG, WebP or JPEG.";
  }

  function openPicker() {
    if (preview) {
      setNote("This preview does not save.");
      return;
    }
    if (!entitled) {
      onLocked();
      return;
    }
    if (!signedIn) {
      setNote(logoMessage("not_signed_in"));
      return;
    }
    fileRef.current?.click();
  }

  function onRow() {
    setNote("");
    if (!entitled) {
      onLocked();
      return;
    }
    if (!shown) {
      openPicker();
      return;
    }
    setMenu(true);
  }

  return (
    <article className="card mt-4">
      <button type="button" className="flex w-full items-center gap-3 bg-transparent p-0 text-left" onClick={onRow}>
        {shown ? (
          <img src={shown} alt="" style={{ height: "2.5rem", maxWidth: "3.5rem", objectFit: "contain" }} />
        ) : (
          <span className="inline-flex h-10 w-14 shrink-0 items-center justify-center" aria-hidden="true">
            <FarmIcon name="storefront" size={40} color="var(--mff-mark)" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <strong className="block">{shown ? "Company logo" : "Add company logo"}</strong>
          <span className="text-sm text-muted">{subcopy()}</span>
        </span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setBusy(true);
          setNote(logoMessage("saving"));
          void onUpload(file).then((message) => {
            setNote(message);
            setBusy(false);
          });
        }}
      />
      <QueryState query={logo} label="company logo" />
      {note ? <p className="mb-0 mt-2 text-sm text-muted">{note}</p> : null}
      {menu ? (
        <FormPopup title="Company logo" onClose={() => setMenu(false)}>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => {
              setMenu(false);
              openPicker();
            }}
          >
            Change logo
          </button>
          <button
            type="button"
            className="btn danger"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void onClear().then((message) => {
                setNote(message);
                setBusy(false);
                setMenu(false);
              });
            }}
          >
            Remove logo
          </button>
        </FormPopup>
      ) : null}
    </article>
  );
}
