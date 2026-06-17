const express = require('express');
const cors    = require('cors');
const axios   = require('axios');
const { buildSwotMessages } = require('./promptTemplates');

const PORT       = process.env.GATEWAY_PORT || 3001;
const LLM_BASE   = process.env.LLM_BASE_URL  || 'http://192.168.191.153:8000';
const LLM_MODEL  = process.env.LLM_MODEL     || 'DeepSeek-V4-Flash';

const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json());

/* ── 健康检查 ── */
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', llm: LLM_BASE, model: LLM_MODEL });
});

/* ── SWOT 生成 ── */
app.post('/api/generate/swot', async (req, res) => {
  const { rawText } = req.body;
  if (!rawText || !rawText.trim()) {
    return res.status(400).json({ error: '请提供 rawText 字段' });
  }

  let llmText;
  try {
    const response = await axios.post(
      `${LLM_BASE}/v1/chat/completions`,
      {
        model: LLM_MODEL,
        messages: buildSwotMessages(rawText),
        temperature: 0.3,
        max_tokens: 1024,
        // 部分兼容层支持 response_format，强制 JSON
        response_format: { type: 'json_object' },
      },
      { timeout: 60000 }
    );
    llmText = response.data.choices[0].message.content.trim();
  } catch (err) {
    const detail = err.response?.data || err.message;
    console.error('[gateway] LLM 调用失败:', detail);
    return res.status(502).json({ error: 'LLM 服务异常', detail });
  }

  // 兼容模型把 JSON 包在 ```json ... ``` 里的情况
  const jsonStr = llmText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');

  let swot;
  try {
    swot = JSON.parse(jsonStr);
  } catch {
    console.error('[gateway] JSON 解析失败，原始内容:', llmText);
    return res.status(502).json({ error: 'AI 返回格式异常，无法解析 JSON', raw: llmText });
  }

  const required = ['strengths', 'weaknesses', 'opportunities', 'threats'];
  const missing  = required.filter(k => !Array.isArray(swot[k]));
  if (missing.length) {
    return res.status(502).json({ error: `AI 返回缺少字段: ${missing.join(', ')}`, raw: swot });
  }

  res.json({ swot });
});

/* ── 全局错误兜底 ── */
app.use((err, _req, res, _next) => {
  console.error('[gateway] 未捕获错误:', err);
  res.status(500).json({ error: '服务内部错误' });
});

app.listen(PORT, () => {
  console.log(`[gateway] 启动成功 → http://localhost:${PORT}`);
  console.log(`[gateway] LLM   → ${LLM_BASE}  model: ${LLM_MODEL}`);
});
