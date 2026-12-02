import { test } from "node:test";
import assert from "node:assert/strict";
import { preparePortfolioDraft } from "../lib/portfolio-draft";
import { parseCatalogueCsv } from "../lib/catalogue-import";
import type { PortfolioForm } from "../lib/client-types";
test("a CSV draft remains saveable after optional details and unused offering rows are cleared", () => {
  const services = parseCatalogueCsv(
    "name,kind,price,priceType,sku,unit\n" +
      Array.from(
        { length: 100 },
        (_, i) => `Synthetic seeds ${i},product,650,fixed,TEST-${i},packet`,
      ).join("\n"),
  );
  const form: PortfolioForm = {
    name: " Synthetic Agrovet ",
    category: "Agrovet",
    county: "Nairobi",
    address: "Synthetic street",
    phone: "0712 345 678",
    registrationNumber: "TEST",
    description: "",
    licensingAuthority: "",
    licenseNumber: "",
    insurance: [],
    services: [{ name: "", price: null, priceType: "quote" }, ...services],
    latitude: null,
    longitude: null,
    categoryDetails: { productGroups: [" "], deliveryAvailable: false },
    openingHours: [],
    revision: 0,
  };
  const body = preparePortfolioDraft(form);
  assert.equal(body.services.length, 100);
  assert.equal(body.phone, "+254712345678");
  assert.equal(body.name, "Synthetic Agrovet");
  assert.deepEqual(body.categoryDetails, { deliveryAvailable: false });
  assert.equal("revision" in body, false);
  assert.equal(
    form.services.length,
    101,
    "Preparing a save must not mutate the visible draft",
  );
  const partial = preparePortfolioDraft({
    ...form,
    services: [{ name: "", sku: "TEST-KEEP", price: null, priceType: "quote" }],
    revision: 2,
  });
  assert.equal(
    partial.services.length,
    1,
    "Keep partially entered rows so validation can explain what is missing",
  );
  assert.equal(partial.revision, 2);
});
