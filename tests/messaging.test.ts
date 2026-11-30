import { before, after, test, mock } from "node:test";
import assert from "node:assert/strict";
import { act, createElement } from "react";
import { Window } from "happy-dom";
import type { Root } from "react-dom/client";
import type { User, Conversation, DashboardData, Message } from "../lib/types";
import { availabilityLabel } from "../lib/availability";
const browser = new Window({
  url: "http://localhost:3000/dashboard/messages?conversation=thread-b",
});
let requestedThread = "thread-b";
const originalFetch = globalThis.fetch,
  originals = new Map<string, PropertyDescriptor | undefined>();
let createRoot: typeof import("react-dom/client").createRoot;
let Messages: typeof import("../components/messages").Messages;
let Availability: typeof import("../components/business-availability").BusinessAvailability;
const user: User = {
  id: "customer",
  name: "Synthetic Customer",
  email: "customer@example.test",
  role: "USER",
  mustChangePassword: false,
  mfaEnrolled: false,
  mfaRequired: false,
};
const conversations: Conversation[] = ["thread-a", "thread-b"].map((id, i) => ({
  id,
  portfolio_id: "location-" + i,
  provider_name: "Synthetic provider " + i,
  customer_name: user.name,
  updated_at: new Date().toISOString(),
  last_message: null,
  unread_count: 0,
}));
const data: DashboardData = {
  portfolios: [],
  conversations,
  admins: [],
  stats: [],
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
    requestAnimationFrame: browser.requestAnimationFrame.bind(browser),
    HTMLTextAreaElement: browser.HTMLTextAreaElement,
    HTMLFormElement: browser.HTMLFormElement,
    Node: browser.Node,
    Event: browser.Event,
    MouseEvent: browser.MouseEvent,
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
      useSearchParams: () =>
        new URLSearchParams("conversation=" + requestedThread),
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
  ({ createRoot } = await import("react-dom/client"));
  ({ Messages } = await import("../components/messages"));
  ({ BusinessAvailability: Availability } =
    await import("../components/business-availability"));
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
async function cleanup(root: Root, node: Element) {
  await act(async () => root.unmount());
  node.remove();
}
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 15));
  });
}
async function write(value: string) {
  const input = document.querySelector<HTMLTextAreaElement>("#message")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      browser.HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
function button(text: string) {
  const el = [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text),
  );
  assert.ok(el, `Missing ${text}`);
  return el;
}
for (const role of ["USER", "BUSINESS"] as const)
  test(`${role} opens the requested thread, retains drafts and shows sent messages without a follow-up read`, async () => {
    const paths: string[] = [];
    let sent: Message | undefined;
    globalThis.fetch = async (input, options) => {
      const path = String(input);
      paths.push(path);
      if (path === "/api/v1/conversations")
        return Response.json({ conversations, nextOffset: null });
      if (path.endsWith("/read")) return Response.json({ message: "Read" });
      if (options?.method === "POST") {
        const body = JSON.parse(String(options.body));
        sent = {
          id: "sent-1",
          sender_id: user.id,
          body: body.message,
          created_at: new Date().toISOString(),
        };
        return Response.json({ sent });
      }
      const c = conversations.find((c) => path.includes(c.id))!;
      assert.ok(c, path);
      return Response.json({
        conversation: { ...c, can_message: true },
        messages: [],
        nextBefore: null,
      });
    };
    const { node, root } = mount();
    try {
      await act(async () =>
        root.render(
          createElement(Messages, {
            user: { ...user, role },
            data,
            preview: false,
            notify: () => {},
          }),
        ),
      );
      await settle();
      assert.ok(paths.some((x) => x.includes("thread-b?")));
      assert.ok(!paths.some((x) => x.includes("thread-a?")));
      await write("Synthetic unsent draft");
      await act(async () => button("Synthetic provider 0").click());
      await settle();
      await act(async () => button("Synthetic provider 1").click());
      await settle();
      assert.equal(
        node.querySelector<HTMLTextAreaElement>("#message")?.value,
        "Synthetic unsent draft",
      );
      const reads = paths.filter((x) => x.includes("thread-b?")).length;
      await act(async () =>
        node
          .querySelector("form")!
          .dispatchEvent(
            new Event("submit", { bubbles: true, cancelable: true }),
          ),
      );
      await settle();
      assert.ok(sent);
      assert.match(
        node.querySelector("[role=log]")?.textContent ?? "",
        /Synthetic unsent draft/,
      );
      assert.match(
        node.querySelector(".messaging-status")?.textContent ?? "",
        /Message sent/,
      );
      assert.equal(
        node.querySelector<HTMLTextAreaElement>("#message")?.value,
        "",
      );
      assert.equal(
        paths.filter((x) => x.includes("thread-b?")).length,
        reads,
        "A second GET must not decide whether sending succeeded",
      );
    } finally {
      await cleanup(root, node);
    }
  });
test("a lost message response keeps the draft and reuses its delivery key on retry", async () => {
  const keys: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  let attempts = 0;
  globalThis.fetch = async (input, options) => {
    const path = String(input);
    if (path === "/api/v1/conversations")
      return Response.json({ conversations, nextOffset: null });
    if (options?.method === "POST") {
      const b = JSON.parse(String(options.body));
      keys.push(b.clientMessageId);
      attempts++;
      if (attempts === 1) {
        await gate;
        throw new TypeError("Lost response");
      }
      return Response.json({
        sent: {
          id: "once",
          sender_id: user.id,
          body: b.message,
          created_at: new Date().toISOString(),
        },
      });
    }
    return Response.json({
      conversation: { ...conversations[1], can_message: true },
      messages: [],
      nextBefore: null,
    });
  };
  const { node, root } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Messages, {
          user,
          data,
          preview: false,
          notify: () => {},
        }),
      ),
    );
    await settle();
    await write("Is this service available?");
    await act(async () => {
      const form = node.querySelector("form")!;
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    assert.equal(attempts, 1);
    assert.match(
      node.querySelector(".messaging-status")?.textContent ?? "",
      /Sending/,
    );
    await act(async () => release());
    await settle();
    assert.match(
      node.querySelector("[role=alert]")?.textContent ?? "",
      /No response received/,
    );
    assert.equal(
      node.querySelector<HTMLTextAreaElement>("#message")?.value,
      "Is this service available?",
    );
    await act(async () =>
      node
        .querySelector("form")!
        .dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        ),
    );
    await settle();
    assert.equal(keys.length, 2);
    assert.ok(keys[0]);
    assert.equal(keys[0], keys[1]);
    assert.equal(node.querySelectorAll(".message").length, 1);
  } finally {
    await cleanup(root, node);
  }
});
test("approval and current availability are distinct and actionable", () => {
  const base = {
    accepting_customers: true,
    opening_hours: [
      {
        day: 0,
        closed: false,
        allDay: true,
        opens: "",
        closes: "",
        overnight: false,
      },
    ],
    is_open: true,
  };
  assert.match(
    availabilityLabel({ ...base, availability_fresh: false }).label,
    /Scheduled open/,
  );
  assert.match(
    availabilityLabel({ ...base, availability_fresh: true }).label,
    /provider confirmed/,
  );
  assert.match(
    availabilityLabel({ ...base, accepting_customers: false }).label,
    /Not accepting/,
  );
  assert.match(
    availabilityLabel({ ...base, opening_hours: [] }).label,
    /confirm opening hours/,
  );
});
test("published providers can confirm availability directly with the operating revision", async () => {
  let body: Record<string, unknown> | null = null;
  globalThis.fetch = async (input, options) =>
    String(input).endsWith("operations")
      ? Response.json({ revision: 18 })
      : ((body = JSON.parse(String(options?.body))),
        Response.json({
          confirmedAt: new Date().toISOString(),
          acceptingCustomers: true,
          message: "Availability confirmed.",
        }));
  const { node, root } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Availability, {
          portfolios: [
            {
              id: "location",
              name: "Synthetic Chemist",
              status: "APPROVED",
              publicly_visible: true,
              category: "Pharmacy / chemist",
              county: "Nairobi",
              address: "Synthetic",
              insurance: [],
              services: [],
              created_at: new Date().toISOString(),
              phone: "+254700000000",
              opening_hours: Array.from({ length: 7 }, (_, day) => ({
                day,
                closed: false,
                allDay: true,
                opens: "",
                closes: "",
                overnight: false,
              })),
            },
          ],
        }),
      ),
    );
    await act(async () => button("Confirm accepting customers").click());
    await settle();
    assert.deepEqual(body, { revision: 18, acceptingCustomers: true });
    assert.match(
      node.querySelector("[role=status]")?.textContent ?? "",
      /Availability confirmed/,
    );
  } finally {
    await cleanup(root, node);
  }
});

test("earlier messages remain visible when new replies refresh the thread", async () => {
  const first = {
    id: "second",
    sender_id: user.id,
    body: "Second message",
    created_at: "2026-11-30T08:00:01Z",
  };
  const previous = {
    id: "first",
    sender_id: user.id,
    body: "First message",
    created_at: "2026-11-30T08:00:00Z",
  };
  const last = {
    id: "third",
    sender_id: user.id,
    body: "Third message",
    created_at: "2026-11-30T08:00:02Z",
  };
  let updated = false;
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path === "/api/v1/conversations")
      return Response.json({ conversations, nextOffset: null });
    return Response.json({
      conversation: { ...conversations[1], can_message: true },
      messages: path.includes("before=")
        ? [previous]
        : updated
          ? [first, last]
          : [first],
      nextBefore: path.includes("before=") ? null : first.id,
    });
  };
  const { node, root } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Messages, {
          user,
          data,
          preview: false,
          notify: () => {},
        }),
      ),
    );
    await settle();
    await act(async () => button("Load earlier messages").click());
    await settle();
    assert.equal(node.querySelectorAll(".message").length, 2);
    updated = true;
    await act(async () => browser.dispatchEvent(new browser.Event("online")));
    await settle();
    assert.equal(node.querySelectorAll(".message").length, 3);
    assert.match(
      node.querySelector("[role=log]")?.textContent ?? "",
      /First message/,
    );
  } finally {
    await cleanup(root, node);
  }
});

test("loss of conversation access clears displayed content and prevents sending", async () => {
  let revoked = false;
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path === "/api/v1/conversations")
      return Response.json({
        conversations: revoked ? [] : conversations,
        nextOffset: null,
      });
    return revoked
      ? Response.json(
          { error: "This conversation is unavailable." },
          { status: 404 },
        )
      : Response.json({
          conversation: { ...conversations[1], can_message: true },
          messages: [
            {
              id: "sample",
              sender_id: user.id,
              body: "Synthetic private history",
              created_at: new Date().toISOString(),
            },
          ],
          nextBefore: null,
        });
  };
  const { node, root } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Messages, {
          user,
          data,
          preview: false,
          notify: () => {},
        }),
      ),
    );
    await settle();
    assert.match(
      node.querySelector("[role=log]")?.textContent ?? "",
      /Synthetic private history/,
    );
    revoked = true;
    await act(async () => browser.dispatchEvent(new browser.Event("online")));
    await settle();
    assert.equal(node.querySelectorAll(".message").length, 0);
    assert.match(
      node.querySelector("[role=alert]")?.textContent ?? "",
      /unavailable/,
    );
    await write("Retained unsent draft");
    assert.equal(button("Send").disabled, true);
  } finally {
    await cleanup(root, node);
  }
});

test("a new conversation link replaces a previously selected thread in the same workspace", async () => {
  const paths: string[] = [];
  globalThis.fetch = async (input) => {
    const path = String(input);
    paths.push(path);
    if (path === "/api/v1/conversations")
      return Response.json({ conversations, nextOffset: null });
    const c = conversations.find((c) => path.includes(c.id))!;
    return Response.json({
      conversation: { ...c, can_message: true },
      messages: [],
      nextBefore: null,
    });
  };
  const { node, root } = mount();
  try {
    await act(async () =>
      root.render(
        createElement(Messages, {
          user,
          data,
          preview: false,
          notify: () => {},
        }),
      ),
    );
    await settle();
    await act(async () => button("Synthetic provider 0").click());
    await settle();
    requestedThread = "thread-a";
    await act(async () =>
      root.render(
        createElement(Messages, {
          user,
          data,
          preview: false,
          notify: () => {},
        }),
      ),
    );
    await settle();
    requestedThread = "thread-b";
    await act(async () =>
      root.render(
        createElement(Messages, {
          user,
          data,
          preview: false,
          notify: () => {},
        }),
      ),
    );
    await settle();
    assert.match(
      node.querySelector(".chat-header")?.textContent ?? "",
      /Synthetic provider 1/,
    );
    assert.match(
      paths.filter((p) => p.includes("thread-")).at(-1) ?? "",
      /thread-b/,
    );
  } finally {
    requestedThread = "thread-b";
    await cleanup(root, node);
  }
});
