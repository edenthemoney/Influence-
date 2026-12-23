import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { createLeadRateLimiter, hasValidContact, leadSpamReason } from '@/lib/leads/spam';

const GOLD = '#c9a96e';
const allowLeadRequest = createLeadRateLimiter();

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(req: Request) {
  const ip = req.headers.get('x-nf-client-connection-ip')
    || req.headers.get('x-forwarded-for')?.split(',').pop()?.trim()
    || 'unknown';
  if (!allowLeadRequest(ip)) {
    return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid lead submission' }, { status: 400 });
  }
  const spamReason = leadSpamReason(body);
  if (spamReason) {
    console.log('Lead spam filtered:', spamReason);
    return NextResponse.json({ success: true });
  }
  if (!hasValidContact(body)) {
    return NextResponse.json({ error: 'Check your email address and phone number.' }, { status: 400 });
  }

  try {
    const { name, source, serviceType, packageName, packagePrice, step, modelPreference, notes } = body;
    const email: string | undefined = body.email?.trim() || undefined;
    const phone: string | undefined = body.phone?.trim() || undefined;

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });

    const row = (label: string, value: string) => `
      <tr>
        <td style="padding:10px 0;color:#888;font-size:11px;letter-spacing:2px;text-transform:uppercase;width:140px;vertical-align:top;">${label}</td>
        <td style="padding:10px 0;color:#fff;font-size:14px;font-weight:500;">${value || '—'}</td>
      </tr>`;

    const isAbandoned = source === 'abandoned_checkout';
    const subject = isAbandoned
      ? `🚨 Abandoned Checkout — ${name || phone || email}`
      : `📱 New Lead Captured — ${name || phone || email}`;

    const htmlEmail = `
    <div style="font-family:'Helvetica Neue',Arial,sans-serif;max-width:600px;margin:0 auto;background:#0a0a0a;color:#fff;border:1px solid #222;">
      <div style="padding:32px 32px 24px;border-bottom:1px solid #222;">
        <p style="font-size:10px;letter-spacing:4px;text-transform:uppercase;color:${isAbandoned ? '#ef4444' : GOLD};margin:0 0 8px;">${isAbandoned ? '⚠ Abandoned Checkout — Follow Up Now' : '📱 New Lead'}</p>
        <h1 style="font-size:28px;font-weight:300;font-style:italic;margin:0;color:#fff;">${escapeHtml(name) || 'Unknown'}</h1>
      </div>
      <div style="padding:24px 32px;border-bottom:1px solid #222;">
        <table style="width:100%;border-collapse:collapse;">
          ${row('Name', escapeHtml(name))}
          ${row('Phone', phone ? `<a href="tel:${escapeHtml(phone)}" style="color:${GOLD};text-decoration:none;">${escapeHtml(phone)}</a>` : '—')}
          ${row('Email', email ? `<a href="mailto:${escapeHtml(email)}" style="color:${GOLD};text-decoration:none;">${escapeHtml(email)}</a>` : '—')}
          ${row('Source', escapeHtml(source || 'marketplace_popup'))}
          ${serviceType ? row('Service Interest', escapeHtml(serviceType)) : ''}
          ${packageName ? row('Package', escapeHtml(packageName)) : ''}
          ${packagePrice ? row('Price', `$${Number(packagePrice).toLocaleString()}`) : ''}
          ${modelPreference ? row('Model Preference', escapeHtml(modelPreference)) : ''}
          ${notes ? row('Notes', escapeHtml(notes)) : ''}
          ${step !== undefined ? row('Dropped at Step', `Step ${escapeHtml(step)} of 4`) : ''}
        </table>
      </div>
      ${isAbandoned ? `
      <div style="padding:24px 32px;background:#1a0a0a;border-bottom:1px solid #333;">
        <p style="color:#ef4444;font-size:13px;font-weight:600;margin:0 0 6px;">📞 Follow up ASAP</p>
        <p style="color:#aaa;font-size:12px;margin:0;">This person selected a package (${escapeHtml(packageName || 'unknown')}) but didn't complete checkout. Call or text them at <strong style="color:#fff;">${escapeHtml(phone || email)}</strong> to close the booking.</p>
      </div>` : ''}
      <div style="padding:24px 32px;">
        <p style="color:#555;font-size:12px;margin:0;">Captured at ${new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })} ET</p>
      </div>
    </div>`;

    await transporter.sendMail({
      from: `"Influence Leads" <${process.env.GMAIL_USER}>`,
      to: `${process.env.GMAIL_USER}, alphatrustsolutions@gmail.com`,
      subject,
      html: htmlEmail,
    });

    // Ping Make.com webhook for real-time follow-up automation
    if (process.env.MAKE_LEADS_WEBHOOK_URL) {
      try {
        await fetch(process.env.MAKE_LEADS_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, phone, source, serviceType, packageName, packagePrice, step, modelPreference, notes, timestamp: new Date().toISOString() }),
        });
      } catch {
        // Non-fatal — don't block the response if Make.com is down
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Lead save error:', error);
    return NextResponse.json({ error: 'Failed to save lead', details: error.message }, { status: 500 });
  }
}
