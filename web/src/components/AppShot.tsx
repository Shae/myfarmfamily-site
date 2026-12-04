/**
 * Empty slot for a real app photo. Swap by passing src once the file exists.
 * The slot stays blank until then, so nothing here is presented as a captured screen.
 */
export function AppShot({ id, caption, src }: { id: string; caption: string; src?: string }) {
  return (
    <figure className="app-shot" data-shot={id}>
      {src ? (
        <img src={src} alt={caption} />
      ) : (
        <div className="app-shot-slot">
          <span>A photo of this screen will go here.</span>
        </div>
      )}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
