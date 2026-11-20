// A tiny element builder, so pages read as structure rather than string soup.

function append(el, kids) {
  for (const kid of kids) {
    if (kid == null || kid === false) continue;
    if (Array.isArray(kid)) append(el, kid);
    else el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
}

/**
 * h('button', { class: 'btn', onclick: fn }, 'Label')
 * `html` sets innerHTML and is only ever given markup written in this codebase.
 */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'html') el.innerHTML = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  append(el, kids);
  return el;
}

/** Replaces an element's children, skipping empty slots and flattening lists. */
export function fill(el, ...kids) {
  el.replaceChildren();
  append(el, kids);
  return el;
}

/** A label with its units kept in lower case, for buttons that shout: 'RAISE 3bb'. */
export function units(label) {
  return String(label).split(/(?<=\d)bb\b/).flatMap((part, i, all) => (i < all.length - 1 ? [part, h('span', { class: 'u' }, 'bb')] : [part]));
}

export const pct = (x) => `${Math.round(x * 100)}%`;

export const shuffle = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function weightedPick(items, weightOf) {
  let total = 0;
  const weights = items.map((item) => {
    const w = Math.max(0, weightOf(item));
    total += w;
    return w;
  });
  if (!items.length) return undefined;
  if (total <= 0) return items[Math.floor(Math.random() * items.length)];
  let roll = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}
