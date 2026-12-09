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
    assert.doesNotMatch(node.textContent ?? "", /View all/);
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

test("all five personal record sections have reachable layouts without enabling unconnected storage", async () => {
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
    assert.equal(tabs.length, 5);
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
