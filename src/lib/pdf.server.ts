import { extractText, getDocumentProxy } from 'unpdf';
import { chunkPages, validatePdf } from './document-rules';
export async function parsePdf(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  validatePdf(file.name, file.size, new TextDecoder().decode(bytes.slice(0, 5)));
  const pdf = await getDocumentProxy(bytes);
  try {
    if (pdf.numPages > 500) throw new Error('This version supports PDFs with up to 500 pages.');
    const { text, totalPages } = await extractText(pdf, { mergePages: false });
    const chunks = chunkPages(text);
    if (!chunks.length) throw new Error('No readable text was found. Scanned PDFs require OCR, which is not supported in this version.');
    if (chunks.length > 1500) throw new Error('This PDF contains too much text for one upload. Split it into smaller PDFs.');
    return { chunks, totalPages };
  } finally { await pdf.loadingTask.destroy(); }
}
