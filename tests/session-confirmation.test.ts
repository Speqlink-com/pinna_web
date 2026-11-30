import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { act, createElement } from "react";
import { Window } from "happy-dom";
import type { Root } from "react-dom/client";
import type { User } from "../lib/types";

const browser = new Window({ url: "http://localhost:3000/dashboard/team" });
const originalFetch = globalThis.fetch;
const originals = new Map<string, PropertyDescriptor | undefined>();
let createRoot: typeof import("react-dom/client").createRoot;
let Confirmation: typeof import("../components/session-confirmation").SessionConfirmation;
let api: typeof import("../lib/api").api;
const admin: User = {
  id: "admin",
  name: "Synthetic Admin",
  email: "admin@example.test",
  role: "SUPER_ADMIN",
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
    HTMLElement: browser.HTMLElement,
    HTMLInputElement: browser.HTMLInputElement,
    HTMLFormElement: browser.HTMLFormElement,
    Node: browser.Node,
    Event: browser.Event,
    CustomEvent: browser.CustomEvent,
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
  ({ createRoot } = await import("react-dom/client"));
  ({ SessionConfirmation: Confirmation } =
    await import("../components/session-confirmation"));
  ({ api } = await import("../lib/api"));
});
after(async () => {
  globalThis.fetch = originalFetch;
  await browser.happyDOM.close();
  for (const [key, descriptor] of originals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});
async function mount(user = admin) {
  const node = document.createElement("div");
  document.body.append(node);
  const root = createRoot(node);
  await act(async () => root.render(createElement(Confirmation, { user })));
  return { root, node };
}
async function cleanup(root: Root, node: Element) {
  await act(async () => root.unmount());
  node.remove();
}
function button(text: string) {
  const el = [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text),
  );
  assert.ok(el, `Missing ${text}`);
  return el;
}
async function enterCode(value: string) {
  const input = document.querySelector<HTMLInputElement>("#confirmation-code")!;
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(
      browser.HTMLInputElement.prototype,
      "value",
    )!.set!;
    set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
test("a security action stays open, validates a code and resumes once with the same body", async () => {
  const calls: { path: string; body: unknown }[] = [];
  let verified = false;
  globalThis.fetch = async (input, options) => {
    const path = String(input);
    const body = JSON.parse(String(options?.body));
    calls.push({ path, body });
    if (path.endsWith("auth/mfa/verify")) {
      if (body.code !== "123456")
        return Response.json(
          { error: "Invalid code. Try the next code." },
          { status: 400 },
        );
      verified = true;
      return Response.json({ redirect: "/dashboard" });
    }
    return verified
      ? Response.json({ message: "Saved" })
      : Response.json(
          { error: "Confirm your identity.", code: "REAUTH_REQUIRED" },
          { status: 403 },
        );
  };
  const { root, node } = await mount();
  try {
    let result!: Promise<{ message: string }>;
    const body = { disabled: true, reason: "Synthetic access review" };
    await act(async () => {
      result = api("identity/users/target/status", body);
    });
    assert.equal(node.querySelector("dialog")?.hasAttribute("open"), true);
    await enterCode("111111");
    await act(async () => button("Confirm & continue").click());
    assert.match(
      node.querySelector("[role=alert]")?.textContent ?? "",
      /Invalid code/,
    );
    assert.equal(calls.filter((x) => x.path.includes("/status")).length, 1);
    await enterCode("123456");
    await act(async () => {
      button("Confirm & continue").click();
      await result;
    });
    assert.equal((await result).message, "Saved");
    const mutations = calls.filter((x) => x.path.includes("/status"));
    assert.equal(mutations.length, 2);
    assert.deepEqual(mutations[0].body, mutations[1].body);
    assert.equal(node.querySelector("dialog")?.hasAttribute("open"), false);
    assert.equal(browser.location.pathname, "/dashboard/team");
  } finally {
    await cleanup(root, node);
  }
});
test("email MFA can confirm within the workspace; cancelling never retries the action", async () => {
  const calls: string[] = [];
  globalThis.fetch = async (input) => {
    const path = String(input);
    calls.push(path);
    if (path.endsWith("email/send"))
      return Response.json({
        message: "Code sent to your email.",
        resendAfter: 60,
      });
    return Response.json(
      { code: "REAUTH_REQUIRED", error: "Confirm identity" },
      { status: 403 },
    );
  };
  const { root, node } = await mount({ ...admin, mfaEnrolled: false });
  try {
    let result!: Promise<unknown>;
    await act(async () => {
      result = api("admins", { email: "synthetic@example.test" }).catch(
        (e) => e,
      );
    });
    await act(async () => button("Send email code").click());
    assert.match(
      node.querySelector("[role=status]")?.textContent ?? "",
      /Code sent/,
    );
    assert.equal(button("Resend in").disabled, true);
    await act(async () => button("Cancel").click());
    assert.match(String(await result), /cancelled/);
    assert.equal(calls.filter((x) => x.endsWith("/admins")).length, 1);
  } finally {
    await cleanup(root, node);
  }
});
test("a repeated freshness error cannot create an infinite action retry", async () => {
  let count = 0;
  globalThis.fetch = async (input) => {
    if (String(input).endsWith("auth/mfa/verify"))
      return Response.json({ redirect: "/dashboard" });
    count++;
    return Response.json(
      { code: "REAUTH_REQUIRED", error: "Verification required." },
      { status: 403 },
    );
  };
  const { root, node } = await mount();
  try {
    let result!: Promise<unknown>;
    await act(async () => {
      result = api("admins", {}).catch((e) => e);
    });
    await enterCode("123456");
    await act(async () => {
      button("Confirm & continue").click();
      await result;
    });
    assert.match(String(await result), /Verification required/);
    assert.equal(count, 2);
  } finally {
    await cleanup(root, node);
  }
});
