import { before, after, test, mock } from "node:test";
import assert from "node:assert/strict";
import { act, createElement } from "react";
import { Window } from "happy-dom";
import type { Provider } from "../lib/types";
const browser = new Window(),
  originals = new Map<string, PropertyDescriptor | undefined>();
let createRoot: typeof import("react-dom/client").createRoot;
let LocationMap: typeof import("../components/location-map").LocationMap;
const maps: MockMap[] = [],
  observers: ResizeObserverMock[] = [];
class ResizeObserverMock {
  constructor(public callback: () => void) {
    observers.push(this);
  }
  observe() {}
  disconnect() {}
  fire() {
    this.callback();
  }
}
class MockMap {
  container: HTMLElement;
  ready = false;
  removed = false;
  events = new Map<string, Set<() => void>>();
  fits: {
    padding: { top: number; bottom: number; left: number; right: number };
  }[] = [];
  constructor({ container }: { container: HTMLElement }) {
    this.container = container;
    Object.defineProperties(container, {
      clientWidth: { value: 620, configurable: true },
      clientHeight: { value: 390, configurable: true },
    });
    maps.push(this);
  }
  on(name: string, fn: () => void) {
    const handlers = this.events.get(name) ?? new Set();
    handlers.add(fn);
    this.events.set(name, handlers);
    return this;
  }
  off(name: string, fn: () => void) {
    this.events.get(name)?.delete(fn);
    return this;
  }
  once(name: string, fn: () => void) {
    const wrapped = () => {
      this.off(name, wrapped);
      fn();
    };
    this.on(name, wrapped);
    return this;
  }
  emit(name: string) {
    for (const fn of [...(this.events.get(name) ?? [])]) fn();
  }
  loaded() {
    return this.ready;
  }
  addControl() {}
  resize() {}
  getContainer() {
    return this.container;
  }
  getCenter() {
    return { lat: -1.3, lng: 36.8 };
  }
  fitBounds(_bounds: unknown, options: MockMap["fits"][number]) {
    this.fits.push(options);
  }
  remove() {
    this.removed = true;
    this.events.clear();
  }
}
class Marker {
  element: HTMLElement;
  constructor({ element }: { element: HTMLElement }) {
    this.element = element;
  }
  setLngLat() {
    return this;
  }
  setPopup() {
    return this;
  }
  on() {
    return this;
  }
  addTo(map: MockMap) {
    map.container.append(this.element);
    return this;
  }
  remove() {
    this.element.remove();
  }
}
class Popup {
  setText() {
    return this;
  }
}
class Bounds {
  points: unknown[] = [];
  extend(point: unknown) {
    this.points.push(point);
    return this;
  }
  isEmpty() {
    return !this.points.length;
  }
}
class Control {
  on() {
    return this;
  }
}
before(async () => {
  process.env.NEXT_PUBLIC_MAPBOX_TOKEN = "pk.synthetic-local-test";
  for (const [key, value] of Object.entries({
    window: browser,
    document: browser.document,
    navigator: browser.navigator,
    HTMLElement: browser.HTMLElement,
    Node: browser.Node,
    Event: browser.Event,
    ResizeObserver: ResizeObserverMock,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  }
  mock.module("mapbox-gl", {
    defaultExport: {
      Map: MockMap,
      Marker,
      Popup,
      LngLatBounds: Bounds,
      NavigationControl: Control,
      FullscreenControl: Control,
      ScaleControl: Control,
      GeolocateControl: Control,
    },
  });
  mock.module("../components/premium-icon.tsx", {
    namedExports: { PremiumIcon: () => createElement("span") },
  });
  ({ createRoot } = await import("react-dom/client"));
  ({ LocationMap } = await import("../components/location-map"));
});
after(async () => {
  mock.restoreAll();
  await browser.happyDOM.close();
  for (const [key, value] of originals) {
    if (value) Object.defineProperty(globalThis, key, value);
    else Reflect.deleteProperty(globalThis, key);
  }
});
const provider = (
  id: string,
  lat: number | null,
  lng: number | null,
): Provider => ({
  id,
  name: `Synthetic ${id}`,
  category: "Pharmacy / chemist",
  latitude: lat,
  longitude: lng,
  address: "Synthetic location",
  county: "Nairobi",
  phone: "",
  status: "APPROVED",
  insurance: [],
  services: [],
  distance: null,
  created_at: "2026-12-01T00:00:00Z",
});
test("late provider results are fitted after map load, named and clickable", async () => {
  const node = document.createElement("div");
  node.className = "discovery-map-panel";
  document.body.append(node);
  const root = createRoot(node);
  let selected = "";
  try {
    await act(async () =>
      root.render(createElement(LocationMap, { providers: [] })),
    );
    const map = maps.at(-1)!;
    const providers = [
      provider("west", -1.4, 36.76),
      provider("east", -1.31, 36.9),
    ];
    await act(async () =>
      root.render(
        createElement(LocationMap, {
          providers,
          onProvider: (p) => (selected = p.id),
        }),
      ),
    );
    assert.equal(node.querySelectorAll(".location-marker").length, 2);
    assert.equal(map.fits.length, 0);
    await act(async () => {
      map.ready = true;
      map.emit("load");
      map.emit("idle");
    });
    assert.ok(map.fits.length > 0);
    assert.ok(map.fits.at(-1)!.padding.top >= 90);
    assert.ok(map.fits.at(-1)!.padding.bottom >= 50);
    assert.deepEqual(
      [...node.querySelectorAll(".location-marker-label")].map(
        (e) => e.textContent,
      ),
      ["Synthetic west", "Synthetic east"],
    );
    await act(async () =>
      (node.querySelector(".location-marker") as HTMLButtonElement).click(),
    );
    assert.equal(selected, "west");
    const before = map.fits.length;
    await act(async () =>
      (node.querySelector(".map-fit-providers") as HTMLButtonElement).click(),
    );
    assert.ok(map.fits.length > before);
  } finally {
    await act(async () => root.unmount());
    node.remove();
  }
  assert.equal(maps.at(-1)!.removed, true);
});
test("a hidden or resized panel reframes valid providers and identifies missing positions", async () => {
  const node = document.createElement("div");
  node.className = "discovery-map-panel";
  document.body.append(node);
  const root = createRoot(node);
  try {
    await act(async () =>
      root.render(
        createElement(LocationMap, {
          providers: [
            provider("valid", -1.3, 36.8),
            provider("missing", null, null),
            provider("invalid", NaN, 200),
          ],
        }),
      ),
    );
    const map = maps.at(-1)!;
    assert.equal(node.querySelectorAll(".location-marker").length, 1);
    assert.match(
      node.querySelector(".map-caption")!.textContent!,
      /2 providers have no saved map location/,
    );
    Object.defineProperty(map.container, "clientWidth", {
      value: 0,
      configurable: true,
    });
    await act(async () => {
      map.ready = true;
      map.emit("load");
    });
    assert.equal(map.fits.length, 0);
    Object.defineProperty(map.container, "clientWidth", {
      value: 620,
      configurable: true,
    });
    await act(async () => observers.at(-1)!.fire());
    assert.ok(map.fits.length > 0);
  } finally {
    await act(async () => root.unmount());
    node.remove();
  }
});
