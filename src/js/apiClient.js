const LLM_BASE  = 'http://192.168.191.153:8000';
const LLM_MODEL = 'DeepSeek-V4-Flash';

/**
 * 流式调用 DeepSeek
 * @param {Array}       messages  对话历史
 * @param {Function}    onChunk   每次收到新内容触发，参数为累积全文
 * @param {AbortSignal} signal    传入 AbortController.signal 可中途取消
 */
export async function chatStream(messages, onChunk, signal) {
  const resp = await fetch(`${LLM_BASE}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: LLM_MODEL,
      messages,
      stream: true,
      temperature: 0.7,
      max_tokens: 2048,
    }),
    signal,
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`HTTP ${resp.status}: ${text}`);
  }

  const reader  = resp.body.getReader();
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
          const delta = JSON.parse(payload).choices[0]?.delta?.content || '';
          if (delta) { full += delta; onChunk(full); }
        } catch { /* 忽略非 JSON 行 */ }
      }
    }
  } catch (err) {
    // AbortError 表示用户主动停止，不视为错误，保留已接收内容
    if (err.name !== 'AbortError') throw err;
  } finally {
    reader.cancel();
  }

  return full;
}
