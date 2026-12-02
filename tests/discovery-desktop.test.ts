import { before, after, test, mock } from "node:test";
import assert from "node:assert/strict";
import { createElement, act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Window } from "happy-dom";
import { previewUsers, previewProviders } from "../lib/preview";
const browser = new Window({ url: "http://localhost:3000/dashboard" }),
  originalFetch = globalThis.fetch,
  originals = new Map<string, PropertyDescriptor | undefined>();
let Discovery: typeof import("../components/discovery-workspace").Discovery;
let Dashboard: typeof import("../components/dashboard").Dashboard;
let ProviderOverview: typeof import("../components/provider-overview").ProviderOverview;
let AmbulanceRoute: typeof import("../components/business-service-gate").AmbulanceRoute;
let createRoot: typeof import("react-dom/client").createRoot;
let params = new URLSearchParams();
before(async () => {
  for (const [key, value] of Object.entries({
    window: browser,
    document: browser.document,
    navigator: browser.navigator,
    HTMLElement: browser.HTMLElement,
    HTMLInputElement: browser.HTMLInputElement,
    HTMLDialogElement: browser.HTMLDialogElement,
    HTMLFormElement: browser.HTMLFormElement,
    Node: browser.Node,
    Event: browser.Event,
    FormData: browser.FormData,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  }
  mock.module("next/navigation.js", {
    namedExports: {
      useSearchParams: () => params,
      useRouter: () => ({ replace: () => {} }),
    },
  });
  mock.module("next/image.js", {
    defaultExport: ({
      alt,
      ...props
    }: {
      alt: string;
      src: string;
      unoptimized?: boolean;
    }) => {
      const { unoptimized: omitted, ...imageProps } = props;
      void omitted;
      return createElement("img", { alt, ...imageProps });
    },
  });
  mock.module("../components/location-map.tsx", {
    namedExports: {
      LocationMap: ({
        onSearchArea,
      }: {
        onSearchArea?: (point: { lat: number; lng: number }) => void;
      }) =>
        createElement(
          "section",
          { "aria-label": "Nearby provider map" },
          createElement(
            "button",
            { onClick: () => onSearchArea?.({ lat: -1.3, lng: 36.8 }) },
            "Choose synthetic search point",
          ),
        ),
    },
  });
  ({ createRoot } = await import("react-dom/client"));
  ({ Discovery } = await import("../components/discovery-workspace"));
  ({ Dashboard } = await import("../components/dashboard"));
  ({ ProviderOverview } = await import("../components/provider-overview"));
  ({ AmbulanceRoute } = await import("../components/business-service-gate"));
});
after(async () => {
  mock.restoreAll();
  globalThis.fetch = originalFetch;
  await browser.happyDOM.close();
  for (const [k, v] of originals) {
    if (v) Object.defineProperty(globalThis, k, v);
    else Reflect.deleteProperty(globalThis, k);
  }
});
const result = {
  ...previewProviders[0],
  id: "00000000-0000-4000-8000-000000000001",
  name: "Synthetic test clinic",
  services: [
    {
      id: "00000000-0000-4000-8000-000000000002",
      name: "Synthetic consultation",
      price: 500,
      priceType: "fixed" as const,
    },
  ],
};
function button(node: HTMLElement, name: string) {
  const b = [...node.querySelectorAll("button")].find(
    (n) => n.textContent?.trim() === name,
  );
  assert.ok(b, `Missing ${name}`);
  return b;
}
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 15));
  });
}
test("discovery keeps search, list and map in one workspace and combines service with 500m", async () => {
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes("/providers?")) {
      const search = new URL(String(url), "http://localhost").searchParams;
      if (search.has("plan") && !search.get("plan"))
        return Response.json(
          { error: "Insurance plan: Choose a valid item from the list." },
          { status: 400 },
        );
    }
    return Response.json(
      String(url).includes("insurance/catalogue")
        ? { providers: [], plans: [] }
        : String(url).includes("/saved")
          ? { providers: [] }
          : { providers: [result] },
    );
  };
  const node = document.createElement("div");
  document.body.append(node);
  const root = createRoot(node);
  try {
    await act(async () =>
      root.render(
        createElement(Discovery, {
          savedOnly: false,
          preview: false,
          notify: () => {},
          onConnect: () => {},
        }),
      ),
    );
    await settle();
    assert.match(node.textContent!, /Synthetic test clinic/);
    const initialQuery = new URL(
      calls.find((u) => u.startsWith("/api/v1/providers?"))!,
      "http://localhost",
    ).searchParams;
    assert.equal(initialQuery.has("plan"), false);
    assert.ok(node.querySelector(".discovery-searchbar"));
    assert.ok(node.querySelector(".discovery-body .discovery-results"));
    assert.ok(
      node.querySelector('.discovery-body [aria-label="Map workspace"]'),
    );
    assert.equal(node.querySelector(".discover-hero"), null);
    assert.equal(node.querySelector(".search-assistant"), null);
    await act(async () =>
      button(node, "Choose synthetic search point").click(),
    );
    await settle();
    await act(async () => button(node, "Hospitals").click());
    await settle();
    await act(async () => button(node, "Filters").click());
    const select = [...node.querySelectorAll("label")]
      .find((n) => n.textContent?.startsWith("Distance"))!
      .querySelector("select")!;
    await act(async () => {
      select.value = "0.5";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await act(async () => {
      button(node, "Show matches").click();
      node
        .querySelector(".discovery-filter-form")
        ?.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
    });
    await settle();
    const last = calls
      .filter((url) => url.startsWith("/api/v1/providers?"))
      .at(-1)!;
    const search = new URL(last, "http://localhost").searchParams;
    assert.equal(search.get("radius"), "0.5");
    assert.equal(search.get("category"), "Hospital / clinic");
    assert.equal(search.get("lat"), "-1.3");
    await act(async () => button(node, "Services & prices").click());
    assert.match(
      node.querySelector(".discovery-result-scroll")?.textContent ?? "",
      /Synthetic consultation/,
    );
  } finally {
    await act(async () => root.unmount());
    node.remove();
  }
});
test("unrelated business dashboards have no mandatory ambulance navigation or registration", () => {
  const html = renderToStaticMarkup(
    createElement(Dashboard, { user: previewUsers.business, preview: true }),
  );
  const doc = browser.document.createElement("div");
  doc.innerHTML = html;
  const nav = doc.querySelector('nav[aria-label="Main navigation"]')!;
  assert.doesNotMatch(nav.textContent ?? "", /Ambulance/);
  assert.equal(nav.querySelector('a[href*="ambulances"]'), null);
  assert.doesNotMatch(
    doc.querySelector(".provider-command-grid")?.textContent ?? "",
    /Register a vehicle/,
  );
});
test("vehicle registration is linked only from ambulance businesses", () => {
  const doc = browser.document.createElement("div");
  doc.innerHTML = renderToStaticMarkup(
    createElement(ProviderOverview, {
      user: previewUsers.business,
      preview: true,
      data: {
        portfolios: [
          result,
          {
            ...result,
            id: "ambulance-location",
            category: "Ambulance service",
            name: "Synthetic ambulance business",
          },
        ],
        conversations: [],
        admins: [],
        stats: [],
      },
    }),
  );
  const rows = [...doc.querySelectorAll(".provider-business-row")];
  assert.equal(rows[0].querySelector('a[href*="vehicles"]'), null);
  assert.match(rows[1].textContent ?? "", /Vehicles & approval/);
});
test("direct ambulance desk access explains optional setup without fetching fleet or location", () => {
  params = new URLSearchParams();
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    return Response.json({});
  };
  const html = renderToStaticMarkup(
    createElement(AmbulanceRoute, {
      user: previewUsers.business,
      access: { ambulanceRegistration: false, ambulanceOperations: false },
    }),
  );
  assert.match(html, /Ambulance operations are optional/);
  assert.doesNotMatch(
    html,
    /Share this vehicle|Register a vehicle for fleet review/,
  );
  assert.equal(requests, 0);
});
