export type InvoiceStatus = 'unpaid' | 'paid' | 'void' | 'uncollectible' | 'preview';

export type InvoiceLine = {
  description: string;
  quantity: number;
  unitAmountCents: number;
  amountCents: number;
};

export type InvoiceView = {
  mode: 'stripe' | 'preview';
  status: InvoiceStatus;
  number: string;
  issueDate: string;
  dueDate: string;
  creatorName: string;
  clientName: string;
  clientEmail: string;
  clientBusiness: string;
  clientPhone: string;
  lines: InvoiceLine[];
  totalCents: number;
  amountDueCents: number;
  amountPaidCents: number;
  notes: string;
  terms: string;
  payUrl: string | null;
};

export type NormalizedInvoice = {
  clientName: string;
  clientEmail: string;
  clientBusiness: string;
  clientPhone: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  creatorName: string;
  notes: string;
  terms: string;
  lines: InvoiceLine[];
  totalCents: number;
  idempotencyKey: string;
};

export function statusLabel(status: InvoiceStatus): string {
  switch (status) {
    case 'paid':
      return 'Paid';
    case 'void':
      return 'Void';
    case 'uncollectible':
      return 'Closed';
    case 'preview':
      return 'Preview';
    default:
      return 'Unpaid';
  }
}
