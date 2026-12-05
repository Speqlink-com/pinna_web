import { after, before, test, mock } from "node:test";
import assert from "node:assert/strict";
import { act, createElement } from "react";
import type { Root } from "react-dom/client";
import { Window } from "happy-dom";
import { previewUsers } from "../lib/preview";
import {
  resourceLocalTime,
  resourceUtcTime,
  type Resource,
} from "../lib/community-resources";
let searchParams = new URLSearchParams();
const browser = new Window({
  url: "http://localhost:3007/dashboard/community",
});
const originals = new Map<string, PropertyDescriptor | undefined>(),
  originalFetch = globalThis.fetch;
let createRoot: typeof import("react-dom/client").createRoot;
let Resources: typeof import("../components/community-resources").CommunityResources;
let Community: typeof import("../components/community-workspace").CommunityWorkspace;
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
  ({ CommunityResources: Resources } =
    await import("../components/community-resources"));
  ({ CommunityWorkspace: Community } =
    await import("../components/community-workspace"));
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

const resource: Resource = {
  id: "event-1",
  owner_id: "owner-1",
  owner_name: "Synthetic organizer",
  kind: "EVENT",
  title: "Synthetic soil health learning",
  body: "Synthetic educational event, without any private medical information.",
  area: "AGRICULTURE",
  county: "Nairobi City",
  status: "PUBLISHED",
  revision: 2,
  details: {
    type: "EVENT",
    startsAt: "2027-01-05T06:00:00Z",
    endsAt: "2027-01-05T08:00:00Z",
    capacity: 1,
    venue: "Synthetic public community hall",
    informationUrl: "https://example.com/info",
  },
  starts_at: "2027-01-05T06:00:00Z",
  expires_at: "2027-01-05T08:00:00Z",
  capacity: 1,
  accepted: 0,
  registrationOpen: true,
  saved: false,
  request: null,
  review_note: "",
};
function response(url: string, item = resource) {
  if (url.includes("/geography"))
    return Response.json({
      counties: [{ code: "047", name: "Nairobi City" }],
      constituencies: [],
      wards: [],
    });
  if (url.includes("/requests"))
    return Response.json({ requests: [], nextOffset: null });
  if (url.includes("/resources/event-1"))
    return Response.json({ resource: item, reports: [], history: [] });
  if (url.includes("community/config")) return Response.json({ topics: [] });
  return Response.json({ resources: [item], nextOffset: null });
}

test("resource tabs avoid public discussion composer and public-feed requests", async () => {
  searchParams = new URLSearchParams({
    resource: "event-1",
    resourceKind: "DONATION",
  });
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return response(String(url));
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Community, { user: previewUsers.customer })),
    );
    await settle();
    await settle();
    assert.equal(
      button(node, "Give & exchange").getAttribute("aria-pressed"),
      "true",
    );
    assert.doesNotMatch(
      node.querySelector(".community-heading")?.textContent ?? "",
      /Start a conversation/,
    );
    assert.ok(calls.every((url) => !url.includes("community/posts?")));
    assert.match(node.textContent ?? "", /Synthetic soil health learning/);
    await act(async () =>
      node
        .querySelector<HTMLButtonElement>('button[aria-label="Close details"]')!
        .click(),
    );
    await act(async () => button(node, "Learn & events").click());
    await settle();
    await settle();
    assert.equal(node.querySelector(".resource-detail-dialog[open]"), null);
  } finally {
    await unmount(root, node);
  }
});

test("event request needs explicit consent and preserves note and key after a lost response", async () => {
  searchParams = new URLSearchParams({ resource: "event-1" });
  const sent: Record<string, unknown>[] = [];
  globalThis.fetch = async (url, options) => {
    if (options?.method === "POST") {
      sent.push(JSON.parse(String(options.body)));
      if (sent.length === 1) throw Error("Synthetic lost response");
      return Response.json({ id: "request-1" });
    }
    return response(String(url));
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Resources, {
          user: previewUsers.customer,
          kind: "EVENT",
        }),
      ),
    );
    await settle();
    const form = node.querySelector<HTMLFormElement>(".resource-request-form")!;
    const send = button(form, "Request a place");
    assert.ok(send.disabled);
    const note = form.querySelector("textarea")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        browser.HTMLTextAreaElement.prototype,
        "value",
      )!.set!.call(note, "Synthetic private coordination note");
      note.dispatchEvent(new Event("input", { bubbles: true }));
      form.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    });
    assert.equal(send.disabled, false);
    for (let i = 0; i < 2; i++) {
      await act(async () =>
        form.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        ),
      );
      await settle();
      if (!i) {
        assert.match(node.textContent ?? "", /No response received/);
        assert.equal(note.value, "Synthetic private coordination note");
      }
    }
    assert.equal(sent.length, 2);
    assert.equal(sent[0].requestKey, sent[1].requestKey);
    assert.equal(sent[0].consent, true);
  } finally {
    await unmount(root, node);
  }
});

test("donation form has its own fields and no event or upload fields", async () => {
  searchParams = new URLSearchParams();
  globalThis.fetch = async (url) => response(String(url));
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Resources, {
          user: previewUsers.customer,
          kind: "DONATION",
        }),
      ),
    );
    await settle();
    await act(async () => button(node, "Donate an item").click());
    const modal = node.querySelector<HTMLDialogElement>(
      ".resource-dialog[open]",
    )!;
    assert.match(modal.textContent ?? "", /Condition and safety notes/);
    assert.match(modal.textContent ?? "", /one lot/);
    assert.doesNotMatch(
      modal.textContent ?? "",
      /Places available|Information link/,
    );
    assert.equal(modal.querySelector('input[type="file"]'), null);
    assert.ok(button(modal, "Submit for review").disabled);
  } finally {
    await unmount(root, node);
  }
});

test("full event disables acceptance while organizer can still decline pending requests", async () => {
  searchParams = new URLSearchParams({ resource: "event-1" });
  const item = {
    ...resource,
    owner_id: previewUsers.customer.id,
    accepted: 1,
    registrationOpen: false,
  };
  globalThis.fetch = async (url) =>
    String(url).includes("/requests")
      ? Response.json({
          requests: [
            {
              id: "request-1",
              user_id: "person-2",
              name: "Synthetic requester",
              message: "Synthetic private note",
              status: "PENDING",
              revision: 1,
            },
          ],
          nextOffset: null,
        })
      : response(String(url), item);
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Resources, {
          user: previewUsers.customer,
          kind: "EVENT",
        }),
      ),
    );
    await settle();
    assert.ok(button(node, "Accept request").disabled);
    assert.equal(button(node, "Decline").disabled, false);
    assert.match(node.textContent ?? "", /Synthetic private note/);
  } finally {
    await unmount(root, node);
  }
});

test("Admin deep link presents all event details and requires a fresh review check", async () => {
  searchParams = new URLSearchParams({ resource: "event-1" });
  globalThis.fetch = async (url) =>
    response(String(url), { ...resource, status: "PENDING", revision: 1 });
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Resources, { user: previewUsers.admin, kind: "EVENT" }),
      ),
    );
    await settle();
    const review = node.querySelector(".resource-review")!;
    assert.ok(review);
    assert.match(node.textContent ?? "", /Synthetic public community hall/);
    assert.match(node.textContent ?? "", /Organizer information/);
    assert.ok(button(review as HTMLElement, "Record review").disabled);
    assert.equal(
      review.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked,
      false,
    );
  } finally {
    await unmount(root, node);
  }
});

test("event date input round trips Nairobi time independently of the device timezone", () => {
  assert.equal(resourceLocalTime("2027-01-05T06:00:00Z"), "2027-01-05T09:00");
  assert.equal(resourceUtcTime("2027-01-05T09:00"), "2027-01-05T06:00:00.000Z");
  assert.equal(resourceUtcTime(""), "");
});
