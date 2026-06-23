import React, { useState, useRef, useEffect } from 'react';
import { chatStream, Message } from '../js/apiClient';
import { SYSTEM_PROMPT }       from '../js/systemPrompt';
import { tryParseIntent, looksLikeIntent } from '../js/intentParser';
import { dispatchIntent }      from '../js/renderers';
import { INTENT_LABELS, ChartIntent } from '../js/intentTypes';
import { initSelectionListener } from '../js/selectionUtils';
import './taskpane.css';

const GENERATING_PLACEHOLDER = '⏳ 正在生成图表数据…';

export default function Taskpane() {
  const [messages,  setMessages]  = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error,     setError]     = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef  = useRef<AbortController | null>(null);

  useEffect(() => { initSelectionListener(); }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  /** 更新最后一条 assistant 消息的内容 */
  const setLastMsg = (content: string) =>
    setMessages(prev => {
      const next = [...prev];
      next[next.length - 1] = { role: 'assistant', content };
      return next;
    });

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || isLoading) return;

    setError('');
    setInputText('');

    // 可见消息（不含 system prompt）
    const visibleHistory: Message[] = [
      ...messages,
      { role: 'user', content: text },
    ];

    // 注入 system prompt 后发给 API（不进入消息状态）
    const apiMessages: Message[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...visibleHistory,
    ];

    setMessages([...visibleHistory, { role: 'assistant', content: '' }]);
    setIsLoading(true);

    const controller  = new AbortController();
    abortRef.current  = controller;

    let fullText = '';
    try {
      fullText = await chatStream(
        apiMessages,
        (accumulated) => {
          // 若回复像 JSON 指令，显示友好占位符，不暴露原始 JSON
          setLastMsg(
            looksLikeIntent(accumulated) ? GENERATING_PLACEHOLDER : accumulated,
          );
        },
        controller.signal,
      );
    } catch (err) {
      setError((err as Error).message || '请求失败，请检查 AI 服务是否可达');
      setMessages(prev => {
        const last = prev[prev.length - 1];
        return last?.content ? prev : prev.slice(0, -1);
      });
      return;
    } finally {
      abortRef.current = null;
      setIsLoading(false);
    }

    // ── 尝试解析图表指令 ──────────────────────────────────
    const intent = tryParseIntent(fullText);

    if (!intent) {
      // 普通对话：若占位符残留（中途取消了 JSON 生成），清除它
      setMessages(prev => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last?.role === 'assistant' && last.content === GENERATING_PLACEHOLDER) {
          next[next.length - 1] = { role: 'assistant', content: '（已取消）' };
        }
        return next;
      });
      return;
    }

    // 有合法 intent → 渲染到 WPS 画布
    setLastMsg('⚙️ 正在渲染到幻灯片…');
    try {
      const customMsg = dispatchIntent(intent);
      const successMsg = customMsg ?? (() => {
        if (intent.intent === 'restyle') return '✓ 样式已应用到所选元素';
        const label = intent.intent === 'chart'
          ? ({ line: '折线图', column: '柱状图', bar: '条形图' } as const)[(intent as ChartIntent).chartType]
          : INTENT_LABELS[intent.intent];
        return `✓ ${label} 已插入当前幻灯片`;
      })();
      setLastMsg(successMsg);
    } catch (err) {
      console.error('[render]', err);
      const msg = err instanceof Error ? err.message : String(err);
      setLastMsg(`⚠️ 渲染失败：${msg || '未知错误'}`);
    }
  };

  const handleStop = () => { abortRef.current?.abort(); };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <div className="tp-root">
      <div className="tp-aurora">
        <div className="tp-orb tp-orb--purple" />
        <div className="tp-orb tp-orb--blue" />
        <div className="tp-orb tp-orb--pink" />
      </div>

      {isEmpty ? (
        <div className="tp-greeting-wrap">
          <div className="tp-gem-icon">✦</div>
          <h1 className="tp-hello">你好</h1>
          <p className="tp-subtitle">需要我帮你做什么？</p>
        </div>
      ) : (
        <div className="tp-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`tp-msg tp-msg--${msg.role}`}>
              {msg.role === 'assistant' && <span className="tp-msg-icon">✦</span>}
              <div className="tp-msg-bubble">
                {msg.content}
                {isLoading && i === messages.length - 1 && msg.role === 'assistant' && (
                  <span className="tp-cursor" />
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      )}

      {error && <div className="tp-error">{error}</div>}

      <div className="tp-input-wrap">
        <textarea
          className="tp-textarea"
          placeholder="输入问题，Enter 发送，Shift+Enter 换行…"
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={3}
          disabled={isLoading}
        />
        <div className="tp-input-footer">
          <span className="tp-hint">Shift + Enter 换行</span>
          {isLoading ? (
            <button className="tp-stop" onClick={handleStop}>⏹ 停止</button>
          ) : (
            <button
              className="tp-send"
              onClick={handleSend}
              disabled={!inputText.trim()}
            >
              发送
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
