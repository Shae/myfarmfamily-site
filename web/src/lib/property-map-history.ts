import { copyRing, type MapPt } from "./property-geom";

export const MAP_HISTORY_MAX = 50;

export type MapShapeSnap = {
  id: string;
  kind: string;
  name: string;
  points: MapPt[];
  pointsRaw: MapPt[];
  areaId: string;
  typeId: string;
  color: string;
  locked: boolean;
  labelDx: number;
  labelDy: number;
  geomKind: string;
  geomParams: string;
  sort: number;
};

export type MapHistorySnap = {
  shapes: MapShapeSnap[];
  draft: MapPt[];
  draftRaw: MapPt[];
  draftKind: string;
  keepRawDraft: number;
  paintMask: boolean[][] | null;
  maskW: number;
  maskH: number;
  paintOn: boolean;
  eraseOn: boolean;
  draftGeomKind: string;
  draftGeomParams: string;
};

export function copyMask(src: boolean[][] | null | undefined): boolean[][] | null {
  if (!src) return null;
  return src.map((row) => (row ? [...row] : []));
}

export function copySnap(snap: MapHistorySnap): MapHistorySnap {
  return {
    shapes: snap.shapes.map((s) => ({ ...s, points: copyRing(s.points), pointsRaw: copyRing(s.pointsRaw) })),
    draft: copyRing(snap.draft),
    draftRaw: copyRing(snap.draftRaw),
    draftKind: snap.draftKind,
    keepRawDraft: snap.keepRawDraft,
    paintMask: copyMask(snap.paintMask),
    maskW: snap.maskW,
    maskH: snap.maskH,
    paintOn: snap.paintOn,
    eraseOn: snap.eraseOn,
    draftGeomKind: snap.draftGeomKind,
    draftGeomParams: snap.draftGeomParams,
  };
}

export class PropertyMapHistory {
  undo: MapHistorySnap[] = [];
  redo: MapHistorySnap[] = [];

  clear(): void {
    this.undo = [];
    this.redo = [];
  }

  canUndo(): boolean {
    return this.undo.length > 0;
  }

  canRedo(): boolean {
    return this.redo.length > 0;
  }

  push(snap: MapHistorySnap): void {
    this.undo.push(copySnap(snap));
    while (this.undo.length > MAP_HISTORY_MAX) this.undo.shift();
    this.redo = [];
  }

  takeUndo(current: MapHistorySnap): MapHistorySnap | null {
    const step = this.undo.pop();
    if (!step) return null;
    this.redo.push(copySnap(current));
    return step;
  }

  takeRedo(current: MapHistorySnap): MapHistorySnap | null {
    const step = this.redo.pop();
    if (!step) return null;
    this.undo.push(copySnap(current));
    return step;
  }
}

export class MapEditSession {
  shapes: MapShapeSnap[] = [];
  draft: MapPt[] = [];
  draftRaw: MapPt[] = [];
  draftKind = "area";
  draftGeomKind = "";
  draftGeomParams = "{}";
  keepRawDraft = 0;
  paintMask: boolean[][] | null = null;
  maskW = 0;
  maskH = 0;
  paintOn = false;
  eraseOn = false;
  history = new PropertyMapHistory();

  snap(): MapHistorySnap {
    return {
      shapes: this.shapes.map((s) => ({ ...s, points: copyRing(s.points), pointsRaw: copyRing(s.pointsRaw) })),
      draft: copyRing(this.draft),
      draftRaw: copyRing(this.draftRaw),
      draftKind: this.draftKind,
      keepRawDraft: this.keepRawDraft,
      paintMask: copyMask(this.paintMask),
      maskW: this.maskW,
      maskH: this.maskH,
      paintOn: this.paintOn,
      eraseOn: this.eraseOn,
      draftGeomKind: this.draftGeomKind,
      draftGeomParams: this.draftGeomParams,
    };
  }

  apply(snap: MapHistorySnap): void {
    this.shapes = snap.shapes.map((s) => ({ ...s, points: copyRing(s.points), pointsRaw: copyRing(s.pointsRaw) }));
    this.draft = copyRing(snap.draft);
    this.draftRaw = copyRing(snap.draftRaw);
    this.draftKind = snap.draftKind;
    this.keepRawDraft = snap.keepRawDraft;
    this.paintMask = copyMask(snap.paintMask);
    this.maskW = snap.maskW;
    this.maskH = snap.maskH;
    this.paintOn = snap.paintOn;
    this.eraseOn = snap.eraseOn;
    this.draftGeomKind = snap.draftGeomKind;
    this.draftGeomParams = snap.draftGeomParams;
  }

  push(): void {
    this.history.push(this.snap());
  }

  setPaint(mask: boolean[][], w: number, h: number, paintOn: boolean, eraseOn: boolean): void {
    this.paintMask = copyMask(mask);
    this.maskW = w;
    this.maskH = h;
    this.paintOn = paintOn;
    this.eraseOn = eraseOn;
  }

  addPoint(x: number, y: number): void {
    this.push();
    this.draft.push({ x, y });
    this.draftRaw.push({ x, y });
  }

  canUndo(): boolean {
    return this.history.canUndo();
  }

  canRedo(): boolean {
    return this.history.canRedo();
  }

  undo(): boolean {
    const step = this.history.takeUndo(this.snap());
    if (!step) return false;
    this.apply(step);
    return true;
  }

  redo(): boolean {
    const step = this.history.takeRedo(this.snap());
    if (!step) return false;
    this.apply(step);
    return true;
  }
}
