import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxyBackend } from "../lib/server/backend";

const originalFetch = globalThis.fetch;
let lifetime = 30 * 86400;
before(() => {
  process.env.PINNA_API_URL = "http://localhost:8019";
  process.env.PINNA_WEB_PROXY_KEY = "proxy-test-key-".repeat(4);
  globalThis.fetch = async () =>
    Response.json({
      sessionToken: "a".repeat(48),
      sessionMaxAge: lifetime,
      user: { id: "synthetic" },
      redirect: "/dashboard",
    });
});
after(() => {
  globalThis.fetch = originalFetch;
});

test("backend bridge persists the full 30-day member session without exposing credentials", async () => {
  const request = new NextRequest("http://localhost:3000/api/v1/auth/login", {
    method: "POST",
  });
  const response = await proxyBackend(request, "auth/login", "{}");
  assert.match(response.headers.get("set-cookie") ?? "", /Max-Age=2592000/);
  assert.match(response.headers.get("set-cookie") ?? "", /HttpOnly/);
  assert.match(response.headers.get("set-cookie") ?? "", /SameSite=lax/i);
  const data = await response.json();
  assert.equal(data.sessionToken, undefined);
  assert.equal(data.sessionMaxAge, undefined);
  assert.equal(data.user.id, "synthetic");
});

test("backend bridge refuses session cookies beyond the configured maximum policy", async () => {
  lifetime = 91 * 86400;
  const response = await proxyBackend(
    new NextRequest("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
    }),
    "auth/login",
    "{}",
  );
  assert.equal(response.headers.get("set-cookie"), null);
});

test("protected downloads stream without JSON parsing, token cookies or whole-file buffering", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  for (const path of [
    `documents/${id}/download`,
    `prescriptions/${id}/original`,
    `community/resources/${id}/attachments/${id}/download`,
    `health-record-grants/${id}/documents/${id}/download`,
    `requests/${id}/calendar`,
    `report-exports/${id}/download`,
    `billing/invoices/${id}/confirmation`,
    "health-records/export",
  ]) {
    let finish!: () => void;
    let timer: ReturnType<typeof setTimeout> | undefined;
    globalThis.fetch = async () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode("synthetic first chunk"),
            );
            let closed = false;
            finish = () => {
              if (!closed) {
                closed = true;
                controller.close();
              }
            };
          },
        }),
        {
          headers: {
            "Content-Disposition": "attachment; filename=synthetic-file",
            "Set-Cookie": "must-never-be-forwarded=secret",
          },
        },
      );
    try {
      const response = await Promise.race([
        proxyBackend(
          new NextRequest(`http://localhost:3000/api/v1/${path}`),
          path,
        ),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(Error("Download was buffered instead of streamed")),
            2000,
          );
        }),
      ]);
      assert.equal(response.headers.get("set-cookie"), null);
      assert.match(
        response.headers.get("content-disposition") ?? "",
        /attachment/,
      );
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      const reader = response.body!.getReader();
      const first = await reader.read();
      assert.equal(
        new TextDecoder().decode(first.value),
        "synthetic first chunk",
      );
      finish();
      assert.equal((await reader.read()).done, true);
    } finally {
      if (timer) clearTimeout(timer);
      finish?.();
    }
  }
});

test("denied protected downloads retain JSON errors and a failing HTTP status", async () => {
  globalThis.fetch = async () =>
    Response.json({ error: "Access revoked" }, { status: 403 });
  const path =
    "health-record-grants/11111111-1111-4111-8111-111111111111/documents/11111111-1111-4111-8111-111111111111/download";
  const response = await proxyBackend(
    new NextRequest(`http://localhost:3000/api/v1/${path}`),
    path,
  );
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("content-disposition"), null);
  assert.deepEqual(await response.json(), { error: "Access revoked" });
});

test("the web bridge accepts bounded rich health records above the ordinary 32 KB JSON limit", async () => {
  process.env.APP_ORIGIN = "http://localhost:3000";
  const { POST } = await import("../app/api/v1/[...path]/route");
  const body = JSON.stringify({ payload: { note: "synthetic".repeat(6000) } });
  let sent = "";
  globalThis.fetch = async (_, options) => {
    sent = String(options?.body ?? "");
    return Response.json({ message: "Saved" }, { status: 201 });
  };
  const response = await POST(
    new NextRequest("http://localhost:3000/api/v1/health-records", {
      method: "POST",
      headers: {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
      },
      body,
    }),
    { params: Promise.resolve({ path: ["health-records"] }) },
  );
  assert.equal(response.status, 201);
  assert.equal(sent, body);
});
