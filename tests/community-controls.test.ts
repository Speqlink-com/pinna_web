import { after, before, test, mock } from "node:test";
import assert from "node:assert/strict";
import { act, createElement, useState } from "react";
import type { Root } from "react-dom/client";
import { Window } from "happy-dom";
import { previewUsers } from "../lib/preview";
import type { Area } from "../components/kenya-location-fields";
const browser = new Window({
  url: "http://localhost:3007/dashboard/community",
});
const originals = new Map<string, PropertyDescriptor | undefined>(),
  originalFetch = globalThis.fetch;
let createRoot: typeof import("react-dom/client").createRoot;
let Community: typeof import("../components/community-workspace").CommunityWorkspace;
let Inbox: typeof import("../components/workspace-inbox").WorkspaceInbox;
let Fields: typeof import("../components/kenya-location-fields").KenyaLocationFields;
before(async () => {
  for (const [key, value] of Object.entries({
    window: browser,
    self: browser,
    document: browser.document,
    navigator: browser.navigator,
    HTMLElement: browser.HTMLElement,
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
    namedExports: { useSearchParams: () => new URLSearchParams() },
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
  ({ CommunityWorkspace: Community } =
    await import("../components/community-workspace"));
  ({ WorkspaceInbox: Inbox } = await import("../components/workspace-inbox"));
  ({ KenyaLocationFields: Fields } =
    await import("../components/kenya-location-fields"));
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

test("changing a county clears descendants and never offers a foreign ward", async () => {
  globalThis.fetch = async () =>
    Response.json({
      counties: [
        { code: "001", name: "First county" },
        { code: "002", name: "Second county" },
      ],
      constituencies: [
        { code: "001", name: "First constituency", countyCode: "001" },
        { code: "002", name: "Second constituency", countyCode: "002" },
      ],
      wards: [
        { code: "001", name: "First ward", constituencyCode: "001" },
        { code: "002", name: "Second ward", constituencyCode: "002" },
      ],
    });
  let observed: Area = {};
  function Form() {
    const [value, setValue] = useState<Area>({
      countyCode: "001",
      constituencyCode: "001",
      wardCode: "001",
    });
    return createElement(Fields, {
      value,
      onChange: (next) => {
        observed = next;
        setValue(next);
      },
    });
  }
  const { root, node } = mount();
  try {
    await act(async () => root.render(createElement(Form)));
    await settle();
    let selects = node.querySelectorAll("select");
    assert.equal(selects[2].value, "001");
    assert.doesNotMatch(selects[2].textContent ?? "", /Second ward/);
    await act(async () => {
      selects[0].value = "002";
      selects[0].dispatchEvent(new Event("change", { bubbles: true }));
    });
    assert.equal(observed.constituencyCode, "");
    assert.equal(observed.wardCode, "");
    selects = node.querySelectorAll("select");
    assert.equal(selects[2].disabled, true);
    assert.doesNotMatch(selects[1].textContent ?? "", /First constituency/);
  } finally {
    await unmount(root, node);
  }
});

test("header displays actual unread messages and refreshes after a read event", async () => {
  let unread = 7;
  globalThis.fetch = async () =>
    Response.json({ unreadMessages: unread, unreadNotifications: 2 });
  const { root, node } = mount();
  try {
    await act(async () => root.render(createElement(Inbox)));
    await settle();
    assert.ok(node.querySelector('[aria-label="Messages, 7 unread"]'));
    assert.ok(node.querySelector('[aria-label="Notifications, 2 unread"]'));
    unread = 0;
    await act(async () =>
      window.dispatchEvent(new Event("pinna:inbox-changed")),
    );
    await settle();
    assert.ok(node.querySelector('[aria-label="Messages"]'));
    assert.equal(node.querySelector("a .inbox-badge"), null);
  } finally {
    await unmount(root, node);
  }
});

test("community retains a failed post draft and reuses its submission key on retry", async () => {
  const submitted: Record<string, unknown>[] = [];
  globalThis.fetch = async (input, options) => {
    const url = String(input);
    if (url.endsWith("community/config"))
      return Response.json({
        topics: [
          { id: "general", area: "HEALTHCARE", label: "General healthcare" },
        ],
      });
    if (url.endsWith("community/groups")) return Response.json({ groups: [] });
    if (options?.method === "POST") {
      submitted.push(JSON.parse(String(options.body)));
      if (submitted.length === 1) throw Error("Synthetic lost response");
      return Response.json({ id: "synthetic-post" });
    }
    return Response.json({ posts: [], nextOffset: null });
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Community, { user: previewUsers.customer })),
    );
    await settle();
    await act(async () => button(node, "Start a conversation").click());
    const input = node
        .querySelector<HTMLDivElement>("dialog")!
        .querySelector("input")!,
      textarea = node.querySelector("dialog textarea")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        browser.HTMLInputElement.prototype,
        "value",
      )!.set!.call(input, "A synthetic title");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      Object.getOwnPropertyDescriptor(
        browser.HTMLTextAreaElement.prototype,
        "value",
      )!.set!.call(textarea, "A synthetic discussion for testing.");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    for (let n = 0; n < 2; n++) {
      await act(async () =>
        node
          .querySelector("dialog form")!
          .dispatchEvent(
            new Event("submit", { bubbles: true, cancelable: true }),
          ),
      );
      await settle();
      if (!n) {
        assert.match(node.textContent ?? "", /No response received/);
        assert.equal(
          (textarea as HTMLTextAreaElement).value,
          "A synthetic discussion for testing.",
        );
      }
    }
    assert.equal(submitted.length, 2);
    assert.equal(submitted[0].requestKey, submitted[1].requestKey);
    assert.match(node.textContent ?? "", /Submitted for moderation/);
  } finally {
    await unmount(root, node);
  }
});
