import { describe, expect, it } from 'vitest';
import { answerMessages } from './chat-messages';

describe('Saving a question and answer together', () => {
  it('uses matching fields and non-null citations for both message records', () => {
    const citation = { id: 'chunk-1', document_id: 'doc-1', version_id: 'version-1', name: 'Policy.pdf', page: 3, content: 'Employees receive 20 days of leave.' };
    const messages = answerMessages('conversation-1', 'How much leave?', 'Employees receive 20 days. [1]', [citation]);
    expect(messages).toEqual([
      { conversation_id: 'conversation-1', role: 'user', content: 'How much leave?', citations: [] },
      { conversation_id: 'conversation-1', role: 'assistant', content: 'Employees receive 20 days. [1]', citations: [citation] },
    ]);
    expect(Object.keys(messages[0] ?? {}).sort()).toEqual(Object.keys(messages[1] ?? {}).sort());
  });
});