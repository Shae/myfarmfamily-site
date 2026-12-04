/**
 * Motion on the pet board comes from TiltSensor (gravity, then accelerometer).
 * A desktop turns that part off by capability, never by window width.
 * The tile stays on screen and a click still does what a tap does on the phone.
 */
export type MotionProbe = {
  hasMotionEvent: boolean;
  hasOrientationEvent: boolean;
  /** "prompt" means a gesture is required and has not been granted yet. */
  permission: "granted" | "denied" | "prompt" | "unknown";
  /** One devicemotion sample. Null acceleration means the API is present but no sensor is reporting. */
  sample: { x: number | null; y: number | null; z: number | null } | null;
};

export function motionFromProbe(probe: MotionProbe): boolean {
  if (!probe.hasMotionEvent && !probe.hasOrientationEvent) return false;
  if (probe.permission === "denied" || probe.permission === "prompt") return false;
  if (!probe.sample) return false;
  const { x, y, z } = probe.sample;
  return x != null || y != null || z != null;
}

export type SensorFeature = {
  id: string;
  where: string;
  motion: string;
  tap: string;
  withoutSensor: string;
};

/** Every TiltSensor consumer at 093decf5. */
export const SENSOR_FEATURES: SensorFeature[] = [
  {
    id: "tank",
    where: "Pet board, tank cell (TankWaterView)",
    motion: "Water sloshes toward screen-down.",
    tap: "The cell stays tappable for its tank actions.",
    withoutSensor: "Water rests level. Tap still works.",
  },
  {
    id: "egg-nest",
    where: "Pet board, nest cell (EggNestView)",
    motion: "Eggs shift with tilt.",
    tap: "The cell stays tappable.",
    withoutSensor: "Eggs rest. Tap still works.",
  },
  {
    id: "cat-ball",
    where: "Pet board, cat ball cell (CatBallView)",
    motion: "The ball rolls with tilt.",
    tap: "A tap pushes the ball (push).",
    withoutSensor: "The ball rests. A click still pushes it.",
  },
  {
    id: "cow-bell",
    where: "Pet board, cow bell cell (CowBellView)",
    motion: "The bell leans toward true down and the clapper swings.",
    tap: "A tap pushes the bell away from the pointer.",
    withoutSensor: "The bell hangs still. A click still pushes it.",
  },
  {
    id: "heat-lamp",
    where: "Pet board, heat lamp cell (HeatLampView)",
    motion: "The lamp swings with tilt.",
    tap: "The cell stays tappable.",
    withoutSensor: "The lamp hangs still. Tap still works.",
  },
  {
    id: "id-tag",
    where: "Pet board, id tag cell (IdTagView)",
    motion: "The tag swings with tilt. It holds still with Motion off.",
    tap: "A tap pushes the tag (push).",
    withoutSensor: "The tag hangs still. A click still pushes it.",
  },
  {
    id: "horseshoe",
    where: "Pet board, horseshoe cell (HorseshoeView)",
    motion: "The shoe swings with tilt. It holds still with Motion off.",
    tap: "A tap pushes the shoe (push).",
    withoutSensor: "The shoe hangs still. A click still pushes it.",
  },
  {
    id: "squeak-toy",
    where: "Pet board, squeak toy cell (SqueakToyView)",
    motion: "The toy moves with tilt.",
    tap: "The cell stays tappable.",
    withoutSensor: "The toy rests. Tap still works.",
  },
];

type MotionEventCtor = { requestPermission?: () => Promise<string> };

/** Browser probe. Does not ask for permission and does not look at the viewport. */
export function readMotionProbe(sample: MotionProbe["sample"]): MotionProbe {
  if (typeof window === "undefined") {
    return { hasMotionEvent: false, hasOrientationEvent: false, permission: "unknown", sample: null };
  }
  const motion = window.DeviceMotionEvent as MotionEventCtor | undefined;
  const orientation = window.DeviceOrientationEvent as MotionEventCtor | undefined;
  const gate = motion?.requestPermission ?? orientation?.requestPermission;
  return {
    hasMotionEvent: typeof window.DeviceMotionEvent === "function" || "DeviceMotionEvent" in window,
    hasOrientationEvent: typeof window.DeviceOrientationEvent === "function" || "DeviceOrientationEvent" in window,
    permission: typeof gate === "function" ? "prompt" : "unknown",
    sample,
  };
}
