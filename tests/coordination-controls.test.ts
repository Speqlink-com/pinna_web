import { after, before, test, mock } from "node:test";
import assert from "node:assert/strict";
import { act, createElement } from "react";
import type { Root } from "react-dom/client";
import { Window } from "happy-dom";
import { previewUsers } from "../lib/preview";
import type { CoordinationData, ReferralDetail } from "../lib/coordination";
let searchParams = new URLSearchParams();
const browser = new Window({
  url: "http://localhost:3007/dashboard/community",
});
const originals = new Map<string, PropertyDescriptor | undefined>(),
  originalFetch = globalThis.fetch;
let createRoot: typeof import("react-dom/client").createRoot;
let Coordination: typeof import("../components/coordination-workspace").CoordinationWorkspace;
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
    namedExports: { useSearchParams: () => searchParams },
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
  ({ CoordinationWorkspace: Coordination } =
    await import("../components/coordination-workspace"));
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

const area = {
  id: "source-location",
  name: "Synthetic source clinic",
  category: "Hospital / clinic",
  county: "Nairobi",
  owner_id: previewUsers.business.id,
  eligible: true,
};
const data: CoordinationData = {
  locations: [area],
  locationId: area.id,
  links: [],
  referrals: [],
  nextOffset: null,
  nextLinkOffset: null,
  pendingInvitations: 0,
};
const referral: ReferralDetail = {
  referral: {
    id: "referral-1",
    source_id: area.id,
    destination_id: "target-location",
    source_name: area.name,
    destination_name: "Synthetic receiving clinic",
    source_case_id: "source-case",
    target_case_id: null,
    customer_id: previewUsers.customer.id,
    customer_name: "Synthetic customer",
    offering_name: "Consultation",
    offering_price: 1000,
    offering_price_type: "fixed",
    status: "AWAITING_CONSENT",
    target_state: null,
    revision: 1,
    note: "Please arrange this service.",
    created_at: "2026-12-05T09:00:00Z",
    expires_at: "2026-12-08T09:00:00Z",
    can_cancel: true,
    can_open_source: true,
    can_open_target: false,
  },
  history: [],
};

test("customer must explicitly confirm before a destination request is sent", async () => {
  searchParams = new URLSearchParams({ referral: "referral-1" });
  const sent: Record<string, unknown>[] = [];
  const workspaceQueries: string[] = [];
  globalThis.fetch = async (url, options) => {
    if (String(url).includes("coordination?"))
      workspaceQueries.push(String(url));
    if (options?.method === "POST") {
      sent.push(JSON.parse(String(options.body)));
      return Response.json({
        ...referral,
        referral: {
          ...referral.referral,
          status: "SENT",
          target_case_id: "target-case",
          target_state: "REQUESTED",
          can_open_target: true,
          can_cancel: false,
          revision: 2,
        },
      });
    }
    return Response.json(
      String(url).includes("referrals/referral-1")
        ? referral
        : {
            ...data,
            locations: [],
            locationId: "",
            referrals: [referral.referral],
          },
    );
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Coordination, { user: previewUsers.customer })),
    );
    await settle();
    assert.ok(workspaceQueries.length > 0);
    for (const url of workspaceQueries)
      assert.equal(
        new URL(url, "http://localhost").searchParams.has("locationId"),
        false,
        "Initial loads must omit an empty UUID location parameter",
      );
    const confirm = button(node, "Confirm and send");
    assert.equal(confirm.disabled, true);
    assert.match(node.textContent ?? "", /KES 1,000/);
    assert.equal(sent.length, 0);
    await act(async () =>
      node.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click(),
    );
    assert.equal(button(node, "Confirm and send").disabled, false);
    await act(async () => button(node, "Confirm and send").click());
    await settle();
    assert.deepEqual(sent, [{ action: "consent", revision: 1, consent: true }]);
    assert.match(node.textContent ?? "", /Confirmed. Your new service request/);
    assert.ok(
      node.querySelector('a[href="/dashboard/requests?request=target-case"]'),
    );
  } finally {
    await unmount(root, node);
  }
});

test("network invitation decisions are absent for delegated staff", async () => {
  searchParams = new URLSearchParams({ location: area.id });
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return Response.json({
      ...data,
      locations: [{ ...area, owner_id: "another-owner" }],
      links: [
        {
          id: "connection-1",
          source_id: area.id,
          destination_id: "target-location",
          source_name: area.name,
          destination_name: "Synthetic receiving clinic",
          status: "ACCEPTED",
          revision: 2,
          message: "",
          expires_at: "2026-12-12T09:00:00Z",
          updated_at: "2026-12-05T09:00:00Z",
        },
      ],
    });
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Coordination, { user: previewUsers.business })),
    );
    await settle();
    assert.ok(calls[0].includes("locationId=source-location"));
    assert.match(node.textContent ?? "", /Synthetic receiving clinic/);
    assert.equal(
      [...node.querySelectorAll("button")].some((b) =>
        b.textContent?.includes("Remove connection"),
      ),
      false,
    );
    await act(async () => button(node, "Find providers").click());
    assert.equal(button(node, "Search").disabled, true);
  } finally {
    await unmount(root, node);
  }
});

test("a lost referral response retains the draft and request key for retry", async () => {
  searchParams = new URLSearchParams({
    sourceRequest: "source-case",
    location: area.id,
  });
  const sent: Record<string, unknown>[] = [];
  globalThis.fetch = async (url, options) => {
    if (options?.method === "POST") {
      sent.push(JSON.parse(String(options.body)));
      if (sent.length === 1) throw Error("Synthetic lost response");
      return Response.json({ id: "referral-1" });
    }
    if (String(url).includes("referral-options"))
      return Response.json({
        sources: [
          {
            id: "source-case",
            ticket: 1,
            offering_name: "Original service",
            customer_name: "Synthetic customer",
          },
        ],
        targets: [
          {
            id: "target-location",
            name: "Synthetic receiving clinic",
            services: [
              {
                id: "offering-1",
                name: "Consultation",
                price: 1000,
                priceType: "fixed",
              },
            ],
          },
        ],
      });
    if (String(url).includes("referrals/referral-1"))
      return Response.json(referral);
    return Response.json(data);
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Coordination, { user: previewUsers.business })),
    );
    await settle();
    const selects = node.querySelectorAll<HTMLSelectElement>("fieldset select");
    await act(async () => {
      selects[1].value = "target-location";
      selects[1].dispatchEvent(new Event("change", { bubbles: true }));
    });
    await act(async () => {
      selects[2].value = "offering-1";
      selects[2].dispatchEvent(new Event("change", { bubbles: true }));
    });
    const note = node.querySelector<HTMLTextAreaElement>("fieldset textarea")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        browser.HTMLTextAreaElement.prototype,
        "value",
      )!.set!.call(note, "Please arrange this service.");
      note.dispatchEvent(new Event("input", { bubbles: true }));
    });
    for (let i = 0; i < 2; i++) {
      await act(async () =>
        node
          .querySelector("fieldset")!
          .closest("form")!
          .dispatchEvent(
            new Event("submit", { bubbles: true, cancelable: true }),
          ),
      );
      await settle();
      if (!i) {
        assert.match(node.textContent ?? "", /No response received/);
        assert.equal(note.value, "Please arrange this service.");
      }
    }
    assert.equal(sent.length, 2);
    assert.equal(sent[0].requestKey, sent[1].requestKey);
    assert.equal(sent[0].sourceCaseId, "source-case");
    assert.match(node.textContent ?? "", /Referral saved/);
  } finally {
    await unmount(root, node);
  }
});
