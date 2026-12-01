import { after, before, mock, test } from "node:test";
import assert from "node:assert/strict";
import { act, createElement } from "react";
import { Window } from "happy-dom";
import { parseCatalogueCsv } from "../lib/catalogue-import";
import { placeDetails } from "../lib/places";
import type { Root } from "react-dom/client";
const browser = new Window({ url: "http://localhost:3000/dashboard" });
const descriptors = new Map<string, PropertyDescriptor | undefined>();
let createRoot: typeof import("react-dom/client").createRoot;
let Launcher: typeof import("../components/discovery-tools").ServiceLauncher;
let Assistant: typeof import("../components/discovery-tools").SearchAssistant;
const originalFetch = globalThis.fetch;
before(async () => {
  for (const [key, value] of Object.entries({
    window: browser,
    document: browser.document,
    navigator: browser.navigator,
    HTMLElement: browser.HTMLElement,
    HTMLInputElement: browser.HTMLInputElement,
    Node: browser.Node,
    Event: browser.Event,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  }
  mock.module("next/link.js", {
    defaultExport: ({
      children,
      ...props
    }: {
      children: React.ReactNode;
      href: string;
    }) => createElement("a", props, children),
  });
  ({ createRoot } = await import("react-dom/client"));
  ({ ServiceLauncher: Launcher, SearchAssistant: Assistant } =
    await import("../components/discovery-tools"));
});
after(async () => {
  globalThis.fetch = originalFetch;
  mock.restoreAll();
  await browser.happyDOM.close();
  for (const [key, d] of descriptors) {
    if (d) Object.defineProperty(globalThis, key, d);
    else Reflect.deleteProperty(globalThis, key);
  }
});
async function mount(element: React.ReactNode) {
  const node = document.createElement("div");
  document.body.append(node);
  const root = createRoot(node);
  await act(async () => root.render(element));
  return { node, root };
}
async function unmount(root: Root, node: HTMLElement) {
  await act(async () => root.unmount());
  node.remove();
}
test("catalogue import handles quotes, decimal prices and stages bounded products", () => {
  const rows = parseCatalogueCsv(
    '\uFEFFname,kind,price,priceType,sku,unit\r\n"Consultation, general",service,1250.50,fixed,,visit\r\n"Farmer ""Care""",product,200,from,SKU-1,box',
  );
  assert.equal(rows[0].name, "Consultation, general");
  assert.equal(rows[0].price, 1250.5);
  assert.equal(rows[1].name, 'Farmer "Care"');
  assert.equal(rows[1].sku, "SKU-1");
  for (const csv of [
    "name,price\nConsultation,1.234",
    "name,price\nConsultation,-1",
    "name,price\nConsultation,=1+2",
    "name,quantity\nConsultation,4",
    'name\n"Unclosed',
    "name,name\nFirst,Second",
  ])
    assert.throws(() => parseCatalogueCsv(csv));
  assert.throws(
    () =>
      parseCatalogueCsv("name\nConsultation", [
        { name: "consultation", price: null, priceType: "quote" },
      ]),
    /already exists/,
  );
  assert.throws(
    () =>
      parseCatalogueCsv(
        "name\n" +
          Array.from({ length: 1001 }, (_, i) => `Service ${i}`).join("\n"),
      ),
    /1,000/,
  );
});
test("reverse place details distinguish county, estate and full address", () => {
  assert.deepEqual(
    placeDetails({
      properties: {
        full_address: "Umoja 1, Nairobi",
        context: {
          region: { name: "Nairobi County" },
          locality: { name: "Nairobi" },
          neighborhood: { name: "Umoja 1" },
        },
      },
    }),
    {
      county: "Nairobi",
      estate: "Umoja 1",
      address: "Umoja 1, Nairobi",
    },
  );
  assert.equal(placeDetails({}).estate, "");
});
test("essential service shortcuts are visible and the full directory expands", async () => {
  let category = "";
  const { node, root } = await mount(
    createElement(Launcher, { value: "", onSelect: (v) => (category = v) }),
  );
  try {
    assert.deepEqual(
      [...node.querySelectorAll(".service-shortcuts strong")].map(
        (n) => n.textContent,
      ),
      ["Hospitals", "Pharmacy", "Agrovets", "Ambulance"],
    );
    await act(async () =>
      [...node.querySelectorAll("button")]
        .find((b) => b.textContent === "Pharmacy")!
        .click(),
    );
    assert.equal(category, "Pharmacy / chemist");
    await act(async () =>
      [...node.querySelectorAll("button")]
        .find((b) => b.textContent === "View all services")!
        .click(),
    );
    assert.equal(node.querySelectorAll(".service-shortcuts button").length, 13);
  } finally {
    await unmount(root, node);
  }
});
test("assistant displays pending feedback and renders only grounded server results", async () => {
  let resolve: (r: Response) => void = () => {};
  const pending = new Promise<Response>((r) => (resolve = r));
  let called = "";
  let received: unknown = null;
  globalThis.fetch = async (url) => {
    called = String(url);
    return pending;
  };
  const { node, root } = await mount(
    createElement(Assistant, { point: null, onResults: (p) => (received = p) }),
  );
  try {
    const input = node.querySelector("input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        browser.HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, "Umoja 1");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () =>
      node
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        ),
    );
    assert.equal(called, "/api/v1/assistant/search");
    assert.match(node.textContent ?? "", /Searching/);
    assert.equal(node.querySelector("button")!.disabled, true);
    await act(async () => {
      resolve(
        Response.json({
          providers: [],
          filters: { area: "Umoja 1" },
          location: null,
          message: "No published matches.",
          mode: "standard_search",
        }),
      );
      await pending;
    });
    assert.deepEqual(received, []);
    assert.match(node.textContent ?? "", /No published matches/);
    assert.equal(node.querySelector("button")!.disabled, false);
  } finally {
    await unmount(root, node);
  }
});
