/** the horse with its rider crosses the screen when someone presses H or taps the horse of the header three times */
const run = () => void import('./gallop').then((m) => m.gallop());

let taps: number[] = [];
document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('.brand')) return;
  const now = Date.now();
  taps = [...taps.filter((t) => now - t < 1500), now];
  if (taps.length < 3) return;
  taps = [];
  run();
});
document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'h' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if ((e.target as Element).closest('input:not([type=radio], [type=range]), textarea, select, [contenteditable]')) return;
  run();
});
