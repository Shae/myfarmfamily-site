"use client";

import { FormPopup } from "@/components/FormPopup";

/** One delete confirm: outlined danger Delete, and Cancel that only closes. */
export function ConfirmDelete({
  title,
  message,
  onClose,
  onConfirm,
  action = "Delete",
}: {
  title: string;
  message: string;
  onClose: () => void;
  onConfirm: () => void;
  /** App positive-button wording. Delete unless the app names the action. */
  action?: string;
}) {
  return (
    <FormPopup title={title} front onClose={onClose}>
      <p>{message}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn danger" onClick={onConfirm}>
          {action}
        </button>
        <button type="button" className="btn ghost" onClick={onClose}>
          Cancel
        </button>
      </div>
    </FormPopup>
  );
}
