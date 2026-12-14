# Custom package builder (/build): PREVIEW, prices PROPOSED

Status: preview only. Prices and wording need Eden's approval. No Stripe objects exist for this yet.

## Files
- lib/custom-packages.ts: the menu, prices, rules (floor, bundle discount, terms) and the pricing math (buildQuote). Change prices here only.
- lib/custom-packages-flags.ts: CHECKOUT_LIVE (false) and SHOW_PREVIEW_BANNER (true).
- app/build/page.tsx, app/build/Builder.tsx: the page (noindex while in preview).
- app/api/build-lead/route.ts: validates the lead and re-prices on the server. While CHECKOUT_LIVE is false it sends nothing, stores nothing and creates no Stripe session.

The Dec 16 page and the existing checkout link (buy.stripe.com/cNieVe2Hi1C0gJIaiZeIw0m) are not touched.

## Wiring Stripe after approval (Influence account acct_1TOWINLibar2Zpvv)
1. Confirm the site's existing STRIPE_SECRET_KEY (used by lib/stripe.ts and the other checkout routes) belongs to acct_1TOWINLibar2Zpvv. No new env var is needed if it does. If it does not, Eden adds the right key in Netlify himself; agents do not change main-site env vars.
2. In app/api/build-lead/route.ts, when CHECKOUT_LIVE is true, create a Checkout Session with lib/stripe.ts:
   - mode: 'subscription' if quote.hasMonthly, else 'payment'.
   - Monthly: one line item, price_data { currency: 'usd', unit_amount: quote.monthlyTotal * 100, recurring: { interval: 'month' }, product_data: { name: 'Influence custom plan', description: list of monthly lines } }.
     (Alternative: one recurring line per monthly service and a Stripe coupon for the bundle discount, which reads better on invoices; this needs coupons created in Stripe first.)
   - One-time items: one price_data line each without recurring. In subscription mode Stripe adds them to the first invoice, so they are charged at checkout with month one.
   - customer_email, phone_number_collection, metadata: lead fields (trimmed to 500 chars), selections JSON, booked date, quoteMonthly, quoteOneTime, source 'custom-builder'.
   - subscription_data.metadata: minTermMonths 3 and the selections, so the term can be enforced (a scheduled cancel is only allowed after month 3).
   - custom_text.submit.message: "Paid 100% upfront. No refunds within 7 days of your booked date." and consent_collection.terms_of_service: 'required' (needs a Terms URL set in Stripe settings; /terms exists on the site).
   - success_url /booking/success?session_id={CHECKOUT_SESSION_ID}&type=custom-package, cancel_url /build.
3. Lead capture: on submit, also call the existing lead mailer (app/api/save-lead) so abandoned checkouts are followed up.
4. Webhook: app/api/webhooks/stripe/route.ts already listens on this account. Add handling for metadata.source = 'custom-builder' on checkout.session.completed (notify the team, record the plan) and invoice.paid for renewals.
5. Optional: add the 3-month minimum as a Stripe subscription schedule (phase 1 iterations 3, then release) instead of metadata only.
6. Turn on: set CHECKOUT_LIVE = true and SHOW_PREVIEW_BANNER = false, remove the noindex, add /build to the nav and sitemap, preview, approve, publish.

No live Stripe products, prices or payment links are needed: price_data builds the price per session.
