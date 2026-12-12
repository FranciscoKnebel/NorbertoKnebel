import { createRequire } from 'node:module';
import { buffer } from 'node:stream/consumers';
import PDFDocument from 'pdfkit';
import type { APIRoute } from 'astro';
import type { Lang } from '../../types';
import { cvData } from '../../lib/cv';

export function getStaticPaths() {
  return (['en', 'pt'] as const).map((lang) => ({
    params: { file: 'norberto-knebel-' + lang },
    props: { lang },
  }));
}

const ink = '#151f30';
const muted = '#495362';
const accent = '#ab3219';
const margin = 44;
const resolve = createRequire(import.meta.url).resolve;

export const GET: APIRoute<{ lang: Lang }> = async ({ props, site }) => {
  const cv = cvData(props.lang, site!);
  const doc = new PDFDocument({
    size: 'A4',
    margin,
    lang: cv.lang === 'pt' ? 'pt-BR' : 'en',
    bufferPages: true,
    info: { Title: cv.name + ' | ' + cv.label, Author: cv.name, Subject: cv.description },
  });
  const bytes = buffer(doc);
  doc.registerFont('Body', resolve('@fontsource/geist/files/geist-latin-400-normal.woff'));
  doc.registerFont('Bold', resolve('@fontsource/geist/files/geist-latin-600-normal.woff'));
  doc.registerFont(
    'Display',
    resolve('@fontsource/newsreader/files/newsreader-latin-500-normal.woff'),
  );
  const right = doc.page.width - margin;
  const width = right - margin;
  const bottom = doc.page.height - 57;

  function rule(y: number) {
    doc.moveTo(margin, y).lineTo(right, y).lineWidth(0.7).stroke('#ced1d2');
  }
  function side(text: string, y: number, link?: string) {
    doc.font('Body').fontSize(9.5).fillColor(muted);
    doc.text(text, right - doc.widthOfString(text), y, { lineBreak: false, link });
  }

  for (const [index, sections] of cv.pages.entries()) {
    if (index) doc.addPage();
    doc
      .moveTo(margin, margin - 11)
      .lineTo(margin + 34, margin - 11)
      .lineWidth(1.7)
      .stroke('#eb4927');
    doc
      .font('Display')
      .fontSize(27)
      .fillColor(ink)
      .text(cv.name, margin, margin + 2);
    side(cv.email, margin + 1, 'mailto:' + cv.email);
    side(cv.home.host, margin + 16, cv.home.href);
    doc
      .font('Body')
      .fontSize(10.5)
      .fillColor(muted)
      .text(cv.role, margin, margin + 32);
    doc
      .fontSize(9.25)
      .fillColor(accent)
      .text(cv.orcid.label, margin, margin + 49, { link: cv.orcid.href, lineBreak: false })
      .text(cv.lattes.label, margin + 145, margin + 49, { link: cv.lattes.href, lineBreak: false });
    let y = margin + 90;
    if (!index) {
      doc
        .font('Body')
        .fontSize(11.1)
        .fillColor(ink)
        .text(cv.research, margin, margin + 75, { width, lineGap: 1.5 });
      y = doc.y + 24;
    }
    for (const { heading, entries } of sections) {
      rule(y - 8);
      doc.font('Display').fontSize(18).fillColor(accent).text(heading, margin, y);
      y = doc.y + 9;
      for (const { title, date, detail, href, note } of entries) {
        if (date) side(date, y + 1);
        doc
          .font('Bold')
          .fontSize(11.4)
          .fillColor(ink)
          .text(title.normalize('NFC'), margin, y, {
            width: width - (date ? (date.length > 4 ? 86 : 42) : 0),
            link: href ? new URL(href, site).href : undefined,
          });
        doc
          .font('Body')
          .fontSize(10.25)
          .fillColor(muted)
          .text(detail.normalize('NFC'), margin, doc.y + 3, { width, lineGap: 1.2 });
        if (note)
          doc.fontSize(9.5).text(note.normalize('NFC'), margin, doc.y + 2, { width, lineGap: 1 });
        y = doc.y + (index ? 15 : 20);
      }
      y += 13;
    }

    if (doc.bufferedPageRange().count !== index + 1 || doc.y > bottom - 15) {
      throw new Error(
        'CV exceeds the available page height (' +
          cv.lang +
          ', page ' +
          (index + 1) +
          ', bottom ' +
          doc.y +
          ')',
      );
    }
    rule(bottom);
    const url = index === 0 ? cv.url : cv.catalog;
    doc
      .font('Body')
      .fontSize(9.5)
      .fillColor(accent)
      .text(url.host + url.pathname, margin, bottom + 10, { link: url.href, lineBreak: false });
    side(index + 1 + ' / ' + cv.pages.length, bottom + 10);
  }
  doc.end();
  return new Response(new Uint8Array(await bytes), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Language': cv.lang },
  });
};
