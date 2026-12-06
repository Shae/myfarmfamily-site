/** Wizard memory that survives a remount. The phone-width gate must not clear this. */

import { SeasonBuilderDraft, type DraftRow } from "./season-builder-draft";

export type WizardMemory = {
  step: number;
  plantTypeId: string;
  plantName: string;
  category: string;
  method: string;
  growRoom: boolean;
  greenhouse: boolean;
  methodUserPicked: boolean;
  growingMethod: string;
  startedOn: string;
  stairStep: boolean;
  everyWeeks: number;
  times: number;
  seedLotId: string;
  plantCount: number;
  stockMode: string;
  packetDays: number;
  certainty: string;
  rows: DraftRow[];
};

let memory: WizardMemory | null = null;

export function rememberWizard(step: number, draft: SeasonBuilderDraft): void {
  memory = {
    step,
    plantTypeId: draft.plantTypeId,
    plantName: draft.plantName,
    category: draft.category,
    method: draft.method,
    growRoom: draft.growRoom,
    greenhouse: draft.greenhouse,
    methodUserPicked: draft.methodUserPicked,
    growingMethod: draft.growingMethod,
    startedOn: draft.startedOn,
    stairStep: draft.stairStep,
    everyWeeks: draft.everyWeeks,
    times: draft.times,
    seedLotId: draft.seedLotId,
    plantCount: draft.plantCount,
    stockMode: draft.stockMode,
    packetDays: draft.packetDays,
    certainty: draft.certainty,
    rows: draft.rows().map((row) => ({ ...row, areaIds: [...row.areaIds] })),
  };
}

export function recallWizard(): { step: number; draft: SeasonBuilderDraft } | null {
  if (!memory) return null;
  const draft = new SeasonBuilderDraft();
  draft.plantTypeId = memory.plantTypeId;
  draft.plantName = memory.plantName;
  draft.category = memory.category;
  draft.method = memory.method;
  draft.growRoom = memory.growRoom;
  draft.greenhouse = memory.greenhouse;
  draft.methodUserPicked = memory.methodUserPicked;
  draft.growingMethod = memory.growingMethod;
  draft.startedOn = memory.startedOn;
  draft.stairStep = memory.stairStep;
  draft.everyWeeks = memory.everyWeeks;
  draft.times = memory.times;
  draft.seedLotId = memory.seedLotId;
  draft.plantCount = memory.plantCount;
  draft.stockMode = memory.stockMode;
  draft.packetDays = memory.packetDays;
  draft.certainty = memory.certainty;
  draft.restoreRows(memory.rows);
  return { step: memory.step, draft };
}

export function forgetWizard(): void {
  memory = null;
}
