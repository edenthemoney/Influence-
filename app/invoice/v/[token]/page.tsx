import { InvoiceRequestError } from '@/lib/invoice/errors';
import { readInvoice } from '@/lib/invoice/service';
import ClientInvoice from './ClientInvoice';

export const dynamic = 'force-dynamic';

export default async function InvoiceViewPage({ params }: { params: { token: string } }) {
  try {
    const invoice = await readInvoice(params.token);
    return <ClientInvoice initial={invoice} token={params.token} />;
  } catch (error) {
    const message = error instanceof InvoiceRequestError ? error.message : 'This invoice link is not valid.';
    return (
      <main className="min-h-screen bg-[#080808] px-6 py-20 text-white">
        <p className="text-[18px] font-bold tracking-[0.22em] text-[#c9a96e]">INFLUENCE</p>
        <h1 className="mt-8 text-[28px] font-bold">{message}</h1>
      </main>
    );
  }
}
