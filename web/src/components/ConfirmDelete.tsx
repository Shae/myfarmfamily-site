"use client";

import { FormPopup } from "@/components/FormPopup";

/** One delete confirm: outlined danger Delete, and Cancel that only closes. */
export function ConfirmDelete({
  title,
  message,
  onClose,
  onConfirm,
}: {
  title: string;
  message: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <FormPopup title={title} front onClose={onClose}>
      <p>{message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn danger" onClick={onConfirm}>
          Delete
        </button>
        <button type="button" className="btn ghost" onClick={onClose}>
          Cancel
        </button>
      </div>
    </FormPopup>
  );
}
