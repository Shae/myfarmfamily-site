export function QueryState({
  query,
  label,
}: {
  query: { isLoading: boolean; isError: boolean; error: Error | null };
  label: string;
}) {
  if (query.isLoading) return <p>Loading {label}…</p>;
  if (query.isError) return <p className="card">{query.error?.message ?? `Couldn't load ${label}.`}</p>;
  return null;
}
