/** Stand-ins for stored files: every document opens the same sample PDF, every export the same CSV. */

const line = (x: number, y: number, size: number, words: string) => `BT /F1 ${size} Tf ${x} ${y} Td (${words}) Tj ET`;

/** A plain three-page PDF, written by hand so the app needs no library for it. */
function samplePdf(): string {
  const pages = [1, 2, 3];
  const content = (page: number) => [
    line(60, 720, 22, 'GastroEMR'), line(60, 690, 12, `Sample document - page ${page} of ${pages.length}`),
    ...['This file stands in for a stored document in the dummy data.', 'It holds no patient information.'].map((words, i) => line(60, 640 - i * 20, 12, words)),
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((p) => `${p * 2 + 2} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...pages.flatMap((p) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${p * 2 + 3} 0 R >>`,
      `<< /Length ${content(p).length} >>\nstream\n${content(p)}\nendstream`,
    ]),
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = pdf.length;
  const table = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  return `${pdf}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
}

const PDF = /\/(content|pdf)\/$/;
const EXPORT = /\/(export|835)\/$/;
const PICTURE = /\/(avatar|logo|signature|photo|card\/\w+)\/$/;

/** The file at this address, or undefined when the address is not a file's. */
export function fileAt(url: URL): Response | undefined {
  if (PICTURE.test(url.pathname)) return Response.json({ detail: 'Not found.' }, { status: 404 });
  if (EXPORT.test(url.pathname)) return new Response('Sample export\n', { headers: { 'Content-Type': 'text/csv' } });
  if (!PDF.test(url.pathname)) return undefined;
  const file = new Blob([samplePdf()], { type: 'application/pdf' });
  if (url.searchParams.get('disposition') !== 'url') return new Response(file);
  const address = URL.createObjectURL(file);
  return Response.json({ url: address, preview_url: address, expires_in: 300 });
}
