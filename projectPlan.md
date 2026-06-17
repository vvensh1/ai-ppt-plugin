项目上下文同步文档：企业级本地 AI-PPT 助手 
1. 项目背景与业务痛点
目标场景： 企业内部高频制作重度汇报 PPT/WPS 演示材料。

核心痛点：

前期规划断层： 长文档缺乏顶层大纲设计，各章节逻辑容易脱节，反复重构成本高。

格式对齐地狱： 多人协作或手动排版导致字号乱飞、色彩违背企业 VI、排版重叠，员工 70% 的精力浪费在像素级对齐等体力活上。

变革阻力： 员工高度依赖原生 PPT/WPS 的自由排版与特殊组件，排斥完全脱离原生环境的新网页端系统。

2. 产品形态与设计哲学
产品形态： 原生 WPS / Office 的 Web Add-in（网页任务窗格 / TaskPane）。

交互表现： 零侵入。不改变原有 PPT 界面，仅在右侧弹出一个 Web 侧边栏（基于 Chromium / WebView2 容器）。

核心理念： “内容剥离思考，格式硬性约束”。在右侧侧边栏通过 AI 进行结构化大纲规划，在左侧画布上利用原生 API 自动渲染绝对对齐的组件。

3. 技术架构 (Three-Layer Architecture)
项目采用完全私有化、数据不出网的本地/局域网闭环体系：

宿主应用层 (Host App)： WPS WPP / Microsoft PowerPoint。运行 Canvas 画布与右侧的 Web TaskPane（前端使用 React/Vue 编写）。

本地中台服务层 (Local Gateway)： 基于 Python FastAPI 或 Node.js 的轻量级桌面服务。负责接收前端请求、拼装企业 Prompt 模板、解析 AI 返回的结构化数据，并计算物理排版坐标。

本地大模型层 (Local LLM Engine)： 通过 Ollama 或 vLLM 本地部署的私有化大模型（如 DeepSeek、Qwen 系列）。

4. 核心功能模块与技术实现
A. 大纲沙盒 (Outline Sandbox) —— 解决前期规划
功能： 用户拖入本地多源文档（Word/PDF/Excel），AI 解析并流式吐出树状大纲。用户在侧边栏微调目录后，一键在 PPT 中批量生成带标准标题的原生页面骨架。

B. 文本转原生图形 (Text-to-Native-Diagram) —— 解决特殊组件与对齐
功能： 识别用户输入的文本语义（如流程、时间轴、SWOT、四象限），自动在画布上绘制原生图形。

实现逻辑： * AI 仅做语义分类： 本地模型必须开启 Structured Outputs (JSON Mode)，严格输出标准 JSON 字段（如 SWOT 的四个数组），绝对禁止 AI 乱猜或计算物理坐标。

代码负责物理渲染： 坐标计算、间距、宽高由中台和前端代码（Theme.json 规范）硬编码计算，通过 Shapes.AddShape() 等原生 API 绘制成 PPT 原生可编辑的形状。

C. 格式强约束与一键校准 (Design Lock & Fix All)
设计令牌锁 (Design Tokens Lock)： 企业 VI 视觉色系、字体、字阶强行注入渲染代码，不给模型和用户乱改视觉的机会。

智能磁吸守护 (Smart Snap)： 后台轻量级监听，用户手动挪动原生图形松开鼠标时，算法自动吸附至最近网格并规整字号。

一键全局校准 (Global Fix All)： 批量遍历所有 Slide，一键自动修复文字溢出、重叠、非标色值。

5. 局域网分发与发布策略 (Deployment & Distribution)
为确保全员客户端静默、无感知更新，且代码 100% 不出网，主要采用以下两种企业级分发体系：

在线热更新 + 局域网注册表分发（首选方案）： 研发将 React 打包的静态资源托管于局域网服务器（如 Nginx/IIS），并在根目录配置 jsplugins.xml 索引文件。IT 运维团队通过企业域控（GPO）或安全软件静默向员工电脑写入注册表键值（HKCU\Software\Kingsoft\Office\WPS\Plugins\JSPluginsServer），统一指向该内网 XML 路径。WPS 启动时会自动联网读取并实现热加载，后续功能迭代只需覆盖服务器代码，全员自动无感更新。

纯离线包单机分发（断网环境）： 运行 wpsjs publish 编译为离线 .7z 资源包，利用安装向导（如 Inno Setup）封装为 .exe 安装程序。静默安装时将资源直接释放至本地 %appdata%\Kingsoft\wps\addons\pool\ 目录，WPS 启动时会自动检测并本地加载，实现单机完全离线运行。

6. 阶段目标与当前任务
当前阶段： 处于 MVP（最小可行性产品） 开发周期（预计 2 周）。

---

## 第一阶段任务拆分（MVP · 2 周）

> 目标：完整跑通"用户在侧边栏输入内容 → 本地 AI 解析 → 画布自动绘制原生 SWOT 图"这一核心链路。
> 产出物：可在 WPS 内演示的最小可运行版本。

---

### Sprint 1（第 1 周）：基础设施搭建

#### T1.1 侧边栏 UI 重建
**目标**：将现有脚手架 Demo 替换为业务 UI。

- [ ] 清空 `src/components/taskpane.js` 中的演示内容，重写为功能界面
- [ ] 布局分三区：顶部功能选择栏（仅 SWOT）、中部文本输入区、底部操作按钮
- [ ] 文本输入区支持多行，含占位提示（"请输入 SWOT 四象限的关键词，每行一条…"）
- [ ] 添加"生成图表"按钮，含 loading 状态（禁用 + 转圈）
- [ ] 添加简单的错误提示区（红色文字，接收后端/API 错误）
- [ ] 编写对应 CSS，使用企业主色（待 T1.2 确定 token 后填入）
- [ ] 清理 Redux store 中无用的 Demo action/reducer（`dockLeft`、`dockRight`、`addString` 等）

**关键文件**：`src/components/taskpane.js`、`src/actions/taskpane.js`、`src/reducers/taskpane.js`

---

#### T1.2 设计令牌 + WPS Canvas API 封装
**目标**：将企业 VI 硬编码为常量，封装 SWOT 绘图函数，使业务代码不直接碰原生 API。

- [ ] 新建 `src/js/theme.js`，定义设计令牌常量：
  - 企业主色 / 强调色（4 个象限各一色）
  - 标准字体名称、正文字号、标题字号
  - SWOT 矩形的标准宽高比、边距、圆角半径
- [ ] 新建 `src/js/swotRenderer.js`，实现核心绘图逻辑：
  - `drawSwot(swotData)` — 接收结构化 JSON，在当前激活 Slide 上绘制 2×2 矩阵
  - 坐标计算：以幻灯片宽高为基准，等分四象限，留安全边距
  - 每个象限：先 `Shapes.AddShape()` 绘制矩形背景，再 `AddTextbox()` 插入标题和条目文字
  - 字体、颜色、对齐方式全部从 `theme.js` 读取，不硬编码在此文件
  - 函数末尾调用 `Application.ActiveWindow.View.GotoSlide()` 聚焦到绘制页
- [ ] 在 WPS 开发环境中手动调用 `drawSwot` 验证绘制效果，截图存档

**关键文件**：`src/js/theme.js`（新建）、`src/js/swotRenderer.js`（新建）

---

#### T1.3 本地 AI 网关服务
**目标**：搭建最小化本地中台，对接 Ollama，输出结构化 SWOT JSON。

- [ ] 在项目根目录新建 `server/` 子目录，使用 Node.js + Express 实现（复用已有 JS 生态）
- [ ] 实现单一路由：`POST /api/generate/swot`，接收 `{ rawText: string }`
- [ ] 编写 SWOT Prompt 模板，强制要求模型输出以下 JSON 结构（Structured Output / JSON Mode）：
  ```json
  {
    "strengths": ["...", "..."],
    "weaknesses": ["...", "..."],
    "opportunities": ["...", "..."],
    "threats": ["...", "..."]
  }
  ```
- [ ] 调用 Ollama HTTP API（`POST http://localhost:11434/api/chat`），模型默认使用 `qwen2.5:7b` 或 `deepseek-r1:7b`
- [ ] 对 LLM 返回内容做 JSON 解析与校验，字段缺失时返回 400 + 明确错误信息
- [ ] 配置 CORS，允许来自 `localhost:3889`（Vite dev server）的请求
- [ ] `server/README.md` 注明启动命令与 Ollama 模型安装步骤

**关键文件**：`server/index.js`（新建）、`server/promptTemplates.js`（新建）

---

### Sprint 2（第 2 周）：链路打通与稳定性

#### T1.4 前端与网关通信
**目标**：前端调用网关接口，处理响应，数据流到达绘图层。

- [ ] 在 `.env` 中新增 `VITE_GATEWAY_URL=http://localhost:3001`，前端通过此变量配置请求地址
- [ ] 新建 `src/js/apiClient.js`，封装 `generateSwot(rawText)` 异步函数（axios POST）
- [ ] Redux 中新增异步 action `generateAndDraw`：
  1. 设置 loading 状态
  2. 调用 `apiClient.generateSwot`
  3. 成功后调用 `swotRenderer.drawSwot`
  4. 失败后将错误信息写入 store，UI 展示
- [ ] 连接 UI 的"生成图表"按钮到此 action

**关键文件**：`src/js/apiClient.js`（新建）、`src/actions/taskpane.js`、`src/components/taskpane.js`

---

#### T1.5 端到端联调
**目标**：在真实 WPS 环境中完整跑通全流程。

- [ ] 启动 Ollama + 网关服务 + Vite dev server，在 WPS 中加载插件
- [ ] 输入真实 SWOT 内容（如"某新产品上市分析"），点击生成，验证画布绘制结果
- [ ] 排查坐标偏移、文字溢出、颜色不符等问题并修复
- [ ] 测试边界情况：空输入、网关未启动、LLM 返回非 JSON 格式
- [ ] 记录已知限制（如 WPS 版本兼容性），写入 `server/README.md`

---

#### T1.6 基础稳定性收尾
**目标**：确保 MVP 可向内部用户演示，不崩溃、有基本容错。

- [ ] TaskPane 组件添加 React Error Boundary，捕获渲染异常
- [ ] `swotRenderer.js` 中检测 `Application` 对象是否可用，不在 WPS 环境时打印警告而非抛错
- [ ] 网关服务添加全局错误中间件，任何未捕获异常返回统一格式 `{ error: "..." }`
- [ ] 完成 `.gitignore` 中 `server/node_modules/` 的排除（如 server 独立安装依赖）
- [ ] 更新根目录 `package.json` scripts，添加 `"dev:server": "node server/index.js"` 便于本地开发

---

### 第一阶段完成标准（Definition of Done）

| 验收项 | 验收方式 |
|---|---|
| 点击"开启 AI 侧边栏"，TaskPane 正常弹出 | 手动测试 |
| 侧边栏 UI 呈现功能区，无 Demo 残留内容 | 视觉检查 |
| 输入文本点击生成，网关正确返回结构化 JSON | curl / Postman 测试 |
| WPS 画布上出现 2×2 SWOT 原生矩形，颜色符合 theme.js 定义 | WPS 内截图验证 |
| 网关未启动时，前端显示明确错误提示而非白屏 | 断开网关测试 |
| 所有新增文件已提交，`node_modules` 不入库 | git status 检查 |
