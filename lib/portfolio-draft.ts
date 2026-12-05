import type { PortfolioForm } from "./client-types";

export function preparePortfolioDraft(form: PortfolioForm) {
  const { revision, ...draft } = form;
  let phone = draft.phone.trim().replace(/[\s()-]/g, "");
  if (/^0[17]\d{8}$/.test(phone)) phone = "+254" + phone.slice(1);
  else if (/^254[17]\d{8}$/.test(phone)) phone = "+" + phone;
  return {
    ...draft,
    name: draft.name.trim(),
    phone,
    insurance: draft.insurance.map((s) => s.trim()).filter(Boolean),
    categoryDetails: Object.fromEntries(
      Object.entries(draft.categoryDetails)
        .map(([key, value]) => [
          key,
          Array.isArray(value)
            ? value.map((s) => s.trim()).filter(Boolean)
            : typeof value === "string"
              ? value.trim()
              : value,
        ])
        .filter(
          ([, value]) =>
            value !== "" &&
            value != null &&
            (!Array.isArray(value) || value.length > 0),
        ),
    ),
    services: draft.services
      .filter(
        (s) =>
          s.id ||
          s.name.trim() ||
          s.sku?.trim() ||
          s.unit?.trim() ||
          s.price !== null ||
          s.lowStockThreshold,
      )
      .map((s) => ({
        ...(s.id ? { id: s.id } : {}),
        name: s.name.trim(),
        kind: s.kind ?? "service",
        sku: s.sku?.trim() ?? "",
        unit: s.unit?.trim() ?? "",
        lowStockThreshold: s.lowStockThreshold ?? 0,
        price: s.price,
        priceType: s.priceType,
      })),
    ...(revision > 0 ? { revision } : {}),
  };
}

export function correctionSection(field: string, message = "") {
  if (
    /^(services|insurance)/.test(field) ||
    /SKU|service name|offering/i.test(message)
  )
    return "services";
  if (
    /^(latitude|longitude|county|constituency|ward|subcounty|estate|address|openingHours)/.test(
      field,
    ) ||
    /county|constituency|ward|subcounty|coordinates|opening|closing|day can/i.test(
      message,
    )
  )
    return "location";
  return "details";
}
