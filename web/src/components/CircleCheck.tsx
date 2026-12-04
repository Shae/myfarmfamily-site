import { FarmIcon } from "@/components/FarmIcon";

/** Empty and filled states from PetTodayAdapterV2.check, drawable ic_mark_check. */
export function CircleCheck({
  done,
  label,
  onClick,
}: {
  done: boolean;
  label: string;
  onClick?: () => void;
}) {
  const className = done ? "circle-check is-done" : "circle-check";
  const mark = done ? <FarmIcon name="check" size={18} /> : null;
  if (!onClick) {
    return (
      <span className={className} aria-hidden="true">
        {mark}
      </span>
    );
  }
  return (
    <button type="button" className={className} aria-pressed={done} aria-label={label} onClick={onClick}>
      {mark}
    </button>
  );
}
