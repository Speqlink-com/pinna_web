import type { ClientService } from "./client-types";
// Parse text only: formulas are never evaluated and stock quantities are never imported.
export function parseCatalogueCsv(
  text: string,
  existing: ClientService[] = [],
): ClientService[] {
  if (new TextEncoder().encode(text).length > 1024 * 1024)
    throw Error("Choose a CSV file up to 1 MB.");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else cell += c;
    } else if (c === '"') {
      if (cell || closed) throw Error("A quoted CSV field is malformed.");
      quoted = true;
    } else if (c === "," || c === "\n" || c === "\r") {
      row.push(cell.trim());
      cell = "";
      closed = false;
      if (c !== ",") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else {
      if (closed && c.trim())
        throw Error("Unexpected text after a quoted CSV field.");
      if (!closed) cell += c;
    }
    if (rows.length > 1001)
      throw Error("A location supports up to 1,000 offerings.");
  }
  if (quoted) throw Error("A quoted CSV field is not closed.");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const headers =
    rows.shift()?.map((v) =>
      v
        .replace(/^\uFEFF/, "")
        .trim()
        .toLowerCase(),
    ) ?? [];
  const allowed = ["name", "kind", "price", "pricetype", "sku", "unit"];
  if (
    !headers.includes("name") ||
    new Set(headers).size !== headers.length ||
    headers.some((h) => !allowed.includes(h))
  )
    throw Error(
      "Use these CSV columns: name, kind, price, priceType, sku, unit. Name is required.",
    );
  if (!rows.length) throw Error("Add at least one offering to the CSV.");
  if (rows.length + existing.length > 1000)
    throw Error(
      "A location supports up to 1,000 offerings. Remove duplicates before importing.",
    );
  const names = new Set(existing.map((s) => s.name.trim().toLowerCase())),
    skus = new Set(
      existing.map((s) => s.sku?.trim().toLowerCase()).filter(Boolean),
    );
  return rows.map((cells, index) => {
    const fail = (message: string): never => {
      throw Error(`Row ${index + 2}: ${message}`);
    };
    if (cells.length !== headers.length)
      fail("Column count does not match the header.");
    const v = Object.fromEntries(headers.map((h, i) => [h, cells[i]]));
    if (v.name.length < 2 || v.name.length > 100)
      fail("Name must contain 2–100 characters.");
    if (names.has(v.name.toLowerCase()))
      fail("This offering name already exists.");
    names.add(v.name.toLowerCase());
    if ((v.sku?.length ?? 0) > 60 || (v.unit?.length ?? 0) > 40)
      fail("SKU or unit is too long.");
    if (v.sku && skus.has(v.sku.toLowerCase()))
      fail("This SKU already exists.");
    if (v.sku) skus.add(v.sku.toLowerCase());
    const kind = v.kind || "service",
      priceType = v.pricetype || (v.price ? "fixed" : "quote");
    if (kind !== "service" && kind !== "product")
      fail("Kind must be service or product.");
    if (!["fixed", "from", "quote"].includes(priceType))
      fail("Price type must be fixed, from or quote.");
    if (
      v.price &&
      (!/^\d+(?:\.\d{1,2})?$/.test(v.price) || Number(v.price) > 100000000)
    )
      fail(
        "Enter a valid nonnegative KES price with at most two decimal places.",
      );
    if (priceType !== "quote" && !v.price)
      fail("Fixed/from prices require an amount.");
    return {
      name: v.name,
      kind: kind as "service" | "product",
      price: priceType === "quote" ? null : Number(v.price),
      priceType: priceType as ClientService["priceType"],
      sku: v.sku || "",
      unit: v.unit || "item",
      lowStockThreshold: 0,
    };
  });
}
