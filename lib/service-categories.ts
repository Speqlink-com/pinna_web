/** Stable API keys remain compatible with existing listings and saved filters. */
export const categoryLabels: Record<string, string> = {
  "Veterinary practice": "Veterinary clinic",
  Laboratory: "Laboratory (agricultural/medical)",
  "Independent consultant": "Medical consultant",
  "Insurance provider": "Medical insurance",
  "Equipment / consumables distributor": "Non-pharm distributors",
};
export const categoryLabel = (key: string) => categoryLabels[key] ?? key;
export function categoryCapabilities(
  category: string,
  details: Record<string, unknown> = {},
) {
  return {
    inventory: [
      "Hospital / clinic",
      "Pharmacy / chemist",
      "Agrovet",
      "Veterinary practice",
      "Pharmaceutical distributor",
      "Equipment / consumables distributor",
      "Traditional / herbal medicine",
    ].includes(category),
    insurance:
      [
        "Hospital / clinic",
        "Pharmacy / chemist",
        "Ambulance service",
        "Home care",
        "Hospice / nursing care",
        "Independent consultant",
      ].includes(category) ||
      (category === "Laboratory" &&
        details.laboratoryDomain !== "Agricultural"),
    fleet: category === "Ambulance service",
  };
}
