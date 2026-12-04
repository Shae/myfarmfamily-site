/** 24px filled icons in the same viewport as the app's vector drawables. */
const PATHS: Record<string, string> = {
  dashboard: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
  animals: "M4.5 9.5c0-2 1.5-4 3.5-4 1.2 0 2 .6 2.5 1.2.5-.6 1.3-1.2 2.5-1.2 2 0 3.5 2 3.5 4 0 3-3 5.5-6 7.5-3-2-6-4.5-6-7.5zM8 11a1 1 0 110-2 1 1 0 010 2zm5 0a1 1 0 110-2 1 1 0 010 2z",
  plants: "M12 22V12m0 0c0-4 3-7 7-8-1 4-3 6-7 8zm0 0C12 8 9 5 5 4c1 4 3 6 7 8z",
  contacts: "M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9a7 7 0 0114 0H5z",
  calendar: "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2zm0 16H5V9h14v11z",
  harvest: "M12 3c2 3 2 5 0 7 3 0 6 2 7 5H5c1-3 4-5 7-5-2-2-2-4 0-7z",
  "log-many": "M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h10v2H4v-2z",
  supplies: "M4 7l8-4 8 4v10l-8 4-8-4V7zm8 2.2L7 7.1v7.2l5 2.5 5-2.5V7.1l-5 2.1z",
  money: "M12 2a10 10 0 100 20 10 10 0 000-20zm1 14.9V18h-2v-1.1a4 4 0 01-3-2.4l1.8-.8a2.2 2.2 0 002.2 1.3c1 0 1.6-.4 1.6-1.1s-.5-1-1.8-1.3l-.8-.2c-2-.5-3.2-1.4-3.2-3.1 0-1.5 1.1-2.6 2.8-3V5h2v1.1a3.6 3.6 0 012.7 2.1l-1.8.8a2 2 0 00-1.9-1.1c-.8 0-1.4.4-1.4 1s.6.9 1.9 1.2l.7.2c2.2.5 3.2 1.5 3.2 3.2 0 1.6-1.2 2.8-3 3.3z",
  messages: "M4 4h16v12H7l-3 3V4z",
  gallery: "M4 5h16v14H4V5zm2 10l3-4 2 3 3-4 3 5H6z",
  transfers: "M7 7h11l-3-3 1.4-1.4L22 8l-5.6 5.4L15 12l3-3H7V7zm10 10H6l3 3-1.4 1.4L2 16l5.6-5.4L9 12l-3 3h11v2z",
  feedback: "M4 4h16v12H6l-2 2V4zm3 4h10v2H7V8zm0 4h7v2H7v-2z",
  access: "M12 2l8 4v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-4z",
  store: "M4 8l1-4h14l1 4H4zm0 2h16v10H4V10zm4 2v2h8v-2H8z",
  account: "M12 12a4 4 0 100-8 4 4 0 000 8zm-6 8a6 6 0 0112 0H6z",
  settings: "M12 8a4 4 0 100 8 4 4 0 000-8zm8.5 4l-1.7-.7.3-1.8-1.2-1.4-1.8.5L15 7.2 13.8 6h-3.6L9 7.2l-1.1 1.4-1.8-.5-1.2 1.4.3 1.8L3.5 12l1.7.7-.3 1.8 1.2 1.4 1.8-.5L9 16.8l1.2 1.2h3.6L15 16.8l1.1-1.4 1.8.5 1.2-1.4-.3-1.8 1.7-.7z",
  about: "M12 2a10 10 0 100 20 10 10 0 000-20zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z",
  misc: "M6 10a2 2 0 110-4 2 2 0 010 4zm6 0a2 2 0 110-4 2 2 0 010 4zm6 0a2 2 0 110-4 2 2 0 010 4zM6 18a2 2 0 110-4 2 2 0 010 4zm6 0a2 2 0 110-4 2 2 0 010 4zm6 0a2 2 0 110-4 2 2 0 010 4z",
};

export function NavIcon({ id }: { id: string }) {
  const d = PATHS[id] ?? PATHS.misc;
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden className="shrink-0 fill-current">
      <path d={d} />
    </svg>
  );
}
