// The loading frame. Its markup is static in index.html so it is correct from the
// first paint, before any module has run; this file only sets how many placeholder
// tiles to show, once the library's median word length is known.

const tilesEl = document.querySelector('#skeleton .skeleton__tiles');

/**
 * @param {number} length MEDIAN_LENGTH from the generated index
 */
export function setSkeletonLength(length) {
  const n = Math.max(1, Math.min(12, Number(length) || 5));
  if (!tilesEl || tilesEl.children.length === n) return;
  tilesEl.replaceChildren();
  for (let i = 0; i < n; i += 1) {
    tilesEl.append(document.createElement('span'));
  }
}

export function hideSkeleton() {
  const el = document.getElementById('skeleton');
  if (el) el.hidden = true;
}
