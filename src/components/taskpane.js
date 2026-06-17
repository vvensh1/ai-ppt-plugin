import React, { useState } from 'react';
import './taskpane.css';

export default function Taskpane() {
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleGenerate = () => {
    if (!inputText.trim() || isLoading) return;
    // TODO T1.4: 接入 AI 网关
    console.log('[TaskPane] generate:', inputText);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      handleGenerate();
    }
  };

  return (
    <div className="tp-root">
      <div className="tp-aurora">
        <div className="tp-orb tp-orb--purple" />
        <div className="tp-orb tp-orb--blue" />
        <div className="tp-orb tp-orb--pink" />
      </div>

      <div className="tp-body">
        <div className="tp-greeting">
          <div className="tp-gem-icon">✦</div>
          <h1 className="tp-hello">你好</h1>
          <p className="tp-subtitle">需要我帮你做什么？</p>
        </div>

        <div className="tp-chips">
          <button className="tp-chip tp-chip--active">SWOT 分析</button>
          <button className="tp-chip tp-chip--soon" disabled>大纲生成</button>
          <button className="tp-chip tp-chip--soon" disabled>图表制作</button>
        </div>
      </div>

      <div className="tp-input-wrap">
        <textarea
          className="tp-textarea"
          placeholder="描述你的内容，AI 将自动生成图表…"
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <div className="tp-input-footer">
          <span className="tp-hint">Ctrl + Enter 发送</span>
          <button
            className={`tp-send${isLoading ? ' tp-send--loading' : ''}`}
            onClick={handleGenerate}
            disabled={!inputText.trim() || isLoading}
          >
            {isLoading ? '生成中…' : '生成'}
          </button>
        </div>
      </div>
    </div>
  );
}
