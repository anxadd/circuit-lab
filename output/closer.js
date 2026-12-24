// The same close button on every panel, menu and pop-up, and the title strip it
// sits in. The strip stays put while the panel scrolls, so it's always in reach.
export function closeButton(what, onclick) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'x'; b.title = 'Close'; b.setAttribute('aria-label', `Close ${what}`); b.onclick = onclick;
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; return b;
}
export function bar(title, what, onclose) {
  const h = document.createElement('header'), t = document.createElement('h2'); h.className = 'bar'; t.textContent = title; h.append(t, closeButton(what, onclose)); return h;
}
