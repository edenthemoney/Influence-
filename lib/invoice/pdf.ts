import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { BRAND } from './brand';
import { formatLongDate } from './dates';
import { formatQty, formatUsd } from './money';
import { statusLabel, type InvoiceView } from './types';

const PAGE_W = 612;
const PAGE_H = 792;
const M = 46;
const BLACK = rgb(0.031, 0.031, 0.031);
const GOLD = rgb(0.788, 0.663, 0.431);
const INK = rgb(0.09, 0.08, 0.07);
const MUTED = rgb(0.36, 0.33, 0.29);
const RULE = rgb(0.91, 0.886, 0.84);
const PAPER = rgb(1, 1, 1);

type Ctx = {
  doc: PDFDocument;
  page: PDFPage;
  pages: PDFPage[];
  y: number;
  font: PDFFont;
  bold: PDFFont;
  view: InvoiceView;
};

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        current = next;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines.length ? lines : [''];
}

function drawRight(page: PDFPage, text: string, right: number, y: number, size: number, font: PDFFont, color = INK) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: right - width, y, size, font, color });
}

function trackedWidth(text: string, size: number, font: PDFFont, tracking: number) {
  let width = 0;
  for (const char of text) width += font.widthOfTextAtSize(char, size) + tracking;
  return width - (text.length ? tracking : 0);
}

function drawTracked(page: PDFPage, text: string, x: number, y: number, size: number, font: PDFFont, color: ReturnType<typeof rgb>, tracking: number) {
  let cursor = x;
  for (const char of text) {
    page.drawText(char, { x: cursor, y, size, font, color });
    cursor += font.widthOfTextAtSize(char, size) + tracking;
  }
}

function addPage(ctx: Ctx, continued: boolean) {
  ctx.page = ctx.doc.addPage([PAGE_W, PAGE_H]);
  ctx.pages.push(ctx.page);
  ctx.page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: PAPER });
  if (continued) {
    ctx.page.drawRectangle({ x: 0, y: PAGE_H - 48, width: PAGE_W, height: 48, color: BLACK });
    ctx.page.drawRectangle({ x: 0, y: PAGE_H - 52, width: PAGE_W, height: 4, color: GOLD });
    drawTracked(ctx.page, 'INFLUENCE', M, PAGE_H - 32, 14, ctx.bold, GOLD, 1.6);
    drawRight(ctx.page, ctx.view.number, PAGE_W - M, PAGE_H - 30, 11, ctx.bold, GOLD);
    ctx.y = PAGE_H - 78;
  } else {
    ctx.page.drawRectangle({ x: 0, y: PAGE_H - 108, width: PAGE_W, height: 108, color: BLACK });
    ctx.page.drawRectangle({ x: 0, y: PAGE_H - 112, width: PAGE_W, height: 4, color: GOLD });
    const word = 'INFLUENCE';
    const wordWidth = trackedWidth(word, 22, ctx.bold, 3.2);
    drawTracked(ctx.page, word, (PAGE_W - wordWidth) / 2, PAGE_H - 58, 22, ctx.bold, GOLD, 3.2);
    const sub = 'CREATORS MARKETING';
    const subWidth = trackedWidth(sub, 11, ctx.bold, 1.8);
    drawTracked(ctx.page, sub, (PAGE_W - subWidth) / 2, PAGE_H - 84, 11, ctx.bold, GOLD, 1.8);
    ctx.y = PAGE_H - 140;
  }
}

function ensure(ctx: Ctx, needed: number) {
  if (ctx.y - needed < 56) addPage(ctx, true);
}

function drawParties(ctx: Ctx) {
  const { page, view, font, bold } = ctx;
  const left = M;
  const right = 330;
  page.drawText('FROM', { x: left, y: ctx.y, size: 11, font: bold, color: GOLD });
  page.drawText('BILL TO', { x: right, y: ctx.y, size: 11, font: bold, color: GOLD });
  const from = [
    BRAND.legalName,
    BRAND.city,
    BRAND.website,
    BRAND.email,
    BRAND.phone,
  ];
  const bill = [
    view.clientName,
    view.clientBusiness,
    view.clientEmail,
    view.clientPhone,
  ].filter(Boolean);
  const rowH = 16;
  from.forEach((line, index) => {
    page.drawText(line, {
      x: left,
      y: ctx.y - 20 - index * rowH,
      size: 11,
      font: index === 0 ? bold : font,
      color: INK,
    });
  });
  bill.forEach((line, index) => {
    const lines = wrap(line, index === 0 ? bold : font, 11, 220);
    let y = ctx.y - 20 - index * rowH;
    lines.forEach((part) => {
      page.drawText(part, { x: right, y, size: 11, font: index === 0 ? bold : font, color: INK });
      y -= 14;
    });
  });
  ctx.y -= 20 + Math.max(from.length, bill.length) * rowH + 18;
}

function drawMeta(ctx: Ctx) {
  const cells = [
    ['Number', ctx.view.number],
    ['Issued', formatLongDate(ctx.view.issueDate)],
    ['Due', formatLongDate(ctx.view.dueDate)],
    ['Status', statusLabel(ctx.view.status)],
  ];
  const width = (PAGE_W - M * 2) / cells.length;
  const height = 46;
  ensure(ctx, height + 8);
  cells.forEach((cell, index) => {
    const x = M + index * width;
    ctx.page.drawRectangle({ x, y: ctx.y - height, width, height, borderColor: RULE, borderWidth: 1, color: rgb(0.985, 0.98, 0.97) });
    ctx.page.drawText(cell[0].toUpperCase(), { x: x + 10, y: ctx.y - 16, size: 10, font: ctx.bold, color: MUTED });
    const value = wrap(cell[1], ctx.bold, 11, width - 18)[0] || '';
    ctx.page.drawText(value, { x: x + 10, y: ctx.y - 34, size: 11, font: ctx.bold, color: INK });
  });
  ctx.y -= height + 22;
}

function drawTable(ctx: Ctx) {
  const descW = 250;
  const qtyX = 318;
  const rateX = 400;
  const amountRight = PAGE_W - M;
  const headerH = 26;
  ensure(ctx, headerH + 30);
  ctx.page.drawRectangle({ x: M, y: ctx.y - headerH, width: PAGE_W - M * 2, height: headerH, color: BLACK });
  const labelY = ctx.y - 17;
  ctx.page.drawText('DESCRIPTION', { x: M + 10, y: labelY, size: 10, font: ctx.bold, color: GOLD });
  ctx.page.drawText('QTY', { x: qtyX, y: labelY, size: 10, font: ctx.bold, color: GOLD });
  ctx.page.drawText('RATE', { x: rateX, y: labelY, size: 10, font: ctx.bold, color: GOLD });
  drawRight(ctx.page, 'AMOUNT', amountRight - 10, labelY, 10, ctx.bold, GOLD);
  ctx.y -= headerH;

  ctx.view.lines.forEach((line, index) => {
    const descLines = wrap(line.description, ctx.font, 11, descW);
    const rowH = Math.max(28, 12 + descLines.length * 15);
    ensure(ctx, rowH);
    if (index % 2 === 0) {
      ctx.page.drawRectangle({ x: M, y: ctx.y - rowH, width: PAGE_W - M * 2, height: rowH, color: rgb(0.985, 0.98, 0.97) });
    }
    descLines.forEach((part, lineIndex) => {
      ctx.page.drawText(part, { x: M + 10, y: ctx.y - 18 - lineIndex * 15, size: 11, font: ctx.font, color: INK });
    });
    const mid = ctx.y - 18;
    ctx.page.drawText(formatQty(line.quantity), { x: qtyX, y: mid, size: 11, font: ctx.font, color: INK });
    ctx.page.drawText(formatUsd(line.unitAmountCents), { x: rateX, y: mid, size: 11, font: ctx.font, color: INK });
    drawRight(ctx.page, formatUsd(line.amountCents), amountRight - 10, mid, 11, ctx.bold, INK);
    ctx.y -= rowH;
  });
  ctx.y -= 16;
}

function drawTotals(ctx: Ctx) {
  ensure(ctx, 78);
  const right = PAGE_W - M;
  ctx.page.drawText('Creator', { x: M, y: ctx.y, size: 11, font: ctx.bold, color: MUTED });
  ctx.page.drawText(ctx.view.creatorName, { x: M, y: ctx.y - 16, size: 12, font: ctx.bold, color: INK });
  drawRight(ctx.page, 'Subtotal', right - 120, ctx.y, 11, ctx.font, MUTED);
  drawRight(ctx.page, formatUsd(ctx.view.totalCents), right, ctx.y, 11, ctx.font, INK);
  ctx.page.drawRectangle({ x: right - 160, y: ctx.y - 28, width: 160, height: 1.5, color: GOLD });
  drawRight(ctx.page, 'Total', right - 120, ctx.y - 48, 13, ctx.bold, INK);
  drawRight(ctx.page, formatUsd(ctx.view.amountDueCents && ctx.view.status === 'unpaid' ? ctx.view.amountDueCents : ctx.view.totalCents), right, ctx.y - 50, 16, ctx.bold, INK);
  ctx.y -= 78;
}

function drawBlock(ctx: Ctx, label: string, text: string) {
  if (!text) return;
  const lines = wrap(text, ctx.font, 11, PAGE_W - M * 2);
  ensure(ctx, 24 + lines.length * 15);
  ctx.page.drawText(label, { x: M, y: ctx.y, size: 11, font: ctx.bold, color: GOLD });
  lines.forEach((line, index) => {
    ctx.page.drawText(line, { x: M, y: ctx.y - 18 - index * 15, size: 11, font: ctx.font, color: INK });
  });
  ctx.y -= 28 + lines.length * 15;
}

function drawFooters(ctx: Ctx) {
  const total = ctx.pages.length;
  const label = `${BRAND.legalName}   ${BRAND.website}   ${BRAND.phone}`;
  ctx.pages.forEach((page, index) => {
    page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: 34, color: BLACK });
    page.drawText(label, { x: M, y: 13, size: 10, font: ctx.bold, color: GOLD });
    const pages = `${index + 1} / ${total}`;
    drawRight(page, pages, PAGE_W - M, 13, 10, ctx.bold, GOLD);
  });
}

export async function renderInvoicePdf(view: InvoiceView): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Invoice ${view.number}`);
  doc.setAuthor(BRAND.legalName);
  doc.setSubject(`Invoice ${view.number}`);
  doc.setCreator(BRAND.legalName);
  const ctx: Ctx = {
    doc,
    page: null as unknown as PDFPage,
    pages: [],
    y: 0,
    font: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    view,
  };
  addPage(ctx, false);
  drawParties(ctx);
  drawMeta(ctx);
  drawTable(ctx);
  drawTotals(ctx);
  drawBlock(ctx, 'NOTES', view.notes);
  drawBlock(ctx, 'TERMS', view.terms);
  if (view.status === 'preview') {
    drawBlock(ctx, 'NOTICE', 'Preview copy. Not a request for payment.');
  }
  if (view.status === 'paid') {
    const page = ctx.pages[0];
    page.drawText('PAID', {
      x: 430,
      y: 560,
      size: 28,
      font: ctx.bold,
      color: GOLD,
      rotate: degrees(-18),
      opacity: 0.9,
    });
  }
  drawFooters(ctx);
  return doc.save();
}
