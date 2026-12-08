/** F8: card spotlight. Tracks the pointer as --mx/--my on the hovered tile (fine pointers only). */

export function initSpotlight(): void {
  const grid = document.querySelector<HTMLElement>('[data-bento]');
  if (!grid || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  let frame = 0;
  grid.addEventListener('pointermove', (event) => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const tile = (event.target as HTMLElement).closest<HTMLElement>('.tile');
      if (!tile) return;
      const rect = tile.getBoundingClientRect();
      tile.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      tile.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });
}
