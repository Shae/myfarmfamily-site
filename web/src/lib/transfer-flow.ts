/**
 * Rehome and Welcome Home payloads.
 * CloudTransferBatches.create and CloudTransferAccept.invokeBatch.
 * transfer_batch_accept_gate on the live schema requires p_caller and
 * accepts p_dest_location_id. Tests build these objects and never call them.
 */

export const TRANSFER_METHODS = ["message", "email", "qr"] as const;

export type TransferMethod = (typeof TRANSFER_METHODS)[number];

export type TransferCreateInput = {
  petIds: string[];
  method: TransferMethod;
  email: string;
  message: string;
  locationId: string;
};

/** Named arguments for transfer_batch_create. Cover and pay stay at the function defaults that do not buy extra stalls. */
export function transferCreateArgs(input: TransferCreateInput) {
  return {
    p_pet_ids: input.petIds,
    p_method: input.method,
    p_email: input.method === "email" ? input.email.trim() : null,
    p_options: {},
    p_pay_with: "token",
    p_staged: false,
    p_location_id: input.locationId || null,
    p_move_location: false,
    p_recipient_user_id: null,
    p_contact_id: null,
    p_message: input.message.trim() || null,
    p_cover_slots: false,
    p_cover_max: null,
    p_cover_mode: "shortfall",
  };
}

export function transferCreateReady(input: TransferCreateInput): string {
  if (input.petIds.length === 0) return "Choose at least one animal.";
  if (input.method === "email" && !input.email.trim().includes("@")) return "Enter the email they will use.";
  return "";
}

/** Live transfer_batch_accept_gate(p_batch_id, p_caller, p_dest_location_id). */
export function transferAcceptGateArgs(batchId: string, callerId: string, destLocationId: string) {
  return {
    p_batch_id: batchId,
    p_caller: callerId,
    p_dest_location_id: destLocationId,
  };
}

/** CloudTransferAccept.invokeBatch body for the transfer-accept Edge Function. */
export function transferAcceptBody(batchId: string, destLocationId: string) {
  return { batch_id: batchId, dest_location_id: destLocationId };
}
