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
