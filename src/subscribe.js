// The only game-event wiring. main.js emits; renderers subscribe. No renderer
// imports another, so a phase can add one without touching the others.
//
// Settings changes (mode, sound) use their own subscription and never enter this
// stream — see plan/web-hangman/phase-07-modes-and-category-hint.md.

const handlers = new Map();
let nextId = 1;

/**
 * @param {(event: object) => void} fn
 * @param {string} [name] shown in error messages so a failure names its renderer
 * @returns {() => void} unsubscribe
 */
export function subscribe(fn, name = `handler-${nextId}`) {
  if (typeof fn !== 'function') {
    // Fail at the call site, before an id is consumed or a handler is registered.
    // Include the caller-supplied name when there is one; never expose the
    // generated default, which is not caller-supplied information.
    const named = arguments.length > 1 ? ` (name "${name}")` : '';
    throw new TypeError(
      `subscribe: handler must be a function, got ${typeof fn}: ${String(fn)}${named}`
    );
  }
  const id = nextId++;
  handlers.set(id, { fn, name });
  return () => handlers.delete(id);
}

/**
 * @param {{kind: 'guess'|'start', current: object}|null|undefined} event
 */
export function emit(event) {
  if (!event || typeof event.kind !== 'string') {
    console.error('emit: called without a kind', event);
    return;
  }
  for (const { fn, name } of handlers.values()) {
    try {
      fn(event);
    } catch (error) {
      // One renderer throwing must not leave the others showing a stale board,
      // so the failure is reported and the chain continues.
      console.error(`subscribe: "${name}" threw on a "${event.kind}" event`, error);
    }
  }
}

/** Test and teardown hook. */
export function clearHandlers() {
  handlers.clear();
}

export function handlerCount() {
  return handlers.size;
}
