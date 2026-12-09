import { categoryCapabilities } from "./service-categories";
export type ProviderTab =
  | "catalogue"
  | "add"
  | "search"
  | "inventory"
  | "profile"
  | "branches"
  | "delivery"
  | "availability"
  | "history"
  | "team"
  | "prescriptions"
  | "incoming"
  | "fleet"
  | "performance"
  | "plans";
export function providerIdentity(category: string) {
  const pharmacy = category === "Pharmacy / chemist",
    agrovet = category === "Agrovet",
    ambulance = category === "Ambulance service";
  return {
    label: pharmacy
      ? "PHARMACY OPERATIONS"
      : agrovet
        ? "AGROVET OPERATIONS"
        : ambulance
          ? "AMBULANCE OPERATIONS"
          : category === "Laboratory"
            ? "LABORATORY OPERATIONS"
            : category === "Hospital / clinic"
              ? "FACILITY OPERATIONS"
              : category.startsWith("Veterinary")
                ? "VETERINARY OPERATIONS"
                : "PROVIDER OPERATIONS",
    title: pharmacy
      ? "From medicine enquiry to a closed customer case"
      : agrovet
        ? "From farm-input search to a closed customer case"
        : ambulance
          ? "From a transport request to a completed journey"
          : "From finding your service to following the outcome",
    steps: [
      [
        "Publish",
        pharmacy
          ? "Products, pharmacy services & indicative prices"
          : agrovet
            ? "Farm inputs, animal care & service prices"
            : ambulance
              ? "Transport services & declared capabilities"
              : "Services, requirements & indicative prices",
      ],
      [
        ambulance
          ? "Confirm readiness"
          : categoryCapabilities(category).inventory
            ? "Confirm stock"
            : "Confirm availability",
        ambulance
          ? "Approved vehicles & current operating status"
          : categoryCapabilities(category).inventory
            ? "Quantities, batches, prices & availability"
            : "Hours, service availability & current contacts",
      ],
      [
        "Process requests",
        pharmacy
          ? "Review enquiries and customer requirements"
          : "Respond, agree next steps & confirm a time",
      ],
      ["Close the loop", "Record progress, completion & customer closure"],
    ],
    medicine: [
      "Pharmacy / chemist",
      "Hospital / clinic",
      "Agrovet",
      "Veterinary practice",
      "Pharmaceutical distributor",
    ].includes(category),
  };
}
export function providerTabs(
  category: string,
): { id: ProviderTab; label: string; group: "work" | "manage" }[] {
  const capabilities = categoryCapabilities(category);
  return [
    {
      id: "catalogue",
      label: capabilities.inventory ? "Products & services" : "Services",
      group: "work",
    },
    {
      id: "add",
      label: capabilities.inventory ? "Add product / service" : "Add service",
      group: "work",
    },
    { id: "search", label: "Find & contact providers", group: "work" },
    ...(capabilities.inventory
      ? [
          {
            id: "inventory" as const,
            label: "Inventory & sales",
            group: "work" as const,
          },
        ]
      : []),
    { id: "profile", label: "Profile & verification", group: "work" },
    { id: "branches", label: "Branches & networks", group: "work" },
    { id: "delivery", label: "Delivery planning", group: "work" },
    { id: "availability", label: "Availability & hours", group: "manage" },
    { id: "team", label: "Team & access", group: "manage" },
    { id: "history", label: "Review trail", group: "manage" },
    ...(category === "Pharmacy / chemist"
      ? [
          {
            id: "prescriptions" as const,
            label: "Prescription inbox",
            group: "manage" as const,
          },
        ]
      : []),
    ...(category === "Hospital / clinic"
      ? [
          {
            id: "incoming" as const,
            label: "Incoming ambulances",
            group: "manage" as const,
          },
        ]
      : []),
    ...(capabilities.fleet
      ? [
          {
            id: "fleet" as const,
            label: "Vehicles & approval",
            group: "manage" as const,
          },
        ]
      : []),
    { id: "performance", label: "Performance", group: "manage" },
    { id: "plans", label: "Plan & billing", group: "manage" },
  ];
}
export const providerTabAliases: Record<string, ProviderTab> = {
  services: "catalogue",
  details: "profile",
  documents: "profile",
  location: "profile",
  operations: "availability",
  vehicles: "fleet",
};
export const providerStamp = (s: string) =>
  new Date(s).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    timeStyle: "short",
  });
