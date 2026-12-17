import { test } from "node:test";
import assert from "node:assert/strict";
import {
  publicMetadata,
  privateMetadata,
  siteUrl,
  structuredData,
} from "../lib/seo";
import robots from "../app/robots";
import sitemap from "../app/sitemap";

test("public canonical URLs use pinnaa.com while private pages remain excluded", () => {
  const previous = process.env.VERCEL_ENV;
  try {
    process.env.VERCEL_ENV = "production";
    const meta = publicMetadata(
      "Veterinary clinic",
      "Synthetic description",
      "/providers/synthetic",
    );
    assert.equal(
      meta.alternates?.canonical,
      "https://pinnaa.com/providers/synthetic",
    );
    assert.deepEqual(meta.robots, { index: true, follow: true });
    assert.deepEqual(privateMetadata.robots, { index: false, follow: false });
    const entries = sitemap();
    assert.ok(entries.some((e) => e.url === `${siteUrl}/`));
    assert.ok(
      entries.every(
        (e) =>
          new URL(e.url).origin === siteUrl &&
          !/dashboard|api|sign-in|preview|records|concerns/.test(e.url),
      ),
    );
    assert.equal(robots().sitemap, `${siteUrl}/sitemap.xml`);
    process.env.VERCEL_ENV = "preview";
    assert.deepEqual(publicMetadata("Preview", "Preview", "/").robots, {
      index: false,
      follow: false,
    });
    assert.deepEqual(robots().rules, { userAgent: "*", disallow: "/" });
  } finally {
    if (previous == null) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previous;
  }
});
test("provider-authored structured data cannot terminate its script element", () => {
  const value = { name: "Synthetic </script><script>alert(1)</script> clinic" };
  const serialized = structuredData(value);
  assert.ok(!serialized.includes("<"));
  assert.deepEqual(JSON.parse(serialized), value);
});
