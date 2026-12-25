/* 密钥管家 · 移动端 API-Key 管理（纯本地 H5，无框架、无 CDN）
   数据仅保存在本机 localStorage，使用 WebCrypto AES-GCM 加密（不支持时降级为本地混淆）。
   示例密钥不会发起真实网络请求；用户自建密钥会按要求直连所填 API URL。 */
(function () {
  'use strict';

  var KEYS_STORE = 'apikeymgr_keys_v1';
  var LOGS_STORE = 'apikeymgr_logs_v1';
  var CRYPTO_STORE = 'apikeymgr_crypto_v1';
  var SEED_FLAG = 'apikeymgr_seeded_v1';
  var MAX_LOGS = 300;
  var TABS = ['keys', 'dash', 'logs'];

  /* 国内主流模型平台优先，URL 与鉴权按 2026 年各平台 OpenAI 兼容模式核对 */
  var PROVIDERS = {
    zhipu:      { name: '智谱 GLM',      group: '国内', url: 'https://open.bigmodel.cn/api/paas/v4',               color: '#3c5bff', badge: 'GLM',  model: 'glm-5.3',                     testPath: '/models' },
    sensenova:  { name: '商汤日日新',    group: '国内', url: 'https://token.sensenova.cn/v1',                     color: '#e8453c', badge: '日新', model: 'sensenova-6.9-flash',         testPath: '/models' },
    qwen:       { name: '通义千问 Qwen', group: '国内', url: 'https://dashscope.aliyuncs.com/compatible-mode/v1', color: '#615ced', badge: '千问', model: 'qwen-max',                    testPath: '/models' },
    deepseek:   { name: 'DeepSeek',      group: '国内', url: 'https://api.deepseek.com/v1',                      color: '#4d6bff', badge: 'DS',   model: 'deepseek-chat',               testPath: '/models' },
    doubao:     { name: '豆包·火山方舟', group: '国内', url: 'https://ark.cn-beijing.volces.com/api/v3',          color: '#3370ff', badge: '豆包', model: 'doubao-seed-2-1-pro-260915',  testPath: '/models' },
    hunyuan:    { name: '腾讯混元',      group: '国内', url: 'https://api.hunyuan.cloud.tencent.com/v1',         color: '#07c160', badge: '混元', model: 'hunyuan-turbo',               testPath: '/models' },
    qianfan:    { name: '百度千帆',      group: '国内', url: 'https://qianfan.baidubce.com/v2',                  color: '#2932e1', badge: '千帆', model: 'ernie-4.5-turbo-128k',        testPath: '/models' },
    moonshot:   { name: 'Kimi 月之暗面', group: '国内', url: 'https://api.moonshot.cn/v1',                       color: '#1b1b1f', badge: 'Kimi', model: 'moonshot-v1-8k',               testPath: '/models' },
    minimax:    { name: 'MiniMax',       group: '国内', url: 'https://api.minimax.cn/v1',                        color: '#f43f5e', badge: 'MM',   model: 'MiniMax-M2',                  testPath: '/models' },
    siliconflow:{ name: '硅基流动',      group: '国内', url: 'https://api.siliconflow.cn/v1',                    color: '#6d5ef6', badge: '硅基', model: 'Qwen/Qwen3-8B',                testPath: '/models' },
    spark:      { name: '讯飞星火',      group: '国内', url: 'https://spark-api-open.xf-yun.com/v1',             color: '#0ea5a5', badge: '星火', model: 'generalv3.5',                 testPath: '/models' },
    openai:     { name: 'OpenAI',        group: '海外', url: 'https://api.openai.com/v1',                        color: '#10a37f', badge: 'AI',   model: 'gpt-4o-mini',                 testPath: '/models' },
    anthropic:  { name: 'Anthropic',     group: '海外', url: 'https://api.anthropic.com/v1',                     color: '#d97757', badge: 'C',    model: 'claude-sonnet-4-5',            testPath: '/models', protocol: 'anthropic' },
    openrouter: { name: 'OpenRouter',    group: '海外', url: 'https://openrouter.ai/api/v1',                     color: '#6467f2', badge: 'OR',   model: 'openai/gpt-4o-mini',           testPath: '/models' },
    console:    { name: 'Console',       group: '其他', url: 'https://api.upstash.com/v1',                       color: '#4b5563', badge: 'CS',   model: '',                            testPath: '/models' },
    custom:     { name: '自定义',        group: '其他', url: '',                                                 color: '#6d9bff', badge: 'API',  model: '',                            testPath: '/models' }
  };

  var state = {
    keys: [], logs: [], tab: 0, detailId: null, revealed: {},
    filter: '全部', query: '', logFilter: '全部', logKeyId: null, encMode: 'aes',
    busy: false, toastTimer: null, sheetOpen: false, editId: null, tipDismissed: false
  };

  var $ = function (s) { return document.querySelector(s); };
  var main, pager, detail, pill, tabsEl, head, titleEl, subEl, topAction, mask, sheet, toastEl, errEl;
  var pageW = 0, tabW = 0, drag = { on: false, axis: '', sx: 0, sy: 0, dx: 0, startTab: 0 };
  var encKeyPromise = null;

  /* ---------------- 基础工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function uid() { return 'k_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function fmtDate(ts, withTime) {
    if (!ts) return '—';
    var d = new Date(ts);
    var s = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    return withTime ? s + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) : s;
  }
  function fmtShort(ts) {
    if (!ts) return '未测试';
    var d = new Date(ts), now = new Date();
    var t = pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    return d.getFullYear() === now.getFullYear() ? t : fmtDate(ts);
  }
  function maskKey(k) {
    var s = String(k || '');
    if (s.length <= 10) return s.slice(0, 2) + '••••••' + s.slice(-2);
    var head = s.length > 16 ? 6 : 4;
    return s.slice(0, head) + '••••••••••••' + s.slice(-4);
  }
  function prov(p) { return PROVIDERS[p] || PROVIDERS.custom; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function bytesToB64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }
  function b64ToBytes(b64) {
    var s = atob(b64), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function strToBytes(s) { return new TextEncoder().encode(s); }
  function bytesToStr(b) { return new TextDecoder().decode(b); }
  function xorBytes(bytes) {
    var mask = [0x5a, 0x3c, 0x7e, 0x19, 0xa4, 0x2b, 0x8f, 0x61];
    var out = new Uint8Array(bytes.length);
    for (var i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ mask[i % mask.length];
    return out;
  }
  function getCryptoKey() {
    if (!(window.crypto && window.crypto.subtle)) return Promise.resolve(null);
    if (encKeyPromise) return encKeyPromise;
    encKeyPromise = new Promise(function (resolve) {
      try {
        var raw = lsGet(CRYPTO_STORE), bytes;
        if (raw) bytes = b64ToBytes(raw);
        else {
          bytes = new Uint8Array(32);
          window.crypto.getRandomValues(bytes);
          lsSet(CRYPTO_STORE, bytesToB64(bytes));
        }
        window.crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt'])
          .then(resolve, function () { resolve(null); });
      } catch (e) { resolve(null); }
    });
    return encKeyPromise;
  }
  function encryptJSON(obj) {
    var txt = JSON.stringify(obj);
    return getCryptoKey().then(function (k) {
      if (!k) return { v: 'xor', ct: bytesToB64(xorBytes(strToBytes(txt))) };
      var iv = new Uint8Array(12);
      window.crypto.getRandomValues(iv);
      return window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, strToBytes(txt))
        .then(function (buf) { return { v: 'aes', iv: bytesToB64(iv), ct: bytesToB64(new Uint8Array(buf)) }; },
          function () { return { v: 'xor', ct: bytesToB64(xorBytes(strToBytes(txt))) }; });
    });
  }
  function decryptJSON(obj) {
    if (!obj) return Promise.resolve(null);
    if (obj.v === 'xor') {
      try { return Promise.resolve(JSON.parse(bytesToStr(xorBytes(b64ToBytes(obj.ct))))); }
      catch (e) { return Promise.resolve(null); }
    }
    return getCryptoKey().then(function (k) {
      if (!k) return null;
      return window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(obj.iv) }, k, b64ToBytes(obj.ct))
        .then(function (buf) { return JSON.parse(bytesToStr(new Uint8Array(buf))); }, function () { return null; });
    });
  }
  function persistKeys() {
    return encryptJSON(state.keys).then(function (enc) {
      if (!lsSet(KEYS_STORE, JSON.stringify(enc))) toast('保存失败：本机存储空间不足', true);
      state.encMode = enc.v;
    });
  }
  function persistLogs() {
    try { lsSet(LOGS_STORE, JSON.stringify(state.logs.slice(0, MAX_LOGS))); } catch (e) { }
  }
  function toast(msg, isErr) {
    toastEl.textContent = msg;
    toastEl.className = 'show' + (isErr ? ' err' : '');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { toastEl.className = ''; }, 2300);
  }
  function errbar(msg) {
    errEl.textContent = msg;
    errEl.className = 'show';
    setTimeout(function () { errEl.className = ''; }, 4200);
  }
  function copyText(txt, label) {
    if (!txt) return;
    var done = function () { toast('已复制' + (label ? '：' + label : '')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done, fallback);
    } else fallback();
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta); done();
      } catch (e) { toast('复制失败，请长按手动选择', true); }
    }
  }
  function ico(name, cls) {
    var paths = {
      eye: '<path d="M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/>',
      eyeoff: '<path d="M3 3l18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c5.9 0 9.5 6 9.5 6a17 17 0 0 1-3.2 3.7M6.3 8.3A17 17 0 0 0 2.5 12s3.6 6 9.5 6c1.4 0 2.7-.3 3.8-.8"/>',
      copy: '<rect x="9" y="9" width="11" height="11" rx="2.4"/><path d="M5 15H4.5A2.5 2.5 0 0 1 2 12.5v-8A2.5 2.5 0 0 1 4.5 2h8A2.5 2.5 0 0 1 15 4.5V5"/>',
      edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
      trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>',
      bolt: '<path d="M13 2L4.5 13.5H11L10 22l9.5-11.5H13z"/>',
      refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/>',
      back: '<path d="M15 5l-7 7 7 7"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      shield: '<path d="M12 2.5l8 3.2v5.8c0 5-3.4 8.8-8 10-4.6-1.2-8-5-8-10V5.7z"/><path d="M9 12l2 2 4-4"/>',
      more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
      link: '<path d="M10 13a5 5 0 0 0 7.5.5l2-2A5 5 0 0 0 12.5 4l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2A5 5 0 0 0 11.5 20l1.2-1.2"/>',
      send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
      check: '<path d="M4 12.5l5 5L20 6.5"/>',
      gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2 2-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21h-2.8v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-2-2 .1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3v-2.8h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 2-2 .1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3h2.8v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 2 2-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21v2.8h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
    };
    return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (paths[name] || '') + '</svg>';
  }
  function statusChip(s) {
    if (s === 'ok') return '<span class="chip good"><i class="dot"></i>连接正常</span>';
    if (s === 'auth') return '<span class="chip warn"><i class="dot"></i>鉴权失败</span>';
    if (s === 'fail') return '<span class="chip bad"><i class="dot"></i>无法连接</span>';
    return '<span class="chip plain"><i class="dot"></i>未测试</span>';
  }
  function badge(k) {
    var p = prov(k.provider);
    return '<span class="modico' + (k.enabled === false ? ' plain' : '') + '" style="background:' + (k.enabled === false ? '' : p.color) + '">' + esc(p.badge) + '</span>';
  }

  /* ---------------- 示例数据 ---------------- */
  function seedData() {
    var now = Date.now(), day = 86400000;
    var demo = [
      { id: 'demo_ds', name: 'DeepSeek', provider: 'deepseek', key: 'sk-2-DEMO000000000000000000000000b632', url: PROVIDERS.deepseek.url,
        model: 'deepseek-chat', note: '主力推理模型', enabled: true, createdAt: now - 280 * day, lastTestAt: now - 38 * 60000,
        lastStatus: 'ok', lastLatency: 331, lastMsg: 'HTTP 200 · 连接正常', demo: true },
      { id: 'demo_zhipu', name: '智谱 GLM', provider: 'zhipu', key: 'DEMO00000000000000000000000000.glm', url: PROVIDERS.zhipu.url,
        model: 'glm-5.3', note: 'BigModel 开放平台', enabled: true, createdAt: now - 180 * day, lastTestAt: now - 52 * 60000,
        lastStatus: 'ok', lastLatency: 468, lastMsg: 'HTTP 200 · 连接正常', demo: true },
      { id: 'demo_gpt', name: 'ChatGPT', provider: 'openai', key: 'sk-DEMO0000000000000000000000000X5AA', url: PROVIDERS.openai.url,
        model: 'gpt-4o-mini', note: '备用额度', enabled: true, createdAt: now - 280 * day, lastTestAt: now - 95 * 60000,
        lastStatus: 'ok', lastLatency: 1872, lastMsg: 'HTTP 200 · 连接正常', demo: true },
      { id: 'demo_sensenova', name: '商汤日日新', provider: 'sensenova', key: 'sk-DEMO00000000000000000000000SNova', url: PROVIDERS.sensenova.url,
        model: 'sensenova-6.9-flash', note: 'SenseNova Token 平台', enabled: true, createdAt: now - 120 * day, lastTestAt: now - 2 * 3600000,
        lastStatus: 'auth', lastLatency: 312, lastMsg: 'HTTP 401 · 密钥无效或已过期', demo: true },
      { id: 'demo_qwen', name: '通义千问 Qwen', provider: 'qwen', key: 'sk-DEMO0000000000000000000000Qwen', url: PROVIDERS.qwen.url,
        model: 'qwen-max', note: '阿里云百炼兼容模式', enabled: true, createdAt: now - 150 * day, lastTestAt: now - 3 * 3600000,
        lastStatus: 'auth', lastLatency: 290, lastMsg: 'HTTP 401 · 鉴权失败', demo: true },
      { id: 'demo_claude', name: 'Claude', provider: 'anthropic', key: 'sk-ant-DEMO00000000000000000000000xAAA', url: PROVIDERS.anthropic.url,
        model: 'claude-sonnet-4-5', note: '待更新余额', enabled: true, createdAt: now - 280 * day, lastTestAt: now - 140 * 60000,
        lastStatus: 'fail', lastLatency: 0, lastMsg: '无法连接到服务器', demo: true },
      { id: 'demo_console', name: 'Console', provider: 'console', key: 'up_EDEMO00000000000000000000000bzTN', url: PROVIDERS.console.url,
        model: '', note: '控制台令牌', enabled: true, createdAt: now - 280 * day, lastTestAt: now - 260 * 60000,
        lastStatus: 'auth', lastLatency: 418, lastMsg: 'HTTP 401 · 密钥无效或已过期', demo: true },
      { id: 'demo_doubao', name: '豆包·火山方舟', provider: 'doubao', key: 'DEMO000000000000000000000000DouB', url: PROVIDERS.doubao.url,
        model: 'doubao-seed-2-1-pro-260915', note: '推理接入点', enabled: true, createdAt: now - 75 * day, lastTestAt: now - 8 * 3600000,
        lastStatus: 'fail', lastLatency: 0, lastMsg: '请求超时', demo: true },
      { id: 'demo_hunyuan', name: '腾讯混元', provider: 'hunyuan', key: 'sk-DEMO00000000000000000000000HunY', url: PROVIDERS.hunyuan.url,
        model: 'hunyuan-turbo', note: '腾讯云大模型', enabled: true, createdAt: now - 60 * day, lastTestAt: now - 12 * 3600000,
        lastStatus: 'fail', lastLatency: 0, lastMsg: '请求超时', demo: true }
    ];
    state.keys = demo;
    var logs = [];
    var samples = [
      ['demo_ds', 'call', true, 200, 412, '/chat/completions', '请求成功', '{"id":"chatcmpl-demo","model":"deepseek-chat","choices":[{"message":{"role":"assistant","content":"ok"}}]}'],
      ['demo_zhipu', 'call', true, 200, 468, '/chat/completions', '请求成功', '{"id":"chatcmpl-demo","model":"glm-5.3","choices":[{"message":{"role":"assistant","content":"你好"}}]}'],
      ['demo_gpt', 'call', true, 200, 1640, '/chat/completions', '请求成功', '{"id":"chatcmpl-demo","object":"chat.completion"}'],
      ['demo_sensenova', 'test', false, 401, 312, '/models', 'HTTP 401 · 鉴权失败（示例模拟）', '{"error":{"message":"invalid api key"}}'],
      ['demo_qwen', 'call', false, 401, 290, '/chat/completions', 'HTTP 401 · 鉴权失败（示例模拟）', '{"error":{"message":"Invalid API-key provided"}}'],
      ['demo_ds', 'test', true, 200, 331, '/models', '连接正常（示例模拟）', '{"object":"list","data":[{"id":"deepseek-chat"}]}'],
      ['demo_console', 'test', false, 401, 418, '/models', 'HTTP 401 · 密钥无效或已过期（示例模拟）', '{"error":{"message":"invalid api key"}}'],
      ['demo_claude', 'call', false, 0, 8000, '/v1/messages', '无法连接到服务器（示例模拟）', ''],
      ['demo_doubao', 'test', false, 0, 8000, '/models', '请求超时（示例模拟）', ''],
      ['demo_ds', 'call', true, 200, 298, '/chat/completions', '请求成功', '{"id":"chatcmpl-demo","usage":{"total_tokens":128}}'],
      ['demo_gpt', 'test', true, 200, 1872, '/models', '连接正常（示例模拟）', '{"object":"list","data":[{"id":"gpt-4o-mini"}]}'],
      ['demo_zhipu', 'test', true, 200, 445, '/models', '连接正常（示例模拟）', '{"object":"list","data":[{"id":"glm-5.3"}]}']
    ];
    var map = {};
    demo.forEach(function (k) { map[k.id] = k; });
    for (var i = 0; i < 24; i++) {
      var s = samples[i % samples.length], k = map[s[0]];
      var ts = now - (i * 3.1 + 0.4) * 3600000 - (i % 4) * 600000;
      logs.push({
        id: 'lseed_' + i, ts: ts, keyId: k.id, keyName: k.name, provider: k.provider,
        type: s[1], ok: s[2], status: s[3], latency: s[4], path: s[5], msg: s[6], resp: s[7], demo: true
      });
    }
    logs.sort(function (a, b) { return b.ts - a.ts; });
    state.logs = logs;
    lsSet(SEED_FLAG, '1');
    return persistKeys().then(function () { persistLogs(); });
  }
  function loadAll() {
    var raw = lsGet(KEYS_STORE);
    var p = raw ? decryptJSON(JSON.parse(raw)) : Promise.resolve(null);
    return p.then(function (keys) {
      if (keys && keys.length) {
        state.keys = keys;
        state.encMode = JSON.parse(raw).v === 'xor' ? 'xor' : 'aes';
      }
      try { state.logs = JSON.parse(lsGet(LOGS_STORE) || '[]') || []; } catch (e) { state.logs = []; }
      if (!state.keys.length && !lsGet(SEED_FLAG)) return seedData();
    });
  }
  function addLog(entry) {
    entry.id = 'l_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    entry.ts = Date.now();
    state.logs.unshift(entry);
    if (state.logs.length > MAX_LOGS) state.logs.length = MAX_LOGS;
    persistLogs();
  }

  /* ---------------- 网络请求：连接测试 / 发起调用 ---------------- */
  // 页面在 https://apikeymgr.local/ 虚拟域下，直接 fetch 外部 API 会被 CORS 预检拦下，
  // 导致有效的 key 也测不通。优先走原生 HTTP 桥，浏览器环境自动降级为 fetch。
  var httpSeq = 0, httpPending = {};
  window.__nativeHttp = function (id, resultJson) {
    var p = httpPending[id];
    if (!p) return;
    delete httpPending[id];
    clearTimeout(p.timer);
    var r;
    try { r = JSON.parse(resultJson); }
    catch (e) { r = { ok: false, status: 0, msg: '原生请求返回异常', resp: '' }; }
    p.resolve(r);
  };
  function nativeHttp(req) {
    return new Promise(function (resolve) {
      var id = ++httpSeq;
      var timer = setTimeout(function () {
        delete httpPending[id];
        resolve({ ok: false, status: 0, msg: '请求超时（原生桥无响应）', resp: '' });
      }, 30000);
      httpPending[id] = { resolve: resolve, timer: timer };
      try {
        window.Native.http(JSON.stringify({ id: id, url: req.url, method: req.method, headers: req.headers, body: req.body || '' }));
      } catch (e) {
        delete httpPending[id]; clearTimeout(timer);
        resolve({ ok: false, status: 0, msg: '无法发起原生请求', resp: '' });
      }
    });
  }
  function httpStatusMsg(status) {
    if (status >= 200 && status < 300) return 'HTTP ' + status + ' · 连接正常';
    if (status === 401 || status === 403) return 'HTTP ' + status + ' · 鉴权失败，请检查密钥';
    if (status === 429) return 'HTTP 429 · 密钥有效（触发限流或额度不足）';
    if (status === 404) return 'HTTP 404 · 接口不存在';
    return 'HTTP ' + status + ' · 请求未通过';
  }
  function fetchRequest(req) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 9000);
    var init = { method: req.method, headers: req.headers, signal: ctrl ? ctrl.signal : undefined };
    if (req.body) init.body = req.body;
    return fetch(req.url, init).then(function (r) {
      clearTimeout(timer);
      return r.text().then(function (txt) {
        return { ok: r.status >= 200 && r.status < 300, status: r.status, msg: httpStatusMsg(r.status), resp: String(txt || '') };
      });
    }, function (e) {
      clearTimeout(timer);
      var name = String(e && e.name || '');
      return { ok: false, status: 0, msg: name === 'AbortError' ? '请求超时（>9s）' : '无法连接到服务器（网络不可达或浏览器跨域限制）', resp: '' };
    });
  }
  function normalizedBase(url) {
    var s = String(url || '').trim();
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    s = s.replace(/\/+$/, '');
    // 用户可能填了完整端点，去掉末段才能正确拼接 /models、/chat/completions
    return s.replace(/\/(chat\/completions|completions|messages|models)$/i, '');
  }
  function makeRequest(k, path, method, body) {
    var base = normalizedBase(k.url);
    var p = String(path || '').trim();
    // 自定义路径已包含 base 的末段版本目录时（base 以 /v1 结尾、path 写 /v1/echo），避免拼成 /v1/v1/echo
    var last = base.match(/\/([^/]+)$/);
    if (last && /^https?:\/\//i.test(base) && base.indexOf('/', 8) > 0 &&
        (p === '/' + last[1] || p.indexOf('/' + last[1] + '/') === 0)) {
      base = base.slice(0, -last[0].length);
    }
    var finalUrl = !p ? base : (/^https?:\/\//i.test(p) ? p : base + (p.charAt(0) === '/' ? p : '/' + p));
    var headers = { 'Accept': 'application/json' };
    if (prov(k.provider).protocol === 'anthropic' || /anthropic\.com/i.test(base)) {
      headers['x-api-key'] = k.key;
      headers['anthropic-version'] = '2023-06-01';
    } else {
      headers['Authorization'] = 'Bearer ' + k.key;
    }
    if (body) headers['Content-Type'] = 'application/json';
    return { url: finalUrl, headers: headers, method: method || 'GET', body: body || '' };
  }
  function sendOnce(k, path, method, body) {
    var req = makeRequest(k, path, method, body);
    var p = (window.Native && window.Native.http) ? nativeHttp(req) : fetchRequest(req);
    return p.then(function (r) {
      r.msg = r.msg || httpStatusMsg(r.status);
      r.url = req.url; r.path = req.method + ' ' + path; r.method = req.method;
      return r;
    });
  }
  // 各厂商端点不一致：依次尝试 /models、/v1/models、最小 chat 调用，任一通过即视为连接正常
  function probeCandidates(k) {
    var p = prov(k.provider);
    var base = normalizedBase(k.url);
    var anth = p.protocol === 'anthropic' || /anthropic\.com/i.test(base);
    var model = String(k.model || p.model || '').trim();
    var list = [{ path: p.testPath || '/models', method: 'GET', body: '' }];
    if (!/(^|\/)(v\d+[a-z.]*|api\/v\d+)$/i.test(base)) list.push({ path: '/v1/models', method: 'GET', body: '' });
    var minimal = anth
      ? { model: model || 'claude-3-5-haiku-latest', max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] }
      : { model: model || 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }], max_tokens: 1, stream: false };
    list.push({ path: anth ? '/messages' : '/chat/completions', method: 'POST', body: JSON.stringify(minimal) });
    return list;
  }
  function probeConnection(k) {
    var cands = probeCandidates(k), fallback = null;
    function step(i) {
      if (i >= cands.length) return Promise.resolve(fallback || { ok: false, status: 0, msg: '连接失败', resp: '' });
      var c = cands[i];
      return sendOnce(k, c.path, c.method, c.body).then(function (r) {
        if (r.status === 429) { r.ok = true; r.msg = httpStatusMsg(429); }
        if (r.ok || r.status === 401 || r.status === 403) return r;
        if (!fallback || (fallback.status === 0 && r.status > 0)) fallback = r;
        // 网络层问题换端点也不会好，直接结束
        if (r.status === 0 && /域名无法解析|TLS|证书|明文|跨域/.test(r.msg)) return fallback;
        return step(i + 1);
      });
    }
    return step(0);
  }
  function parseModels(txt) {
    var ids = [];
    try {
      var obj = JSON.parse(String(txt || '').replace(/^\uFEFF/, ''));
      var arr = null;
      if (Array.isArray(obj)) arr = obj;
      else if (obj && typeof obj === 'object') {
        arr = obj.data || obj.models || obj.model_list || obj.result || obj.items;
        if (arr && !Array.isArray(arr) && typeof arr === 'object') arr = arr.data || arr.models || arr.list;
        if (!Array.isArray(arr) && obj.model) arr = [{ id: obj.model }];
      }
      if (Array.isArray(arr)) {
        for (var i = 0; i < arr.length; i++) {
          var it = arr[i];
          var id = typeof it === 'string' ? it : (it && (it.id || it.name || it.model || it.model_id || it.modelId));
          if (id) ids.push(String(id));
        }
      }
    } catch (e) { }
    var seen = {}, uniq = [];
    ids.forEach(function (id) { if (!seen[id]) { seen[id] = 1; uniq.push(id); } });
    return uniq.slice(0, 60);
  }
  function runRequest(k, opt) {
    opt = opt || {};
    var path = opt.path != null ? opt.path : (prov(k.provider).testPath || '/models');
    var method = opt.method || 'GET';
    var body = opt.body || '';
    var type = opt.type || 'test';
    var req = makeRequest(k, path, method, body);
    var started = Date.now();
    return new Promise(function (resolve) {
      var finish = function (res) {
        var latency = Math.max(1, Date.now() - started);
        res.latency = latency;
        res.keyId = k.id; res.keyName = k.name; res.provider = k.provider;
        res.type = type;
        res.path = res.path || (req.method + ' ' + path);
        res.url = res.url || req.url;
        // 日志只存响应摘要，完整响应仍交给调用方解析模型列表
        addLog({ ok: res.ok, status: res.status, msg: res.msg, resp: String(res.resp || '').slice(0, 1500),
          latency: latency, keyId: k.id, keyName: k.name, provider: k.provider, type: type,
          path: res.path, url: res.url });
        k.lastTestAt = Date.now();
        k.lastLatency = latency;
        k.lastStatus = res.ok ? 'ok' : (res.status === 401 || res.status === 403 ? 'auth' : 'fail');
        k.lastMsg = res.msg;
        persistKeys().then(function () {
          renderAll();
          resolve(res);
        });
      };
      if (k.demo) {
        setTimeout(function () {
          var ok = k.lastStatus === 'ok' || !k.lastStatus;
          var latency = ok ? Math.max(120, Math.min(1900, (k.lastLatency || 350) + Math.floor(Math.random() * 120 - 60))) : (k.lastLatency || 800);
          var status = ok ? 200 : (k.lastStatus === 'auth' ? 401 : 0);
          var msg = ok ? 'HTTP 200 · 连接正常（示例模拟）'
            : (status === 401 ? 'HTTP 401 · 鉴权失败（示例模拟）' : '无法连接到服务器（示例模拟）');
          var resp = ok ? '{"object":"list","data":[{"id":"' + esc(k.name.toLowerCase().replace(/\s+/g, '-')) + '-demo"}]}'
            : (status === 401 ? '{"error":{"message":"invalid api key (demo)"}}' : '');
          finish({ ok: ok, status: status, msg: msg, resp: resp, demo: true });
        }, 260 + Math.random() * 240);
        return;
      }
      (opt.probe ? probeConnection(k) : sendOnce(k, path, method, body)).then(finish);
    });
  }
  function testKey(k, quiet) {
    if (state.busy) return;
    state.busy = true;
    if (!quiet) toast('正在检测 ' + k.name + ' …');
    return runRequest(k, { type: 'test', probe: true }).then(function (res) {
      state.busy = false;
      if (!quiet) toast((res.ok ? '✓ ' : '✕ ') + k.name + ' · ' + res.msg, !res.ok);
      return res;
    });
  }
  function getModelList(k) {
    return runRequest(k, { type: 'call', probe: true }).then(function (res) {
      var ids = parseModels(res.resp);
      if (!ids.length && k.demo) {
        var m = k.model || prov(k.provider).model;
        if (m) ids = [m, m + '-flash'];
      }
      var msg = res.msg;
      if (res.ok && !ids.length) msg = '该服务未提供模型列表接口，可手动填写模型 ID';
      return { ok: res.ok, msg: msg, models: ids };
    });
  }
  function testAll() {
    if (state.busy || !state.keys.length) return;
    state.busy = true;
    toast('正在检测全部密钥…');
    var list = state.keys.filter(function (k) { return k.enabled !== false; });
    var i = 0;
    function next() {
      if (i >= list.length) {
        state.busy = false; renderAll(); toast('检测完成：共 ' + list.length + ' 个');
        return;
      }
      var k = list[i++];
      runRequest(k, { type: 'test', probe: true }).then(function () {
        renderAll(); next();
      });
    }
    next();
  }

  /* ---------------- 渲染：顶栏 ---------------- */
  function activeKeys() { return state.keys.filter(function (k) { return k.enabled !== false; }); }
  function okKeys() { return activeKeys().filter(function (k) { return k.lastStatus === 'ok'; }); }
  function availableRate() {
    var a = activeKeys();
    return a.length ? Math.round(okKeys().length / a.length * 100) : 0;
  }
  function todayCalls() {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    return state.logs.filter(function (l) { return l.ts >= t.getTime() && (l.type === 'call' || l.type === 'test'); }).length;
  }
  function renderHead() {
    var names = ['API 密钥', '仪表盘', '调用日志'];
    var subs = [
      '本地加密 · ' + activeKeys().length + ' 个活跃密钥',
      '连接状态与调用概览 · 可用率 ' + availableRate() + '%',
      '共 ' + state.logs.length + ' 条记录 · 仅保存在本机'
    ];
    titleEl.textContent = names[state.tab];
    subEl.textContent = subs[state.tab];
    if (state.tab === 0) {
      topAction.hidden = false; topAction.className = 'topact'; topAction.innerHTML = ico('plus', 'sm') + ' 添加';
      topAction.dataset.act = 'new-key';
    } else if (state.tab === 1) {
      topAction.hidden = false; topAction.className = 'topact ghost'; topAction.innerHTML = ico('refresh', 'sm') + ' 检测';
      topAction.dataset.act = 'test-all';
    } else {
      topAction.hidden = false; topAction.className = 'topact ghost'; topAction.innerHTML = '清空';
      topAction.dataset.act = 'clear-logs';
    }
  }
  function renderTabs() {
    var t = tabsEl.querySelectorAll('.tab');
    for (var i = 0; i < t.length; i++) t[i].setAttribute('aria-selected', i === state.tab ? 'true' : 'false');
    pill.style.setProperty('--i', state.tab);
    pager.style.transform = 'translate3d(' + (-state.tab * 100 / 3) + '%,0,0)';
  }
  function setTab(i, animate) {
    if (i < 0) i = 0; if (i > 2) i = 2;
    state.tab = i;
    closeDetail();
    renderTabs(); renderHead();
    if (animate !== false) {
      tabsEl.classList.remove('squish');
      void tabsEl.offsetWidth;
      tabsEl.classList.add('squish');
    }
    var pages = document.querySelectorAll('.page');
    if (pages[i]) pages[i].scrollTop = 0;
    head.classList.remove('slim'); tabsEl.classList.remove('shrink');
    positionBackupTip();
  }

  /* ---------------- 渲染：密钥页 ---------------- */
  function filterKeys() {
    var q = state.query.trim().toLowerCase();
    return state.keys.filter(function (k) {
      if (state.filter !== '全部' && prov(k.provider).name !== state.filter && k.provider !== state.filter) return false;
      if (!q) return true;
      return (k.name + ' ' + prov(k.provider).name + ' ' + k.key + ' ' + k.url + ' ' + (k.note || '')).toLowerCase().indexOf(q) >= 0;
    });
  }
  function keyCardHTML(k) {
    var shown = state.revealed[k.id] ? k.key : maskKey(k.key);
    var p = prov(k.provider);
    return '<div class="card kcard" data-id="' + esc(k.id) + '">' +
      '<div class="row between">' +
        '<button class="row khead grow" data-act="open-key" data-id="' + esc(k.id) + '">' +
          badge(k) +
          '<span class="col grow"><span class="kname ellip">' + esc(k.name) + (k.demo ? ' <span class="chip plain" style="padding:2px 6px;font-size:9px">示例</span>' : '') + '</span>' +
          '<span class="kprov">' + esc(p.name) + (k.enabled === false ? ' · 已停用' : '') + '</span></span>' +
        '</button>' +
        statusChip(k.lastStatus) +
      '</div>' +
      '<div class="krow">' +
        '<div class="secret"><span>' + esc(shown) + '</span></div>' +
        '<button class="iconbtn" data-act="reveal" data-id="' + esc(k.id) + '" aria-label="显示或隐藏密钥">' + ico(state.revealed[k.id] ? 'eyeoff' : 'eye', 'sm') + '</button>' +
        '<button class="iconbtn" data-act="copy-key" data-id="' + esc(k.id) + '" aria-label="复制密钥">' + ico('copy', 'sm') + '</button>' +
      '</div>' +
      '<div class="urlrow">' + ico('link', 'sm') + '<span class="u">' + esc(k.url) + '</span>' +
        '<button class="iconbtn" style="width:26px;height:26px" data-act="copy-url" data-id="' + esc(k.id) + '" aria-label="复制请求地址">' + ico('copy', 'sm') + '</button>' +
      '</div>' +
      '<div class="kmeta"><span>创建 ' + fmtDate(k.createdAt) + '</span><span class="sep">·</span>' +
        '<span>' + (k.lastLatency ? '延迟 ' + k.lastLatency + 'ms' : '未测延迟') + '</span><span class="sep">·</span>' +
        '<span>测试 ' + fmtShort(k.lastTestAt) + '</span></div>' +
      '<div class="kacts">' +
        '<button class="actbtn pri" data-act="test-key" data-id="' + esc(k.id) + '">' + ico('bolt', 'sm') + ' 测试</button>' +
        '<button class="actbtn" data-act="call-key" data-id="' + esc(k.id) + '">' + ico('send', 'sm') + ' 调用</button>' +
        '<button class="actbtn" data-act="edit-key" data-id="' + esc(k.id) + '">' + ico('edit', 'sm') + ' 编辑</button>' +
        '<button class="actbtn del" data-act="delete-key" data-id="' + esc(k.id) + '">' + ico('trash', 'sm') + ' 删除</button>' +
      '</div>' +
    '</div>';
  }
  function renderKeys() {
    var list = filterKeys();
    var counts = {};
    state.keys.forEach(function (k) { var n = prov(k.provider).name; counts[n] = (counts[n] || 0) + 1; });
    var filters = ['全部'].concat(Object.keys(counts));
    var html =
      '<div class="hero">' +
        '<div class="hero-top">' +
          '<div class="grow"><div class="k">活跃 API 密钥</div><div class="v">' + activeKeys().length + '<small>个</small></div></div>' +
          '<button class="hero-btn" data-act="settings">' + ico('shield', 'sm') + ' 本地加密</button>' +
        '</div>' +
        '<div class="split">' +
          '<div><span>API 可用率</span><b>' + availableRate() + '%</b></div>' +
          '<div><span>今日调用/检测</span><b>' + todayCalls() + ' 次</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="search">' + ico('search') +
        '<input id="keyQuery" type="search" placeholder="搜索名称 / 提供商 / 密钥" value="' + esc(state.query) + '">' +
        '<button class="clr' + (state.query ? ' show' : '') + '" data-act="clear-query">' + ico('close', 'sm') + '</button>' +
      '</div>' +
      '<div class="chips">' + filters.map(function (f) {
        return '<button class="fchip' + (state.filter === f ? ' on' : '') + '" data-act="filter" data-val="' + esc(f) + '">' + esc(f) + '</button>';
      }).join('') + '</div>' +
      '<div class="sec"><h2>密钥列表 · ' + list.length + '</h2>' +
        '<button class="more" data-act="new-key">' + ico('plus', 'sm') + ' 添加密钥</button></div>';
    html += list.length ? list.map(keyCardHTML).join('') :
      '<div class="empty"><b>暂无匹配的密钥</b>点击右上角「添加」创建一个新的 API-Key</div>';
    $('#pgKeys').innerHTML = html;
  }

  /* ---------------- 渲染：仪表盘 ---------------- */
  function renderDash() {
    var active = activeKeys(), ok = okKeys(), rate = availableRate();
    var okCalls = state.logs.filter(function (l) { return l.ok && (l.type === 'call' || l.type === 'test'); }).length;
    var allCalls = state.logs.filter(function (l) { return l.type === 'call' || l.type === 'test'; }).length;
    var days = [], now = new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      var start = d.getTime(), end = start + 86400000;
      var dayLogs = state.logs.filter(function (l) { return l.ts >= start && l.ts < end && (l.type === 'call' || l.type === 'test'); });
      days.push({ label: (d.getMonth() + 1) + '/' + d.getDate(), total: dayLogs.length,
        ok: dayLogs.filter(function (l) { return l.ok; }).length,
        fail: dayLogs.filter(function (l) { return !l.ok; }).length });
    }
    var maxDay = Math.max.apply(null, days.map(function (d) { return d.total; }).concat([1]));
    var bars = days.map(function (d) {
      var hOk = Math.round(d.ok / maxDay * 54), hFail = Math.round(d.fail / maxDay * 54);
      return '<div class="mb"><div class="track"><i style="height:' + Math.max(0, hOk) + 'px"></i>' +
        '<i class="fail" style="height:' + Math.max(0, hFail) + 'px"></i></div><span class="lb">' + d.label + '</span></div>';
    }).join('');

    var conn = active.map(function (k) {
      var p = prov(k.provider);
      return '<div class="connrow">' +
        '<span class="modico sm" style="background:' + p.color + '">' + esc(p.badge) + '</span>' +
        '<div class="col grow"><div class="cname ellip">' + esc(k.name) + ' <span class="dim mini">(' + esc(p.name) + ')</span></div>' +
          '<div class="csub">' + (k.lastStatus === 'ok' ? '<span class="pos">连接正常</span> · 延迟 ' + (k.lastLatency || 0) + 'ms'
            : (k.lastStatus === 'none' ? '未测试' : '<span class="neg">' + esc(k.lastMsg || '连接异常') + '</span>')) +
          ' · 最后测试 ' + fmtShort(k.lastTestAt) + '</div></div>' +
        '<div class="right"><div class="btns">' +
          '<button class="btn sm btn-ghost" data-act="test-key" data-id="' + esc(k.id) + '">' + ico('bolt', 'sm') + ' 测试</button>' +
          '<button class="btn sm btn-ghost" data-act="key-logs" data-id="' + esc(k.id) + '">日志</button>' +
        '</div></div>' +
      '</div>';
    }).join('');

    $('#pgDash').innerHTML =
      '<div class="nc-grid">' +
        '<div class="nc"><div class="k">活跃密钥</div><div class="v">' + active.length + '</div><div class="s">共 ' + state.keys.length + ' 个</div></div>' +
        '<div class="nc"><div class="k">已加密密钥</div><div class="v">100%</div><div class="s">' + (state.encMode === 'aes' ? 'AES-GCM 本地加密' : '本地混淆') + '</div></div>' +
        '<div class="nc"><div class="k">API 可用率</div><div class="v">' + rate + '%</div><div class="bar"><i style="width:' + rate + '%"></i></div></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="row between"><div><div style="font-size:15px;font-weight:800">API 连接状态</div>' +
          '<div class="mini dim" style="margin-top:3px">API 连接检测</div></div>' +
          '<button class="btn sm btn-ghost" data-act="test-all">' + ico('refresh', 'sm') + ' 刷新状态</button></div>' +
        '<p class="small dim" style="margin:8px 0 6px;line-height:1.5">系统将直接使用您提供的 API URL 进行连接测试，请确保 URL 格式正确且包含完整路径。示例密钥仅本地模拟。</p>' +
        (conn || '<div class="empty"><b>暂无活跃密钥</b>先添加一个 API-Key 吧</div>') +
      '</div>' +
      '<div class="card">' +
        '<div class="row between"><b style="font-size:14px">近 7 日调用趋势</b><span class="mini dim">成功 ' + okCalls + ' / 共 ' + allCalls + '</span></div>' +
        '<div class="mini-bars">' + bars + '</div>' +
        '<div class="row" style="gap:14px;margin-top:9px;font-size:10.5px;color:var(--dim)">' +
          '<span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:#2f6bff;margin-right:4px"></i>成功</span>' +
          '<span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:#ef5a5a;margin-right:4px"></i>失败</span>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="row between"><b style="font-size:14px">安全与备份</b>' + ico('shield') + '</div>' +
        '<p class="small dim" style="margin:7px 0 10px">密钥仅在设备本地加密保存，不经过任何服务器。建议定期导出备份。</p>' +
        '<div class="btnrow"><button class="btn btn-ghost" data-act="export">导出备份</button>' +
        '<button class="btn btn-ghost" data-act="import">导入备份</button></div>' +
      '</div>';
  }

  /* ---------------- 渲染：日志页 ---------------- */
  function renderLogs() {
    var filters = ['全部', '成功', '失败', '调用', '测试'];
    var keyScope = state.logKeyId ? getKey(state.logKeyId) : null;
    if (state.logKeyId && !keyScope) state.logKeyId = null;
    var list = state.logs.filter(function (l) {
      if (state.logKeyId && l.keyId !== state.logKeyId) return false;
      if (state.logFilter === '成功' && !l.ok) return false;
      if (state.logFilter === '失败' && l.ok) return false;
      if (state.logFilter === '调用' && l.type !== 'call') return false;
      if (state.logFilter === '测试' && l.type !== 'test') return false;
      return true;
    });
    var reqLogs = state.logs.filter(function (l) { return l.type === 'call' || l.type === 'test'; });
    var succ = reqLogs.filter(function (l) { return l.ok; }).length;
    var rate = reqLogs.length ? Math.round(succ / reqLogs.length * 100) : 0;

    var cards = list.slice(0, 80).map(function (l) {
      var typeTag = l.type === 'call' ? '<span class="chip accent">调用</span>'
        : (l.type === 'test' ? '<span class="chip plain">检测</span>' : '<span class="chip">管理</span>');
      return '<div class="card logcard" data-lid="' + esc(l.id) + '">' +
        '<div class="ltop">' + (l.ok ? '<span class="chip good">成功 ' + (l.status ? l.status : '') + '</span>'
          : '<span class="chip bad">' + (l.status ? 'HTTP ' + l.status : '失败') + '</span>') +
          typeTag + '<span class="grow ellip small" style="font-weight:700">' + esc(l.keyName || '—') + '</span>' +
          '<span class="ltime">' + fmtShort(l.ts) + '</span></div>' +
        (l.path ? '<div class="lpath">' + esc(l.path) + '</div>' : '') +
        '<div class="lmsg">' + esc(l.msg || '') + '</div>' +
        '<div class="row between" style="margin-top:7px">' +
          '<span class="mini dim">' + (l.latency ? l.latency + 'ms' : '—') + (l.demo ? ' · 示例' : '') + '</span>' +
          '<div class="row" style="gap:6px">' +
            '<button class="btn sm btn-ghost" data-act="log-detail" data-lid="' + esc(l.id) + '">详情</button>' +
            (l.type !== 'system' ? '<button class="btn sm btn-ghost" data-act="copy-curl" data-lid="' + esc(l.id) + '">cURL</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="logdetail" id="ld_' + esc(l.id) + '">' +
          '<div><b>时间</b>：' + fmtDate(l.ts, true) + '</div>' +
          (l.url ? '<div><b>地址</b>：' + esc(l.url) + '</div>' : '') +
          (l.resp ? '<div><b>响应预览</b>：<pre>' + esc(l.resp) + '</pre></div>' : '') +
        '</div>' +
      '</div>';
    }).join('');

    $('#pgLogs').innerHTML =
      '<div class="nc-grid" style="grid-template-columns:repeat(3,1fr)">' +
        '<div class="nc"><div class="k">请求总数</div><div class="v">' + reqLogs.length + '</div></div>' +
        '<div class="nc"><div class="k">成功率</div><div class="v">' + rate + '%</div></div>' +
        '<div class="nc"><div class="k">平均延迟</div><div class="v">' +
          (reqLogs.length ? Math.round(reqLogs.reduce(function (s, l) { return s + (l.latency || 0); }, 0) / reqLogs.length) : 0) +
          '<small style="font-size:10px;font-weight:600">ms</small></div></div>' +
      '</div>' +
      '<div class="chips">' + filters.map(function (f) {
        return '<button class="fchip' + (state.logFilter === f ? ' on' : '') + '" data-act="log-filter" data-val="' + f + '">' + f + '</button>';
      }).join('') + '</div>' +
      (keyScope ? '<div class="card" style="padding:9px 12px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between">' +
        '<span class="small">仅看密钥：<b>' + esc(keyScope.name) + '</b></span>' +
        '<button class="btn sm btn-ghost" data-act="clear-log-key">显示全部 ' + ico('close', 'sm') + '</button></div>' : '') +
      '<div class="sec"><h2>调用记录 · ' + list.length + '</h2>' +
        '<button class="more" data-act="clear-logs">清空日志</button></div>' +
      (cards || '<div class="empty"><b>暂无日志记录</b>点击密钥卡片上的「测试」或「调用」即可生成日志</div>');
  }
  /* ---------------- 首页「本地加密」悬浮备份提示 ---------------- */
  function positionBackupTip() {
    var tip = $('#backupTip');
    if (!tip) return;
    var btn = (state.tab === 0 && !state.detailId && !state.sheetOpen)
      ? $('#pgKeys .hero-btn[data-act="settings"]') : null;
    if (state.tipDismissed || !btn) { tip.hidden = true; return; }
    var r = btn.getBoundingClientRect();
    var top = r.bottom + 12;
    if (!r.width || top < 60 || top > window.innerHeight - 90) { tip.hidden = true; return; }
    tip.hidden = false;
    var w = tip.offsetWidth;
    tip.style.top = top + 'px';
    tip.style.left = Math.max(12, Math.min(window.innerWidth - 12 - w, r.right - w)) + 'px';
  }

  function renderAll() {
    renderHead(); renderKeys(); renderDash(); renderLogs();
    if (state.detailId) renderDetail();
    positionBackupTip();
  }

  /* ---------------- 详情页 ---------------- */
  function getKey(id) {
    for (var i = 0; i < state.keys.length; i++) if (state.keys[i].id === id) return state.keys[i];
    return null;
  }
  function openDetail(id) {
    if (!getKey(id)) return;
    state.detailId = id;
    document.body.classList.add('detail-open');
    detail.hidden = false;
    renderDetail();
    detail.scrollTop = 0;
    closeSheet();
    positionBackupTip();
  }
  function closeDetail() {
    state.detailId = null;
    document.body.classList.remove('detail-open');
    detail.hidden = true;
    positionBackupTip();
  }
  function renderDetail() {
    var k = getKey(state.detailId);
    if (!k) { closeDetail(); return; }
    var p = prov(k.provider);
    var shown = state.revealed[k.id] ? k.key : maskKey(k.key);
    var logs = state.logs.filter(function (l) { return l.keyId === k.id; }).slice(0, 6);
    var logHTML = logs.map(function (l) {
      return '<div class="logline"><span class="tm">' + fmtShort(l.ts) + '</span>' +
        '<span class="m"><b class="' + (l.ok ? 'pos' : 'neg') + '">' + (l.ok ? '成功' : '失败') + '</b> · ' +
        esc(l.msg) + (l.latency ? ' · ' + l.latency + 'ms' : '') + '</span></div>';
    }).join('');
    detail.innerHTML =
      '<button class="back" data-act="back">' + ico('back', 'sm') + ' 返回' + (state.tab === 0 ? '密钥列表' : (state.tab === 1 ? '仪表盘' : '日志')) + '</button>' +
      '<div class="hero" style="padding:16px">' +
        '<div class="hero-top">' + '<span class="modico sm" style="background:' + p.color + '">' + esc(p.badge) + '</span>' +
          '<div class="grow"><div class="k">' + esc(p.name) + '</div><div style="font-size:20px;font-weight:800">' + esc(k.name) + '</div></div>' +
          statusChip(k.lastStatus) + '</div>' +
        '<div class="split"><div><span>最近延迟</span><b>' + (k.lastLatency ? k.lastLatency + 'ms' : '—') + '</b></div>' +
          '<div><span>最后测试</span><b style="font-size:13px">' + fmtShort(k.lastTestAt) + '</b></div></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="sec" style="margin:0 0 8px"><h2>凭据信息</h2>' +
          '<button class="more" data-act="toggle-enabled" data-id="' + esc(k.id) + '">' + (k.enabled === false ? '启用密钥' : '停用密钥') + '</button></div>' +
        '<div class="small dim">API Key</div>' +
        '<div class="krow"><div class="secret"><span>' + esc(shown) + '</span></div>' +
          '<button class="iconbtn" data-act="reveal" data-id="' + esc(k.id) + '">' + ico(state.revealed[k.id] ? 'eyeoff' : 'eye', 'sm') + '</button>' +
          '<button class="iconbtn" data-act="copy-key" data-id="' + esc(k.id) + '">' + ico('copy', 'sm') + '</button></div>' +
        '<div class="small dim" style="margin-top:10px">API 请求 URL</div>' +
        '<div class="urlrow" style="margin-top:4px">' + ico('link', 'sm') + '<span class="u">' + esc(k.url) + '</span>' +
          '<button class="iconbtn" style="width:26px;height:26px" data-act="copy-url" data-id="' + esc(k.id) + '">' + ico('copy', 'sm') + '</button></div>' +
        '<div class="kmeta"><span>创建于 ' + fmtDate(k.createdAt) + '</span>' +
          (k.note ? '<span class="sep">·</span><span>' + esc(k.note) + '</span>' : '') + '</div>' +
        '<div class="btnrow" style="margin-top:12px">' +
          '<button class="btn btn-primary" data-act="test-key" data-id="' + esc(k.id) + '">' + ico('bolt', 'sm') + ' 连接测试</button>' +
          '<button class="btn btn-ghost" data-act="call-key" data-id="' + esc(k.id) + '">' + ico('send', 'sm') + ' 发起调用</button>' +
        '</div>' +
        '<div class="btnrow" style="margin-top:8px">' +
          '<button class="btn btn-ghost" data-act="edit-key" data-id="' + esc(k.id) + '">' + ico('edit', 'sm') + ' 编辑</button>' +
          '<button class="btn btn-danger" data-act="delete-key" data-id="' + esc(k.id) + '">' + ico('trash', 'sm') + ' 删除</button>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="sec" style="margin:0 0 8px"><h2>API 接入配置</h2>' +
          '<span class="chip accent">' + (prov(k.provider).protocol === 'anthropic' ? 'Anthropic 协议' : 'OpenAI 兼容') + '</span></div>' +
        '<div class="stat-line"><span class="k">Base URL</span><span class="n ellip" style="max-width:210px">' + esc(k.url) + '</span></div>' +
        '<div class="stat-line"><span class="k">默认模型</span><span class="n ellip" style="max-width:210px">' + esc(k.model || prov(k.provider).model || '未设置') + '</span></div>' +
        '<div class="stat-line"><span class="k">鉴权方式</span><span class="n">' + (prov(k.provider).protocol === 'anthropic' ? 'x-api-key' : 'Authorization: Bearer') + '</span></div>' +
        '<div class="btnrow" style="margin-top:11px">' +
          '<button class="btn btn-ghost" data-act="read-models" data-id="' + esc(k.id) + '">' + ico('refresh', 'sm') + ' 读取模型</button>' +
          '<button class="btn btn-ghost" data-act="copy-sdk" data-id="' + esc(k.id) + '">复制 SDK 配置</button>' +
        '</div>' +
        '<button class="btn btn-ghost btn-block" data-act="copy-curl-tpl" data-id="' + esc(k.id) + '">复制 cURL 调用示例</button>' +
      '</div>' +
      '<div class="card"><div class="sec" style="margin:0 0 6px"><h2>最近记录</h2>' +
        '<button class="more" data-act="key-logs" data-id="' + esc(k.id) + '">全部 ›</button></div>' +
        (logHTML || '<div class="small dim" style="padding:8px 0">暂无调用记录</div>') +
      '</div>' +
      '<p class="mini dim" style="text-align:center;margin:6px 0 0">' +
        (k.demo ? '示例密钥：所有测试与调用均在本地模拟，不产生真实请求' : '请求由应用原生发往所填 API URL，不受浏览器跨域限制，请留意流量') + '</p>';
  }

  /* ---------------- 弹出表 ---------------- */
  function openSheet(html) {
    sheet.innerHTML = '<div class="grab"></div>' + html;
    mask.classList.add('show');
    state.sheetOpen = true;
    positionBackupTip();
  }
  function closeSheet() {
    mask.classList.remove('show');
    state.sheetOpen = false;
    setTimeout(function () { if (!state.sheetOpen) sheet.innerHTML = ''; }, 260);
    setTimeout(positionBackupTip, 270);
  }
  function providerGrid(selected) {
    var groups = ['国内', '海外', '其他'];
    var html = '<input type="hidden" name="provider" id="fProviderVal" value="' + esc(selected || 'zhipu') + '">';
    groups.forEach(function (g) {
      var items = Object.keys(PROVIDERS).filter(function (pid) { return PROVIDERS[pid].group === g; });
      if (!items.length) return;
      html += '<div class="pgroup-title">' + esc(g === '国内' ? '国内常用模型平台' : (g === '海外' ? '海外平台' : '其他 / 自定义')) + '</div>' +
        '<div class="pgrid">' + items.map(function (pid) {
          var p = PROVIDERS[pid];
          return '<button type="button" class="pchip' + (selected === pid ? ' on' : '') + '" data-act="pick-provider" data-pid="' + pid + '">' +
            '<i style="background:' + p.color + '">' + esc(p.badge.slice(0, 3)) + '</i>' +
            '<span>' + esc(p.name) + '</span></button>';
        }).join('') + '</div>';
    });
    return html;
  }
  function showKeyForm(id) {
    var k = id ? getKey(id) : null;
    state.editId = id || null;
    var sel = k ? k.provider : 'zhipu';
    openSheet(
      '<h3>' + (k ? '编辑 API 密钥' : '添加 API 密钥') + '</h3>' +
      '<p class="sub">选择平台自动填入接入地址与默认模型，保存后本地加密</p>' +
      '<form id="keyForm" novalidate>' +
        '<div class="field"><label>选择平台</label>' +
          '<div class="pgrid-wrap">' + providerGrid(sel) + '</div></div>' +
        '<div class="field"><label>名称 <span class="req">*</span></label>' +
          '<input class="inp" name="name" placeholder="例如 智谱 GLM" value="' + esc(k ? k.name : '') + '" maxlength="40"></div>' +
        '<div class="field"><label>API Key <span class="req">*</span></label>' +
          '<div class="inp-wrap"><input class="inp" name="key" id="fKey" type="password" autocomplete="off" spellcheck="false" placeholder="粘贴平台控制台创建的 API Key" value="' + esc(k ? k.key : '') + '">' +
          '<button type="button" class="eye" data-act="form-eye">' + ico('eye', 'sm') + '</button></div>' +
          '<div class="ferr" id="errKey">请填写 API Key</div></div>' +
        '<div class="field"><label>API 请求 URL <span class="req">*</span></label>' +
          '<input class="inp" name="url" id="fUrl" type="url" autocomplete="off" spellcheck="false" placeholder="https://api.example.com/v1" value="' + esc(k ? k.url : PROVIDERS[sel].url) + '">' +
          '<div class="ferr" id="errUrl">请填写以 http:// 或 https:// 开头的地址</div></div>' +
        '<div class="field"><label>默认模型 ID（可选）</label>' +
          '<input class="inp" name="model" id="fModel" autocomplete="off" spellcheck="false" placeholder="例如 glm-5.3 / sensenova-6.9-flash / qwen-max" value="' + esc(k ? (k.model || '') : PROVIDERS[sel].model) + '"></div>' +
        '<div class="field"><label>备注（可选）</label><input class="inp" name="note" placeholder="用途 / 额度提醒" value="' + esc(k ? (k.note || '') : '') + '" maxlength="60"></div>' +
        '<div class="switch-row"><span class="small" style="font-weight:700">启用此密钥</span>' +
          '<button type="button" class="switch' + (!k || k.enabled !== false ? ' on' : '') + '" id="fEnabled" data-act="toggle-switch"></button></div>' +
        '<div class="btnrow"><button type="button" class="btn btn-ghost" data-act="close-sheet">取消</button>' +
          '<button type="submit" class="btn btn-primary">' + (k ? '保存修改' : '创建密钥') + '</button></div>' +
        (k ? '<button type="button" class="btn btn-danger btn-block" data-act="delete-key" data-id="' + esc(k.id) + '">删除此密钥</button>' : '') +
      '</form>'
    );
  }
  function saveKeyForm(form) {
    var fd = new FormData(form);
    var name = String(fd.get('name') || '').trim();
    var key = String(fd.get('key') || '').trim();
    var url = String(fd.get('url') || '').trim();
    var provider = String(fd.get('provider') || 'custom');
    var model = String(fd.get('model') || '').trim();
    var note = String(fd.get('note') || '').trim();
    var enabled = $('#fEnabled').classList.contains('on');
    var bad = false;
    if (!key) { $('#errKey').classList.add('show'); bad = true; } else $('#errKey').classList.remove('show');
    if (!/^https?:\/\/\S+/i.test(url)) { $('#errUrl').classList.add('show'); bad = true; } else $('#errUrl').classList.remove('show');
    if (bad) return;
    if (!name) name = prov(provider).name + ' 密钥';
    if (!model) model = prov(provider).model || '';
    url = url.replace(/\/+$/, '');
    if (state.editId) {
      var k = getKey(state.editId);
      if (k) {
        k.name = name; k.key = key; k.url = url; k.provider = provider; k.model = model; k.note = note;
        k.enabled = enabled; k.updatedAt = Date.now(); k.demo = false;
        addLog({ keyId: k.id, keyName: k.name, provider: provider, type: 'system', ok: true, status: 0,
          latency: 0, path: '', msg: '编辑了密钥「' + name + '」', resp: '' });
      }
      toast('已保存修改');
    } else {
      var nk = { id: uid(), name: name, key: key, url: url, provider: provider, model: model, note: note,
        enabled: enabled, createdAt: Date.now(), updatedAt: Date.now(),
        lastTestAt: 0, lastStatus: 'none', lastLatency: 0, lastMsg: '' };
      state.keys.unshift(nk);
      addLog({ keyId: nk.id, keyName: nk.name, provider: provider, type: 'system', ok: true, status: 0,
        latency: 0, path: '', msg: '创建了密钥「' + name + '」', resp: '' });
      toast('已创建密钥');
    }
    persistKeys().then(function () { closeSheet(); renderAll(); });
  }
  function showConfirm(title, desc, actLabel, actName, dataId) {
    openSheet(
      '<h3>' + esc(title) + '</h3><p class="sub" style="margin-top:8px;font-size:13px;color:var(--ink-2)">' + esc(desc) + '</p>' +
      '<div class="btnrow" style="margin-top:14px"><button class="btn btn-ghost" data-act="close-sheet">取消</button>' +
      '<button class="btn btn-danger" data-act="' + actName + '"' + (dataId ? ' data-id="' + esc(dataId) + '"' : '') + '>' + esc(actLabel) + '</button></div>'
    );
  }
  function showCallSheet(id) {
    var k = getKey(id); if (!k) return;
    var model = k.model || prov(k.provider).model || '';
    var bodyTpl = JSON.stringify({ model: model || 'YOUR_MODEL', messages: [{ role: 'user', content: 'hi' }] });
    openSheet(
      '<h3>发起调用 · ' + esc(k.name) + '</h3>' +
      '<p class="sub">请求地址 = API 请求 URL + 下方路径，密钥仅放在本次请求头中</p>' +
      '<div class="field"><label>方法</label><select class="inp" id="cMethod">' +
        '<option value="GET">GET</option><option value="POST">POST</option></select></div>' +
      '<div class="field"><label>请求路径</label><div class="row" style="gap:6px">' +
        '<input class="inp grow" id="cPath" value="' + esc(prov(k.provider).testPath || '/models') + '" spellcheck="false">' +
        '<button type="button" class="btn sm btn-ghost" data-act="read-models" data-id="' + esc(k.id) + '">读取模型</button></div></div>' +
      '<div class="field"><label>模型 ID</label><input class="inp" id="cModel" value="' + esc(model) + '" spellcheck="false" placeholder="例如 glm-5.3"></div>' +
      '<div class="field" id="cBodyWrap" style="display:none"><label>JSON Body</label>' +
        '<textarea class="inp" id="cBody" rows="4" style="resize:vertical">' + esc(bodyTpl) + '</textarea></div>' +
      '<div id="cModels" class="model-picks"></div>' +
      '<div class="btnrow"><button class="btn btn-ghost" data-act="close-sheet">取消</button>' +
        '<button class="btn btn-primary" data-act="do-call" data-id="' + esc(k.id) + '">' + ico('send', 'sm') + ' 发送请求</button></div>' +
      '<div id="cResult" class="small" style="margin-top:10px"></div>'
    );
  }
  function showKeyMenu(id) {
    var k = getKey(id); if (!k) return;
    openSheet(
      '<h3>' + esc(k.name) + '</h3><p class="sub">' + esc(prov(k.provider).name) + ' · ' + esc(maskKey(k.key)) + '</p>' +
      '<div class="opt-list">' +
        '<button class="opt" data-act="copy-key" data-id="' + esc(k.id) + '">' + ico('copy') + ' 复制 API Key</button>' +
        '<button class="opt" data-act="copy-url" data-id="' + esc(k.id) + '">' + ico('link') + ' 复制请求 URL</button>' +
        '<button class="opt" data-act="copy-sdk" data-id="' + esc(k.id) + '">' + ico('copy') + ' 复制 OpenAI SDK 接入代码</button>' +
        '<button class="opt" data-act="read-models" data-id="' + esc(k.id) + '">' + ico('refresh') + ' 读取可用模型</button>' +
        '<button class="opt" data-act="test-key" data-id="' + esc(k.id) + '">' + ico('bolt') + ' 连接测试</button>' +
        '<button class="opt" data-act="key-logs" data-id="' + esc(k.id) + '">' + ico('search') + ' 查看该密钥日志</button>' +
        '<button class="opt danger" data-act="delete-key" data-id="' + esc(k.id) + '">' + ico('trash') + ' 删除密钥</button>' +
      '</div>'
    );
  }
  function showSettings() {
    openSheet(
      '<h3>安全与数据管理</h3><p class="sub">所有密钥仅保存在本机，采用 ' +
        (state.encMode === 'aes' ? 'AES-GCM 本地加密' : '本地混淆（当前环境不支持 WebCrypto）') + '，不会上传</p>' +
      '<div class="opt-list">' +
        '<button class="opt" data-act="export">' + ico('copy') + ' 导出 JSON 备份（含明文密钥，请妥善保管）</button>' +
        '<button class="opt" data-act="import">' + ico('refresh') + ' 从 JSON 备份导入</button>' +
        '<button class="opt" data-act="reseed">' + ico('gear') + ' 恢复示例数据</button>' +
        '<button class="opt danger" data-act="clear-all">' + ico('trash') + ' 清空全部密钥与日志</button>' +
      '</div>' +
      '<p class="mini dim" style="margin-top:10px">提示：连接测试由应用原生发起，不受浏览器跨域(CORS)限制；密钥仅发往你所填的 API 地址。</p>'
    );
  }

  /* ---------------- 导入导出 ---------------- */
  function exportData() {
    // 导出 state.keys 全量（含停用、过滤、搜索中的全部密钥），不受当前筛选影响
    var allKeys = state.keys.slice();
    var payload = { app: 'apikeymgr', version: 1, exportedAt: new Date().toISOString(),
      keyCount: allKeys.length, keys: allKeys, logs: state.logs.slice(0, 100) };
    var txt = JSON.stringify(payload, null, 2);
    var fileName = 'apikeys-backup-' + fmtDate(Date.now()) + '.json';
    // Android WebView 内 <a download> 无法直接落盘，优先走原生导出桥写入「下载」目录
    if (window.Native && window.Native.exportJson) {
      var ok = false;
      try {
        var res = JSON.parse(String(window.Native.exportJson(fileName, txt) || '{}'));
        if (res.ok) {
          ok = true;
          toast('已导出全部 ' + allKeys.length + ' 个密钥：' + (res.path || fileName));
        }
      } catch (e) { }
      if (ok) { closeSheet(); return; }
      toast('文件写入失败，已复制全部备份 JSON', true);
      copyText(txt, '备份 JSON');
      closeSheet();
      return;
    }
    try {
      var blob = new Blob([txt], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      toast('已导出全部 ' + allKeys.length + ' 个密钥');
    } catch (e) { copyText(txt, '备份 JSON'); }
    closeSheet();
  }
  // 原生文件选择桥的回调：直接拿到 JSON 文本（兼容 content:// 与各类文件管理器）
  window.__nativeImportJson = function (txt) { applyImportText(txt); };
  window.__nativeImportErr = function (msg) { toast('导入未完成：' + msg, true); };
  function handleImport(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { applyImportText(String(reader.result)); };
    reader.onerror = function () { toast('导入失败：无法读取所选文件', true); };
    reader.readAsText(file);
    $('#importFile').value = '';
  }
  function applyImportText(txt) {
    try {
      var data = JSON.parse(String(txt).replace(/^\uFEFF/, ''));
      var keys = Array.isArray(data.keys) ? data.keys : (Array.isArray(data) ? data : []);
      if (!keys.length) { toast('导入失败：备份中没有密钥', true); return; }
      var added = 0, skipped = 0;
      keys.forEach(function (k) {
        if (!k || !k.key) { skipped++; return; }
        var exist = state.keys.some(function (x) { return x.url === k.url && x.key === k.key; });
        if (exist) { skipped++; return; }
        state.keys.unshift({ id: uid(), name: String(k.name || '导入密钥'), provider: PROVIDERS[k.provider] ? k.provider : 'custom',
          key: String(k.key), url: String(k.url || ''), note: String(k.note || ''),
          enabled: k.enabled !== false, createdAt: k.createdAt || Date.now(), updatedAt: Date.now(),
          lastTestAt: 0, lastStatus: 'none', lastLatency: 0, lastMsg: '' });
        added++;
      });
      persistKeys().then(function () {
        renderAll();
        toast(added ? '已导入 ' + added + ' 个密钥' + (skipped ? '（跳过 ' + skipped + ' 个重复/无效项）' : '')
          : '没有新增密钥（全部已存在或无效）', !added);
      });
    } catch (e) { toast('导入失败：文件格式不正确', true); }
  }
  function importData() {
    closeSheet();
    // Android WebView 里优先走原生桥，避免 <input type=file> 无文件选择器时静默失败
    if (window.Native && window.Native.pickJson) {
      try { window.Native.pickJson(); return; } catch (e) { }
      toast('无法打开文件选择器', true);
      return;
    }
    $('#importFile').click();
  }

  /* ---------------- 事件 ---------------- */
  function handleClick(e) {
    var el = e.target.closest('[data-act]');
    if (!el) {
      if (e.target.id === 'sheetMask') closeSheet();
      return;
    }
    var act = el.dataset.act, id = el.dataset.id;
    if (act === 'close-sheet') { closeSheet(); return; }
    if (act === 'back') { closeDetail(); return; }
    if (act === 'new-key') { showKeyForm(null); return; }
    if (act === 'edit-key') { showKeyForm(id); return; }
    if (act === 'open-key') { openDetail(id); return; }
    if (act === 'settings') { showSettings(); return; }
    if (act === 'test-all') { testAll(); return; }
    if (act === 'export') { exportData(); return; }
    if (act === 'import') { importData(); return; }
    if (act === 'dismiss-tip') {
      state.tipDismissed = true; lsSet('apikeymgr_backup_tip_v1', '1');
      positionBackupTip(); return;
    }
    if (act === 'reseed') {
      showConfirm('恢复示例数据', '将用示例密钥覆盖当前列表与日志，建议先导出备份。', '确认恢复', 'do-reseed');
      return;
    }
    if (act === 'do-reseed') { closeSheet(); seedData().then(function () { renderAll(); toast('已恢复示例数据'); }); return; }
    if (act === 'clear-all') {
      showConfirm('清空全部数据', '将永久删除本机的全部 API Key 与调用日志，且不可恢复。', '确认清空', 'do-clear-all');
      return;
    }
    if (act === 'do-clear-all') {
      state.keys = []; state.logs = [];
      lsSet(SEED_FLAG, '1');
      persistKeys(); persistLogs(); closeSheet(); closeDetail();
      setTab(0, false); renderAll(); toast('已清空全部数据');
      return;
    }
    if (act === 'clear-logs') {
      if (!state.logs.length) { toast('暂无日志'); return; }
      showConfirm('清空调用日志', '将删除全部 ' + state.logs.length + ' 条日志（密钥不受影响）。', '确认清空', 'do-clear-logs');
      return;
    }
    if (act === 'do-clear-logs') {
      state.logs = []; persistLogs(); closeSheet(); renderAll(); toast('日志已清空');
      return;
    }
    if (act === 'clear-query') { state.query = ''; renderKeys(); return; }
    if (act === 'filter') { state.filter = el.dataset.val; renderKeys(); return; }
    if (act === 'log-filter') { state.logFilter = el.dataset.val; renderLogs(); return; }
    if (act === 'clear-log-key') { state.logKeyId = null; renderLogs(); return; }
    if (act === 'reveal') { state.revealed[id] = !state.revealed[id]; renderAll(); return; }
    if (act === 'form-eye') {
      var f = $('#fKey'); if (f) f.type = f.type === 'password' ? 'text' : 'password';
      return;
    }
    if (act === 'toggle-switch') { el.classList.toggle('on'); return; }
    if (act === 'pick-provider') {
      var pid = el.dataset.pid, p = prov(pid), hv = $('#fProviderVal');
      if (hv) hv.value = pid;
      var cards = sheet.querySelectorAll('.pchip');
      for (var ci = 0; ci < cards.length; ci++) cards[ci].classList.toggle('on', cards[ci].dataset.pid === pid);
      var nameInp = $('#keyForm [name="name"]');
      if (nameInp && !nameInp.value.trim()) nameInp.value = p.name;
      var urlInp = $('#fUrl'), modelInp = $('#fModel');
      if (urlInp) urlInp.value = p.url;
      if (modelInp) modelInp.value = p.model || '';
      return;
    }
    if (act === 'copy-key') { var kk = getKey(id); if (kk) copyText(kk.key, 'API Key'); return; }
    if (act === 'copy-url') { var ku = getKey(id); if (ku) copyText(ku.url, '请求 URL'); return; }
    if (act === 'copy-sdk') {
      var ks = getKey(id); if (!ks) return;
      var modelS = ks.model || prov(ks.provider).model || 'YOUR_MODEL';
      var snippet = ks.provider === 'anthropic'
        ? 'from anthropic import Anthropic\n\nclient = Anthropic(\n    api_key="' + ks.key + '",\n    base_url="' + ks.url + '"\n)\nresp = client.messages.create(\n    model="' + modelS + '",\n    max_tokens=1024,\n    messages=[{"role": "user", "content": "你好"}]\n)'
        : 'from openai import OpenAI\n\nclient = OpenAI(\n    api_key="' + ks.key + '",\n    base_url="' + ks.url + '"\n)\nresp = client.chat.completions.create(\n    model="' + modelS + '",\n    messages=[{"role": "user", "content": "你好"}]\n)';
      copyText(snippet, ks.name + ' SDK 接入代码');
      return;
    }
    if (act === 'copy-curl-tpl') {
      var kct = getKey(id); if (!kct) return;
      var modelC = kct.model || prov(kct.provider).model || 'YOUR_MODEL';
      var authC = prov(kct.provider).protocol === 'anthropic'
        ? " -H 'x-api-key: " + kct.key + "' -H 'anthropic-version: 2023-06-01'"
        : " -H 'Authorization: Bearer " + kct.key + "'";
      var bodyC = prov(kct.provider).protocol === 'anthropic'
        ? '{"model":"' + modelC + '","max_tokens":1024,"messages":[{"role":"user","content":"你好"}]}'
        : '{"model":"' + modelC + '","messages":[{"role":"user","content":"你好"}]}';
      var pathC = prov(kct.provider).protocol === 'anthropic' ? '/v1/messages' : '/chat/completions';
      copyText("curl '" + kct.url + pathC + "'" + authC + " -H 'Content-Type: application/json' -d '" + bodyC + "'", 'cURL 示例');
      return;
    }
    if (act === 'read-models') {
      var km = getKey(id); if (!km) return;
      if (state.busy) { toast('正在请求中，请稍候'); return; }
      var box = $('#cModels') || $('#cResult');
      if (box) box.innerHTML = '<span class="chip warn">正在读取模型列表…</span>';
      state.busy = true;
      getModelList(km).then(function (r) {
        state.busy = false;
        var target = $('#cModels');
        if (!r.ok || !r.models.length) {
          var msg = r.msg || '未获取到模型列表，可手动填写模型 ID';
          if (target) target.innerHTML = '<div class="mini neg" style="margin:6px 0">' + esc(msg) + '</div>';
          else toast(msg, true);
          return;
        }
        var listHTML = '<div class="mini dim" style="margin:6px 0 4px">点击模型填入（共 ' + r.models.length + ' 个）</div><div class="model-picks">' +
          r.models.map(function (m) { return '<button type="button" class="mpick" data-act="pick-model" data-id="' + esc(km.id) + '" data-val="' + esc(m) + '">' + esc(m) + '</button>'; }).join('') + '</div>';
        if (target) target.innerHTML = listHTML;
        else openSheet('<h3>' + esc(km.name) + ' · 可用模型</h3><p class="sub">点选后设为该密钥的默认模型</p>' + listHTML +
          '<div class="btnrow" style="margin-top:12px"><button class="btn btn-ghost" data-act="close-sheet">关闭</button></div>');
      });
      return;
    }
    if (act === 'pick-model') {
      var mv = el.dataset.val, cm = $('#cModel'), cb = $('#cBody');
      if (cm) cm.value = mv;
      if (cb) { try { var jo = JSON.parse(cb.value); jo.model = mv; cb.value = JSON.stringify(jo, null, 2); } catch (e) { } }
      var km2 = getKey(el.dataset.id || state.detailId);
      if (km2 && state.detailId) { km2.model = mv; persistKeys(); renderDetail(); }
      if (state.sheetOpen && !cm) closeSheet();
      toast('已选择模型：' + mv);
      return;
    }
    if (act === 'test-key') { var kt = getKey(id); if (kt) { closeSheet(); testKey(kt); } return; }
    if (act === 'call-key') { showCallSheet(id); return; }
    if (act === 'do-call') {
      var kc = getKey(id); if (!kc) return;
      if (state.busy) { toast('正在请求中，请稍候'); return; }
      var method = $('#cMethod').value, path = $('#cPath').value.trim() || '/models';
      var body = method === 'POST' ? ($('#cBody').value.trim() || '{}') : '';
      var box = $('#cResult');
      box.innerHTML = '<span class="chip warn">请求中…</span>';
      state.busy = true;
      runRequest(kc, { path: path, method: method, body: body, type: 'call' }).then(function (res) {
        state.busy = false;
        box.innerHTML = '<span class="chip ' + (res.ok ? 'good' : 'bad') + '">' + esc(res.msg) + '</span>' +
          '<div class="mini dim" style="margin-top:6px">耗时 ' + res.latency + 'ms' + (res.resp ? ' · 响应：' + esc(res.resp.slice(0, 180)) : '') + '</div>';
        renderAll();
      });
      return;
    }
    if (act === 'delete-key') {
      var kd = getKey(id);
      if (kd) showConfirm('删除密钥', '确定删除「' + kd.name + '」？删除后无法恢复。', '删除', 'do-delete-key', id);
      return;
    }
    if (act === 'do-delete-key') {
      var kdel = getKey(id);
      state.keys = state.keys.filter(function (x) { return x.id !== id; });
      if (kdel) addLog({ keyId: id, keyName: kdel.name, provider: kdel.provider, type: 'system', ok: true,
        status: 0, latency: 0, path: '', msg: '删除了密钥「' + kdel.name + '」', resp: '' });
      persistKeys(); closeSheet(); closeDetail(); renderAll(); toast('已删除密钥');
      return;
    }
    if (act === 'toggle-enabled') {
      var ke = getKey(id); if (!ke) return;
      ke.enabled = ke.enabled === false;
      persistKeys().then(function () { renderAll(); toast(ke.enabled ? '已启用' : '已停用'); });
      return;
    }
    if (act === 'key-logs') {
      var kl = getKey(id);
      state.logFilter = '全部';
      state.logKeyId = id;
      closeSheet(); closeDetail(); setTab(2, false);
      renderAll();
      if (kl) toast('已筛选「' + kl.name + '」的日志');
      return;
    }
    if (act === 'log-detail') {
      var ld = document.getElementById('ld_' + id);
      if (ld) ld.classList.toggle('show');
      return;
    }
    if (act === 'copy-curl') {
      var entry = null;
      for (var i = 0; i < state.logs.length; i++) if (state.logs[i].id === id) { entry = state.logs[i]; break; }
      if (!entry) return;
      var keyObj = getKey(entry.keyId);
      var auth = keyObj && prov(keyObj.provider).protocol === 'anthropic'
        ? " -H 'x-api-key: " + (keyObj.key || '') + "' -H 'anthropic-version: 2023-06-01'"
        : " -H 'Authorization: Bearer " + (keyObj ? keyObj.key : '<YOUR_API_KEY>') + "'";
      copyText("curl '" + (entry.url || (keyObj ? keyObj.url : '')) + "'" + auth, 'cURL');
      return;
    }
  }
  function bind() {
    document.addEventListener('click', handleClick);
    mask.addEventListener('click', function (e) { if (e.target === mask) closeSheet(); });
    document.addEventListener('submit', function (e) {
      if (e.target && e.target.id === 'keyForm') { e.preventDefault(); saveKeyForm(e.target); }
    });
    document.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'cModel') {
        var cb = $('#cBody');
        if (cb) { try { var jo = JSON.parse(cb.value); jo.model = e.target.value; cb.value = JSON.stringify(jo, null, 2); } catch (x) { } }
      }
    });
    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'keyQuery') {
        state.query = e.target.value;
        var pos = e.target.selectionStart;
        renderKeys();
        var inp = $('#keyQuery');
        if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (x) { } }
        var clr = $('#pgKeys .clr');
        if (clr && state.query) clr.classList.add('show');
      }
      if (e.target && e.target.id === 'cMethod') {
        var w = $('#cBodyWrap'); if (w) w.style.display = e.target.value === 'POST' ? '' : 'none';
      }
      if (e.target && e.target.id === 'cModel') {
        var cb = $('#cBody'), mv = e.target.value;
        if (cb) { try { var jo = JSON.parse(cb.value); jo.model = mv; cb.value = JSON.stringify(jo, null, 2); } catch (x) { } }
      }
    });
    $('#importFile').addEventListener('change', function () { handleImport(this.files[0]); });
    tabsEl.addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (!b) return;
      setTab(TABS.indexOf(b.dataset.tab));
    });
    tabsEl.addEventListener('pointermove', function (e) {
      var r = tabsEl.getBoundingClientRect();
      tabsEl.style.setProperty('--hx', (e.clientX - r.left) + 'px');
      tabsEl.style.setProperty('--hy', (e.clientY - r.top) + 'px');
      tabsEl.classList.add('hover');
    });
    tabsEl.addEventListener('pointerleave', function () { tabsEl.classList.remove('hover'); });

    var pages = document.querySelectorAll('.page');
    for (var i = 0; i < pages.length; i++) {
      (function (pg) {
        pg.addEventListener('scroll', function () {
          var slim = pg.scrollTop > 28;
          head.classList.toggle('slim', slim);
          tabsEl.classList.toggle('shrink', slim);
          positionBackupTip();
        }, { passive: true });
      })(pages[i]);
    }
    window.addEventListener('resize', positionBackupTip);
    detail.addEventListener('scroll', function () {
      var slim = detail.scrollTop > 28;
      head.classList.toggle('slim', slim);
      tabsEl.classList.toggle('shrink', slim);
    }, { passive: true });

    /* 横向跟手拖拽切页 */
    pager.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || state.detailId) return;
      drag.on = true; drag.axis = ''; drag.sx = e.touches[0].clientX; drag.sy = e.touches[0].clientY;
      drag.dx = 0; drag.startTab = state.tab;
      pageW = document.querySelector('.page').getBoundingClientRect().width;
      tabW = tabsEl.getBoundingClientRect().width / 3;
    }, { passive: true });
    pager.addEventListener('touchmove', function (e) {
      if (!drag.on) return;
      var dx = e.touches[0].clientX - drag.sx, dy = e.touches[0].clientY - drag.sy;
      if (!drag.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        drag.axis = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y';
        if (drag.axis === 'x') document.body.classList.add('dragging');
      }
      if (drag.axis !== 'x') return;
      drag.dx = dx;
      var shift = -drag.startTab * 100 + (dx / pageW) * 100;
      pager.style.transform = 'translate3d(' + shift + '%,0,0)';
      pill.style.transform = 'translateX(calc(' + (drag.startTab + dx / tabW) + ' * 100%))';
    }, { passive: true });
    function endDrag() {
      if (!drag.on) return;
      drag.on = false;
      document.body.classList.remove('dragging');
      if (drag.axis === 'x') {
        var delta = drag.dx / pageW;
        var target = drag.startTab;
        if (delta < -0.22 && target < 2) target++;
        else if (delta > 0.22 && target > 0) target--;
        setTab(target);
      }
      drag.axis = '';
    }
    pager.addEventListener('touchend', endDrag, { passive: true });
    pager.addEventListener('touchcancel', endDrag, { passive: true });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (state.sheetOpen) closeSheet(); else if (state.detailId) closeDetail(); }
    });
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    main = $('#main'); pager = $('#pager'); detail = $('#detail');
    pill = $('#pill'); tabsEl = $('#tabs'); head = $('#head');
    titleEl = $('#title'); subEl = $('#subtitle'); topAction = $('#topAction');
    mask = $('#sheetMask'); sheet = $('#sheet'); toastEl = $('#toast'); errEl = $('#errbar');
    state.tipDismissed = lsGet('apikeymgr_backup_tip_v1') === '1';
    bind();
    loadAll().then(function () {
      renderAll(); renderTabs();
    }, function () {
      errbar('本地数据读取异常');
      renderAll(); renderTabs();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
