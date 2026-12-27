import { getCorsHeaders } from "../_shared/cors.ts";
import { createStripeClient, getActiveStripeEnv } from "../_shared/stripe.ts";
import { resolveCoursesForPrice } from "../_shared/catalogue.ts";
import { checkSaleReadiness } from "../_shared/saleReadiness.ts";

/**
 * Returns the real, provider-held details of a price so the order summary can
 * show the exact amount and billing terms the buyer is about to agree to,
 * rather than trusting a figure passed through the page address.
 */

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

function cors(req: Request): Record<string, string> {
  return getCorsHeaders(req);
}

Deno.serve(async (req) => {
  const headers = { ...cors(req), "Content-Type": "application/json" };

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors(req) });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }

  try {
    const body = await req.json();
    const priceId = typeof body?.priceId === "string" ? body.priceId : "";
    if (!ID_PATTERN.test(priceId)) throw new Error("Invalid priceId");

    const stripe = createStripeClient(getActiveStripeEnv());
    const prices = await stripe.prices.list({ lookup_keys: [priceId], expand: ["data.product"] });
    const price = prices.data[0];

    if (!price || price.active === false) {
      return new Response(
        JSON.stringify({ available: false, priceId }),
        { status: 200, headers },
      );
    }

    const resolved = await resolveCoursesForPrice(priceId);
    const product: any = price.product;
    const sale = await checkSaleReadiness(resolved.isMembership ? "all_paid" : resolved.courseIds);

    return new Response(
      JSON.stringify({
        // "available" means the buyer may pay now: priced AND approved for sale.
        available: sale.allowed,
        notOnSaleReason: sale.allowed ? null : "content_not_ready",
        priceId,
        amount: price.unit_amount != null ? price.unit_amount / 100 : null,
        currency: (price.currency ?? "gbp").toUpperCase(),
        billingType: price.type === "recurring" ? "subscription" : "one_time",
        interval: price.recurring?.interval ?? null,
        productName: typeof product === "object" ? product?.name ?? null : null,
        courseCount: resolved.courseIds.length,
        isMembership: resolved.isMembership,
      }),
      { status: 200, headers },
    );
  } catch (error) {
    console.error("payments-catalogue error:", error instanceof Error ? error.message : "unknown");
    const raw = error instanceof Error ? error.message : "";
    return new Response(
      JSON.stringify({ error: raw === "Invalid priceId" ? raw : "Could not load price" }),
      { status: 400, headers },
    );
  }
});
