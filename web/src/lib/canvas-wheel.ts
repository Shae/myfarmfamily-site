/** Native wheel zoom. React's onWheel is passive, so it cannot cancel the page scroll. */

export function bindWheelZoom(node: Element, onZoom: (event: WheelEvent) => void): () => void {
  const listener = (event: Event) => {
    event.preventDefault();
    onZoom(event as WheelEvent);
  };
  node.addEventListener("wheel", listener, { passive: false });
  return () => node.removeEventListener("wheel", listener);
}
