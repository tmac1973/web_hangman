// A DOM stub small enough to read and with no dependencies. The renderers only
// need element creation, attributes, dataset, textContent and replaceChildren;
// anything richer would mean jsdom, which this project forbids.
//
// Import this BEFORE any module under src/render/, whose top level calls
// document.getElementById. In an ES module the imports run in declaration order,
// so listing it first is what makes it work.

class El {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attrs = new Map();
    this.dataset = {};
    this.style = { props: new Map(), setProperty(k, v) { this.props.set(k, v); } };
    this._text = '';
    this.className = '';
  }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text || this.children.map((c) => c.textContent).join(''); }
  append(...els) { this.children.push(...els); }
  replaceChildren(...els) { this.children = els; }
  querySelectorAll(sel) {
    const cls = sel.startsWith('.') ? sel.slice(1) : null;
    const out = [];
    const walk = (el) => {
      for (const c of el.children) {
        if (!cls || c.className.split(' ').includes(cls)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
}

export const byId = new Map();

for (const id of [
  'word-tiles',
  'word-meta',
  'category-hint',
  'gallows',
  'gallows-title',
  'keyboard',
  'play-again',
  'statusbar',
  'pips',
  'live',
]) {
  byId.set(id, new El('div'));
}

byId.get('word-tiles').setAttribute('aria-hidden', 'true');
byId.get('gallows').dataset.strikes = '0';

globalThis.document = {
  getElementById: (id) => byId.get(id) ?? null,
  createElement: (tag) => new El(tag),
  body: new El('body'),
};

globalThis.document.body.dataset = {};

export { El };
