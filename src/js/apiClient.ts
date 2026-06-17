const LLM_BASE  = 'http://192.168.191.153:8000';
const LLM_MODEL = 'DeepSeek-V4-Flash';

export interface Message {
  role:    'user' | 'assistant' | 'system';
  content: string;
}

/**
 * 流式调用 DeepSeek，每收到新内容触发 onChunk(累积全文)
 * 传入 AbortController.signal 可中途停止
 */
export async function chatStream(
  messages: Message[],
  onChunk:  (accumulated: string) => void,
  signal?:  AbortSignal,
): Promise<string> {
  const resp = await fetch(`${LLM_BASE}/v1/chat/completions`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model:      LLM_MODEL,
      messages,
      stream:     true,
      temperature: 0.7,
      max_tokens:  2048,
    }),
    signal,
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`HTTP ${resp.status}: ${text}`);
  }

  const reader  = resp.body!.getReader();
  const decoder = new TextDecoder();
  let full = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const raw = decoder.decode(value, { stream: true });
      for (const line of raw.split('\n')) {
        if (!line.startsWith('data: ')) continue;
        const payload = line.slice(6).trim();
        if (payload === '[DONE]') continue;
        try {
          const delta = (JSON.parse(payload) as {
            choices: Array<{ delta: { content?: string } }>;
          }).choices[0]?.delta?.content ?? '';
          if (delta) { full += delta; onChunk(full); }
        } catch { /* 忽略非 JSON 行 */ }
      }
    }
  } catch (err) {
    // AbortError = 用户主动停止，保留已接收内容，不向上抛
    if ((err as Error).name !== 'AbortError') throw err;
  } finally {
    reader.cancel();
  }

  return full;
}
