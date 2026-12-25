// Moves the map in the plain page to the building you're reading about. Without this file the page still reads fine.
export function followMap(page) {
  const isle = page.querySelector('.isle'), parts = [...page.querySelectorAll('[data-x]')]; let cur;
  const update = (force) => {
    if (page.hidden) return;
    const mid = innerHeight * (innerWidth <= 800 ? 0.68 : 0.5); let best = parts[0], bd = 1e9; // the part nearest the middle of the reading area
    for (const s of parts) { const r = s.getBoundingClientRect(), d = Math.max(r.top - mid, mid - r.bottom, 0); if (d < bd) { bd = d; best = s; } }
    if (best === cur && force !== true) return; cur = best;
    for (const s of parts) s.classList.toggle('on', s === best);
    const { x, y, zoom = 2.6 } = best.dataset; isle.style.transform = `scale(${zoom}) translate(${-x}%, ${-y}%)`;
  };
  page.classList.add('live'); page.addEventListener('scroll', update, { passive: true }); addEventListener('resize', () => update(true));
  // The address after # holds the town's look, so the pins scroll by hand instead of changing it.
  isle.addEventListener('click', (e) => {
    const a = e.target.closest('a'); if (!a) return; e.preventDefault(); const s = page.querySelector(a.getAttribute('href')), h = s.querySelector('h2');
    s.scrollIntoView({ block: innerWidth <= 800 ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); h.tabIndex = -1; h.focus({ preventScroll: true });
  });
  return () => update(true);
}
