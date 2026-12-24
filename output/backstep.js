// Makes the phone's back swipe do what people expect. Anything that opens on
// top (a menu, a panel, a dialog) gets its own step in the browser's history,
// so going back closes the newest one, and only leaves the page once nothing is
// open. Closing it by hand takes the step away again, so back never needs an
// extra swipe.
//
//   backstep(() => [closeA, closeB])   the things open now, oldest first, each
//   as the function that closes it. It is asked again after every change.
let moving = 0, leaving = false; // a step back of our own is on its way; another page is opening
export function backstep(openNow, { root = document.documentElement, attributes = ['hidden', 'class', 'open', 'aria-pressed'] } = {}) {
  const mine = 'backstep', depth = () => history.state?.[mine] || 0; let queued = false, order = [];
  // Newest last, even when two things are open that didn't open in list order
  const list = () => { const now = openNow(), keys = now.map((x) => x.key); order = [...order.filter((k) => keys.includes(k)), ...keys.filter((k) => !order.includes(k))]; return order.map((k) => now.find((x) => x.key === k)); };
  function sync() {
    queued = false; if (leaving) return; if (moving && Date.now() - moving < 600) return; moving = 0; const want = list().length, have = depth(); if (want === have) return;
    if (want < have) { moving = Date.now(); history.go(want - have); setTimeout(later, 650); return; }
    // Browsers skip steps that were added without a tap, so wait for one
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    try { for (let k = have + 1; k <= want; k++) history.pushState({ ...history.state, [mine]: k }, ''); } catch { /* too many too fast: the next change tries again */ }
  }
  const later = () => { if (!queued) { queued = true; setTimeout(sync, 0); } };
  addEventListener('popstate', () => { const own = moving; moving = 0; if (!own) for (let all = list(); all.length > depth();) { all.pop().close(); const left = list(); if (left.length > all.length) break; all = left; } later(); });
  new MutationObserver(later).observe(root, { subtree: true, attributes: true, attributeFilter: attributes });
  addEventListener('pointerup', later); addEventListener('click', later); addEventListener('keyup', later); addEventListener('pageshow', () => { leaving = false; later(); });
  later();
  return { depth, sync: later };
}
// Pages of the app that link to each other. Each page remembers which one it was
// opened from, so its link back really goes back instead of stacking up copies.
const CAME = 'circuit-lab.came-from', tidy = (p) => p.replace(/index\.html$/, '');
export const arrive = () => { try { const from = sessionStorage.getItem(CAME); sessionStorage.removeItem(CAME); if (from && !history.state?.from) history.replaceState({ ...history.state, from }, ''); } catch { /* the link still works */ } };
const settled = (go) => { const t = Date.now(), wait = () => { if (moving && Date.now() - t < 400) return setTimeout(wait, 20); leaving = true; go(); setTimeout(() => { leaving = false; }, 3000); }; setTimeout(wait, 30); }; // a menu that is closing steps back first, or that would cancel the page change
export function visit(url) { try { sessionStorage.setItem(CAME, tidy(location.pathname)); } catch { /* same */ } settled(() => { location.href = url; }); }
export function goUp(url) { settled(() => { const s = history.state; if (s?.from && s.from === tidy(new URL(url, location.href).pathname) && history.length > 1) history.go(-1 - (s.backstep || 0)); else location.replace(url); }); }
