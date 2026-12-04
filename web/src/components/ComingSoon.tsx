export function ComingSoon({ title }: { title: string }) {
  return (
    <div data-screen="coming-soon">
      <h1 className="mt-0 text-3xl font-bold text-ink">{title}</h1>
      <article className="card max-w-lg">
        <p className="m-0 text-lg font-bold">Coming soon on web</p>
        <p className="mb-0 text-muted">
          {title} is already in the menu. This screen is next.
        </p>
      </article>
    </div>
  );
}
