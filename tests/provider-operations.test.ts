import { after, before, test, mock } from "node:test";
import assert from "node:assert/strict";
import { act, createElement } from "react";
import { Window } from "happy-dom";
import type { Root } from "react-dom/client";
const browser = new Window({
  url: "http://localhost:3001/dashboard/portfolios",
});
const originalFetch = globalThis.fetch;
const originals = new Map<string, PropertyDescriptor | undefined>();
let createRoot: typeof import("react-dom/client").createRoot;
let Operations: typeof import("../components/location-operations").LocationOperations;
let ClientWorkspace: typeof import("../components/client-workspace").ClientWorkspace;
const id = "00000000-0000-4000-8000-000000000001",
  offering = "00000000-0000-4000-8000-000000000002";
const hours = Array.from({ length: 7 }, (_, day) => ({
  day,
  closed: false,
  allDay: false,
  opens: "09:00",
  closes: "17:00",
  overnight: false,
}));
const initial = {
  revision: 1,
  confirmedAt: null,
  freshnessHours: 24,
  acceptingCustomers: true,
  openingHours: hours,
  services: [
    {
      id: offering,
      name: "Synthetic offering",
      sku: "SKU-1",
      unit: "item",
      lowStockThreshold: 3,
      available: true,
      trackInventory: true,
      quantity: 5,
    },
  ],
  movements: [],
};
const user = {
  id: "synthetic-owner",
  name: "Synthetic Owner",
  email: "owner@example.test",
  role: "BUSINESS" as const,
  mustChangePassword: false,
  mfaRequired: false,
  mfaEnrolled: true,
};
before(async () => {
  for (const [key, value] of Object.entries({
    window: browser,
    self: browser,
    document: browser.document,
    navigator: browser.navigator,
    Element: browser.Element,
    HTMLAnchorElement: browser.HTMLAnchorElement,
    HTMLElement: browser.HTMLElement,
    HTMLInputElement: browser.HTMLInputElement,
    HTMLFormElement: browser.HTMLFormElement,
    Node: browser.Node,
    Event: browser.Event,
    MouseEvent: browser.MouseEvent,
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
  const router = { replace: () => {} };
  mock.module("next/navigation.js", {
    namedExports: {
      useRouter: () => router,
      useSearchParams: () => new URLSearchParams(`portfolio=${id}`),
    },
  });
  mock.module("../components/location-map.tsx", {
    namedExports: { LocationMap: () => createElement("div") },
  });
  mock.module("../components/premium-icon.tsx", {
    namedExports: { PremiumIcon: () => createElement("span") },
  });
  ({ createRoot } = await import("react-dom/client"));
  ({ LocationOperations: Operations } =
    await import("../components/location-operations"));
  ({ ClientWorkspace } = await import("../components/client-workspace"));
});
after(async () => {
  globalThis.fetch = originalFetch;
  mock.restoreAll();
  await browser.happyDOM.close();
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});
function mount() {
  const node = document.createElement("div");
  document.body.append(node);
  return { node, root: createRoot(node) };
}
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 15));
  });
}
function button(text: string) {
  const b = [...browser.document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text),
  );
  assert.ok(b, `Missing button: ${text}`);
  return b;
}
async function cleanup(root: Root, node: Element) {
  await act(async () => root.unmount());
  node.remove();
}
test("operating edits survive section switches and protect leaving the location", async () => {
  const portfolio = {
    id,
    owner_id: user.id,
    name: "Synthetic clinic",
    category: "Hospital / clinic",
    county: "Nairobi",
    address: "Synthetic road",
    phone: "+254700000000",
    registration_number: "LOCAL",
    description: "Synthetic provider control fixture.",
    licensing_authority: "Synthetic",
    license_number: "LOCAL",
    insurance: [],
    insurance_provider_ids: [],
    insurance_plan_ids: [],
    services: [
      {
        id: offering,
        name: "Synthetic offering",
        price: 100,
        priceType: "fixed",
        kind: "service",
        sku: "SKU-1",
        unit: "item",
        lowStockThreshold: 3,
      },
    ],
    latitude: null,
    longitude: null,
    category_details: {},
    opening_hours: hours,
    revision: 1,
    updated_at: new Date().toISOString(),
    verification_expires_on: null,
    review_note: null,
    archived_at: null,
    status: "DRAFT",
    created_at: new Date().toISOString(),
  };
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path.endsWith("/operations")) return Response.json(initial);
    if (path.includes("portfolios/options"))
      return Response.json({
        categories: { "Hospital / clinic": [] },
        documentKinds: [],
        maxDocumentBytes: 3000000,
        currency: "KES",
      });
    if (path.includes("client/profile"))
      return Response.json({ profile: null });
    if (path.includes("insurance/catalogue"))
      return Response.json({ providers: [], plans: [] });
    if (path.endsWith("portfolios/" + id)) {
      return Response.json({
        portfolio,
        businessProfile: null,
        documents: [],
        requirements: [],
        submissions: [],
        history: [],
        submissionSnapshot: null,
      });
    }
    if (path.includes("/portfolios?"))
      return Response.json({
        portfolios: [portfolio],
        counts: { DRAFT: 1 },
        nextOffset: null,
      });
    throw Error("Unexpected " + path);
  };
  let confirmations = 0;
  Object.defineProperty(browser, "confirm", {
    configurable: true,
    writable: true,
    value: () => {
      confirmations++;
      return false;
    },
  });
  const { node, root } = mount();
  try {
    await act(async () =>
      root.render(createElement(ClientWorkspace, { user })),
    );
    await settle();
    await act(async () => button("Availability & stock").click());
    const input = [
      ...node.querySelectorAll<HTMLInputElement>("input[type=checkbox]"),
    ].find((el) => el.parentElement?.textContent?.includes("Accept customer"));
    assert.ok(input);
    assert.equal(input.checked, true);
    await act(async () => input.click());
    assert.equal(input.checked, false);
    await act(async () => button("Portfolio details").click());
    await act(async () => button("Availability & stock").click());
    assert.equal(
      input.checked,
      false,
      "Switching sections must retain operating drafts",
    );
    await act(async () => button("All portfolios").click());
    assert.equal(confirmations, 1);
    assert.ok(node.textContent?.includes("Synthetic clinic"));
    assert.equal(input.checked, false);
  } finally {
    await cleanup(root, node);
  }
});
test("saving availability retains stable identities and clears the dirty state", async () => {
  let saved: Record<string, unknown> | null = null;
  const dirty: boolean[] = [];
  globalThis.fetch = async (_input, options) => {
    if (options?.method === "POST") {
      saved = JSON.parse(String(options.body));
      return Response.json({
        ...initial,
        ...saved,
        revision: 2,
        confirmedAt: new Date().toISOString(),
        message: "Saved",
      });
    }
    return Response.json(initial);
  };
  const { node, root } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Operations, {
          id,
          onSaved: async () => {},
          onDirtyChange: (value: boolean) => {
            dirty.push(value);
          },
        }),
      ),
    );
    await settle();
    const toggle = [
      ...node.querySelectorAll<HTMLInputElement>("input[type=checkbox]"),
    ].find((el) => el.parentElement?.textContent?.includes("Accept customer"));
    assert.ok(toggle);
    await act(async () => toggle.click());
    const reason = node.querySelector("textarea");
    assert.ok(reason);
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        browser.HTMLTextAreaElement.prototype,
        "value",
      )!.set!.call(reason, "Temporary closure for maintenance");
      reason.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => button("Save & confirm").click());
    await settle();
    assert.ok(saved);
    const payload = saved as {
      services: { id: string }[];
      acceptingCustomers: boolean;
    };
    assert.equal(payload.services[0].id, offering);
    assert.equal(payload.acceptingCustomers, false);
    assert.equal(dirty.at(-1), false);
    assert.ok(node.textContent?.includes("Ready to confirm availability"));
  } finally {
    await cleanup(root, node);
  }
});

test("a saved catalogue rename refreshes operating labels without detaching the balance", async () => {
  let current = structuredClone(initial);
  globalThis.fetch = async () => Response.json(current);
  const { node, root } = mount();
  const props = { id, onSaved: async () => {} };
  try {
    await act(async () =>
      root.render(
        createElement(Operations, { ...props, catalogueVersion: "original" }),
      ),
    );
    await settle();
    assert.ok(node.textContent?.includes("Synthetic offering"));
    current = {
      ...current,
      revision: 2,
      services: [{ ...current.services[0], name: "Renamed offering" }],
    };
    await act(async () =>
      root.render(
        createElement(Operations, { ...props, catalogueVersion: "renamed" }),
      ),
    );
    await settle();
    assert.ok(node.textContent?.includes("Renamed offering"));
    assert.equal(
      node.querySelector<HTMLInputElement>(
        'input[aria-label="Renamed offering stock on hand"]',
      )?.value,
      "5",
    );
  } finally {
    await cleanup(root, node);
  }
});

for (const outcome of [
  "success",
  "rejected",
  "refresh-failed",
  "network-error",
])
  test(`registration approval shows visible progress and ${outcome} feedback`, async () => {
    const portfolio = {
      id,
      owner_id: "business-owner",
      name: "Simple registration",
      category: "Hospital / clinic",
      county: "Nairobi",
      address: "Synthetic road",
      phone: "+254700000000",
      registration_number: "LOCAL",
      description: "",
      licensing_authority: "Synthetic",
      license_number: "LIC",
      insurance: [],
      services: [],
      latitude: -1.3,
      longitude: 36.8,
      category_details: {},
      opening_hours: [],
      revision: 2,
      updated_at: new Date().toISOString(),
      verification_expires_on: null,
      review_note: null,
      archived_at: null,
      status: "SUBMITTED",
      created_at: new Date().toISOString(),
    };
    const docs = ["registration", "licence"].map((kind, i) => ({
      id: `document-${i}`,
      kind,
      filename: kind + ".pdf",
      media_type: "application/pdf",
      byte_size: 80,
      document_number: kind === "licence" ? "LIC" : "LOCAL",
      issuing_authority: "Synthetic",
      expires_on: kind === "licence" ? "2027-12-31" : null,
      created_at: new Date().toISOString(),
    }));
    let approval: Record<string, unknown> | null = null;
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let committed = false;
    globalThis.fetch = async (input, options) => {
      const path = String(input);
      if (path.endsWith("/review/approve")) {
        calls++;
        approval = JSON.parse(String(options?.body));
        await gate;
        if (outcome === "rejected")
          return Response.json(
            { error: "The registration changed. Reload the current version." },
            { status: 409 },
          );
        if (outcome === "network-error") throw new TypeError("Network lost");
        portfolio.status = "APPROVED";
        committed = true;
        return Response.json({ message: "Approved", revision: 3 });
      }
      if (path.includes("portfolios/options"))
        return Response.json({
          categories: { "Hospital / clinic": [] },
          documentKinds: [],
          maxDocumentBytes: 3000000,
          currency: "KES",
        });
      if (path.endsWith("portfolios/" + id)) {
        if (committed && outcome === "refresh-failed")
          throw new TypeError("Read failed");
        return Response.json({
          portfolio,
          businessProfile: null,
          documents: docs,
          requirements: [],
          submissions: [],
          history: [],
          submissionSnapshot: null,
        });
      }
      if (path.includes("/portfolios?"))
        return Response.json({
          portfolios: [portfolio],
          counts: { SUBMITTED: 1 },
          nextOffset: null,
        });
      throw Error("Unexpected " + path);
    };
    const { root, node } = mount();
    try {
      await act(async () =>
        root.render(
          createElement(ClientWorkspace, { user: { ...user, role: "ADMIN" } }),
        ),
      );
      await settle();
      assert.ok(
        node.textContent?.includes("Evidence stays private"),
        "Reviewer must land on documents",
      );
      const approve = button("Approve registration");
      assert.equal(approve.disabled, true);
      const check = node.querySelector<HTMLInputElement>(
        ".registration-attestation input",
      );
      assert.ok(check);
      await act(async () => check.click());
      assert.equal(approve.disabled, false);
      await act(async () => {
        approve.click();
        approve.click();
      });
      assert.equal(calls, 1, "Duplicate clicks must not repeat the decision");
      assert.equal(approve.disabled, true);
      assert.match(approve.textContent ?? "", /Approving/);
      assert.match(
        node.querySelector(".action-feedback")?.textContent ?? "",
        /Approving registration/,
      );
      await act(async () => release());
      await settle();
      if (outcome === "rejected") {
        assert.match(
          node.querySelector("[role=alert]")?.textContent ?? "",
          /registration changed/,
        );
        assert.equal(approve.disabled, false);
        assert.equal(
          check.checked,
          true,
          "A failed request retains the review attestation",
        );
      } else if (outcome === "network-error") {
        assert.match(
          node.querySelector("[role=alert]")?.textContent ?? "",
          /No response received/,
        );
        assert.equal(
          calls,
          1,
          "An uncertain mutation must never be retried automatically",
        );
      } else if (outcome === "refresh-failed") {
        assert.match(
          node.querySelector("[role=alert]")?.textContent ?? "",
          /approved successfully/,
        );
        assert.ok(!node.textContent?.includes("Approve registration"));
      } else {
        assert.match(
          node.querySelector(".action-feedback")?.textContent ?? "",
          /Registration approved/,
        );
      }
      assert.ok(approval);
      assert.deepEqual(
        (approval as Record<string, unknown>).reviewedDocumentIds,
        docs.map((d) => d.id),
      );
      assert.equal((approval as Record<string, unknown>).checked, true);
      assert.match(
        String((approval as Record<string, unknown>).note),
        /registration/,
      );
    } finally {
      await cleanup(root, node);
    }
  });

test("a catalogue rejection opens the exact product page and preserves the unsaved draft", async () => {
  const portfolio = {
    id,
    owner_id: user.id,
    name: "Synthetic Agrovet",
    category: "Agrovet",
    county: "Nairobi",
    address: "Synthetic road",
    phone: "+254700000000",
    registration_number: "LOCAL",
    description: "",
    licensing_authority: "",
    license_number: "",
    insurance: [],
    services: Array.from({ length: 100 }, (_, i) => ({
      name: `Synthetic product ${i + 1}`,
      price: i === 25 ? -1 : 650,
      priceType: "fixed",
      kind: "product",
      sku: `AG-${i}`,
    })),
    latitude: -1.3,
    longitude: 36.8,
    category_details: {},
    opening_hours: [],
    revision: 1,
    updated_at: new Date().toISOString(),
    verification_expires_on: null,
    review_note: null,
    archived_at: null,
    status: "DRAFT",
    created_at: new Date().toISOString(),
  };
  let posts = 0;
  globalThis.fetch = async (input, options) => {
    const path = String(input);
    if (options?.method === "POST") {
      posts++;
      const body = JSON.parse(String(options.body));
      assert.equal(body.services.length, 100);
      assert.equal(body.name, "Synthetic Agrovet");
      return Response.json(
        {
          error: "Offering 26 · Price: Enter 0 or more.",
          code: "VALIDATION_ERROR",
          issues: [
            {
              field: "services.25.price",
              label: "Offering 26 · Price",
              message: "Enter 0 or more.",
            },
          ],
        },
        { status: 400 },
      );
    }
    if (path.includes("portfolios/options"))
      return Response.json({
        categories: { Agrovet: [] },
        documentKinds: [],
        maxDocumentBytes: 3000000,
        currency: "KES",
      });
    if (path.includes("client/profile"))
      return Response.json({ profile: null });
    if (path.includes("insurance/catalogue"))
      return Response.json({ providers: [], plans: [] });
    if (path.endsWith("portfolios/" + id))
      return Response.json({
        portfolio,
        businessProfile: null,
        documents: [],
        requirements: [],
        submissions: [],
        history: [],
        submissionSnapshot: null,
      });
    if (path.includes("/portfolios?"))
      return Response.json({
        portfolios: [portfolio],
        counts: { DRAFT: 1 },
        nextOffset: null,
      });
    throw Error("Unexpected " + path);
  };
  const { node, root } = mount();
  try {
    await act(async () =>
      root.render(createElement(ClientWorkspace, { user })),
    );
    await settle();
    await act(async () =>
      node
        .querySelector("form.client-editor-panel")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        ),
    );
    await settle();
    assert.equal(posts, 1);
    assert.match(
      node.querySelector("[role=alert]")!.textContent!,
      /Offering 26.*Enter 0 or more/,
    );
    assert.ok(node.querySelector('[aria-label="Registration corrections"]'));
    assert.match(node.querySelector(".ops-pagination")!.textContent!, /Page 3/);
    assert.equal(
      node.querySelector<HTMLInputElement>(".client-service-row input")!.value,
      "Synthetic product 25",
    );
    assert.equal(node.querySelectorAll(".client-service-row").length, 12);
    assert.ok(
      [
        ...node.querySelectorAll<HTMLInputElement>(".client-service-row input"),
      ].some((e) => e.value === "Synthetic product 26"),
    );
    await act(async () => button("Portfolio details").click());
    assert.equal(
      node.querySelector<HTMLInputElement>(".client-fields input")!.value,
      "Synthetic Agrovet",
    );
  } finally {
    await cleanup(root, node);
  }
});
