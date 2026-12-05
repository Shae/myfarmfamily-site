/** ContactChannels.java: phones, emails, and websites are [{label,value}]. Addresses add street fields. */

export type ContactChannel = { label: string; value: string };

export type ContactAddress = {
  label: string;
  street: string;
  street2: string;
  city: string;
  region: string;
  postal: string;
  country: string;
};

/** AddContactFragment label sets: phones mobile/home/work, emails home/work/other, websites homepage/work/other. */
export const PHONE_LABELS = ["mobile", "home", "work"] as const;
export const EMAIL_LABELS = ["home", "work", "other"] as const;
export const WEBSITE_LABELS = ["homepage", "work", "other"] as const;

const LABELS = new Set(["mobile", "home", "work", "other", "homepage"]);

export function channelLabel(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (key === "cell" || key === "mobile" || key === "iphone") return "mobile";
  if (LABELS.has(key)) return key;
  if (!key || key === "fax" || key === "pager" || key === "voice") return "other";
  return raw.trim();
}

export function writeChannels(rows: ContactChannel[]): { label: string; value: string }[] {
  return rows
    .map((row) => ({ label: channelLabel(row.label), value: row.value.trim() }))
    .filter((row) => row.value);
}

export function writeAddresses(rows: ContactAddress[]): Record<string, unknown>[] {
  return rows
    .map((row) => {
      const address = {
        label: channelLabel(row.label),
        street: row.street.trim(),
        street2: row.street2.trim(),
        city: row.city.trim(),
        region: row.region.trim(),
        postal: row.postal.trim(),
        country: row.country.trim(),
      };
      const formatted = [address.street, address.street2, address.city, `${address.region} ${address.postal}`.trim(), address.country]
        .filter(Boolean)
        .join(", ");
      return { ...address, formatted, lat: null, lng: null };
    })
    .filter((row) => row.formatted);
}

export function firstChannel(rows: ContactChannel[]): string {
  return writeChannels(rows)[0]?.value ?? "";
}

export function firstAddress(rows: ContactAddress[]): string {
  const first = writeAddresses(rows)[0];
  return typeof first?.formatted === "string" ? first.formatted : "";
}
