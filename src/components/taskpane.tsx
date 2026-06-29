import React, { useState, useRef, useEffect } from 'react';
import { chatStream, Message } from '../js/apiClient';
import { SYSTEM_PROMPT }       from '../js/systemPrompt';
import { tryParseIntent, looksLikeIntent } from '../js/intentParser';
import { dispatchIntent }      from '../js/renderers';
import { INTENT_LABELS, ChartIntent } from '../js/intentTypes';
import { initSelectionListener } from '../js/selectionUtils';
import './taskpane.css';

const GENERATING_PLACEHOLDER = '⏳ 正在生成图表数据…';

const PRESET_PROMPTS = [
  { label: '统一 PPT 样式', text: '帮我统一当前 PPT 所有幻灯片的字体、颜色和排版风格' },
  { label: '生成数据表格', text: '生成一个示例数据表格，包含表头和 5 行数据' },
  { label: '插入折线图', text: '根据以下数据生成一个折线图：2020年100、2021年150、2022年120、2023年200、2024年280' },
  { label: '制作时间轴', text: '为我生成一个项目时间轴，包含需求分析、设计、开发、测试、上线五个阶段' },
  { label: 'SWOT 分析', text: '帮我生成一个产品的 SWOT 分析图，包含优势、劣势、机会和威胁四个象限' },
  { label: '优化标题样式', text: '帮我优化当前幻灯片的标题样式，使其更加突出醒目' },
];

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

  const setLastMsg = (content: string) =>
    setMessages(prev => {
      const next = [...prev];
      next[next.length - 1] = { role: 'assistant', content };
      return next;
    });

  const sendText = async (text: string) => {
    if (!text || isLoading) return;

    setError('');
    setInputText('');

    const visibleHistory: Message[] = [
      ...messages,
      { role: 'user', content: text },
    ];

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

    const intent = tryParseIntent(fullText);

    if (!intent) {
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

    setLastMsg('⚙️ 正在渲染到幻灯片…');
    try {
      const customMsg = await dispatchIntent(intent, (current, total) => {
        setLastMsg(`⚙️ 正在处理第 ${current} / ${total} 页…`);
      });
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

  const handleSend = () => sendText(inputText.trim());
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
      {isEmpty ? (
        <div className="tp-greeting-wrap">
          <div className="tp-logo-area">
            <div className="tp-gem-icon">✦</div>
            <h1 className="tp-hello">CNPED AI</h1>
            <p className="tp-subtitle">智能 PPT 助手，让演示更高效</p>
          </div>

          <div className="tp-preset-section">
            <p className="tp-preset-label">快速开始</p>
            <div className="tp-preset-grid">
              {PRESET_PROMPTS.map((p) => (
                <button
                  key={p.label}
                  className="tp-preset-card"
                  onClick={() => sendText(p.text)}
                >
                  <span className="tp-preset-card-text">{p.label}</span>
                </button>
              ))}
            </div>
          </div>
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

      <div className="tp-input-outer">
        <div className="tp-input-glow" />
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
    </div>
  );
}
