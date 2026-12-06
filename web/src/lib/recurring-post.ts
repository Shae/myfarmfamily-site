/**
 * MoneyRepository.postDueIfNeeded / postDueLocked
 * (app/src/main/java/family/myfarm/app/data/MoneyRepository.java).
 * At most once per local day per account. The day is stored only after a
 * successful post, so a failure retries the next time Money opens.
 */
import { postDueRecurring } from "./money-writes";
import { loadSessionUserId } from "./queries";

export const RECURRING_POST_PREFIX = "mff.recurring.posted.";

export type PostDueResult = "posted" | "skipped" | "failed";

export function recurringPostedKey(userId: string): string {
  return `${RECURRING_POST_PREFIX}${userId}`;
}

/** Local calendar day, matching ExpenseTotals.todayYmd on the device. */
export function localDay(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export async function postDueIfNeeded(options: {
  userId: string;
  online: boolean;
  today: string;
  stored: string | null;
  post: () => Promise<boolean>;
  save: (day: string) => void;
  debug?: (message: string) => void;
}): Promise<PostDueResult> {
  if (!options.userId.trim() || !options.online) return "skipped";
  if (options.stored === options.today) return "skipped";
  try {
    const ok = await options.post();
    if (!ok) {
      options.debug?.("post_due_recurring_costs did not finish");
      return "failed";
    }
    options.save(options.today);
    return "posted";
  } catch {
    options.debug?.("post_due_recurring_costs failed");
    return "failed";
  }
}

/** Signed-in, online, once per local day. Errors stay a debug line. */
export async function postDueIfNeededQuiet(now = new Date()): Promise<PostDueResult> {
  const userId = (await loadSessionUserId()) ?? "";
  const online = typeof navigator === "undefined" || navigator.onLine !== false;
  const today = localDay(now);
  const key = recurringPostedKey(userId);
  const stored = userId && typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
  return postDueIfNeeded({
    userId,
    online,
    today,
    stored,
    post: async () => (await postDueRecurring()).ok,
    save: (day) => localStorage.setItem(key, day),
    debug: (message) => console.debug(message),
  });
}
