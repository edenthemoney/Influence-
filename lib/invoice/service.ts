import { openToken, previewView, shouldChargeStripe, signPreviewToken, signStripeToken, type AccessTier } from './access';
import { InvoiceRequestError } from './errors';
import { normalizeInvoice } from './schema';
import type { InvoiceView } from './types';

export async function createInvoice(input: unknown, tier: AccessTier) {
  const draft = normalizeInvoice(input);
  if (shouldChargeStripe(tier)) {
    try {
      const stripeInvoice = await import('./stripe-invoice');
      const invoiceId = await stripeInvoice.createOnStripe(draft);
      const token = signStripeToken(invoiceId);
      const view = await stripeInvoice.loadStripeInvoice(invoiceId);
      return { token, view };
    } catch (error) {
      if (error instanceof InvoiceRequestError) throw error;
      const message = error instanceof Error ? error.message : '';
      if (message.includes('STRIPE_SECRET_KEY')) {
        throw new InvoiceRequestError('Payments are not configured.', 503);
      }
      throw new InvoiceRequestError('Stripe could not create the invoice.', 502);
    }
  }
  if (tier === 'stripe') {
    throw new InvoiceRequestError('Payments are not configured.', 503);
  }
  return { token: signPreviewToken(draft), view: previewView(draft) };
}

export async function readInvoice(token: string): Promise<InvoiceView> {
  const opened = openToken(token);
  if (opened.kind === 'preview') return opened.view;
  try {
    const stripeInvoice = await import('./stripe-invoice');
    return stripeInvoice.loadStripeInvoice(opened.invoiceId);
  } catch (error) {
    if (error instanceof InvoiceRequestError) throw error;
    throw new InvoiceRequestError('This invoice could not be loaded.', 502);
  }
}
