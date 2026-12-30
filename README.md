# AI密钥管家 · API-Key Manager

> 一款 **129 KB 级**、纯本地运行、可检测 API 可用性并查看各平台余额的 Android 端 AI-API-Key 个人管理工具。
> 无广告、无账号、无云端，所有密钥只保存在你的手机上，并由 Android Keystore 加密保护。

<p align="center">
  <img src="https://i.ibb.co/7dKhhkvg/20261225171703-2834-2.jpg" width="30%" alt="密钥列表">
  <img src="https://i.ibb.co/twnqQqsR/20261225171705-2836-2.jpg" width="30%" alt="仪表盘">
  <img src="https://i.ibb.co/bRqtzKK6/20261225171703-2833-2.jpg" width="30%" alt="调用日志">
</p>

## 简介

**AI密钥管家**（`com.apikeymgr.app`）是一款面向个人开发者的轻量级 API-Key 管理 App。
它把你在各家大模型平台申请的密钥集中管理在本机，用手机即可完成：

- 添加 / 编辑 / 停用 / 搜索 / 分类管理 API-Key
- 一键检测密钥是否可用、延迟多少
- 读取该密钥可用的模型列表
- 用任意密钥直接发起一次真实调用（GET / POST），验证接口是否通
- **查看每个 API 的账户余额**（支持 DeepSeek、Kimi、智谱、硅基流动、OpenRouter、阶跃星辰及 one-api / new-api 中转站）
- 记录每次调用与检测的日志、状态码、耗时与脱敏后的响应摘要
- 导出 / 导入备份（可选密码加密）
- 应用锁（指纹 / 面容 / 锁屏密码）、防截屏、剪贴板自动清除

当前安装包 **132,373 字节（约 129.3 KB）**，使用 Android 系统自带 WebView 承载纯原生 H5 界面，**无任何第三方 SDK、无分析埋点、无 CDN 依赖**。

## 最新版本

**V5（应用版本 v3.5 / versionCode 15，构建 2026-12-30）**

- 下载：[AI-Key-Manager-v3.5.apk](https://github.com/hygge666/AI-API_Key-Manage-apk/releases/download/V5/AI-Key-Manager-v3.5.apk)
- 发布说明：[Releases · V5](https://github.com/hygge666/AI-API_Key-Manage-apk/releases/tag/V5)

V5 更新要点：余额查询遇到超时 / 429 / 5xx 自动重试一次；中转站按 base 路径前缀尝试计费接口；余额数字支持「元 / 美元 / CNY / USD」与千分位；新增 `result / balance / wallet` 包装及 `remaining_amount / credit_balance / account_balance / wallet_balance` 等字段识别；检测失败文案统一为「余额检测失败」。

## 功能特性

| 模块          | 说明                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| 🔐 本地加密     | 密钥与数据使用 **Android Keystore**（AES-GCM，密钥别名 `apikeymgr_store_key_v1`，密钥不可导出）加密后保存；旧版密文升级后首次启动自动迁移；浏览器环境降级为 WebCrypto AES-256-GCM |
| 🛡️ 应用锁     | 支持指纹 / 面容 / 锁屏密码；优先验证生物识别，未录入或验证失败时自动回落系统锁屏密码；带防循环弹窗保护                                                         |
| 🙈 隐私保护     | 复制 API Key 后 30 秒自动清空剪贴板（Android 13+ 标记为敏感内容，不进剪贴板建议）；窗口启用 `FLAG_SECURE` 防截屏；日志落盘前脱敏并加密保存                  |
| 💰 余额监控     | 按平台自动识别余额接口，首页卡片 / 详情页 / 仪表盘展示余额；支持自定义余额接口地址；不支持平台显示「余额未支持」，检测失败显示「余额检测失败」                                       |
| 🧩 16 个平台预设 | 智谱 GLM、商汤日日新、通义千问、DeepSeek、豆包·火山方舟、腾讯混元、百度千帆、Kimi、MiniMax、硅基流动、讯飞星火、OpenAI、Anthropic、OpenRouter、Console、自定义等 |
| 🔌 连接测试     | 依次探测 `/models` → `/v1/models` → 最小对话请求，任一通过即判定可用；区分 HTTP 200 / 401·403 / 429 / 404 / 超时                      |
| 🤖 模型读取     | 自动解析 `data / models / model_list / result / items` 等常见返回结构，去重后最多展示 60 个模型，点选即设为默认模型                          |
| 📡 发起调用     | 自定义方法（GET/POST）、路径与 JSON Body，直接检查状态码与响应内容，结果写入日志                                                            |
| 📊 仪表盘      | 活跃密钥数、API 可用率、各密钥连接状态与延迟、近 7 日调用趋势、余额监控卡片、最后检测时间                                                                   |
| 🗂 调用日志     | 最多保留 300 条，支持按「全部 / 成功 / 失败 / 调用 / 测试」筛选、按密钥筛选、展开详情、复制 cURL                                                  |
| 💾 备份       | 导出全部密钥与最近 100 条日志到系统「下载」目录；可选设置密码加密（`*.enc.json`）；导入自动识别加密备份并去重                                              |
| ⌨️ 输入体验     | API Key 输入框与名称栏同为普通文本框，可长按选择、粘贴、定位光标；提供「粘贴 / 清空」按钮与显示 / 隐藏圆点遮罩开关                                                  |
| 🧾 接入片段     | 一键复制 OpenAI / Anthropic 协议的 Python SDK 接入代码、cURL 示例                                                          |
| 🚫 零上传      | 应用本身不向任何服务器上报数据；请求只会发往你为密钥填写的 API URL                                                                        |
| 📴 可离线      | 除主动发起的 API 请求外，全部功能离线可用                                                                                      |

## 支持的平台与协议

内置预设均按各平台现行 OpenAI 兼容端点整理，支持两种鉴权协议：

- **OpenAI 兼容**：`Authorization: Bearer <API_KEY>`
- **Anthropic**：`x-api-key: <API_KEY>` + `anthropic-version: 2023-06-01`

| 平台         | Base URL                                            | 余额查询 |
| ---------- | --------------------------------------------------- | ---- |
| 智谱 GLM     | `https://open.bigmodel.cn/api/paas/v4`              | ✅    |
| 商汤日日新      | `https://token.sensenova.cn/v1`                     | —    |
| 通义千问 Qwen  | `https://dashscope.aliyuncs.com/compatible-mode/v1` | —    |
| DeepSeek   | `https://api.deepseek.com/v1`                       | ✅    |
| 豆包·火山方舟    | `https://ark.cn-beijing.volces.com/api/v3`          | —    |
| 腾讯混元       | `https://api.hunyuan.cloud.tencent.com/v1`          | —    |
| 百度千帆       | `https://qianfan.baidubce.com/v2`                   | —    |
| Kimi 月之暗面  | `https://api.moonshot.cn/v1`                        | ✅    |
| MiniMax    | `https://api.minimax.cn/v1`                         | —    |
| 硅基流动       | `https://api.siliconflow.cn/v1`                     | ✅    |
| 讯飞星火       | `https://spark-api-open.xf-yun.com/v1`              | —    |
| OpenAI     | `https://api.openai.com/v1`                         | —    |
| Anthropic  | `https://api.anthropic.com/v1`                      | —    |
| OpenRouter | `https://openrouter.ai/api/v1`                      | ✅    |
| Console    | `https://api.upstash.com/v1`                        | —    |
| 自定义        | 任意 `http(s)://` 地址                                  | 按域名 / 中转站自动识别 |

> 也可以选「自定义」，填写任意兼容地址与你自己的模型 ID。

## 余额监控说明

余额按密钥填写的 Base URL 域名自动识别接口，无需手动配置；也可在密钥编辑页的「余额接口」里手填自定义地址（留空即自动识别）。

| 域名 / 平台                                  | 余额接口                                                                              | 币种  |
| ---------------------------------------- | --------------------------------------------------------------------------------- | --- |
| `api.deepseek.com`                       | `/user/balance`                                                                   | CNY |
| `api.moonshot.cn` / `api.moonshot.ai`    | `/v1/users/me/balance`                                                            | CNY / USD |
| `open.bigmodel.cn` / `api.z.ai`          | `/api/paas/v4/users/me/balance`（失败再试 `/api/biz/account/query-customer-account-report`） | CNY / USD |
| `api.siliconflow.cn` / `api.siliconflow.com` | `/v1/user/info`                                                               | CNY / USD |
| `openrouter.ai`                          | `/api/v1/key` → `/api/v1/credits`                                                 | USD |
| `api.stepfun.com` / `api.stepfun.ai`     | `/v1/accounts`                                                                    | CNY / USD |
| one-api / new-api 中转站                   | `/v1/dashboard/billing/subscription` + `/v1/dashboard/billing/usage`（按 `hard_limit_usd − total_usage / 100` 计算；若地址带路径前缀如 `/api/v1` 会再按前缀尝试一次） | USD |

说明：

- 余额低于 10 会以警示样式提示；进入仪表盘时自动刷新（10 分钟内不重复请求）；编辑密钥后自动清空旧快照
- 遇到超时、HTTP 429 或 5xx 会自动重试一次；检测失败时显示「余额检测失败」
- OpenAI、Anthropic、通义千问、火山方舟、腾讯混元、百度千帆、讯飞星火、MiniMax、商汤、Upstash 未提供 API Key 余额查询接口，会显示「余额未支持」且不会发起请求

## 技术架构

```
AI密钥管家 (com.apikeymgr.app)
├── MainActivity.java        单 Activity + WebView 容器（AppBridge / BioHelper / PlainInputWebView 等内部类，classes.dex 约 28 KB）
│   ├── assets/www           纯 H5 前端（无框架、无构建、无 CDN）
│   │   ├── index.html
│   │   ├── app.css          约 29 KB
│   │   ├── app.js           约 136 KB，全部业务逻辑
│   │   └── icons/
│   ├── Native 桥            window.Native：http / exportJson / pickJson / pasteText / copyText / ksEncrypt / ksDecrypt / setSecure / bioAvailable / unlock
│   └── shouldInterceptRequest  将 https://apikeymgr.local 映射到 assets/www
└── 权限：仅 android.permission.INTERNET
```

- **界面层**：原生 JavaScript + CSS 手写的移动端 H5，页面位于虚拟域名 `https://apikeymgr.local/`，由 `shouldInterceptRequest` 从 APK 资源中直接返回（`Cache-Control: no-store`）。
- **原生 HTTP 桥**：WebView 内直接 `fetch` 第三方 API 会被 CORS 拦截，因此连接测试与调用走 `window.Native.http`，由 `HttpURLConnection` 发起请求：
  - 连接 / 读取超时 8000 ms，自动跟随重定向
  - 响应体上限 1 MB
  - 仅接受 `http://` 与 `https://` 地址
  - 自定义请求头原样透传，User-Agent 为 `apikeymgr/1.4`
- **Keystore 加密**：`ksEncrypt / ksDecrypt` 通过 Android Keystore 中的 AES-GCM 密钥（别名 `apikeymgr_store_key_v1`）加解密；密钥明文不落盘。
- **应用锁**：`BioHelper` 使用 `BiometricPrompt`（允许生物识别或设备凭据），失败时回落到 `KeyguardManager.createConfirmDeviceCredentialIntent` 的系统锁屏密码验证。
- **降级**：在普通浏览器中打开前端时，自动退回 `fetch + AbortController`（9 秒超时）与 WebCrypto AES-GCM / 本地混淆。

## 安全模型与边界

已采取的保护：

- 密钥、日志及配置使用 **Android Keystore** 中的 AES-GCM 密钥加密存放（密钥不可导出），旧版 WebCrypto / XOR 密文首次启动自动迁移
- 应用锁支持指纹 / 面容 / 锁屏密码，验证失败自动回落系统锁屏密码，并有防循环弹窗保护
- 复制 API Key 后剪贴板 30 秒自动清除；Android 13+ 添加敏感内容标记，不进入剪贴板建议
- 默认启用 `FLAG_SECURE` 防截屏与最近任务缩略图
- 日志落盘前脱敏（去掉密钥、`Authorization` 等凭据字段）并加密保存
- 导出备份可选密码加密：**PBKDF2-SHA256（200,000 次）+ AES-256-GCM**，生成 `*.enc.json`，密码不落盘
- `android:allowBackup="false"`，避免通过系统备份导出应用数据
- 仅申请 `INTERNET` 一个权限，无存储、通讯录、定位等权限
- 无崩溃上报、无统计 SDK、无远程配置

需要如实说明的边界：

- 应用锁与防截屏属于**应用级**保护；已 Root 的设备、调试版系统或能控制设备的攻击者仍可能绕过
- 剪贴板自动清除依赖应用进程存活；30 秒内其他应用仍可能读取剪贴板内容
- 导出的**明文 JSON 备份包含完整密钥**，请优先使用「导出密码」加密，勿通过聊天软件或公开网盘传输
- 应用允许明文 HTTP（`usesCleartextTraffic=true`）以兼容自定义本地/内网端点，使用 `http://` 时流量不加密
- 请求只会发往你填写的 URL（包括你主动触发的余额查询），该 URL 对应的服务方会收到你的密钥，这是调用 API 的必然结果
- 余额数据来自各平台公开接口，可能存在延迟，请以平台控制台为准

## 安装与使用

### 安装

1. 下载最新 [AI-Key-Manager-v3.5.apk](https://github.com/hygge666/AI-API_Key-Manage-apk/releases/download/V5/AI-Key-Manager-v3.5.apk)（V5 · 应用版本 v3.5 / versionCode 15）
2. 在手机上允许「安装未知来源应用」
3. 安装并打开，首次启动会载入**示例密钥**用于演示（示例数据全部本地模拟，不会发出任何真实请求）

或使用 adb：

```bash
adb install AI-Key-Manager-v3.5.apk
```

> 与 V1–V4 使用同一签名证书（SHA-256 `41:6B:97…EB:05`），可直接覆盖安装，已有数据不丢失。
> 历史版本与完整发布说明见 [Releases](https://github.com/hygge666/AI-API_Key-Manage-apk/releases)。

### 快速上手

1. **添加密钥**：密钥页 → 「添加密钥」→ 选择平台（或自定义）→ 粘贴 API Key → 确认 URL 与默认模型
2. **连接测试**：点密钥卡片上的「测试」，几秒内返回状态与延迟
3. **读取模型**：详情页 →「读取模型」→ 点选需要的模型 ID
4. **发起调用**：详情页 →「发起调用」→ 选 GET/POST、填路径与 Body → 发送
5. **查看余额**：详情页 →「查询余额」；或进入底部「仪表盘」查看「余额监控」卡片（自动刷新）
6. **安全设置**：密钥页右上「本地加密」→「安全与数据管理」→ 可开关「防截屏 / 录屏保护」与「应用锁（指纹 / 面容 / 锁屏密码）」
7. **备份**：同在上方「安全与数据管理」→ 导出 JSON 备份（建议设置导出密码，写入系统「下载」目录）

### 连接测试判定规则

| 返回             | 判定               |
| -------------- | ---------------- |
| HTTP 2xx       | 连接正常             |
| HTTP 401 / 403 | 鉴权失败，密钥无效或无权限    |
| HTTP 429       | 密钥有效（触发限流或额度不足）  |
| HTTP 404       | 接口不存在，自动尝试下一候选端点 |
| 超时 / 网络错误      | 无法连接             |

检测顺序：`/models` → （Base URL 未包含版本号时）`/v1/models` → 最小对话请求（Anthropic 走 `/messages`，其余走 `/chat/completions`）。

## 备份文件格式

明文备份（JSON）：

```json
{
  "app": "apikeymgr",
  "version": 2,
  "exportedAt": "2026-12-30T03:00:00.000Z",
  "keyCount": 3,
  "keys": [
    {
      "id": "k_xxx",
      "name": "DeepSeek",
      "provider": "deepseek",
      "key": "sk-********************************",
      "url": "https://api.deepseek.com/v1",
      "model": "deepseek-chat",
      "note": "主力推理模型",
      "enabled": true,
      "createdAt": 1750000000000,
      "lastStatus": "ok",
      "lastLatency": 331,
      "lastMsg": "HTTP 200 · 连接正常"
    }
  ],
  "logs": []
}
```

加密备份（`*.enc.json`，导入时自动识别并提示输入密码）：

```json
{
  "app": "apikeymgr",
  "version": 2,
  "encrypted": true,
  "alg": "AES-256-GCM",
  "kdf": "PBKDF2-SHA256",
  "iter": 200000,
  "salt": "…",
  "iv": "…",
  "ct": "…"
}
```

## 版本历史

| Release | 应用版本           | 主要更新                                                                                       |
| ------- | -------------- | ------------------------------------------------------------------------------------------ |
| **V5**  | v3.5（15）       | 余额查询超时 / 429 / 5xx 自动重试；中转站按路径前缀尝试计费接口；数字单位 / 千分位解析；余额字段扩展；失败文案统一「余额检测失败」                  |
| V4      | v3.4（14）       | Android Keystore 加密；应用锁防循环与锁屏密码回落；剪贴板 30 秒清除 / 防截屏 / 日志脱敏加密；加密导出备份；新增余额监控；滑动冲突修复             |
| V3      | v1.9（10）       | 输入框保持普通文本框 + 圆点遮罩隐藏开关，规避安全键盘；首页「导出备份」升级为可交互引导气泡并支持关闭记忆                                  |
| V2      | v1.8（9）        | 一键粘贴 / 清空按钮；原生剪贴板桥；原生导出 / 导入桥；首页「本地加密」引导气泡；PWA manifest 与图标                              |
| V1      | v1.4（5）        | 首个版本：密钥管理、连接测试、模型读取、发起调用、仪表盘、日志、JSON 备份                                                   |

## 版本信息

| 项目                 | 值                                                                  |
| ------------------ | ------------------------------------------------------------------ |
| 应用名                | AI密钥管家                                                             |
| 包名                 | `com.apikeymgr.app`                                                |
| 版本                 | 3.5（versionCode 15，构建 2026-12-30）                                   |
| 安装包大小              | 132,373 字节（约 129.3 KB）                                             |
| SHA-256            | `77333b4d2e9174ef10b1c2b1b3c318b1a82a2111c81630cee64bd6befdc68a1d` |
| minSdk / targetSdk | 21（Android 5.0）/ 34（Android 14）                                    |
| 权限                 | 仅 `android.permission.INTERNET`                                    |

## 常见问题

**Q：密钥会上传到你的服务器吗？**
A：不会。应用没有服务端，除你主动发起的「连接测试 / 读取模型 / 发起调用 / 余额查询」外，不做任何网络通信。

**Q：为什么有些平台余额显示「余额未支持」？**
A：这些平台没有提供用 API Key 查询余额的公开接口（如 OpenAI、Anthropic、通义千问、火山方舟等），需要到对应平台控制台查看用量；应用不会为此类平台发起余额请求。

**Q：余额显示「余额检测失败」怎么办？**
A：通常是网络波动、平台限流或中转站计费接口未开启。可稍后重试，或在密钥编辑页的「余额接口」中手动填写正确的余额查询地址。

**Q：为什么测试一个有效密钥偶尔提示超时？**
A：部分平台对非浏览器 UA 或特定出口有限制，也可能是网络环境问题；可检查 Base URL 是否包含正确的版本路径，或换用自定义地址。

**Q：换手机怎么迁移？**
A：旧机「导出备份」→ 把备份文件传到新机 →「导入备份」。建议导出时设置密码；加密备份导入时需要输入同一密码，忘记密码无法恢复。

**Q：开启应用锁后点击解锁没反应？**
A：应用锁优先验证指纹 / 面容，未录入或验证失败会自动回落到系统锁屏密码；取消系统验证后可点击锁屏页任意位置重试。

**Q：示例密钥能删吗？**
A：可以。示例仅用于演示，所有示例测试、调用与余额均为本地模拟。

## 免责声明

本项目仅用于管理**你自己拥有或已获授权**的 API 密钥。请勿将他人的密钥导入本应用；因密钥泄露、违规使用或违反各平台服务条款产生的后果由使用者自行承担。

## 许可证

MIT License（建议在仓库根目录补充 `LICENSE` 文件；如不采用 MIT，请替换为你的许可证）。
