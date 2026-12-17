import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(__dirname, 'src');
const DIST = path.join(__dirname, 'dist');

const ORDER = [
  'data/stage1.js',
  'data/stage2.js',
  'data/stage3.js',
  'data/theater.js',
  'engine/diagnosis.js',
  'ui/app.js',
];

function stripModules(code) {
  return code
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+(const|let|var|function)\s+/gm, '$1 ');
}

fs.mkdirSync(DIST, { recursive: true });

// 1. 主应用单文件离线版：dist/人生刻度.html
const css = fs.readFileSync(path.join(SRC, 'ui/styles.css'), 'utf-8');
const bundledJs = ORDER.map((rel) => `// === ${rel} ===\n${stripModules(fs.readFileSync(path.join(SRC, rel), 'utf-8'))}`).join('\n\n');

const mainHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>人生刻度 · LIFE SCALE — 看清自己，少走弯路</title>
  <style>
${css}
  </style>
</head>
<body>
  <div id="app"></div>
  <script>
(() => {
${bundledJs}
})();
  </script>
</body>
</html>
`;

const mainOut = path.join(DIST, '人生刻度.html');
fs.writeFileSync(mainOut, mainHtml, 'utf-8');
console.log(`Built ${mainOut} (${Math.round(Buffer.byteLength(mainHtml) / 1024)} KB)`);

// 2. 独立发给好友/伴侣的极简盲测页：dist/好友360盲测邀请.html
const stage3Code = stripModules(fs.readFileSync(path.join(SRC, 'data/stage3.js'), 'utf-8'));

const inviteHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>人生刻度 · 好友 360° 盲测邀请（约 4 分钟）</title>
  <style>
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    body { margin: 0; background: #E4E8EE; color: #11161C; font-family: "PingFang SC", "Helvetica Neue", sans-serif; font-size: 15px; line-height: 1.55; }
    .wrap { max-width: 480px; min-height: 100vh; margin: 0 auto; background: #F4F6F9; padding: 20px 18px 48px; }
    .card { background: #FFFFFF; border: 1px solid #D8DFE8; border-radius: 16px; padding: 20px; }
    .tag { display: inline-block; font-size: 12.5px; font-weight: 700; padding: 4px 10px; border-radius: 6px; background: #EBF1FF; color: #0047DF; margin-bottom: 10px; }
    h1 { margin: 0 0 8px; font-size: 21px; font-weight: 800; text-wrap: balance; }
    p { margin: 0 0 14px; font-size: 14.5px; color: #374352; text-wrap: pretty; }
    .track { height: 7px; background: #E2E7EF; border-radius: 99px; overflow: hidden; margin-bottom: 16px; }
    .fill { height: 100%; background: #0047DF; transition: width 0.2s; }
    .q-text { font-size: 17.5px; font-weight: 700; margin: 10px 0 18px; line-height: 1.55; }
    .opt { width: 100%; text-align: left; padding: 13px 14px; border-radius: 12px; border: 1.5px solid #D8DFE8; background: #FFFFFF; font-size: 14.5px; margin-bottom: 9px; display: flex; align-items: center; gap: 10px; cursor: pointer; }
    .opt.sel { border-color: #0047DF; background: #EBF1FF; font-weight: 700; }
    .num { width: 25px; height: 25px; border-radius: 6px; background: #F4F6F9; color: #374352; font-size: 13px; font-weight: 700; display: grid; place-items: center; flex-shrink: 0; }
    .opt.sel .num { background: #0047DF; color: #FFFFFF; }
    .btn { width: 100%; padding: 12px; border-radius: 11px; border: 1.5px solid #BFC9D6; background: #FFFFFF; font-size: 14.5px; font-weight: 700; color: #11161C; cursor: pointer; }
    .btn-blue { background: #0047DF; border-color: #0047DF; color: #FFFFFF; }
    .input { width: 100%; padding: 11px 13px; border-radius: 10px; border: 1.5px solid #BFC9D6; font-family: inherit; font-size: 14.5px; margin-bottom: 12px; }
    .code-box { width: 100%; padding: 12px; border-radius: 10px; border: 1.5px dashed #0047DF; background: #EBF1FF; font-family: monospace; font-size: 12.5px; word-break: break-all; margin: 12px 0; }
  </style>
</head>
<body>
  <div id="app" class="wrap"></div>
  <script>
(() => {
${stage3Code}

const SCALE = [
  { val: 1, label: '非常不符合' },
  { val: 2, label: '比较不符合' },
  { val: 3, label: '一般 / 说不准' },
  { val: 4, label: '比较符合' },
  { val: 5, label: '非常符合' },
];

let st = { screen: 'intro', idx: 0, answers: {}, fromName: '', relTag: '伴侣', note: '' };
let tm = null;

function render() {
  const app = document.getElementById('app');
  const answered = Object.keys(st.answers).length;

  if (st.screen === 'intro') {
    app.innerHTML = \`
      <div class="card">
        <span class="tag">好友帮测 · 约 4 分钟</span>
        <h1>请帮 TA 照照镜子：你眼中的 TA</h1>
        <p>TA 正在用「人生刻度」给自己写一份个人使用说明书，想听听最了解 TA 的人怎么看 TA。</p>
        <p>请完全按平时相处的真实感受选第一直觉，不用客套也不用故意打高分。点完一键复制回传码发回微信就行。</p>
        <button class="btn btn-blue" id="start-btn">开始 4 分钟帮测</button>
      </div>
    \`;
    document.getElementById('start-btn').onclick = () => { st.screen = 'quiz'; render(); };
    return;
  }

  if (st.screen === 'quiz') {
    const item = MIRROR28_ITEMS[st.idx];
    const pct = Math.round((answered / MIRROR28_ITEMS.length) * 100);
    app.innerHTML = \`
      <div class="track"><div class="fill" style="width:\${pct}%;"></div></div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;font-size:12.5px;color:#4B5869;">
          <span>在你的真实观察中，TA……</span>
          <strong>第 \${st.idx + 1} / \${MIRROR28_ITEMS.length} 题</strong>
        </div>
        <div class="q-text">\${item.text}</div>
        \${SCALE.map((o) => \`
          <button class="opt \${st.answers[item.id] === o.val ? 'sel' : ''}" data-v="\${o.val}">
            <span class="num">\${o.val}</span><span>\${o.label}</span>
          </button>
        \`).join('')}
        <div style="display:flex;gap:10px;margin-top:12px;">
          <button class="btn" id="prev-btn" \${st.idx === 0 ? 'disabled' : ''}>上一题</button>
          \${st.idx === MIRROR28_ITEMS.length - 1 && answered === MIRROR28_ITEMS.length ? '<button class="btn btn-blue" id="next-note">下一步</button>' : ''}
        </div>
      </div>
    \`;
    app.querySelectorAll('.opt').forEach((b) => {
      b.onclick = () => {
        st.answers[item.id] = Number(b.dataset.v);
        render();
        clearTimeout(tm);
        tm = setTimeout(() => {
          if (st.idx < MIRROR28_ITEMS.length - 1) { st.idx += 1; render(); }
          else if (Object.keys(st.answers).length === MIRROR28_ITEMS.length) { st.screen = 'note'; render(); }
        }, 160);
      };
    });
    document.getElementById('prev-btn').onclick = () => { if (st.idx > 0) { st.idx -= 1; render(); } };
    const nn = document.getElementById('next-note');
    if (nn) nn.onclick = () => { st.screen = 'note'; render(); };
    return;
  }

  if (st.screen === 'note') {
    app.innerHTML = \`
      <div class="card">
        <span class="tag">最后一步</span>
        <h1>署名并送 TA 一句大实话</h1>
        <input class="input" id="f-name" placeholder="你的称呼（如：伴侣 / 老李 / 同事）" value="\${st.fromName}" />
        <input class="input" id="f-rel" placeholder="你们的关系（伴侣 / 死党 / 同事 / 家人）" value="\${st.relTag}" />
        <textarea class="input" id="f-note" rows="3" placeholder="选填：在你眼里 TA 最大的天赋与最易踩的坑是什么？">\${st.note}</textarea>
        <button class="btn btn-blue" id="gen-btn">生成微信回传码</button>
      </div>
    \`;
    document.getElementById('gen-btn').onclick = () => {
      st.fromName = document.getElementById('f-name').value.trim() || '好友';
      st.relTag = document.getElementById('f-rel').value.trim() || '好友';
      st.note = document.getElementById('f-note').value.trim();
      st.screen = 'done';
      render();
    };
    return;
  }

  const code = encodeMirrorReply(st.fromName, st.relTag, st.answers, st.note);
  const text = \`【人生刻度 360° 盲测回传码｜整段复制导入】\\n\${code}\`;
  app.innerHTML = \`
    <div class="card">
      <span class="tag">盲测完成 ✓</span>
      <h1>把下面这段发回微信给 TA</h1>
      <textarea id="code-ta" class="code-box" rows="4" readonly>\${text}</textarea>
      <button class="btn btn-blue" id="copy-btn">一键复制回传码</button>
      <p style="margin-top:12px;font-size:14px;color:#4B5869;">若手机微信内限制自动复制，长按上方蓝框全选拷贝即可。</p>
    </div>
  \`;
  document.getElementById('copy-btn').onclick = async () => {
    try { await navigator.clipboard.writeText(text); alert('已复制！直接回微信粘贴发送即可'); }
    catch { const ta = document.getElementById('code-ta'); ta.select(); document.execCommand?.('copy'); alert('已选中，请长按拷贝'); }
  };
}
render();
})();
  </script>
</body>
</html>
`;

const inviteOut = path.join(DIST, '好友360盲测邀请.html');
fs.writeFileSync(inviteOut, inviteHtml, 'utf-8');
console.log(`Built ${inviteOut} (${Math.round(Buffer.byteLength(inviteHtml) / 1024)} KB)`);

// 3. 标准 Web 静态部署包：web-dist/index.html + web-dist/mirror.html
const WEB_DIST = path.join(__dirname, 'web-dist');
fs.mkdirSync(WEB_DIST, { recursive: true });
fs.writeFileSync(path.join(WEB_DIST, 'index.html'), mainHtml, 'utf-8');
fs.writeFileSync(path.join(WEB_DIST, 'mirror.html'), inviteHtml, 'utf-8');
console.log(`Built web deploy bundle at ${WEB_DIST} (index.html + mirror.html)`);
