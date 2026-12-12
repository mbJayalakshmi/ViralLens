import type { Citation } from './document-rules';
import type { TablesInsert } from '@/integrations/supabase/types';

export function answerMessages(conversationId: string, question: string, answer: string, citations: Citation[]): TablesInsert<'messages'>[] {
  return [
    { conversation_id: conversationId, role: 'user', content: question, citations: [] },
    { conversation_id: conversationId, role: 'assistant', content: answer, citations },
  ];
}