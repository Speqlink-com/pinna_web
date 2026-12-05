import { confirmIdentity } from "./reauthentication";

export type ValidationIssue = { field: string; label: string; message: string };

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public resendAfter?: number,
    public issues: ValidationIssue[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function api<T>(
  path: string,
  body?: unknown,
  confirmed = false,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(path === "assistant/search" ? 30000 : 15000),
    });
  } catch {
    throw new ApiError(
      "No response received. Check your connection and refresh to confirm the latest status before trying again.",
      0,
    );
  }
  const data = await response
    .json()
    .catch(() => ({ error: "The service returned an unreadable response." }));
  if (!response.ok) {
    if (
      response.status === 403 &&
      data.code === "REAUTH_REQUIRED" &&
      ![
        "auth/mfa/verify",
        "auth/mfa/email/send",
        "auth/mfa/email/verify",
      ].includes(path) &&
      !confirmed
    ) {
      await confirmIdentity();
      return api<T>(path, body, true);
    }
    if (response.status === 401 && !path.startsWith("auth/"))
      window.location.assign("/sign-in?expired=true");
    throw new ApiError(
      data.error ?? "Please try again.",
      response.status,
      typeof data.code === "string" ? data.code : undefined,
      typeof data.resendAfter === "number" ? data.resendAfter : undefined,
      Array.isArray(data.issues)
        ? data.issues.filter(
            (i: ValidationIssue) =>
              i &&
              typeof i.field === "string" &&
              typeof i.label === "string" &&
              typeof i.message === "string",
          )
        : [],
    );
  }
  if (
    body !== undefined &&
    /^(conversations|notifications|community|coordination)/.test(path)
  )
    window.dispatchEvent(new Event("pinna:inbox-changed"));
  return data;
}
