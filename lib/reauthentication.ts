export type ConfirmationRequest = {
  handled: boolean;
  finish: (verified: boolean) => void;
};

export const confirmationEvent = "pinnaa:confirm-identity";
let active: Promise<void> | null = null;

export function confirmIdentity(): Promise<void> {
  if (active) return active;
  active = new Promise<void>((resolve, reject) => {
    const request: ConfirmationRequest = {
      handled: false,
      finish: (verified) =>
        verified
          ? resolve()
          : reject(new Error("Action cancelled. Your changes have been kept.")),
    };
    window.dispatchEvent(
      new CustomEvent(confirmationEvent, { detail: request }),
    );
    if (!request.handled)
      reject(
        new Error(
          "Open your dashboard to confirm your identity and try again.",
        ),
      );
  }).finally(() => {
    active = null;
  });
  return active;
}
