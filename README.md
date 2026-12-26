# Local CDP Scripts

一组从本机收集并脱敏的 Chrome DevTools Protocol（CDP）脚本，用于通过已启动的浏览器或本地 CDP 代理操作页面、读取内容、发送文本和做基础连通性探测。核心脚本仅使用 Node.js 内置模块（Node 22+ 提供原生 `fetch` / `WebSocket`），不需要安装依赖，也不包含任何账号、Cookie、Token、本机用户名、内网地址、浏览器 endpoint ID、target ID 或会话 URL。

## 目录结构

- `lib/cdp.mjs`：最小 CDP HTTP/WebSocket 驱动（`listTargets`、`newTab`、`closeTab`、`attach`）。
- `scripts/`
  - `cdp-list-targets.mjs`：列出浏览器页面 target（支持 HTTP `/json/list` 或浏览器级 WebSocket）。
  - `dsh-send.mjs`：向已打开的编辑器页面写入文本并提交。
  - `gemini-*.mjs`：针对 Gemini 网页界面的 CDP 辅助脚本（探测 DOM、发送文本、等待回复、抽取回复、上传并发送）。选择器可能随页面更新失效。
  - `ryuu.mjs`：通过 CDP 驱动真实 Chrome 访问页面的流程工具（启动、页面导航、读取按钮/跳转、文件下载辅助）。
- `tests/edge-cdp-daemon/`
  - `probe-http.mjs`、`http-debug.mjs`：CDP 端点 HTTP 行为探测。
  - `events.mjs`、`page-caps.mjs`、`page-compare.mjs`、`parity.mjs`、`ws-probe.mjs`：浏览器级/页面级 WebSocket 与代理一致性探测。
  - `daemon-v2-test.mjs`：本地 CDP 代理的 mock 回归测试（需自行提供可执行文件路径）。
- `collected/`：从本机用户目录、AppData、E 盘及系统 Temp 补充收集的历史 CDP 自动化脚本（合计约 497 个文件），按来源/用途归档，均做过脱敏处理：
  - `collected/workbuddy-browser/`、`collected/workbuddy-tests/`：WorkBuddy 浏览器实验脚本（拖拽、上传、验证码页、回归脚本）。
  - `collected/edge-cdp-daemon/`：本机临时目录中一份完整的 CDP 代理源码快照（C++/Node/Python 实现、测试与 CI 配置）；`edge-cdp-daemon-legacy/` 为旧版快照对比。
  - `collected/doubao-browser/`：豆包工作区通用 CDP 客户端与截图脚本；`flow/` 为多步流程脚本，`screenshot/` 为页面截图脚本，`flow-spend/` 为 Google Flow 点数批量操作脚本（`cdp-lib.mjs` 页面级连接、读取页面/设置面板、切换模型/分辨率/时长/数量、输入提示词提交生成、查余额、查看进度与检查生成结果；另有 4 个 CDP WebSocket 路径/握手/原始 TCP/browser-uuid 探测脚本）。页面 WebSocket 用 `CDP_PAGE_WS` 传入。
  - `collected/doubao-gemini/`：Gemini 页面辅助脚本（会话发送/等待）与 `consult-tools/` 会话读写/上传工具；`snippets/` 为批量提取的页面求值 JS 片段。
  - `collected/doubao-daemon/`：CDP 代理调试、HTTP 表面探测与 `patch_*.py` 补丁/测试辅助脚本；`originals/` 保留 12-23 原版调试脚本快照。
  - `collected/doubao-qa/`、`collected/doubao-qa-scenes/`：页面截图 QA 脚本，按场景目录归档。
  - `collected/doubao-python/`：Python CDP 工具（列出页面、检查页面、原始 WebSocket 探测等）。
  - `collected/doubao-powershell/`：PowerShell CDP / 本地 CDP 代理 HTTP 工具（target 列举、导航、求值、下载、Cookie/UA、批量询问与字幕抓取等）。
  - `collected/temp/`：本机 Temp 根目录收集的 275 个 CDP 自动化脚本（Atlas e2e、Gemini/D27 调试、CDP 探测与 helper）；相关 helper 同目录保留，导入路径已改为相对路径。
  - `collected/workbuddy-tools/`：WorkBuddy Electron 窗口 CDP 辅助脚本。
  - `collected/workbuddy-python/`：从本机 WorkBuddy 工作区收集的 16 个 Python/JS CDP 脚本（含 `cdp.py`、`cdp_local.py`、`cdp_daemon.py`、`cdp_ws.py`、`cdp_browser.py` 等），运行时需把 `<WORKSPACE>` / `<USER>` 占位符替换为本机路径，默认端口 `9411`。
  - `collected/taskpad-tests/`：taskpad 无头浏览器 CDP 测试脚本。
  - `collected/snake-game-tests/`：snake-game 浏览器 CDP 冒烟测试。
  - `collected/kb-download-cdp/`：知识库下载模块中的 CDP 工具副本。
  - `collected/kb-web-play/`：2026-12-26 从知识库工作区 `web-play` 收集的浏览器读取/探测辅助脚本：通用 browser-level CDP 连接 `kb-cdp.mjs`、Stage1st 列表与帖子读取、滑块验证辅助 `s1-pass-captcha.mjs`、cookie 导出、页面导航/窗口置前/目标求值探测，以及 Hacker News 与 grugbrain 页面读取示例；`cdp-focus-emulation.mjs` 用于诊断并解除 hidden 页面的输入事件节流（见下节避坑）。现有页面 target ID 改为 `S1_TARGET` 或命令行参数；`export-stage1st-cookies.mjs` 会写出包含登录 cookie 的 Netscape 格式文件，输出文件仅限本地使用、切勿提交。
  - `collected/` 下的脚本是历史快照，运行时可能需要替换占位符（如 `<user>`、`<BROWSER_UUID>`、`<TARGET_ID>`、`<CHAT_ID>`、`<session>`、`<AGENT_WORKSPACE>`）并自行检查环境路径与端口；新脚本建议优先复用 `lib/cdp.mjs`。
- `tools/check-sensitive.mjs`：敏感信息扫描器；配合 `.githooks/pre-commit` 在提交前自动检查暂存区文件。本地敏感词表 `.sensitive-words.txt` 被 `.gitignore` 忽略，只保留在本机。已剔除密码管理、凭据填充和项目专用迭代脚本；代理文档只给回环监听与开启鉴权的示例，默认端口已统一脱敏。

## 配置

核心脚本默认连接本机端口，可用环境变量覆盖：

| 变量 | 默认值 | 用途 |
| --- | --- | --- |
| `CDP_BASE` | `http://127.0.0.1:9222` | 标准 CDP HTTP 端点（`lib/cdp.mjs`、`ryuu.mjs`、`cdp-list-targets.mjs`） |
| `CDP_PORT` | `9222` | 页面级 WebSocket 端口（`scripts/gemini-*.mjs`、`dsh-send.mjs`） |
| `CDP_BROWSER_WS` | 空 | 浏览器级 WebSocket URL（`cdp-list-targets.mjs` 也可用位置参数传入） |
| `BROWSER_PORT` / `DAEMON_PORT` | `65206` / `9222` | 对照测试时的浏览器端口与代理端口 |
| `BROWSER_UUID` | 必需（测试脚本） | 浏览器级 WebSocket 路径中的 endpoint id，运行时由使用者自行提供 |
| `TARGET_URL_PREFIX` | 空 | 测试脚本筛选页面 target 的 URL 前缀；为空时匹配任意 page |
| `CDP_BROWSER_WS` | 空 | 完整浏览器级 WebSocket URL；`collected/kb-web-play/kb-cdp.mjs` 优先读取它，也可改用 `CDP_DAEMON_LOG`（daemon 日志含 `/devtools/browser/...`，配合 `CDP_PORT`，默认 `9222`） |
| `CDP_DAEMON_LOG` | 空 | `kb-cdp.mjs` 可选的 daemon 日志路径；从 JSON 行中的 `path` 字段解析浏览器级 WS 路径 |
| `S1_TARGET` | 空 | `collected/kb-web-play/` 中现有页面 target 的 ID（相关脚本也可用位置参数传入） |
| `CHROME_PATH` | `chromium` | `ryuu.mjs launch` 使用的 Chrome/Edge 可执行文件 |
| `CDP_PAGE_WS` | `ws://127.0.0.1:9222/devtools/page/<TARGET_ID>` | `collected/doubao-browser/flow-spend/` 的页面级 WebSocket URL |
| `CDP_HOST` / `CDP_PORT` | `127.0.0.1` / `9222` | `flow-spend/probe-*.mjs` 探测脚本连接的 CDP 主机与端口 |
| `CDP_DAEMON_BIN` | 命令行参数或 `edge-cdp-daemon` | `daemon-v2-test.mjs` 使用的代理可执行文件 |

## 使用示例

```bash
# 列出标准 CDP 页面 target
CDP_BASE=http://127.0.0.1:9222 node scripts/cdp-list-targets.mjs

# 通过浏览器级 WebSocket 列出 target
CDP_BROWSER_WS=ws://127.0.0.1:9222/devtools/browser/<endpoint-id> \
  node scripts/cdp-list-targets.mjs

# 对指定 page target 发送文本（target 从上面命令获取）
node scripts/gemini-send-text.mjs <page-target-id> ./prompt.txt

# 运行一致性探测
BROWSER_UUID=<endpoint-id> TARGET_URL_PREFIX='https://example.com/' \
  node tests/edge-cdp-daemon/events.mjs
```

## 避坑：hidden 页面会把输入事件节流到 ~5 秒/次

用 CDP 给页面派发 `Input.dispatchMouseEvent` / `Input.insertText` 前，先确认 `document.visibilityState === "visible"`：

- **症状**：每次 `Input.dispatchMouseEvent` 耗时约 **5000ms**（实测 5005–5033ms），连发几十次才能拖完一次滑块；`Page.bringToFront`、`Target.activateTarget`、`Browser.setWindowBounds` normal↔maximized 都改不过来，`document.hasFocus()` 还可能是 `true`。
- **触发场景**：CDP 代理/daemon 由 SSH 或计划任务在非交互式会话（session 0）里启动，而浏览器在交互式会话；窗口最小化/被遮挡；远程 daemon 连上的页面从未真正置前。
- **修复**：在 `Target.attachToTarget` 拿到的 raw session 上调用一次

  ```js
  await send('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId);
  ```

  页面立刻变 `visible`（`document.hidden === false`），同一条鼠标事件降到 **约 15ms**（实测 13ms / 16ms）。不需要先 `Runtime.enable` / `Page.enable`；override 跟着 session 走，重新 attach 后要重设。`collected/kb-web-play/cdp-focus-emulation.mjs <targetId> [--probe]` 可直接打印 before/after 状态与探测耗时。
- **连带坑**：页面通过验证后自动跳转，旧 session 上 `Runtime.evaluate` 会返回空/报错；若按“一直导航中 → 超时”去 `Page.reload`，会把已经通过的页面刷回验证页。正确做法是重新 `Target.attachToTarget` 再读标题/URL 判断是否已离开验证页（`collected/kb-web-play/s1-pass-captcha.mjs` 已按此处理）。

## 脱敏与敏感词检查

收集时已移除：本机绝对路径和用户名、主机名/内网 IP、浏览器 endpoint GUID、具体 target ID、具体聊天/会话 URL、日志中的临时链接与校验 token，以及所有运行日志。原来的硬编码 endpoint 改为环境变量或命令行参数；测试脚本中的固定页面匹配改为可选的 `TARGET_URL_PREFIX`。无法自动运行的历史脚本统一用占位符代替原始值。

本仓库通过两层机制防止敏感信息再次进入提交：

1. **本地敏感词表**：根目录 `.sensitive-words.txt`（已在 `.gitignore` 中忽略，不会提交）存放实际用户名、主机名、内网 IP、端口、endpoint 标识、聊天/会话 ID 等；每行一个词，`re:` 开头为正则，`#` 开头为注释。
2. **代码扫描器**：`tools/check-sensitive.mjs` 读取本地敏感词表，并内置通用规则（私钥、GitHub/云访问密钥、32 位十六进制 ID、真实 Windows/Unix 用户路径、会话路径、Gemini 会话 URL 等）。提交前由 pre-commit hook 对暂存区强制执行：

```bash
node tools/check-sensitive.mjs            # 扫描仓库文件
node tools/check-sensitive.mjs --staged   # 只扫描下一次提交的暂存区
git config core.hooksPath .githooks       # 克隆后启用仓库自带的 pre-commit hook
```

请不要把运行过程中得到的 target id、endpoint id、Cookie、页面 URL 或日志提交回本仓库。克隆到新机器后，请自行创建 `.sensitive-words.txt`（仓库不会包含真实敏感词）。

## 附：不 clone 直接用 GitHub Contents API 上传新文件（不替换）

端点：`PUT /repos/{owner}/{repo}/contents/{path}`（对应 `gh api -X PUT`）。

**「不替换」的原理**：创建文件时请求体只带 `message`、`content`（base64 编码）、可选 `branch`，**不带 `sha`**。GitHub 规定修改已有文件必须提供当前 blob 的 `sha`；若目标文件已存在而请求未带 `sha`，接口直接返回 `422 Invalid request. "sha" wasn't supplied.`，因此天然不会覆盖。只有更新已有文件时才先 `GET` 取 `sha`，再带 `sha` PUT。

最小流程：

1. 可选预检（给人看，防覆盖仍以 PUT 不带 `sha` 为准，避免 TOCTOU）：
   `gh api repos/OWNER/REPO/contents/PATH >/dev/null 2>&1 && echo EXISTS || echo OK_TO_CREATE`（404 即不存在）。
2. 直接上传（推荐用 `--input -` 传 JSON，避开命令行长度、转义和 base64 换行问题）：

```bash
python -c "import base64,json;print(json.dumps({'message':'add <desc>','content':base64.b64encode(open(r'<local-file>','rb').read()).decode(),'branch':'main'}))" \
  | gh api -X PUT repos/OWNER/REPO/contents/PATH --input -
```

3. 核验：`gh api repos/OWNER/REPO/contents/PATH --jq '.sha, .size'` 与 `gh api repos/OWNER/REPO/commits/main --jq '.sha, .commit.message'`。

要点与坑：

- `path` 不带前导 `/`；省略 `branch` 时写入默认分支。
- base64 必须单行无换行（GNU `base64 -w0`，或 Python `base64.b64encode` 天然无换行）。
- 成功时新建返回 `201 Created`、更新返回 `200 OK`；已存在且未带 `sha` 返回 `422`。
- token 需 `contents:write`（`repo` scope）；OAuth token 缺少 `workflow` scope 时无法写 `.github/workflows/*`，需改用 SSH push。
- 一次 PUT 产生一个 commit；多文件要合为一个 commit 需走 Git Data API（create blob → create tree → create commit → update ref），仍须先检查目标是否已存在以保证不替换。
- Contents API 单文件上限 100 MB（大文件走 Git Data API / LFS）；受保护分支会拒绝直推。
- 全程不 clone、不占工作区、不留本地副本。
