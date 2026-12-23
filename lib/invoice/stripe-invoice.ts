import type Stripe from 'stripe';
import { BRAND } from './brand';
import { dueDateUnix, zonedTimeToUtc } from './dates';
import { InvoiceRequestError } from './errors';
import { formatQty, formatUsd } from './money';
import type { InvoiceLine, InvoiceView, NormalizedInvoice } from './types';

let accountChecked = false;

/**
 * Creator invoices bill the client for the full amount on the Influence
 * Stripe account. Booking checkout uses a 50/35/15 metadata split and
 * lib/stripe.ts exports a separate 40/60 helper. Neither split is applied
 * here: there is no application fee and no transfer.
 */
async function stripeClient() {
  const { stripe } = await import('@/lib/stripe');
  if (!accountChecked) {
    const account = await stripe.accounts.retrieve();
    if (account.id !== BRAND.stripeAccountId) {
      throw new InvoiceRequestError('Stripe is not connected to the Influence account.', 503);
    }
    accountChecked = true;
  }
  return stripe;
}

function mapStripeError(error: unknown): InvoiceRequestError {
  const message = error instanceof Error ? error.message : 'Stripe could not create the invoice.';
  if (/number/i.test(message) && /unique|already|exists/i.test(message)) {
    return new InvoiceRequestError('That invoice number is already in use. Choose another.', 409);
  }
  if (/due_date/i.test(message)) {
    return new InvoiceRequestError('The due date must be today or later.', 400);
  }
  return new InvoiceRequestError(message.slice(0, 240), 502);
}

function lineMetadata(draft: NormalizedInvoice): Stripe.MetadataParam {
  const metadata: Stripe.MetadataParam = {
    brand: 'influence',
    source: 'creator_invoice',
    invoiceNumber: draft.invoiceNumber,
    creatorName: draft.creatorName,
    issueDate: draft.issueDate,
    dueDate: draft.dueDate,
    clientBusiness: draft.clientBusiness,
    clientPhone: draft.clientPhone,
  };
  draft.lines.forEach((line, index) => {
    metadata[`l${index}`] = JSON.stringify({
      d: line.description,
      q: line.quantity,
      u: line.unitAmountCents,
      a: line.amountCents,
    });
  });
  return metadata;
}

function customFields(draft: NormalizedInvoice, includeNumber: boolean): Stripe.InvoiceCreateParams.CustomField[] {
  const fields: Stripe.InvoiceCreateParams.CustomField[] = [
    { name: 'Creator', value: draft.creatorName.slice(0, 140) },
  ];
  if (draft.clientBusiness) {
    fields.push({ name: 'Business', value: draft.clientBusiness.slice(0, 140) });
  }
  if (includeNumber) {
    fields.unshift({ name: 'Invoice number', value: draft.invoiceNumber.slice(0, 140) });
  }
  return fields;
}

export async function createOnStripe(draft: NormalizedInvoice): Promise<string> {
  const stripe = await stripeClient();
  let draftId: string | null = null;
  let finalized = false;

  try {
    const existing = await stripe.customers.list({ email: draft.clientEmail, limit: 1 });
    let customerId = existing.data[0]?.id;
    const customerFields = {
      name: draft.clientName,
      email: draft.clientEmail,
      phone: draft.clientPhone || undefined,
      metadata: { brand: 'influence', business: draft.clientBusiness },
    };
    if (customerId) {
      await stripe.customers.update(customerId, customerFields);
    } else {
      const created = await stripe.customers.create(customerFields, {
        idempotencyKey: `${draft.idempotencyKey}:customer`,
      });
      customerId = created.id;
    }

    const noon = Math.floor(zonedTimeToUtc(draft.issueDate, 12, 0, 0).getTime() / 1000);
    const now = Math.floor(Date.now() / 1000);
    const base: Stripe.InvoiceCreateParams = {
      customer: customerId,
      collection_method: 'send_invoice',
      due_date: dueDateUnix(draft.dueDate),
      auto_advance: false,
      currency: 'usd',
      description: draft.notes || undefined,
      footer: draft.terms,
      statement_descriptor: 'INFLUENCE',
      pending_invoice_items_behavior: 'exclude',
      discounts: '',
      rendering: { pdf: { page_size: 'letter' } },
      metadata: lineMetadata(draft),
      custom_fields: customFields(draft, false),
      ...(noon <= now ? { effective_at: noon } : {}),
    };

    let invoice: Stripe.Invoice;
    try {
      invoice = await stripe.invoices.create(
        { ...base, number: draft.invoiceNumber },
        { idempotencyKey: `${draft.idempotencyKey}:invoice` },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (!/unknown parameter/i.test(message) || !/number/i.test(message)) throw error;
      invoice = await stripe.invoices.create(
        { ...base, custom_fields: customFields(draft, true) },
        { idempotencyKey: `${draft.idempotencyKey}:invoice-nonumber` },
      );
    }
    draftId = invoice.id;

    for (let index = 0; index < draft.lines.length; index += 1) {
      const line = draft.lines[index];
      const shared = {
        customer: customerId,
        invoice: invoice.id,
        currency: 'usd' as const,
        metadata: {
          qty: String(line.quantity),
          unit_cents: String(line.unitAmountCents),
        },
      };
      if (Number.isInteger(line.quantity)) {
        await stripe.invoiceItems.create(
          {
            ...shared,
            description: line.description,
            quantity: line.quantity,
            unit_amount: line.unitAmountCents,
          },
          { idempotencyKey: `${draft.idempotencyKey}:item:${index}` },
        );
      } else {
        await stripe.invoiceItems.create(
          {
            ...shared,
            description: `${line.description} (${formatQty(line.quantity)} × ${formatUsd(line.unitAmountCents)})`,
            amount: line.amountCents,
          },
          { idempotencyKey: `${draft.idempotencyKey}:item:${index}` },
        );
      }
    }

    const opened = await stripe.invoices.finalizeInvoice(
      invoice.id,
      {},
      { idempotencyKey: `${draft.idempotencyKey}:finalize` },
    );
    finalized = true;

    if (opened.total !== draft.totalCents) {
      throw new InvoiceRequestError('The invoice total did not match the line items. Nothing was billed.', 500);
    }
    if (!opened.hosted_invoice_url) {
      throw new InvoiceRequestError('Stripe did not return a payment link.', 502);
    }
    return opened.id;
  } catch (error) {
    if (draftId && !finalized) {
      await stripe.invoices.del(draftId).catch(() => undefined);
    }
    if (draftId && finalized) {
      await stripe.invoices.voidInvoice(draftId).catch(() => undefined);
    }
    if (error instanceof InvoiceRequestError) throw error;
    throw mapStripeError(error);
  }
}

function linesFromMetadata(metadata: Stripe.Metadata | null, expectedTotal: number): InvoiceLine[] | null {
  if (!metadata) return null;
  const lines: InvoiceLine[] = [];
  for (let index = 0; index < 20; index += 1) {
    const raw = metadata[`l${index}`];
    if (!raw) break;
    try {
      const parsed = JSON.parse(raw) as { d: string; q: number; u: number; a: number };
      lines.push({
        description: parsed.d,
        quantity: parsed.q,
        unitAmountCents: parsed.u,
        amountCents: parsed.a,
      });
    } catch {
      return null;
    }
  }
  if (!lines.length) return null;
  const total = lines.reduce((sum, line) => sum + line.amountCents, 0);
  if (total !== expectedTotal) return null;
  return lines;
}

function mapStatus(status: Stripe.Invoice.Status | null): InvoiceView['status'] {
  if (status === 'paid') return 'paid';
  if (status === 'void') return 'void';
  if (status === 'uncollectible') return 'uncollectible';
  return 'unpaid';
}

export async function loadStripeInvoice(invoiceId: string): Promise<InvoiceView> {
  const stripe = await stripeClient();
  const invoice = await stripe.invoices.retrieve(invoiceId);
  if (invoice.metadata?.source !== 'creator_invoice') {
    throw new InvoiceRequestError('This invoice link is not valid.', 404);
  }
  const status = mapStatus(invoice.status);
  const metadataLines = linesFromMetadata(invoice.metadata, invoice.subtotal);
  let lines = metadataLines;
  if (!lines) {
    const listed = await stripe.invoices.listLineItems(invoiceId, { limit: 100 });
    lines = listed.data.map((line) => {
      const quantity = line.quantity || 1;
      const amountCents = line.amount;
      return {
        description: line.description || 'Service',
        quantity,
        unitAmountCents: Math.round(amountCents / quantity),
        amountCents,
      };
    });
  }
  const payable = status === 'unpaid' && invoice.amount_remaining > 0;
  return {
    mode: 'stripe',
    status,
    number: invoice.number || invoice.metadata?.invoiceNumber || invoiceId,
    issueDate: invoice.metadata?.issueDate || '',
    dueDate: invoice.metadata?.dueDate || '',
    creatorName: invoice.metadata?.creatorName || '',
    clientName: invoice.customer_name || '',
    clientEmail: invoice.customer_email || '',
    clientBusiness: invoice.metadata?.clientBusiness || '',
    clientPhone: invoice.customer_phone || invoice.metadata?.clientPhone || '',
    lines,
    totalCents: invoice.total,
    amountDueCents: invoice.amount_remaining,
    amountPaidCents: invoice.amount_paid,
    notes: invoice.description || '',
    terms: invoice.footer || '',
    payUrl: payable ? invoice.hosted_invoice_url || null : null,
  };
}
