import { after, before, test, mock } from "node:test";
import assert from "node:assert/strict";
import { act, createElement } from "react";
import type { Root } from "react-dom/client";
import { Window } from "happy-dom";
import { previewUsers } from "../lib/preview";
import { providerTabs } from "../lib/provider-workspace";
import { portfolioTypes } from "../lib/types";
import { previewData } from "../lib/preview";
let searchParams = new URLSearchParams();
const browser = new Window({
  url: "http://localhost:3007/dashboard/community",
});
const originals = new Map<string, PropertyDescriptor | undefined>(),
  originalFetch = globalThis.fetch;
let createRoot: typeof import("react-dom/client").createRoot;
let Workbench: typeof import("../components/provider-workbench").ProviderWorkbench;
let Launchpad: typeof import("../components/service-launchpad").ServiceLaunchpad;
let Records: typeof import("../components/records-workspace").RecordsWorkspace;
let Reference: typeof import("../components/reference-workspace").ReferenceWorkspace;

before(async () => {
  for (const [key, value] of Object.entries({
    window: browser,
    self: browser,
    document: browser.document,
    navigator: browser.navigator,
    HTMLElement: browser.HTMLElement,
    HTMLAnchorElement: browser.HTMLAnchorElement,
    Element: browser.Element,
    HTMLInputElement: browser.HTMLInputElement,
    HTMLTextAreaElement: browser.HTMLTextAreaElement,
    HTMLDialogElement: browser.HTMLDialogElement,
    HTMLFormElement: browser.HTMLFormElement,
    FormData: browser.FormData,
    File: browser.File,
    Node: browser.Node,
    Event: browser.Event,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  }
  browser.HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  browser.HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  mock.module("next/navigation.js", {
    namedExports: {
      useSearchParams: () => searchParams,
      useRouter: () => ({ replace: () => {} }),
    },
  });
  mock.module("next/link.js", {
    defaultExport: ({
      href,
      children,
      ...props
    }: {
      href: string;
      children: React.ReactNode;
    }) => createElement("a", { href, ...props }, children),
  });
  mock.module("next/image.js", {
    defaultExport: ({
      src,
      alt,
      className,
    }: {
      src: string;
      alt: string;
      className: string;
    }) => createElement("img", { src, alt, className }),
  });
  ({ createRoot } = await import("react-dom/client"));
  ({ ProviderWorkbench: Workbench } =
    await import("../components/provider-workbench"));
  ({ ServiceLaunchpad: Launchpad } =
    await import("../components/service-launchpad"));
  ({ RecordsWorkspace: Records } =
    await import("../components/records-workspace"));
  ({ ReferenceWorkspace: Reference } =
    await import("../components/reference-workspace"));
});
after(async () => {
  globalThis.fetch = originalFetch;
  mock.restoreAll();
  await browser.happyDOM.close();
  for (const [key, desc] of originals) {
    if (desc) Object.defineProperty(globalThis, key, desc);
    else Reflect.deleteProperty(globalThis, key);
  }
});
function mount() {
  const node = document.createElement("div");
  document.body.append(node);
  return { node, root: createRoot(node) };
}
async function unmount(root: Root, node: HTMLElement) {
  await act(async () => root.unmount());
  node.remove();
}
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 320));
  });
}
function button(node: HTMLElement, text: string) {
  const b = [...node.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text),
  );
  assert.ok(b, `Missing ${text}`);
  return b;
}

test("Explore services exposes every supported category without View all", async () => {
  const { root, node } = mount();
  const chosen: string[] = [];
  try {
    await act(async () =>
      root.render(
        createElement(Launchpad, {
          selected: "",
          onSelect: (category: string) => chosen.push(category),
          preview: true,
          businessBuyer: false,
        }),
      ),
    );
    const buttons = [
      ...node.querySelectorAll<HTMLButtonElement>(".service-launchpad-item"),
    ];
    assert.equal(buttons.length, portfolioTypes.length);
    assert.doesNotMatch(
      node.querySelector(".service-launchpad-grid")?.textContent ?? "",
      /View all|Other services/,
    );
    assert.deepEqual(
      [...node.querySelectorAll(".service-workspace-links a")].map((a) =>
        a.querySelector("strong")?.textContent?.trim(),
      ),
      ["Community", "Other services", "Medical records"],
    );
    for (const item of buttons) await act(async () => item.click());
    assert.deepEqual(new Set(chosen), new Set(portfolioTypes));
  } finally {
    await unmount(root, node);
  }
});

test("category-specific provider tabs never make ambulance operations mandatory", () => {
  for (const category of portfolioTypes) {
    const tabs = providerTabs(category);
    assert.equal(
      tabs.some((t) => t.id === "fleet"),
      category === "Ambulance service",
    );
    assert.equal(
      tabs.some((t) => t.id === "prescriptions"),
      category === "Pharmacy / chemist",
    );
    assert.equal(
      tabs.some((t) => t.id === "incoming"),
      category === "Hospital / clinic",
    );
    assert.ok(tabs.some((t) => t.id === "history"));
  }
  assert.equal(
    providerTabs("Insurance provider").some((t) => t.id === "inventory"),
    false,
  );
  assert.equal(
    providerTabs("Laboratory").some((t) => t.id === "inventory"),
    false,
  );
});

test("provider review trail shows actor, precise time, revision and inspectable note", async () => {
  searchParams = new URLSearchParams({ workspaceTab: "history" });
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error("Preview must not call API");
  };
  const { root, node } = mount();
  const data = previewData("BUSINESS");
  data.portfolios[0].status = "APPROVED";
  try {
    await act(async () =>
      root.render(
        createElement(Workbench, {
          user: previewUsers.business,
          data,
          preview: true,
        }),
      ),
    );
    await settle();
    assert.match(node.textContent ?? "", /Business review trail/);
    assert.match(node.textContent ?? "", /Preview reviewer/);
    assert.match(node.textContent ?? "", /r3/);
    assert.match(node.textContent ?? "", /11:20/);
    await act(async () => button(node, "Details").click());
    assert.match(
      node.querySelector(".pw-event-detail")?.textContent ?? "",
      /Synthetic Admin review completed/,
    );
    assert.equal(calls, 0);
  } finally {
    await unmount(root, node);
  }
});

test("a provider without businesses leaves loading and can register; failed reads can retry", async () => {
  searchParams = new URLSearchParams();
  const sent: string[] = [];
  let fail = true;
  globalThis.fetch = async (url, options) => {
    sent.push(`${options?.method} ${String(url)}`);
    assert.match(String(url), /portfolios\?offset=0&archived=false$/);
    return new Response(
      JSON.stringify(
        fail
          ? { error: "Businesses unavailable" }
          : { portfolios: [], nextOffset: null },
      ),
      { status: fail ? 503 : 200 },
    );
  };
  const { root, node } = mount();
  const data = previewData("BUSINESS");
  data.portfolios = [];
  try {
    await act(async () =>
      root.render(
        createElement(Workbench, { user: previewUsers.business, data }),
      ),
    );
    await settle();
    assert.match(node.textContent ?? "", /Businesses unavailable/);
    fail = false;
    await act(async () => button(node, "Refresh view").click());
    await settle();
    assert.match(node.textContent ?? "", /Your business workspace starts here/);
    assert.doesNotMatch(
      node.textContent ?? "",
      /Loading your business workspace|Businesses unavailable/,
    );
    assert.ok(node.querySelector('a[href="/dashboard/portfolios?create=1"]'));
    assert.equal(sent.length, 2);
    assert.ok(sent.every((r) => r.startsWith("GET ")));
  } finally {
    await unmount(root, node);
  }
});

test("all personal record sections and child profiles have reachable layouts without enabling unconnected storage", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error("No API in preview");
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Records, { business: true, preview: true })),
    );
    const tabs = [
      ...node.querySelectorAll<HTMLButtonElement>(".pw-record-tabs button"),
    ];
    assert.equal(tabs.length, 6);
    for (const tab of tabs) {
      await act(async () => tab.click());
      assert.equal(tab.getAttribute("aria-pressed"), "true");
      if (tab !== tabs[0]) {
        assert.ok(
          node.querySelector<HTMLFieldSetElement>("fieldset")?.disabled,
        );
        assert.match(node.textContent ?? "", /Not connected yet/);
      }
    }
    assert.equal(calls, 0);
  } finally {
    await unmount(root, node);
  }
});

test("business switch guards detailed entry drafts and removes stale category controls", async () => {
  searchParams = new URLSearchParams({
    portfolio: "demo-2",
    workspaceTab: "add",
  });
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Workbench, {
          user: previewUsers.business,
          data: previewData("BUSINESS"),
          preview: true,
        }),
      ),
    );
    await settle();
    const input = node.querySelector<HTMLInputElement>(
      ".pw-entry-fields label:nth-child(2) input",
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        browser.HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, "Synthetic service");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const select = node.querySelector<HTMLSelectElement>(
      'select[aria-label="Working business"]',
    )!;
    const vet = [...select.options].find((o) =>
      o.text.includes("Veterinary officer"),
    )!;
    Object.defineProperty(window, "confirm", {
      value: () => false,
      configurable: true,
    });
    await act(async () => {
      select.value = vet.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    assert.match(
      node.querySelector(".pw-business-heading h1")?.textContent ?? "",
      /Chemist/,
    );
    Object.defineProperty(window, "confirm", {
      value: () => true,
      configurable: true,
    });
    await act(async () => {
      select.value = vet.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    assert.match(
      node.querySelector(".pw-business-heading h1")?.textContent ?? "",
      /Veterinary officer/,
    );
    assert.equal(
      node
        .querySelector(".pw-entry-fields label:nth-child(2) input")
        ?.getAttribute("value"),
      "",
    );
    assert.doesNotMatch(
      node.querySelector(".pw-manage-tabs")?.textContent ?? "",
      /Prescription inbox|Vehicles & approval/,
    );
  } finally {
    await unmount(root, node);
  }
});

test("unconnected prescription workflow sends no mutations and invents no inquiries", async () => {
  searchParams = new URLSearchParams({
    portfolio: "demo-2",
    workspaceTab: "prescriptions",
  });
  const sent: string[] = [];
  globalThis.fetch = async (url, options) => {
    sent.push(String(options?.method) + String(url));
    throw Error("No API for preview");
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Workbench, {
          user: previewUsers.business,
          data: previewData("BUSINESS"),
          preview: true,
        }),
      ),
    );
    await settle();
    assert.match(node.textContent ?? "", /Prescription inquiry inbox/);
    assert.match(node.textContent ?? "", /not connected yet/);
    assert.equal(sent.length, 0);
    assert.ok(button(node, "Export").disabled);
    assert.equal(
      node.querySelectorAll(".pw-pending-workflow tbody tr").length,
      0,
    );
  } finally {
    await unmount(root, node);
  }
});

test("branch and expanded team controls remain inspectable without unsupported writes", async () => {
  searchParams = new URLSearchParams({
    portfolio: "demo-2",
    workspaceTab: "branches",
  });
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error("No API in preview");
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Workbench, {
          user: previewUsers.business,
          data: previewData("BUSINESS"),
          preview: true,
        }),
      ),
    );
    const fields = node.querySelector<HTMLFieldSetElement>(
      ".pw-branch-designer fieldset",
    );
    assert.ok(fields?.disabled);
    assert.match(
      fields.textContent ?? "",
      /Parent organization[\s\S]*Branch name[\s\S]*County[\s\S]*Constituency[\s\S]*Ward[\s\S]*Branch permit reference/,
    );
    assert.equal(
      node.querySelector<HTMLButtonElement>(
        ".pw-manage-tabs button[aria-pressed=true]",
      ),
      null,
    );
    await act(async () => button(node, "Team & access").click());
    assert.match(node.textContent ?? "", /Custom roles & organization control/);
    assert.ok(node.querySelector<HTMLFieldSetElement>("fieldset")?.disabled);
    assert.equal(calls, 0);
  } finally {
    await unmount(root, node);
  }
});

test("oversight layouts keep Super Admin-only sections restricted and never invent audit events", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error("No connected oversight API");
  };
  const { root, node } = mount();
  try {
    for (const section of [
      "intelligence",
      "surveillance",
      "reports",
      "audit",
      "entities",
    ]) {
      await act(async () =>
        root.render(
          createElement(Reference, {
            user: previewUsers.admin,
            section,
            preview: true,
          }),
        ),
      );
      assert.ok(node.querySelector<HTMLFieldSetElement>("fieldset")?.disabled);
      assert.match(node.textContent ?? "", /Not connected yet/);
      assert.equal(node.querySelectorAll("tbody tr").length, 0);
    }
    for (const section of ["audit", "entities"]) {
      await act(async () =>
        root.render(
          createElement(Reference, {
            user: { ...previewUsers.admin, role: "ADMIN" },
            section,
            preview: true,
          }),
        ),
      );
      assert.equal(node.textContent, "");
    }
    for (const section of ["insurance", "ambulances", "clients"]) {
      await act(async () =>
        root.render(
          createElement(Reference, {
            user: previewUsers.customer,
            section,
            preview: true,
          }),
        ),
      );
      assert.equal(node.textContent, "");
      await act(async () =>
        root.render(
          createElement(Reference, {
            user: previewUsers.admin,
            section,
            preview: true,
          }),
        ),
      );
      assert.match(node.textContent ?? "", /WORKSPACE PREVIEW/);
      assert.equal(node.querySelectorAll("tbody tr").length, 0);
    }
    await act(async () =>
      root.render(
        createElement(Reference, {
          user: previewUsers.business,
          section: "reports",
          preview: true,
        }),
      ),
    );
    assert.equal(node.textContent, "");
    assert.equal(calls, 0);
  } finally {
    await unmount(root, node);
  }
});

test("customer prescription layout cannot upload or share files before its backend is connected", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error("No prescription API");
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Reference, {
          user: previewUsers.customer,
          section: "prescriptions",
          preview: true,
        }),
      ),
    );
    const form = node.querySelector<HTMLFieldSetElement>("fieldset");
    assert.ok(form?.disabled);
    assert.ok(form.querySelector('input[type="file"]'));
    assert.match(node.textContent ?? "", /Prescription inquiries/);
    assert.equal(node.querySelectorAll("tbody tr").length, 0);
    assert.equal(calls, 0);
  } finally {
    await unmount(root, node);
  }
});

test("service-only businesses receive service fields without product, stock or accepted-insurer prompts", async () => {
  searchParams = new URLSearchParams({
    portfolio: "cover",
    workspaceTab: "add",
  });
  const data = previewData("BUSINESS");
  data.portfolios = [
    {
      ...data.portfolios[0],
      id: "cover",
      category: "Insurance provider",
      services: [],
    },
  ];
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Workbench, {
          user: previewUsers.business,
          data,
          preview: true,
        }),
      ),
    );
    assert.match(
      node.querySelector(".pw-entry h2")?.textContent ?? "",
      /Add service/,
    );
    assert.doesNotMatch(
      node.querySelector(".pw-entry .pw-kind-tabs")?.textContent ?? "",
      /Pharmaceuticals|Non-pharms/,
    );
    assert.doesNotMatch(
      node.querySelector(".pw-tabs")?.textContent ?? "",
      /Inventory/,
    );
    await act(async () => button(node, "Profile & verification").click());
    assert.doesNotMatch(
      node.querySelector(".pw-content")?.textContent ?? "",
      /Accepted insurance/,
    );
  } finally {
    await unmount(root, node);
  }
});

test("connected catalogue editing preserves identity, stock threshold and medicine fields", async () => {
  const { ProviderEntryDesigner } =
    await import("../components/provider-entry-designer");
  const { root, node } = mount();
  const saved: unknown[] = [];
  let finishSave!: () => void;
  const savePending = new Promise<void>((resolve) => {
    finishSave = resolve;
  });
  try {
    await act(async () =>
      root.render(
        createElement(ProviderEntryDesigner, {
          category: "Pharmacy / chemist",
          business: "Synthetic pharmacy",
          onBack: () => {},
          onDirty: () => {},
          entry: {
            id: "medicine-1",
            name: "Synthetic medicine",
            section: "MEDICINE",
            kind: "product",
            description: "Exact supplier label details",
            strength: "10 mg",
            dosageForm: "Tablet",
            supplyCategory: "PRESCRIPTION",
            price: 100,
            maximumPrice: 150,
            priceType: "from",
            sku: "SKU-1",
            unit: "pack",
            lowStockThreshold: 7,
          },
          onSave: async (entry) => {
            saved.push(entry);
            await savePending;
          },
        }),
      ),
    );
    await act(async () =>
      node
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        ),
    );
    const save = [...node.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Save catalogue entry"),
    );
    assert.ok(save);
    await act(async () => save.click());
    assert.equal(saved.length, 1);
    assert.equal(
      node.querySelector<HTMLFieldSetElement>(".pw-entry-fieldset")?.disabled,
      true,
    );
    assert.ok(
      [
        ...node.querySelectorAll<HTMLButtonElement>(".pw-kind-tabs button"),
      ].every((b) => b.disabled),
    );
    assert.match(node.textContent ?? "", /Saving catalogue entry/);
    await act(async () => finishSave());
    assert.equal(
      node.querySelector<HTMLFieldSetElement>(".pw-entry-fieldset")?.disabled,
      false,
    );
    assert.deepEqual(saved[0], {
      id: "medicine-1",
      name: "Synthetic medicine",
      section: "MEDICINE",
      kind: "product",
      description: "Exact supplier label details",
      strength: "10 mg",
      dosageForm: "Tablet",
      supplyCategory: "PRESCRIPTION",
      price: 100,
      maximumPrice: 150,
      priceType: "from",
      sku: "SKU-1",
      unit: "pack",
      lowStockThreshold: 7,
      brand: "",
      serviceTime: "",
      serviceMinutes: null,
      requirements: "",
      specification: "",
    });
  } finally {
    await unmount(root, node);
  }
});

test("workspace reads hide previous business data and ignore late responses after switching", async () => {
  const { useWorkspaceResource } =
    await import("../lib/use-workspace-resource");
  function Panel({ path }: { path: string }) {
    const r = useWorkspaceResource<{ name: string }>(path);
    return createElement(
      "div",
      null,
      r.data?.name ?? (r.loading ? "Loading" : "Empty"),
    );
  }
  const pending = new Map<string, (value: Response) => void>();
  globalThis.fetch = (url) =>
    new Promise((resolve) => pending.set(String(url), resolve));
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Panel, { path: "portfolios/first" })),
    );
    await act(async () =>
      pending.get("/api/v1/portfolios/first")!(
        new Response(JSON.stringify({ name: "First private business" })),
      ),
    );
    assert.match(node.textContent ?? "", /First private business/);
    await act(async () =>
      root.render(createElement(Panel, { path: "portfolios/second" })),
    );
    assert.doesNotMatch(node.textContent ?? "", /First private business/);
    await act(async () =>
      root.render(createElement(Panel, { path: "portfolios/third" })),
    );
    await act(async () =>
      pending.get("/api/v1/portfolios/second")!(
        new Response(JSON.stringify({ name: "Late private data" })),
      ),
    );
    assert.doesNotMatch(node.textContent ?? "", /Late private data/);
    await act(async () =>
      pending.get("/api/v1/portfolios/third")!(
        new Response(JSON.stringify({ name: "Third business" })),
      ),
    );
    assert.match(node.textContent ?? "", /Third business/);
  } finally {
    await unmount(root, node);
  }
});

test("customer and provider navigation places Community, Other services and Medical records after services", async () => {
  const { Dashboard } = await import("../components/dashboard");
  searchParams = new URLSearchParams();
  for (const user of [previewUsers.customer, previewUsers.business]) {
    const { root, node } = mount();
    try {
      await act(async () =>
        root.render(
          createElement(Dashboard, { user, section: "records", preview: true }),
        ),
      );
      const items = [
        ...node.querySelectorAll('nav[aria-label="Main navigation"] a'),
      ].map((a) => ({
        label: a.getAttribute("aria-label"),
        href: a.getAttribute("href"),
      }));
      const serviceIndex = items.findIndex((i) =>
        i.href?.includes(
          `section=${user.role === "BUSINESS" ? "portfolios" : "overview"}`,
        ),
      );
      assert.ok(serviceIndex >= 0);
      assert.deepEqual(
        items.slice(serviceIndex + 1, serviceIndex + 4).map((i) => i.label),
        ["Community", "Other services", "Medical records"],
      );
    } finally {
      await unmount(root, node);
    }
  }
});

test("medical details and information source are submitted together without inferring clinical values", async () => {
  const { PrivateRecordPanel } =
    await import("../components/private-record-panel");
  const { root, node } = mount();
  const posts: Record<string, unknown>[] = [];
  globalThis.fetch = async (url, options) => {
    if (options?.method === "POST") {
      posts.push(JSON.parse(String(options.body)));
      return new Response(JSON.stringify({ message: "Synthetic entry saved" }));
    }
    const path = String(url);
    return new Response(
      JSON.stringify(
        path.includes("care-dependents")
          ? { dependents: [] }
          : path.includes("health-record-grants")
            ? { grants: [], nextOffset: null }
            : { records: [], nextOffset: null },
      ),
    );
  };
  try {
    await act(async () =>
      root.render(
        createElement(PrivateRecordPanel, {
          section: "medical",
          userId: "synthetic-owner",
          onDirty: () => {},
        }),
      ),
    );
    await settle();
    const form = node.querySelector<HTMLFormElement>("form.pw-record-form")!;
    for (const [name, value] of [
      ["title", "Synthetic allergy note"],
      ["recordedOn", "2026-11-10"],
      ["detail:allergySubstance", "Synthetic substance"],
      ["detail:allergyReaction", "Owner reported observation"],
    ])
      form.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        `[name="${name}"]`,
      )!.value = value;
    form.querySelector<HTMLSelectElement>('[name="source"]')!.value =
      "TRANSCRIBED_DOCUMENT";
    form.querySelector<HTMLInputElement>('[name="consent"]')!.checked = true;
    await act(async () =>
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      ),
    );
    await settle();
    assert.equal(posts.length, 1);
    const payload = posts[0].payload as Record<string, unknown>;
    assert.equal(payload.source, "TRANSCRIBED_DOCUMENT");
    assert.deepEqual(payload.details, {
      allergySubstance: "Synthetic substance",
      allergyReaction: "Owner reported observation",
    });
    assert.match(node.textContent ?? "", /Synthetic entry saved/);
  } finally {
    await unmount(root, node);
  }
});

test("inventory retries retain the movement key and refresh failure blocks further writes", async () => {
  const { InventoryWorkspace } =
    await import("../components/inventory-workspace");
  const { root, node } = mount();
  const posts: Record<string, unknown>[] = [];
  let failPost = true,
    failRefresh = false;
  const stock = {
    revision: 1,
    offerings: [
      {
        id: "synthetic-product",
        name: "Synthetic feed",
        kind: "product",
        unit: "bag",
      },
    ],
    lots: [],
    history: [],
    nextOffset: null,
    asOfDate: "2026-11-10",
    unbatchedUnits: 0,
    summary: { units: 0, saleable_units: 0, expired_lots: 0, cost: "0.00" },
  };
  globalThis.fetch = async (url, options) => {
    const path = String(url);
    if (options?.method === "POST") {
      posts.push(JSON.parse(String(options.body)));
      if (failPost)
        return new Response(
          JSON.stringify({ error: "Synthetic lost response" }),
          { status: 503 },
        );
      failRefresh = true;
      return new Response(
        JSON.stringify({ message: "Stock movement recorded." }),
        { status: 201 },
      );
    }
    if (path.endsWith("/team"))
      return new Response(
        JSON.stringify({
          locations: [
            {
              id: "synthetic-location",
              name: "Synthetic agrovet",
              category: "Agrovet",
              scopes: null,
            },
          ],
        }),
      );
    if (path.includes("/movements"))
      return new Response(JSON.stringify({ movements: [], nextOffset: null }));
    if (failRefresh)
      return new Response(
        JSON.stringify({ error: "Synthetic refresh unavailable" }),
        { status: 503 },
      );
    return new Response(JSON.stringify(stock));
  };
  try {
    await act(async () => root.render(createElement(InventoryWorkspace, {})));
    await settle();
    await settle();
    const form = node.querySelector<HTMLFormElement>(
      "form.workspace-module-form",
    )!;
    assert.ok(form);
    const product = [
      ...form.querySelectorAll<HTMLSelectElement>("select"),
    ].find((s) => [...s.options].some((o) => o.value === "synthetic-product"))!;
    await act(async () => {
      product.value = "synthetic-product";
      product.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();
    for (const [name, value] of [
      ["quantity", "2"],
      ["batch", "SYNTHETIC-LOT"],
      ["cost", "10.00"],
      ["reason", "Synthetic supplier receipt"],
    ])
      form.querySelector<HTMLInputElement | HTMLTextAreaElement>(
        `[name="${name}"]`,
      )!.value = value;
    await act(async () =>
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      ),
    );
    await settle();
    assert.match(node.textContent ?? "", /Synthetic lost response/);
    failPost = false;
    await act(async () =>
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      ),
    );
    await settle();
    assert.equal(posts.length, 2);
    assert.equal(posts[0].requestKey, posts[1].requestKey);
    assert.equal(node.querySelector("form.workspace-module-form"), null);
    assert.match(node.textContent ?? "", /Synthetic refresh unavailable/);
    failRefresh = false;
    await act(async () => button(node, "Refresh inventory").click());
    await settle();
    assert.ok(node.querySelector("form.workspace-module-form"));
  } finally {
    await unmount(root, node);
  }
});

test("Other services links to the selected service and private Report center", async () => {
  const { OtherServices } = await import("../components/other-services");
  const { root, node } = mount();
  try {
    await act(async () => root.render(createElement(OtherServices)));
    const herbal = [...node.querySelectorAll<HTMLAnchorElement>("a")].find(
      (a) => a.textContent?.includes("Traditional / herbal medicine"),
    );
    assert.ok(herbal);
    assert.equal(
      new URL(herbal.href).searchParams.get("category"),
      "Traditional / herbal medicine",
    );
    assert.ok(node.querySelector('a[href="/dashboard/concerns"]'));
    assert.match(node.textContent ?? "", /Veterinary clinic/);
    assert.doesNotMatch(node.textContent ?? "", /Vet\/Veterinary/);
  } finally {
    await unmount(root, node);
  }
});

test("Report center submits livestock context and retains the key on an unchanged failed retry", async () => {
  const { ConcernComposer } = await import("../components/concern-preferences");
  const { root, node } = mount();
  const posts: Record<string, unknown>[] = [];
  globalThis.fetch = async (url, options) => {
    if (options?.method === "POST") {
      posts.push(JSON.parse(String(options.body)));
      return new Response(
        JSON.stringify(
          posts.length === 1
            ? { error: "Synthetic interrupted submission" }
            : { message: "Synthetic report submitted" },
        ),
        { status: posts.length === 1 ? 503 : 201 },
      );
    }
    return new Response(
      JSON.stringify(
        String(url).includes("geography")
          ? {
              counties: [{ code: "047", name: "Nairobi" }],
              constituencies: [],
              wards: [],
            }
          : { reports: [], nextOffset: null },
      ),
    );
  };
  try {
    await act(async () => root.render(createElement(ConcernComposer)));
    await settle();
    const county = node.querySelector<HTMLSelectElement>(
      ".kenya-location-fields select",
    )!;
    await act(async () => {
      county.value = "047";
      county.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const form = node.querySelector<HTMLFormElement>("form.pw-record-form")!;
    form.querySelector<HTMLInputElement>('[name="subject"]')!.value =
      "Synthetic poultry";
    form.querySelector<HTMLInputElement>('[name="count"]')!.value = "4";
    form.querySelector<HTMLInputElement>('[name="date"]')!.value = "2026-12-01";
    form.querySelector<HTMLTextAreaElement>('[name="observation"]')!.value =
      "Synthetic observation for a private administrator review.";
    form.querySelector<HTMLInputElement>('[name="consent"]')!.checked = true;
    for (let attempt = 0; attempt < 2; attempt++) {
      await act(async () =>
        form.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        ),
      );
      await settle();
    }
    assert.equal(posts.length, 2);
    assert.equal(posts[0].requestKey, posts[1].requestKey);
    assert.equal(posts[1].category, "LIVESTOCK");
    assert.equal(posts[1].countyCode, "047");
    assert.equal(posts[1].affectedCount, 4);
    assert.equal(posts[1].subject, "Synthetic poultry");
    assert.match(node.textContent ?? "", /Synthetic report submitted/);
  } finally {
    await unmount(root, node);
  }
});
