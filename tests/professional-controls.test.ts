import { after, before, test, mock } from "node:test";
import assert from "node:assert/strict";
import { act, createElement } from "react";
import type { Root } from "react-dom/client";
import { Window } from "happy-dom";
import { previewUsers } from "../lib/preview";
import type { ProfessionalWorkspace } from "../lib/professional-community";
let searchParams = new URLSearchParams();
const browser = new Window({
  url: "http://localhost:3007/dashboard/community",
});
const originals = new Map<string, PropertyDescriptor | undefined>(),
  originalFetch = globalThis.fetch;
let createRoot: typeof import("react-dom/client").createRoot;
let Professional: typeof import("../components/professional-community").ProfessionalCommunity;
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
  ({ ProfessionalCommunity: Professional } =
    await import("../components/professional-community"));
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

const data: ProfessionalWorkspace = {
  rooms: [
    {
      id: "HEALTH",
      label: "Healthcare",
      description: "Professional learning",
      joined: false,
      approved: false,
      canModerate: false,
      moderationAvailable: false,
      approvedUntil: null,
    },
  ],
  profiles: [],
  applications: [],
  directory: [],
  moderators: [],
  nextOffset: null,
};

test("credential review alert opens the exact private application", async () => {
  searchParams = new URLSearchParams({
    professional: "1",
    application: "application-1",
    room: "HEALTH",
  });
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes("professional/applications/application-1"))
      return Response.json({
        profile: {
          id: "application-1",
          user_id: "another-person",
          name: "Synthetic applicant",
          room: "HEALTH",
          profession: "Synthetic professional",
          specialty: "Learning",
          affiliation: "Test institution",
          languages: "English",
          bio: "A synthetic introduction",
          directory_consent: false,
          status: "PENDING",
          revision: 1,
          credential_expires_on: "2027-06-05",
          approved_until: null,
          review_note: "",
          current: false,
        },
        details: {
          issuer: "Synthetic issuer",
          credentialNumber: "TEST-ONLY-REFERENCE",
          credentialExpiresOn: "2027-06-05",
          evidenceReference: "Synthetic issuer reference",
        },
        history: [],
      });
    return Response.json(data);
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Professional, { user: previewUsers.admin })),
    );
    await settle();
    const dialog = node.querySelector<HTMLDialogElement>("dialog[open]");
    assert.ok(dialog);
    assert.match(dialog.textContent ?? "", /Synthetic applicant/);
    assert.match(dialog.textContent ?? "", /TEST-ONLY-REFERENCE/);
    assert.match(dialog.textContent ?? "", /A synthetic introduction/);
    assert.ok(calls.some((v) => v.includes("application-1")));
    assert.equal(
      dialog.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked,
      false,
    );
  } finally {
    await unmount(root, node);
  }
});

test("professional tab has no public composer or public-feed request", async () => {
  searchParams = new URLSearchParams({ professional: "1" });
  const calls: string[] = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes("professional/workspace"))
      return Response.json(data);
    if (String(url).endsWith("community/groups"))
      return Response.json({ groups: [] });
    return Response.json({ topics: [] });
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Community, { user: previewUsers.customer })),
    );
    await settle();
    assert.ok(node.textContent?.includes("Professional community"));
    assert.equal(
      [...node.querySelectorAll("button")].some((b) =>
        b.textContent?.includes("Start a conversation"),
      ),
      false,
    );
    assert.equal(
      calls.some((url) => url.includes("community/posts?")),
      false,
    );
  } finally {
    await unmount(root, node);
  }
});

test("joining an approved room needs a fresh explicit agreement", async () => {
  searchParams = new URLSearchParams();
  const sent: Record<string, unknown>[] = [];
  let joined = false;
  globalThis.fetch = async (url, options) => {
    if (options?.method === "POST") {
      sent.push(JSON.parse(String(options.body)));
      joined = true;
      return Response.json({ message: "Joined" });
    }
    if (String(url).includes("professional/posts?"))
      return Response.json({ posts: [], nextOffset: null });
    return Response.json({
      ...data,
      rooms: [{ ...data.rooms[0], approved: true, joined }],
    });
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Professional, { user: previewUsers.customer })),
    );
    await settle();
    await act(async () => button(node, "Professional rooms").click());
    await settle();
    assert.equal(button(node, "Join room").disabled, true);
    assert.equal(sent.length, 0);
    await act(async () =>
      node
        .querySelector<HTMLInputElement>(
          '.professional-consent input[type="checkbox"]',
        )!
        .click(),
    );
    await act(async () => button(node, "Join room").click());
    await settle();
    assert.deepEqual(sent, [{ join: true, consent: true }]);
  } finally {
    await unmount(root, node);
  }
});

test("failed professional discussion keeps the draft and idempotency key", async () => {
  searchParams = new URLSearchParams();
  const sent: Record<string, unknown>[] = [];
  globalThis.fetch = async (url, options) => {
    if (options?.method === "POST") {
      sent.push(JSON.parse(String(options.body)));
      if (sent.length === 1) throw Error("Synthetic lost response");
      return Response.json({ id: "post-1" });
    }
    if (String(url).includes("professional/posts?"))
      return Response.json({ posts: [], nextOffset: null });
    return Response.json({
      ...data,
      rooms: [
        {
          ...data.rooms[0],
          approved: true,
          joined: true,
          moderationAvailable: true,
        },
      ],
    });
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Professional, { user: previewUsers.customer })),
    );
    await settle();
    await act(async () => button(node, "Professional rooms").click());
    await settle();
    await act(async () => button(node, "Start a discussion").click());
    const modal = node.querySelector(".professional-dialog")!;
    const title = modal.querySelector("input")!,
      body = modal.querySelector("textarea")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        browser.HTMLInputElement.prototype,
        "value",
      )!.set!.call(title, "Synthetic workflow question");
      title.dispatchEvent(new Event("input", { bubbles: true }));
      Object.getOwnPropertyDescriptor(
        browser.HTMLTextAreaElement.prototype,
        "value",
      )!.set!.call(
        body,
        "A synthetic workflow question for this private room.",
      );
      body.dispatchEvent(new Event("input", { bubbles: true }));
      modal.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    });
    for (let n = 0; n < 2; n++) {
      await act(async () =>
        modal
          .querySelector("form")!
          .dispatchEvent(
            new Event("submit", { bubbles: true, cancelable: true }),
          ),
      );
      await settle();
      if (!n) {
        assert.match(node.textContent ?? "", /No response received/);
        assert.equal(
          body.value,
          "A synthetic workflow question for this private room.",
        );
      }
    }
    assert.equal(sent.length, 2);
    assert.equal(sent[0].requestKey, sent[1].requestKey);
    assert.equal(sent[0].acknowledgement, true);
    assert.equal(sent[0].room, "HEALTH");
    assert.match(
      node.textContent ?? "",
      /Discussion submitted for qualified room moderation/,
    );
  } finally {
    await unmount(root, node);
  }
});

test("Admin identity alone exposes no private room or moderation controls", async () => {
  searchParams = new URLSearchParams({ professionalPost: "post-1" });
  globalThis.fetch = async (url) =>
    String(url).includes("professional/posts/post-1")
      ? Response.json(
          {
            error:
              "Current personal professional approval is required for this room.",
          },
          { status: 403 },
        )
      : Response.json(data);
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Professional, { user: previewUsers.admin })),
    );
    await settle();
    assert.match(
      node.textContent ?? "",
      /Current personal professional approval/,
    );
    assert.equal(
      [...node.querySelectorAll("button")].some((b) =>
        b.textContent?.includes("Start a discussion"),
      ),
      false,
    );
  } finally {
    await unmount(root, node);
  }
});

test("reply pagination keeps the selected page when room access refreshes", async () => {
  searchParams = new URLSearchParams({ professionalPost: "post-1" });
  const thread = {
    post: {
      id: "post-1",
      room: "HEALTH",
      author_id: "other",
      author_name: "Synthetic contributor",
      title: "Synthetic room discussion",
      body: "A synthetic professional learning discussion.",
      kind: "WORKFLOW",
      status: "PUBLISHED",
      revision: 2,
      created_at: "2026-12-05T09:00:00Z",
      review_note: "",
      saved: false,
      liked: false,
      likes: 0,
      comments: 21,
    },
    comments: [],
    reports: [],
    nextCommentOffset: 20,
  };
  const queryOffsets: string[] = [];
  const page = (offset: number) => ({
    comments: [
      {
        id: `reply-${offset}`,
        author_id: "other",
        author_name: "Synthetic contributor",
        body: offset ? "Second reply page" : "First reply page",
        status: "PUBLISHED",
        revision: 1,
      },
    ],
    nextCommentOffset: offset ? null : 20,
  });
  globalThis.fetch = async (url) => {
    const path = String(url),
      query = new URL(path, "http://localhost").searchParams;
    if (path.includes("posts/post-1/comments"))
      return Response.json(page(Number(query.get("offset"))));
    if (path.includes("posts/post-1")) {
      queryOffsets.push(query.get("commentsOffset") ?? "0");
      return Response.json({
        ...thread,
        ...page(Number(query.get("commentsOffset"))),
      });
    }
    if (path.includes("professional/posts?"))
      return Response.json({ posts: [thread.post], nextOffset: null });
    return Response.json({
      ...data,
      rooms: [
        {
          ...data.rooms[0],
          approved: true,
          joined: true,
          moderationAvailable: true,
        },
      ],
    });
  };
  const { root, node } = mount();
  try {
    await act(async () =>
      root.render(createElement(Professional, { user: previewUsers.customer })),
    );
    await settle();
    assert.match(node.textContent ?? "", /First reply page/);
    await act(async () => button(node, "Next replies").click());
    await settle();
    assert.match(node.textContent ?? "", /Second reply page/);
    assert.doesNotMatch(node.textContent ?? "", /First reply page/);
    await act(async () => window.dispatchEvent(new Event("focus")));
    await settle();
    assert.match(node.textContent ?? "", /Second reply page/);
    assert.ok(queryOffsets.includes("20"));
  } finally {
    await unmount(root, node);
  }
});
