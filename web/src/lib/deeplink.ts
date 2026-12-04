export type DeepLink = {
  kind: "transfer" | "gift" | "invite" | "pet" | "notes";
  title: string;
  appUrl: string;
  autoOpen: boolean;
};

const TITLES: Record<DeepLink["kind"], string> = {
  transfer: "Pet transfer",
  gift: "Gift",
  invite: "Invitation",
  pet: "Animal",
  notes: "Notes",
};

/** Match the live 404 and the Android intent filters. */
export function parseDeepLink(pathname: string): DeepLink | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  const offer = path.match(/^\/(t|g|i)\/(.+)$/);
  if (offer) {
    const kind = { t: "transfer", g: "gift", i: "invite" }[offer[1]] as DeepLink["kind"];
    const id = offer[2].replace(/\/+$/, "");
    return {
      kind,
      title: TITLES[kind],
      appUrl: `myfarmfamily://${kind}/${id}`,
      autoOpen: true,
    };
  }
  const pet = path.match(/^\/p\/(.+)$/);
  if (pet) {
    return {
      kind: "pet",
      title: TITLES.pet,
      appUrl: `myfarmfamily://pet/${pet[1].replace(/\/+$/, "")}`,
      autoOpen: true,
    };
  }
  const notes = path.match(/^\/notes\/(.+)$/);
  if (notes) {
    return {
      kind: "notes",
      title: notes[1] === "expiring" ? "Notes being removed" : TITLES.notes,
      appUrl: `myfarmfamily://notes/${notes[1].replace(/\/+$/, "")}`,
      autoOpen: true,
    };
  }
  return null;
}
