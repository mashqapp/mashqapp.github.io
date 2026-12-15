// Prompt-builder choices are remembered (user preference), shared by the Home quick card and the full builder.
import { getSetting, setSetting } from './db';
import { DEFAULT_PROMPT_OPTIONS, type PromptOptions } from './prompts';

export interface MockChoice {
  exam: string;
  stream: string;
}

export async function loadPromptOptions(): Promise<PromptOptions> {
  return { ...DEFAULT_PROMPT_OPTIONS, ...(await getSetting<Partial<PromptOptions>>('prompt', {})) };
}

export function savePromptOptions(o: PromptOptions) {
  return setSetting('prompt', o);
}

export async function loadMockChoice(): Promise<MockChoice> {
  return { exam: 'nust-net', stream: 'engineering', ...(await getSetting<Partial<MockChoice>>('mock', {})) };
}

export function saveMockChoice(m: MockChoice) {
  return setSetting('mock', m);
}
