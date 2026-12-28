// One host owns the clock and game. Optional lobby controls subscribe to its lifecycle.
export function hub(state) {
  const events = new EventTarget();
  return Object.assign(state, {
    on(type, fn) { events.addEventListener(type, event => fn(event.detail)); },
    emit(type, detail) { events.dispatchEvent(new CustomEvent(type, { detail })); },
  });
}
