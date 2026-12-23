import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

// Everything that talks to SSLCommerz lives here, so the controller stays readable.
const BASE_URL = env.SSLC_IS_LIVE ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com";

function getCredentials() {
  if (!env.SSLC_STORE_ID || !env.SSLC_STORE_PASSWORD) {
    throw new AppError(500, "Payment is not configured");
  }
  return { store_id: env.SSLC_STORE_ID, store_passwd: env.SSLC_STORE_PASSWORD };
}

type SessionInput = {
  tranId: string;
  amount: number;
  productName: string;
  customerName: string;
  customerEmail: string;
};

// Step 1: ask SSLCommerz to open a payment page for this amount.
// It answers with GatewayPageURL: the page where the customer enters card / bKash details.
export async function createPaymentSession(input: SessionInput) {
  const callback = `${env.SERVER_URL}/api/payments`;

  const body = new URLSearchParams({
    ...getCredentials(),
    total_amount: String(input.amount),
    currency: "BDT",
    tran_id: input.tranId,
    // Where SSLCommerz sends the customer's browser afterwards
    success_url: `${callback}/success`,
    fail_url: `${callback}/fail`,
    cancel_url: `${callback}/cancel`,
    // Server-to-server message, in case the customer closes the tab before the redirect
    ipn_url: `${callback}/ipn`,
    cus_name: input.customerName,
    cus_email: input.customerEmail,
    // SSLCommerz requires an address and phone. We do not collect them, so we send placeholders.
    cus_add1: "Dhaka",
    cus_city: "Dhaka",
    cus_country: "Bangladesh",
    cus_phone: "01700000000",
    shipping_method: "NO",
    product_name: input.productName,
    product_category: "Vehicle rental",
    product_profile: "non-physical-goods",
  });

  const res = await fetch(`${BASE_URL}/gwprocess/v4/api.php`, { method: "POST", body });
  const data = (await res.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };

  if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
    throw new AppError(502, `Could not start payment: ${data.failedreason ?? "unknown error"}`);
  }
  return data.GatewayPageURL;
}

export type ValidationResult = {
  status?: string; // "VALID" or "VALIDATED" when the payment is real
  tran_id?: string;
  amount?: string;
  currency?: string;
  bank_tran_id?: string;
  card_type?: string;
};

// Step 2: after the customer pays, SSLCommerz gives us a val_id.
// We NEVER trust the browser's word that the payment succeeded: anyone can send us a fake
// "success" request. Instead our server asks SSLCommerz directly, with our secret store
// password, whether this val_id is a real, completed payment.
export async function validatePayment(valId: string): Promise<ValidationResult> {
  const url = new URL(`${BASE_URL}/validator/api/validationserverAPI.php`);
  url.search = new URLSearchParams({ val_id: valId, ...getCredentials(), format: "json" }).toString();

  const res = await fetch(url);
  try {
    return (await res.json()) as ValidationResult;
  } catch {
    return { status: "INVALID_RESPONSE" };
  }
}

// ───────────────────────── Refunds ─────────────────────────
// Both calls go to the same SSLCommerz endpoint; the parameters decide what it does.
const REFUND_URL = `${BASE_URL}/validator/api/merchantTransIDvalidationAPI.php`;

async function refundRequest(params: Record<string, string>) {
  const url = new URL(REFUND_URL);
  url.search = new URLSearchParams({ ...params, ...getCredentials(), format: "json" }).toString();
  const res = await fetch(url);
  try {
    return (await res.json()) as { APIConnect?: string; status?: string; refund_ref_id?: string; errorReason?: string };
  } catch {
    return { status: "INVALID_RESPONSE" };
  }
}

// Step 1: ask SSLCommerz to send money back for a payment.
// It answers at once with a refund_ref_id, but the money moves later ("processing").
export async function initiateRefund(input: { bankTranId: string; amount: number; remarks: string; refeId: string }) {
  const data = await refundRequest({
    bank_tran_id: input.bankTranId, // SSLCommerz's id of the original payment
    refund_amount: String(input.amount),
    refund_remarks: input.remarks,
    refe_id: input.refeId, // our own reference: the payment's tran_id
  });
  const ok = data.APIConnect === "DONE" && data.status === "success" && !!data.refund_ref_id;
  return ok
    ? { ok: true as const, refundRefId: data.refund_ref_id! }
    : { ok: false as const, error: data.errorReason || `SSLCommerz answered: ${data.status ?? "no status"}` };
}

// Step 2: ask how a refund is going. "refunded" = the money is back with the customer.
export async function queryRefund(refundRefId: string) {
  const data = await refundRequest({ refund_ref_id: refundRefId });
  if (data.APIConnect !== "DONE") return "unknown" as const; // could not ask: try again later
  if (data.status === "refunded") return "refunded" as const;
  if (data.status === "failed" || data.status === "cancelled") return "failed" as const;
  return "processing" as const;
}
