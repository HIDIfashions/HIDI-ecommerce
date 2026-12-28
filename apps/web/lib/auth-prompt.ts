import { getAccessToken } from "@/lib/supabase-auth";

export type AuthPromptReason = "wishlist" | "buy-now";

export type AuthPromptRequest = {
  reason: AuthPromptReason;
  productName?: string;
  resolve: (authenticated: boolean) => void;
};

export const AUTH_PROMPT_EVENT = "hidi-open-login-prompt";

export async function requireCustomerLogin(options: {
  reason: AuthPromptReason;
  productName?: string;
}): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const existing = await getAccessToken();
  if (existing) return true;

  return new Promise<boolean>((resolve) => {
    let handled = false;
    const listenerCheck = (authenticated: boolean) => {
      handled = true;
      resolve(authenticated);
    };
    const detail: AuthPromptRequest & { ack?: () => void } = {
      reason: options.reason,
      productName: options.productName,
      resolve: listenerCheck,
    };
    window.dispatchEvent(new CustomEvent(AUTH_PROMPT_EVENT, { detail }));
    // If no modal host is mounted in this view, fall back cleanly to the sign-in page.
    window.setTimeout(() => {
      if (!handled && !document.querySelector("[data-hidi-login-modal='true']")) {
        window.location.assign("/account");
        resolve(false);
      }
    }, 50);
  });
}
