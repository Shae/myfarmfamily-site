/** Bed designer overflow rows. Mark planted stays off when the bed has no plants. */

export type BedMenuItem = { id: "move-shape" | "mark-planted" | "save-layout"; label: string; disabled: boolean };

export function bedOverflowItems(input: { canEdit: boolean; plantCount: number }): BedMenuItem[] {
  return [
    { id: "move-shape", label: "Move Shape", disabled: !input.canEdit },
    { id: "mark-planted", label: "Mark planted", disabled: !input.canEdit || input.plantCount < 1 },
    { id: "save-layout", label: "Save layout as", disabled: !input.canEdit },
  ];
}
