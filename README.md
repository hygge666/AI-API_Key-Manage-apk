# AI密钥管家 · API-Key Manager

> 一款 **105 KB 级**、纯本地运行、可检测 API 可用性的 Android 端 AI-API-Key 个人管理工具。
> 无广告、无账号、无云端，所有密钥只保存在你的手机上。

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
- 记录每次调用与检测的日志、状态码、耗时与响应摘要
- 导出 / 导入 JSON 备份

整个安装包仅 **107,825 字节（约 105.3 KB）**，使用 Android 系统自带 WebView 承载纯原生 H5 界面，**无任何第三方 SDK、无分析埋点、无 CDN 依赖**。

## 功能特性

| 模块          | 说明                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| 🔐 本地加密     | 密钥使用 WebCrypto **AES-256-GCM**（随机 32 字节密钥 + 12 字节 IV）加密后存入本机 `localStorage`；环境不支持 WebCrypto 时自动降级为本地混淆       |
| 🧩 16 个平台预设 | 智谱 GLM、商汤日日新、通义千问、DeepSeek、豆包·火山方舟、腾讯混元、百度千帆、Kimi、MiniMax、硅基流动、讯飞星火、OpenAI、Anthropic、OpenRouter、Console、自定义等 |
| 🔌 连接测试     | 依次探测 `/models` → `/v1/models` → 最小对话请求，任一通过即判定可用；区分 HTTP 200 / 401·403 / 429 / 404 / 超时                      |
| 🤖 模型读取     | 自动解析 `data / models / model_list / result / items` 等常见返回结构，去重后最多展示 60 个模型，点选即设为默认模型                          |
| 📡 发起调用     | 自定义方法（GET/POST）、路径与 JSON Body，直接检查状态码与响应内容，结果写入日志                                                            |
| 📊 仪表盘      | 活跃密钥数、API 可用率、各密钥连接状态与延迟、近 7 日调用趋势、最后检测时间                                                                    |
| 🗂 调用日志     | 最多保留 300 条，支持按「全部 / 成功 / 失败 / 调用 / 测试」筛选、按密钥筛选、展开详情、复制 cURL                                                  |
| 💾 备份       | 导出全部密钥与最近 100 条日志为 JSON 到系统「下载」目录；导入自动去重                                                                     |
| 🧾 接入片段     | 一键复制 OpenAI / Anthropic 协议的 Python SDK 接入代码、cURL 示例                                                          |
| 🚫 零上传      | 应用本身不向任何服务器上报数据；请求只会发往你为密钥填写的 API URL                                                                        |
| 📴 可离线      | 除主动发起的 API 请求外，全部功能离线可用                                                                                      |

## 支持的平台与协议

内置预设均按各平台现行 OpenAI 兼容端点整理，支持两种鉴权协议：

- **OpenAI 兼容**：`Authorization: Bearer <API_KEY>`
- **Anthropic**：`x-api-key: <API_KEY>` + `anthropic-version: 2023-06-01`

| 平台         | Base URL                                            |
| ---------- | --------------------------------------------------- |
| 智谱 GLM     | `https://open.bigmodel.cn/api/paas/v4`              |
| 商汤日日新      | `https://token.sensenova.cn/v1`                     |
| 通义千问 Qwen  | `https://dashscope.aliyuncs.com/compatible-mode/v1` |
| DeepSeek   | `https://api.deepseek.com/v1`                       |
| 豆包·火山方舟    | `https://ark.cn-beijing.volces.com/api/v3`          |
| 腾讯混元       | `https://api.hunyuan.cloud.tencent.com/v1`          |
| 百度千帆       | `https://qianfan.baidubce.com/v2`                   |
| Kimi 月之暗面  | `https://api.moonshot.cn/v1`                        |
| MiniMax    | `https://api.minimax.cn/v1`                         |
| 硅基流动       | `https://api.siliconflow.cn/v1`                     |
| 讯飞星火       | `https://spark-api-open.xf-yun.com/v1`              |
| OpenAI     | `https://api.openai.com/v1`                         |
| Anthropic  | `https://api.anthropic.com/v1`                      |
| OpenRouter | `https://openrouter.ai/api/v1`                      |
| Console    | `https://api.upstash.com/v1`                        |
| 自定义        | 任意 `http(s)://` 地址                                  |

> 也可以选「自定义」，填写任意兼容地址与你自己的模型 ID。

## 技术架构

```
AI密钥管家 (com.apikeymgr.app)
├── MainActivity.java        单 Activity，WebView 容器（约 9 个类，classes.dex 17.7 KB）
│   ├── assets/www           纯 H5 前端（无框架、无构建、无 CDN）
│   │   ├── index.html
│   │   ├── app.css          26 KB
│   │   ├── app.js           83 KB，全部业务逻辑
│   │   └── icons/
│   ├── Native 桥            window.Native：http / exportJson / pickJson
│   └── shouldInterceptRequest  将 https://apikeymgr.local 映射到 assets/www
└── 权限：仅 android.permission.INTERNET
```

- **界面层**：原生 JavaScript + CSS 手写的移动端 H5，页面位于虚拟域名 `https://apikeymgr.local/`，由 `shouldInterceptRequest` 从 APK 资源中直接返回（`Cache-Control: no-store`）。
- **原生 HTTP 桥**：WebView 内直接 `fetch` 第三方 API 会被 CORS 拦截，因此连接测试与调用走 `window.Native.http`，由 `HttpURLConnection` 发起请求：
  - 连接 / 读取超时 8000 ms，自动跟随重定向
  - 响应体上限 1 MB
  - 仅接受 `http://` 与 `https://` 地址
  - 自定义请求头原样透传，User-Agent 为 `apikeymgr/1.4`
- **降级**：在普通浏览器中打开前端时，自动退回 `fetch + AbortController`（9 秒超时）。

## 安全模型与边界

已采取的保护：

- 密钥使用 **AES-256-GCM** 加密存放，密钥材料与密文均位于应用私有目录的 WebView `localStorage` 中
- `android:allowBackup="false"`，避免通过系统备份导出应用数据
- 仅申请 `INTERNET` 一个权限，无存储、通讯录、定位等权限
- 无崩溃上报、无统计 SDK、无远程配置

需要如实说明的边界：

- **本方案保护的是「静态数据不被随手翻到」**，加密密钥同样保存在本机 `localStorage` 中，并非硬件级密钥库（Keystore）。已 Root 的设备或能读取应用私有目录的攻击者可以还原密钥。
- 日志以明文保存（最多 300 条，响应摘要截断至 1500 字符），cURL 复制功能会包含完整密钥。
- **导出的 JSON 备份包含明文密钥**，请自行妥善保管，不要上传到公开仓库或云盘公共链接。
- 应用允许明文 HTTP（`usesCleartextTraffic=true`）以兼容自定义本地/内网端点，使用 `http://` 时流量不加密。
- 请求只会发往你填写的 URL，但该 URL 对应的服务方会收到你的密钥，这是调用 API 的必然结果。

## 安装与使用

### 安装

1. 下载最新 [AI-Key-Manager-v1.4.apk](https://github.com/hygge666/AI-API_Key-Manage-apk/releases/download/V1/AI-Key-Manager-v1.4.apk)
2. 在手机上允许「安装未知来源应用」
3. 安装并打开，首次启动会载入 9 条**示例密钥**用于演示（示例数据全部本地模拟，不会发出任何真实请求）

或使用 adb：

```bash
adb install AI-Key-Manager-v1.4.apk
```

> 完整发布资源（APK 安装包与 `AI-Key-Manager-v1.0.zip` 文件归档）见 [Releases · V1](https://github.com/hygge666/AI-API_Key-Manage-apk/releases/tag/V1)。

### 快速上手

1. **添加密钥**：密钥页 → 「添加密钥」→ 选择平台（或自定义）→ 粘贴 API Key → 确认 URL 与默认模型
2. **连接测试**：点密钥卡片上的「测试」，几秒内返回状态与延迟
3. **读取模型**：详情页 →「读取模型」→ 点选需要的模型 ID
4. **发起调用**：详情页 →「发起调用」→ 选 GET/POST、填路径与 Body → 发送
5. **查看日志**：底部「日志」页，可按结果与类型筛选，展开详情或复制 cURL
6. **备份**：密钥页右上「本地加密」→ 导出 JSON 备份（写入系统「下载」目录）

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

```json
{
  "app": "apikeymgr",
  "version": 1,
  "exportedAt": "2026-12-25T08:00:00.000Z",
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

## 版本信息

| 项目                 | 值                                                                  |
| ------------------ | ------------------------------------------------------------------ |
| 应用名                | AI密钥管家                                                             |
| 包名                 | `com.apikeymgr.app`                                                |
| 版本                 | 1.4（versionCode 5）                                                 |
| 安装包大小              | 107,825 字节（约 105.3 KB）                                             |
| SHA-256            | `9c10f530c5523680b8fd39e4479a89cf12a4937d31abd1360895fba0247c9878` |
| minSdk / targetSdk | 21（Android 5.0）/ 34（Android 14）                                    |
| 权限                 | 仅 `android.permission.INTERNET`                                    |

## 常见问题

**Q：密钥会上传到你的服务器吗？**
A：不会。应用没有服务端，除你主动发起的「连接测试 / 读取模型 / 发起调用」外，不做任何网络通信。

**Q：为什么测试一个有效密钥偶尔提示超时？**
A：部分平台对非浏览器 UA 或特定出口有限制，也可能是网络环境问题；可检查 Base URL 是否包含正确的版本路径，或换用自定义地址。

**Q：换手机怎么迁移？**
A：旧机「导出备份」→ 把 JSON 传到新机 →「导入备份」。注意备份是明文。

**Q：示例密钥能删吗？**
A：可以。示例仅用于演示，所有示例测试与调用均为本地模拟。

## 免责声明

本项目仅用于管理**你自己拥有或已获授权**的 API 密钥。请勿将他人的密钥导入本应用；因密钥泄露、违规使用或违反各平台服务条款产生的后果由使用者自行承担。

## 许可证

MIT License（建议在仓库根目录补充 `LICENSE` 文件；如不采用 MIT，请替换为你的许可证）。
