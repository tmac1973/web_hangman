// A DOM stub small enough to read and with no dependencies. The renderers only
// need element creation, attributes, dataset, textContent and replaceChildren;
// anything richer would mean jsdom, which this project forbids.
//
// Import this BEFORE any module under src/render/, whose top level calls
// document.getElementById. In an ES module the imports run in declaration order,
// so listing it first is what makes it work.

class Text {
  constructor(value) {
    this.tagName = '#TEXT';
    this._text = String(value);
    this.parentNode = null;
  }
  get textContent() { return this._text; }
}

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
  // A real append() accepts strings and turns them into text nodes; the renderers
  // rely on that for the spaces between stats, so the stub must too.
  _adopt(el) {
    if (typeof el === 'string') {
      const text = new Text(el);
      text.parentNode = this;
      return text;
    }
    el.parentNode = this;
    return el;
  }
  append(...els) {
    this.children.push(...els.map((el) => this._adopt(el)));
  }
  replaceChildren(...els) {
    this.children = els.map((el) => this._adopt(el));
  }
  addEventListener(type, fn) {
    (this.listeners ||= new Map()).set(type, fn);
  }
  removeEventListener(type) {
    this.listeners?.delete(type);
  }
  dispatch(event) {
    // A synthetic event still has to look like one: the handlers call
    // preventDefault and read target.
    event.target ||= this;
    event.preventDefault ||= () => {
      event.defaultPrevented = true;
    };
    event.stopPropagation ||= () => {};
    this.listeners?.get(event.type)?.(event);
    return event;
  }
  // Enough selector support for the one place keyboard.js uses closest: a
  // comma-separated list of tag names and [attribute] tests.
  closest(selector) {
    const parts = selector.split(',').map((s) => s.trim());
    const hit = (el) =>
      parts.some((p) =>
        p.startsWith('[')
          ? el.attrs.has(p.slice(1, -1))
          : el.tagName === p.toUpperCase()
      );
    for (let el = this; el; el = el.parentNode) if (hit(el)) return el;
    return null;
  }
  querySelectorAll(sel) {
    const cls = sel.startsWith('.') ? sel.slice(1) : null;
    const out = [];
    const walk = (el) => {
      for (const c of el.children) {
        // Text nodes have no className.
        if (!cls || c.className?.split(' ').includes(cls)) out.push(c);
        if (c.children) walk(c);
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
  'chip-popover',
  'live',
]) {
  byId.set(id, new El('div'));
}

byId.get('chip-popover').hidden = true;
byId.get('pips').setAttribute('aria-hidden', 'true');

byId.get('word-tiles').setAttribute('aria-hidden', 'true');
byId.get('live').setAttribute('aria-live', 'polite');
byId.get('live').setAttribute('role', 'status');
byId.get('gallows').dataset.strikes = '0';


globalThis.document = {
  getElementById: (id) => byId.get(id) ?? null,
  createElement: (tag) => new El(tag),
  body: new El('body'),
  documentElement: new El('html'),
};

globalThis.document.body.dataset = {};

// The tokens keyboard.js reads at runtime. A real getComputedStyle would need a
// style engine; this is the same values :root declares.
const TOKENS = { '--t-fast': '120ms' };
globalThis.getComputedStyle = () => ({
  getPropertyValue: (name) => TOKENS[name] ?? '',
});

globalThis.window = new El('window');

// No localStorage here on purpose: the state modules read it lazily, and tests
// that care about storage install their own. A functional default in the stub
// would silently change what the mode and sound tests assert.

export { El };
