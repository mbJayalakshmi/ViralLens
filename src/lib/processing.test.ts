import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  streamResponse: vi.fn(),
  extractText: vi.fn(),
  getDocumentProxy: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock('@lovable.dev/ai-gateway', () => ({
  streamResponse: mocks.streamResponse,
  generateEmbeddings: vi.fn(),
  GatewayError: class extends Error {},
}));
vi.mock('unpdf', () => ({ extractText: mocks.extractText, getDocumentProxy: mocks.getDocumentProxy }));

import { answerQuestion } from './ai.server';
import { parsePdf } from './pdf.server';

const source = { id: 'chunk', document_id: 'doc', version_id: 'version', name: 'Policy.pdf', page: 1, content: 'Leave is 20 days.' };
const file = new File(['%PDF-test'], 'Policy.pdf', { type: 'application/pdf' });
Object.defineProperty(file, 'arrayBuffer', { value: async () => new TextEncoder().encode('%PDF-test').buffer });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.destroy.mockResolvedValue(undefined);
  mocks.getDocumentProxy.mockResolvedValue({ numPages: 1, loadingTask: { destroy: mocks.destroy } });
});

describe('PDF resource cleanup', () => {
  it('destroys the loading task after extracting page text', async () => {
    mocks.extractText.mockResolvedValue({ text: ['Leave is 20 days.'], totalPages: 1 });
    await expect(parsePdf(file)).resolves.toEqual({ chunks: [{ page: 1, content: 'Leave is 20 days.' }], totalPages: 1 });
    expect(mocks.destroy).toHaveBeenCalledOnce();
  });

  it('destroys the loading task when extraction fails', async () => {
    mocks.extractText.mockRejectedValue(new Error('Unreadable PDF'));
    await expect(parsePdf(file)).rejects.toThrow('Unreadable PDF');
    expect(mocks.destroy).toHaveBeenCalledOnce();
  });
});

describe('AI stream lifecycle', () => {
  it('accepts a completed answer with a real source reference', async () => {
    mocks.streamResponse.mockResolvedValue((async function* () {
      yield { type: 'response.output_text.delta', delta: 'Leave is 20 days. [1]' };
      yield { type: 'response.completed' };
    })());
    await expect(answerQuestion('How much leave?', [source], [])).resolves.toEqual({ answer: 'Leave is 20 days. [1]', citations: [source] });
  });

  it('rejects an incomplete response', async () => {
    mocks.streamResponse.mockResolvedValue((async function* () { yield { type: 'response.incomplete' }; })());
    await expect(answerQuestion('How much leave?', [source], [])).rejects.toThrow('AI answer did not complete.');
  });

  it('propagates failures thrown by the SDK stream', async () => {
    mocks.streamResponse.mockResolvedValue((async function* () { throw new Error('Gateway stream failed'); yield; })());
    await expect(answerQuestion('How much leave?', [source], [])).rejects.toThrow('Gateway stream failed');
  });
});