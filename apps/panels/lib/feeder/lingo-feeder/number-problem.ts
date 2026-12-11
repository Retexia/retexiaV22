/**
 * Turns the raw WhatsApp (Graph API) error saved on a number into words a seller can act on.
 * Pure: used by the Lingo Feeder layout banner and the Test connection answer.
 */
export type NumberProblem = { kind: "access" | "token" | "unsupported" | "other"; title: string; text: string; href: string; action: string };

const code = (raw: string) => Number(/\((?:#)?(\d{1,6})(?:\/\d+)?\)/.exec(raw)?.[1] ?? NaN);

export function explainNumberProblem(raw: string | null | undefined): NumberProblem {
  const s = (raw ?? "").trim();
  const c = code(s);

  // (200) "API access blocked", (10) / (3) permission errors: Meta has stopped the app or token from using this number.
  if (c === 200 || c === 10 || c === 3 || /api access blocked|does not have permission|permission/i.test(s)) {
    return {
      kind: "access",
      title: "Meta has blocked the app's access to your WhatsApp number",
      text:
        `WhatsApp said "${s || "API access blocked"}". This comes from Meta, not from Lingo: the app (or the business that owns it) ` +
        "you connected with may no longer use this number, often after a policy restriction. Lingo can't send or receive until it is lifted. " +
        "Check, in this order: 1) developers.facebook.com → your app → any red alert or \"restricted\"; " +
        "2) Business Support Home → Account Quality for the business that owns the app and the WhatsApp account; " +
        "3) the token in Meta's Access Token Debugger (still valid, whatsapp_business_messaging and whatsapp_business_management). " +
        "Request a review if something is restricted. If the app can't be fixed, make a new app and permanent token and save them in Connections → WhatsApp.",
      href: "https://business.facebook.com/business-support-home",
      action: "Open Account Quality",
    };
  }
  // (190) expired or removed token.
  if (c === 190 || /access token|session has expired|token.*(expired|invalid)/i.test(s)) {
    return {
      kind: "token",
      title: "Your WhatsApp token has stopped working",
      text: `WhatsApp said "${s}". Make a new permanent token (System user → Generate token) and paste it in Connections → WhatsApp, then press Test connection.`,
      href: "/connections#whatsapp",
      action: "Paste a new token",
    };
  }
  // (100) "This API is not supported for this WhatsApp Business Account": the app can't manage another business's account.
  if (/not supported for this whatsapp business account/i.test(s)) {
    return {
      kind: "unsupported",
      title: "This app can't manage your WhatsApp account",
      text: `WhatsApp said "${s}". Use an app inside your own business portfolio (the one that owns the WhatsApp account), then save its token and App secret in Connections → WhatsApp.`,
      href: "/connections#whatsapp",
      action: "Fix it",
    };
  }
  return {
    kind: "other",
    title: "Your WhatsApp number has a problem",
    text: s || "WhatsApp didn't answer the last check.",
    href: "/connections#whatsapp",
    action: "Fix it",
  };
}
