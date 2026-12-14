export class InvoiceRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'InvoiceRequestError';
    this.status = status;
  }
}
