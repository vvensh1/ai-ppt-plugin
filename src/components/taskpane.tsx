import React, { useState, useRef, useEffect } from 'react';
import { chatStream, Message } from '../js/apiClient';
import './taskpane.css';

export default function Taskpane() {
  const [messages,  setMessages]  = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error,     setError]     = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortRef  = useRef<AbortController | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || isLoading) return;

    setError('');
    setInputText('');

    const history: Message[] = [...messages, { role: 'user', content: text }];
    setMessages([...history, { role: 'assistant', content: '' }]);
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await chatStream(
        history,
        (accumulated) => {
          setMessages(prev => {
            const next = [...prev];
            next[next.length - 1] = { role: 'assistant', content: accumulated };
            return next;
          });
        },
        controller.signal,
      );
    } catch (err) {
      setError((err as Error).message || '请求失败，请检查 AI 服务是否可达');
      setMessages(prev => {
        const last = prev[prev.length - 1];
        return last?.content ? prev : prev.slice(0, -1);
      });
    } finally {
      abortRef.current = null;
      setIsLoading(false);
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
