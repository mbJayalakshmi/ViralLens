export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const CHUNK_SIZE = 1800;
export const CHUNK_OVERLAP = 250;
export type Citation = { id: string; document_id: string; version_id: string; name: string; page: number; content: string };
export function validatePdf(name: string, size: number, signature: string) {
  if (!name.toLowerCase().endsWith('.pdf') || signature !== '%PDF-') throw new Error('Please upload a valid PDF file.');
  if (size === 0 || size > MAX_PDF_BYTES) throw new Error('PDFs must be between 1 byte and 20 MB.');
}
export function chunkPages(pages: string[]) {
  const chunks: { page: number; content: string }[] = [];
  pages.forEach((raw, index) => {
    const text = raw.replace(/\u0000/g, '').trim();
    for (let start = 0; start < text.length; start += CHUNK_SIZE - CHUNK_OVERLAP) {
      const content = text.slice(start, start + CHUNK_SIZE).trim();
      if (content) chunks.push({ page: index + 1, content });
      if (start + CHUNK_SIZE >= text.length) break;
    }
  });
  return chunks;
}
export function citedSources(answer: string, sources: Citation[]) {
  const indices = [...answer.matchAll(/\[(\d+)\]/g)].map(match => Number(match[1]) - 1);
  if (indices.some(index => !sources[index])) throw new Error('The answer contained an invalid source reference. Please ask again.');
  return [...new Set(indices)].map(index => sources[index]).filter((source): source is Citation => Boolean(source));
}
