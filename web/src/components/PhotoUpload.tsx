"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { SelectField } from "@/components/SelectField";
import { uploadCardPhoto, uploadGalleryPhoto } from "@/lib/photos";
import { readPreview } from "@/lib/preview";

export function PhotoUpload({
  pets,
  petId,
  allowUntagged = false,
}: {
  pets?: { id: string; name: string }[];
  petId?: string;
  allowUntagged?: boolean;
}) {
  const client = useQueryClient();
  const [chosen, setChosen] = useState(petId ?? (allowUntagged ? "" : pets?.[0]?.id ?? ""));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const target = petId || chosen;

  async function onFile(file: File | undefined) {
    if (!file || !target) {
      if (file && allowUntagged && !target) setNote("Untagged photos are not on the web yet. Use the My Farm Family mobile app for now.");
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const jpeg = await toJpeg(file);
      const result = await uploadGalleryPhoto(target, jpeg, Boolean(readPreview()));
      setNote(result.ok ? "Photo added." : result.message);
      if (result.ok) {
        await client.invalidateQueries({ queryKey: ["gallery"] });
        await client.invalidateQueries({ queryKey: ["photo"] });
      }
    } catch {
      setNote("Use a photo the browser can read.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card mb-4 flex flex-wrap items-end gap-2">
      <h3 className="m-0 w-full text-lg">Add a photo</h3>
      {pets && !petId ? (
        <SelectField
          label="Animal"
          value={chosen}
          onChange={setChosen}
          options={[...(allowUntagged ? [{ value: "", label: "Untagged" }] : []), ...pets.map((pet) => ({ value: pet.id, label: pet.name }))]}
        />
      ) : null}
      <label>
        Photo
        <input
          type="file"
          accept="image/*"
          className="mt-1 block"
          disabled={busy || !target}
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </label>
      {note ? <p className="mb-0 text-sm">{note}</p> : null}
    </form>
  );
}

export function CardPhotoButton({ petId, kind }: { petId: string; kind: "thumb" | "banner" }) {
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const label = kind === "thumb" ? "Card photo" : "Banner";
  return (
    <label className="btn">
      {label}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          void toJpeg(file)
            .then((jpeg) => uploadCardPhoto(petId, jpeg, Boolean(readPreview()), kind))
            .then(async (result) => {
              setNote(result.ok ? `${label} updated.` : result.message);
              if (result.ok) await client.invalidateQueries({ queryKey: ["photo"] });
            })
            .catch(() => setNote("Use a photo the browser can read."));
        }}
      />
      {note ? <span className="ml-2 font-normal">{note}</span> : null}
    </label>
  );
}

function toJpeg(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth || 1;
      canvas.height = image.naturalHeight || 1;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas"));
        return;
      }
      ctx.drawImage(image, 0, 0);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          if (blob) resolve(blob);
          else reject(new Error("jpeg"));
        },
        "image/jpeg",
        0.9,
      );
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    image.src = url;
  });
}
