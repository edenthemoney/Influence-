import { z } from 'zod';
import { DEFAULT_TERMS, MAX_LINES, MAX_TOTAL_CENTS, MIN_TOTAL_CENTS } from './brand';
import { addDaysIso, isRealDate, todayIsoET } from './dates';
import { InvoiceRequestError } from './errors';
import { lineAmountCents, moneyToCents } from './money';
import type { NormalizedInvoice } from './types';

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(''));

const inputSchema = z.object({
  clientName: text(120),
  clientEmail: z.string().trim().email().max(200),
  clientBusiness: optionalText(120),
  clientPhone: optionalText(30),
  invoiceNumber: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,25}$/, 'Use letters, numbers, and dashes (26 characters max).'),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  creatorName: text(80),
  notes: optionalText(400),
  terms: optionalText(400),
  lines: z.array(z.object({
    description: text(160),
    quantity: z.number().positive().max(9999),
    unitPrice: z.number().positive().max(100_000),
  })).min(1).max(MAX_LINES),
  idempotencyKey: z.string().uuid(),
});

function cleanBlock(value: string): string {
  return value.replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

function atMostTwoDecimals(value: number): boolean {
  const scaled = value * 100;
  return Math.abs(scaled - Math.round(scaled)) <= 1e-6;
}

export function normalizeInvoice(input: unknown, now = new Date()): NormalizedInvoice {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.join('.') || '';
    if (path.includes('quantity') || path.includes('unitPrice')) {
      throw new InvoiceRequestError('Enter a quantity and price for every line.', 400);
    }
    if (path.includes('clientEmail')) {
      throw new InvoiceRequestError('Enter a valid client email.', 400);
    }
    if (path.includes('description')) {
      throw new InvoiceRequestError('Add a description for every line.', 400);
    }
    throw new InvoiceRequestError(issue?.message || 'Check the invoice and try again.', 400);
  }
  const data = parsed.data;

  if (!isRealDate(data.issueDate) || !isRealDate(data.dueDate)) {
    throw new InvoiceRequestError('Enter a valid issue date and due date.', 400);
  }

  const today = todayIsoET(now);
  const earliestIssue = addDaysIso(today, -730);
  const latestIssue = addDaysIso(today, 1);
  if (data.issueDate < earliestIssue || data.issueDate > latestIssue) {
    throw new InvoiceRequestError('The issue date is outside the allowed range.', 400);
  }
  if (data.dueDate < data.issueDate) {
    throw new InvoiceRequestError('The due date cannot be before the issue date.', 400);
  }
  if (data.dueDate < today) {
    throw new InvoiceRequestError('The due date must be today or later.', 400);
  }
  if (data.dueDate > addDaysIso(today, 730)) {
    throw new InvoiceRequestError('The due date is too far in the future.', 400);
  }

  const phone = (data.clientPhone || '').trim();
  if (phone && !/^[0-9+().\-\s]{7,30}$/.test(phone)) {
    throw new InvoiceRequestError('Enter a valid phone number or leave it blank.', 400);
  }

  let totalCents = 0;
  const lines = data.lines.map((line) => {
    if (!atMostTwoDecimals(line.quantity)) {
      throw new InvoiceRequestError('Quantities use at most two decimal places.', 400);
    }
    let unitAmountCents = 0;
    try {
      unitAmountCents = moneyToCents(line.unitPrice);
    } catch (error) {
      throw new InvoiceRequestError(error instanceof Error ? error.message : 'Enter a valid price.', 400);
    }
    if (unitAmountCents < 1) {
      throw new InvoiceRequestError('Each price must be at least $0.01.', 400);
    }
    const amountCents = lineAmountCents(line.quantity, unitAmountCents);
    totalCents += amountCents;
    return {
      description: line.description.replace(/[\u0000-\u001F\u007F]/g, '').trim(),
      quantity: line.quantity,
      unitAmountCents,
      amountCents,
    };
  });

  if (totalCents < MIN_TOTAL_CENTS) {
    throw new InvoiceRequestError('Stripe requires a minimum charge of $0.50.', 400);
  }
  if (totalCents > MAX_TOTAL_CENTS) {
    throw new InvoiceRequestError('Invoice total cannot exceed $250,000.', 400);
  }

  const terms = cleanBlock(data.terms || '') || DEFAULT_TERMS;

  return {
    clientName: data.clientName,
    clientEmail: data.clientEmail.toLowerCase(),
    clientBusiness: (data.clientBusiness || '').trim(),
    clientPhone: phone,
    invoiceNumber: data.invoiceNumber,
    issueDate: data.issueDate,
    dueDate: data.dueDate,
    creatorName: data.creatorName,
    notes: cleanBlock(data.notes || ''),
    terms,
    lines,
    totalCents,
    idempotencyKey: data.idempotencyKey,
  };
}
