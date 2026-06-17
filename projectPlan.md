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

当前核心任务：
1. 编写侧边栏前端通过 wps.wpp 核心 API 在画布上动态绘制原生 SWOT 矩形并填充文字、锁定企业色的核心 JS 代码。
