import type { TutorMessage } from '@/lib/types';

const PREFIX = 'mathtoml:tutor:thread:';
const MAX_MESSAGES_PER_THREAD = 40;

export function loadTutorThread(threadKey: string): TutorMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${threadKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TutorMessage[]).slice(-MAX_MESSAGES_PER_THREAD) : [];
  } catch {
    return [];
  }
}

export function saveTutorThread(threadKey: string, messages: TutorMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${PREFIX}${threadKey}`,
      JSON.stringify(messages.slice(-MAX_MESSAGES_PER_THREAD))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearTutorThread(threadKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${PREFIX}${threadKey}`);
  } catch {
    // Ignore storage errors
  }
}
