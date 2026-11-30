import type { Provider } from "./types";
export function availabilityLabel(
  p: Pick<
    Provider,
    "availability_fresh" | "accepting_customers" | "opening_hours" | "is_open"
  >,
) {
  if (p.accepting_customers === false)
    return {
      label: "Not accepting customers right now",
      detail: "Message the provider about your requirements.",
      confirmed: false,
    };
  if (!p.opening_hours?.length)
    return {
      label: "Message to confirm opening hours",
      detail:
        "This business is approved. Its weekly hours have not been published.",
      confirmed: false,
    };
  if (p.is_open === false)
    return {
      label: "Closed · outside listed hours",
      detail: "You can still message the provider for its next opening.",
      confirmed: false,
    };
  if (p.availability_fresh && p.is_open)
    return {
      label: "Open · provider confirmed",
      detail: "Accepting customers during the published opening hours.",
      confirmed: true,
    };
  return {
    label: "Scheduled open · message to confirm",
    detail:
      "Opening hours are listed. Ask the provider to confirm current service or product availability.",
    confirmed: false,
  };
}
