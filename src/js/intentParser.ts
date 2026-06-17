import { IntentPayload } from './intentTypes';

/** 从 AI 回复文本中尝试解析图表指令，失败返回 null */
export function tryParseIntent(text: string): IntentPayload | null {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned.startsWith('{')) return null;

  try {
    const parsed = JSON.parse(cleaned) as { intent?: string; data?: unknown };
    if (typeof parsed.intent !== 'string' || parsed.data == null) return null;
    return parsed as IntentPayload;
  } catch {
    return null;
  }
}

/** 流式接收时，用于判断当前是否正在输出 JSON 指令 */
export function looksLikeIntent(partial: string): boolean {
  return partial.trimStart().startsWith('{');
}
