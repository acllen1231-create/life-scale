import { STAGE1_ITEMS, buildGoNoGoTrials } from '../data/stage1.js';
import { BF40_ITEMS, RIASEC24_ITEMS, VR18_ITEMS } from '../data/stage2.js';
import {
  CRT_ITEMS,
  STROOP_COLORS,
  buildStroopTrials,
  decodeMirrorReply,
  generateDigitSequence,
} from '../data/stage3.js';
import { THEATER_SCENES } from '../data/theater.js';
import { buildAiCoachPack, evaluateAll } from '../engine/diagnosis.js';

const STORAGE_KEY = 'life_scale_v1_state';

const LIKERT_5 = [
  { val: 1, label: '完全不符合' },
  { val: 2, label: '不太符合' },
  { val: 3, label: '一般 / 说不准' },
  { val: 4, label: '比较符合' },
  { val: 5, label: '非常符合' },
];

const LIKERT_INTEREST = [
  { val: 1, label: '完全没兴趣' },
  { val: 2, label: '不太感兴趣' },
  { val: 3, label: '无所谓 / 一般' },
  { val: 4, label: '比较感兴趣' },
  { val: 5, label: '非常感兴趣' },
];

const BF_MICRO_META = {
  bf_N: { domain: 'N', title: '情绪与抗压关', sub: '测遇事稳不稳得住、怕不怕突发压力', mins: '1 分钟' },
  bf_E: { domain: 'E', title: '社交与精力关', sub: '测靠人群充电还是独处充电、爱不爱尝新', mins: '1 分钟' },
  bf_O: { domain: 'O', title: '思维与实操关', sub: '测偏动手实操还是爱钻抽象理论', mins: '1 分钟' },
  bf_A: { domain: 'A', title: '人际与分寸关', sub: '测平时习惯随和信任还是守住锋芒', mins: '1 分钟' },
  bf_C: { domain: 'C', title: '自律与条理关', sub: '测抗枯燥耐力和行动前的规划习惯', mins: '1 分钟' },
};

function getBfDomainItems(domainCode) {
  return BF40_ITEMS.filter((it) => it.domain === domainCode);
}

function createEmptyState() {
  return {
    stage1Answers: {},
    gonogo: null,
    bf40Answers: {},
    riasecAnswers: {},
    vrAnswers: {},
    theaterAnswers: {},
    stage3: { stroop: null, digitSpan: null, crt: null, mirrors: [] },
    updatedAt: null,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    const p = JSON.parse(raw);
    return {
      ...createEmptyState(),
      ...p,
      stage3: { ...createEmptyState().stage3, ...(p.stage3 || {}) },
    };
  } catch {
    return createEmptyState();
  }
}

let state = loadState();
let nav = {
  // 极简 3 标签：test（闯关地图） | report（我的报告） | mirror（好友帮测）
  tab: 'test',
  entered: false,
  showAllBadges: false,
  runner: null, // s1_quiz | gonogo | bf_N..bf_C | riasec | vr18 | theater | stroop | digit | crt
  milestone: null, // { doneTitle, badgeName, insight, nextRunner, nextTab, nextLabel }
  qIdx: 0,
  reportSub: 'overview', // overview（我是谁） | avoid（要避的坑） | fit（怎么用好自己）
  modal: null, // null | 'import_mirror' | 'data_mgr'
};

let timers = [];
let gngRun = null;
let stroopRun = null;
let digitRun = null;
let crtRun = null;

function clearTimers() {
  timers.forEach((id) => clearTimeout(id));
  timers = [];
}

function later(fn, ms) {
  const id = setTimeout(fn, ms);
  timers.push(id);
  return id;
}

function saveState() {
  state.updatedAt = new Date().toISOString();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function showToast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2200);
}

// ===== 精密徽章几何 SVG（Dieter Rams 极简线条图标） =====
function renderBadgeSvg(id, unlocked) {
  const stroke = unlocked ? '#0047DF' : '#64748B';
  const icons = {
    first_step: `<circle cx="12" cy="12" r="7" /><path d="M12 8v4l2.5 2.5" />`,
    brake_pro: `<rect x="5" y="5" width="14" height="14" rx="3" /><circle cx="12" cy="12" r="3" />`,
    bf_radar: `<polygon points="12,4 19,9.5 16.5,18 7.5,18 5,9.5" />`,
    compass: `<circle cx="12" cy="12" r="8" /><polygon points="12,7 14.5,12 12,17 9.5,12" />`,
    anchor: `<line x1="12" y1="5" x2="12" y2="19" /><path d="M6 13a6 6 0 0 0 12 0" /><line x1="8" y1="8" x2="16" y2="8" />`,
    eq_master: `<path d="M4 7h16v9H9l-5 3V7z" />`,
    focus_zen: `<circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" />`,
    memory_ram: `<rect x="5" y="6" width="14" height="12" rx="2" /><line x1="9" y1="10" x2="15" y2="10" /><line x1="9" y1="14" x2="13" y2="14" />`,
    anti_trap: `<polygon points="12,4 20,18 4,18" /><line x1="12" y1="10" x2="12" y2="13.5" />`,
    mirror_sync: `<circle cx="9" cy="12" r="5" /><circle cx="15" cy="12" r="5" />`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[id] || icons.first_step}</svg>`;
}

// ===== 零遮挡精密标定仪 SVG =====
function renderCalibrationDial(precision) {
  const w = 260, h = 196, cx = 130, cy = 112, rOuter = 94;
  const ticks = [];
  for (let i = 0; i < 40; i++) {
    const deg = -200 + (220 / 39) * i;
    const rad = (deg * Math.PI) / 180;
    const active = (i / 39) * 100 <= precision;
    const major = i % 13 === 0 || i === 39;
    const r1 = rOuter - (major ? 14 : 8);
    const x1 = (cx + r1 * Math.cos(rad)).toFixed(1);
    const y1 = (cy + r1 * Math.sin(rad)).toFixed(1);
    const x2 = (cx + rOuter * Math.cos(rad)).toFixed(1);
    const y2 = (cy + rOuter * Math.sin(rad)).toFixed(1);
    ticks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${active ? '#0047DF' : '#CBD4E0'}" stroke-width="${major ? 2.8 : 1.6}" stroke-linecap="round" />`);
  }
  const needleDeg = -200 + (220 * precision) / 100;
  const nRad = (needleDeg * Math.PI) / 180;
  const nx = (cx + (rOuter - 22) * Math.cos(nRad)).toFixed(1);
  const ny = (cy + (rOuter - 22) * Math.sin(nRad)).toFixed(1);

  const label = precision === 0
    ? '报告准确度 · 准备出发'
    : precision < 22
      ? '报告准确度 · 新手起步'
      : precision < 60
        ? '报告准确度 · 持续解锁中'
        : precision < 95
          ? '报告准确度 · 核心已成型'
          : '报告准确度 · 满配通关';

  return `
    <div style="display:flex;flex-direction:column;align-items:center;">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="260" height="196" style="display:block;">
        ${ticks.join('')}
        <circle cx="${cx}" cy="${cy}" r="66" fill="none" stroke="#E5EAF0" stroke-width="1" stroke-dasharray="3 3" />
        <line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="#11161C" stroke-width="2.6" stroke-linecap="round" />
        <circle cx="${cx}" cy="${cy}" r="5.5" fill="#0047DF" />
        <text x="${cx}" y="${cy + 42}" text-anchor="middle" font-size="36" font-weight="800" fill="#11161C" style="font-family:'DIN Alternate','PingFang SC',sans-serif;">${precision}%</text>
        <text x="${cx}" y="${cy + 68}" text-anchor="middle" font-size="13" font-weight="600" fill="#4B5869">${label}</text>
      </svg>
    </div>
  `;
}

// ===== 通用雷达图 SVG =====
function renderMiniRadar(axes) {
  const w = 340, h = 236, cx = 170, cy = 122, r = 64;
  const n = axes.length;
  const pt = (i, pct, rad = r) => {
    const a = (-90 + (360 / n) * i) * (Math.PI / 180);
    const d = (pct / 100) * rad;
    return [cx + d * Math.cos(a), cy + d * Math.sin(a)];
  };
  const rings = [25, 50, 75, 100].map((lv) => {
    const pts = axes.map((_, i) => pt(i, lv).map((v) => v.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#DCE3EC" stroke-width="1" />`;
  }).join('');
  const spokes = axes.map((_, i) => {
    const [x, y] = pt(i, 100);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#DCE3EC" stroke-width="1" />`;
  }).join('');
  const poly = axes.map((a, i) => pt(i, Math.max(6, a.pct)).map((v) => v.toFixed(1)).join(',')).join(' ');
  const labels = axes.map((a, i) => {
    const [lx, ly] = pt(i, 100, r + 18);
    const anc = Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end';
    return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anc}" dominant-baseline="middle" font-size="12" font-weight="700" fill="#11161C">${a.label} ${a.pct}</text>`;
  }).join('');
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="340" height="236" style="display:block;max-width:100%;height:auto;margin:4px auto;">
      ${rings}${spokes}
      <polygon points="${poly}" fill="rgba(0,71,223,0.16)" stroke="#0047DF" stroke-width="2.4" stroke-linejoin="round" />
      ${labels}
    </svg>
  `;
}

// ===== 全自动「下一关推荐引擎」（13 微关卡逐一推进） =====
function getNextQuest(ev) {
  if (!ev.stage1.quizDone) {
    return { kicker: '下一关 · 第 1 关 / 共 13 关', title: '做事习惯快测（12 题 · 1.5 分钟）', sub: '通关立得「初探者」徽章，看清你的初步类型。', btn: '开始第 1 关', runner: 's1_quiz' };
  }
  if (!ev.stage1.gonogo.done) {
    return { kicker: '下一关 · 第 2 关 / 共 13 关', title: '反应与刹车挑战（45 秒）', sub: '绿圆快点、红方忍住，通关解锁刹车徽章。', btn: '开始 45 秒挑战', runner: 'gonogo' };
  }
  const bfOrder = ['N', 'E', 'O', 'A', 'C'];
  for (let i = 0; i < bfOrder.length; i++) {
    const code = bfOrder[i];
    if (!ev.bigfive.domains[code].done) {
      const rk = `bf_${code}`;
      const meta = BF_MICRO_META[rk];
      return { kicker: `下一关 · 第 ${3 + i} 关 / 共 13 关`, title: `${meta.title}（8 题 · 1 分钟）`, sub: `${meta.sub}，集齐 5 关点亮性格雷达。`, btn: `进入${meta.title}`, runner: rk };
    }
  }
  if (!ev.riasec.complete) {
    return { kicker: '下一关 · 第 8 关 / 共 13 关', title: '天赋方向雷达（24 题 · 2 分钟）', sub: '找出你最顺手的 3 类工作和副业方向，解锁「方向罗盘」。', btn: '开启天赋方向关', runner: 'riasec' };
  }
  if (!ev.valuesRisk.complete) {
    return { kicker: '下一关 · 第 9 关 / 共 13 关', title: '两难底线博弈（18 题 · 2 分钟）', sub: '15 组两难取舍，摸清你的底线与风险承受力。', btn: '开启底线博弈关', runner: 'vr18' };
  }
  if (!ev.theater.complete) {
    return { kicker: '下一关 · 第 10 关 / 共 13 关', title: '现实情境微剧场（8 幕 · 2 分钟）', sub: '8 个职场与生活真实两难秒选，测出你的处事段位。', btn: '进入现实微剧场', runner: 'theater' };
  }
  if (!ev.stage3.stroop.done) {
    return { kicker: '进阶挑战 · 第 11 关 / 共 13 关', title: '专注力抗干扰（45 秒）', sub: '忽略字义只看颜色，解锁「抗干扰大师」徽章。', btn: '开始抗干扰挑战', runner: 'stroop' };
  }
  if (!ev.stage3.digitSpan.done) {
    return { kicker: '进阶挑战 · 第 12 关 / 共 13 关', title: '大脑记忆力极限（2 分钟）', sub: '正背倒背数字，解锁「大脑内存王」徽章。', btn: '开始记忆力挑战', runner: 'digit' };
  }
  if (!ev.stage3.crt.done) {
    return { kicker: '进阶挑战 · 第 13 关 / 共 13 关', title: '7 道直觉陷阱题（2 分钟）', sub: '测你会不会掉进快思考陷阱，解锁「反直觉猎手」。', btn: '挑战直觉陷阱', runner: 'crt' };
  }
  if (ev.stage3.mirrors.length === 0) {
    return { kicker: '终极隐藏关 · 冲刺 100%', title: '邀请伴侣或死党帮你照镜子', sub: '导入 1 位好友盲测评价，点亮最后一枚「双向印证」徽章。', btn: '去邀请好友帮测', tab: 'mirror' };
  }
  return { kicker: '全部 13 关 + 10 徽章已满配', title: '恭喜通关《人生刻度》！', sub: '随时去报告页翻看避坑清单，或复制专属数据让 AI 帮你出行动方案。', btn: '查看我的满配报告', tab: 'report' };
}

// ===== 填充示例数据（1 秒体验完整闯关与满配报告） =====
function fillBalancedDemoState() {
  const s1 = {};
  STAGE1_ITEMS.forEach((it, idx) => { s1[it.id] = [4, 4, 4, 3, 2, 2, 3, 3, 4, 4, 4, 3][idx]; });
  const bf = {};
  BF40_ITEMS.forEach((it) => {
    const target = it.domain === 'E' ? 4 : it.domain === 'O' ? 4 : it.domain === 'C' ? 3 : it.domain === 'A' ? 4 : 3;
    bf[it.id] = it.keyed === 1 ? target : 6 - target;
  });
  const ri = {};
  const rMap = { R: 4, I: 4, A: 3, S: 4, E: 3, C: 2 };
  RIASEC24_ITEMS.forEach((it) => { ri[it.id] = rMap[it.type]; });
  const vr = {};
  const order = ['AUT', 'FLW', 'WLT', 'REL', 'ACH', 'SEC'];
  VR18_ITEMS.forEach((it) => {
    if (it.kind === 'pair') {
      const [a, b] = it.pair;
      vr[it.id] = order.indexOf(a) < order.indexOf(b) ? a : b;
    } else {
      vr[it.id] = 'B';
    }
  });
  const th = { th_1: 'A', th_2: 'B', th_3: 'C', th_4: 'A', th_5: 'B', th_6: 'C', th_7: 'B', th_8: 'C' };
  state = {
    stage1Answers: s1,
    gonogo: {
      trials: [
        ...Array.from({ length: 18 }, (_, i) => ({ type: 'go', responded: true, rtMs: 365 + (i % 5) * 14 })),
        ...Array.from({ length: 6 }, () => ({ type: 'nogo', responded: false, rtMs: 0 })),
      ],
    },
    bf40Answers: bf,
    riasecAnswers: ri,
    vrAnswers: vr,
    theaterAnswers: th,
    stage3: {
      stroop: {
        trials: [
          ...Array.from({ length: 12 }, () => ({ congruent: true, correct: true, rtMs: 760 })),
          ...Array.from({ length: 12 }, () => ({ congruent: false, correct: true, rtMs: 910 })),
        ],
      },
      digitSpan: { done: true, forwardMax: 8, backwardMax: 6 },
      crt: { answers: { crt_1: '15', crt_2: '6', crt_3: '35', crt_4: '2', crt_5: '200', crt_6: '4', crt_7: '29' } },
      mirrors: [],
    },
  };
  saveState();
}

function hasAnyProgress(ev) {
  return ev.precision > 0 || ev.stage1.answeredCount > 0 || ev.bigfive.answeredCount > 0 || ev.riasec.answeredCount > 0 || ev.valuesRisk.answeredCount > 0 || ev.theater.answeredCount > 0;
}

// ===== 顶栏 =====
function renderTopbar(ev, isWelcome) {
  return `
    <header class="topbar">
      <div class="brand-wrap" data-action="go-home">
        <div>
          <div class="brand-title">人生刻度 LIFE SCALE</div>
          <div class="brand-sub">闯关看清自己，少走弯路</div>
        </div>
      </div>
      <div class="top-actions">
        <button class="btn btn-sm" data-open-modal="data_mgr">存档</button>
        ${isWelcome ? '' : `<span class="rev-pill">Lv.${ev.level}</span>`}
      </div>
    </header>
  `;
}

// ===== 引导首屏（价值锚点 + 游戏化闯关预期，无底部标签干扰） =====
function renderWelcome() {
  return `
    <div class="card" style="padding:22px 20px;">
      <span class="hero-badge">每关 1 分钟，边玩边解锁个人说明书</span>
      <h1 class="hero-title">花 3 分钟开局，测清你适合做什么、最容易踩什么坑</h1>
      <p class="hero-lead">不靠星座算命。通过 13 个 1～2 分钟小关卡（性格快测、反应挑战、两难博弈和现实微剧场），一边点亮成就徽章，一边拼出你的<strong>《个人使用说明书》</strong>。</p>

      <div class="value-list">
        <div class="value-row">
          <span class="value-num">✓</span>
          <div class="value-text"><strong>看清优势：</strong>擅长什么，靠什么来劲</div>
        </div>
        <div class="value-row">
          <span class="value-num">✓</span>
          <div class="value-text"><strong>避开内耗：</strong>哪些模式让你越干越累</div>
        </div>
        <div class="value-row">
          <span class="value-num">✓</span>
          <div class="value-text"><strong>拿走方案：</strong>防弃坑方法与专属 AI 规划</div>
        </div>
      </div>

      <button class="btn btn-blue btn-full" style="padding:14px 16px;font-size:15.5px;" data-start-runner="s1_quiz">开始第 1 关：90 秒习惯快测</button>

      <div class="hero-links">
        <button class="link-btn" data-action="preview-demo">先看一份满配示例</button>
        <span style="color:var(--line-strong);">|</span>
        <button class="link-btn" data-action="enter-map">查看全部 13 个关卡</button>
      </div>
    </div>

    <div class="card" style="padding:16px 18px;">
      <div class="h2" style="margin-bottom:8px;">4 大章节，每过 1 关解锁新发现</div>
      <div class="step-mini" style="margin:8px 0 0;">
        <div class="step-mini-row"><span class="step-dot">1</span><span><strong>新手摸底</strong>：2 个短关，3 分钟立出初步画像</span></div>
        <div class="step-mini-row"><span class="step-dot">2</span><span><strong>拆解性格</strong>：5 个 1 分钟微关，逐一点亮性格雷达</span></div>
        <div class="step-mini-row"><span class="step-dot">3</span><span><strong>方向与微剧场</strong>：天赋方向、底线博弈、8 幕现实情商剧场</span></div>
        <div class="step-mini-row"><span class="step-dot">4</span><span><strong>脑力与照镜</strong>：抗干扰、记忆力、直觉陷阱 + 好友帮测</span></div>
      </div>
    </div>
  `;
}

// ===== 过关成就解锁卡 =====
function renderMilestone(ev) {
  const m = nav.milestone;
  return `
    <div class="card" style="padding:24px 20px;">
      <div class="row-between">
        <span class="tag tag-green">通关成功 · 准确度 ${ev.precision}%</span>
        <span class="tag tag-blue">Lv.${ev.level} ${ev.levelTitle}</span>
      </div>
      <h2 class="h1" style="margin-top:12px;">${m.doneTitle}</h2>
      ${m.badge ? `
        <div style="margin-top:14px;display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;background:var(--blue-soft);border:1px solid #C9DBFF;">
          <div class="badge-icon" style="background:#FFFFFF;">${renderBadgeSvg(m.badge.id, true)}</div>
          <div>
            <div style="font-size:12.5px;font-weight:800;color:var(--blue);">解锁新成就徽章</div>
            <div style="font-size:15px;font-weight:800;color:var(--ink);">${m.badge.name}</div>
          </div>
        </div>
      ` : ''}
      <div style="margin-top:14px;padding:14px;border-radius:12px;background:var(--bg);border:1px solid var(--line);font-size:14.5px;color:var(--ink);line-height:1.6;">
        ${m.insight}
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:18px;">
        ${m.nextRunner ? `
          <button class="btn btn-blue btn-full" data-milestone-next="${m.nextRunner}">${m.nextLabel}</button>
        ` : m.nextTab ? `
          <button class="btn btn-blue btn-full" data-milestone-tab="${m.nextTab}">${m.nextLabel}</button>
        ` : ''}
        <button class="btn btn-full" data-milestone-tab="report">先去看看我最新的报告</button>
      </div>
    </div>
  `;
}

// ===== 标签 1：闯关（等级进度 + 下一关推荐 + 成就徽章墙 + 4 章节 13 微关卡） =====
function renderTestTab(ev) {
  const s1 = ev.stage1;
  const s3 = ev.stage3;
  const next = getNextQuest(ev);
  const shownBadges = nav.showAllBadges ? ev.achievements : ev.achievements.slice(0, 4);

  return `
    <div class="card">
      <div class="xp-strip">
        <div class="lv-badge">
          <span class="lv-pill">Lv.${ev.level}</span>
          <span>${ev.levelTitle}</span>
        </div>
        <span class="xp-meta">已通关 ${ev.completedQuests}/${ev.totalQuests} · 徽章 ${ev.unlockedCount}/10</span>
      </div>

      ${renderCalibrationDial(ev.precision)}

      <div class="stat-strip">
        <div class="stat-cell">
          <div class="stat-k">我的类型</div>
          <div class="stat-v">${ev.precision >= 45 ? (ev.primaryArchetype.shortName || ev.primaryArchetype.name.slice(0, 4)) : (s1.quizDone ? s1.prototype.name.replace(/型$/, '').slice(0, 4) : '待解锁')}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">处事段位</div>
          <div class="stat-v" style="color:var(--blue);">${ev.theater.complete ? ev.theater.rankLabel.slice(0, 4) : '待挑战'}</div>
        </div>
        <div class="stat-cell">
          <div class="stat-k">天赋方向</div>
          <div class="stat-v">${ev.riasec.complete ? ev.riasec.topCode : '待解锁'}</div>
        </div>
      </div>

      <div class="next-banner">
        <div class="next-kicker">${next.kicker}</div>
        <div class="next-title">${next.title}</div>
        <div class="next-sub">${next.sub}</div>
        ${next.runner ? `
          <button class="btn btn-blue btn-full" style="margin-top:12px;" data-start-runner="${next.runner}">${next.btn}</button>
        ` : `
          <button class="btn btn-blue btn-full" style="margin-top:12px;" data-tab="${next.tab}">${next.btn}</button>
        `}
      </div>
    </div>

    <div class="card" style="padding:16px;">
      <div class="row-between">
        <div>
          <div class="h2">成就徽章墙（${ev.unlockedCount} / 10）</div>
          <div class="meta" style="margin-top:2px;">每打通核心关卡，自动点亮对应徽章</div>
        </div>
        <button class="btn btn-sm" data-action="toggle-badges">${nav.showAllBadges ? '收起' : '展开全部'}</button>
      </div>
      <div class="badge-grid">
        ${shownBadges.map((b) => `
          <div class="badge-tile ${b.unlocked ? 'unlocked' : ''}">
            <div class="badge-icon">${renderBadgeSvg(b.id, b.unlocked)}</div>
            <div style="min-width:0;">
              <div class="badge-name">${b.name}</div>
              <div class="badge-desc">${b.unlocked ? '已解锁' : b.desc}</div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="stage-head">
      <span>第 1 章 · 新手摸底（2 关）</span>
      <span class="tag ${s1.complete ? 'tag-blue' : ''}">${s1.complete ? '本章已通关' : `${(s1.quizDone ? 1 : 0) + (s1.gonogo.done ? 1 : 0)}/2`}</span>
    </div>
    <div class="capsule-list">
      <button class="capsule-btn ${s1.quizDone ? 'done' : ''}" data-start-runner="s1_quiz">
        <div>
          <div class="capsule-title">1. 做事习惯快测（12 题）</div>
          <div class="capsule-sub">看你靠什么来劲、适合快节奏还是慢打磨</div>
        </div>
        <span class="capsule-pill">${s1.quizDone ? '已通关' : '1.5 分钟'}</span>
      </button>
      <button class="capsule-btn ${s1.gonogo.done ? 'done' : ''}" data-start-runner="gonogo">
        <div>
          <div class="capsule-title">2. 反应与刹车挑战</div>
          <div class="capsule-sub">45 秒小游戏，客观测反应速度和冲动控制</div>
        </div>
        <span class="capsule-pill">${s1.gonogo.done ? `${s1.gonogo.meanRtMs}ms` : '45 秒'}</span>
      </button>
    </div>

    <div class="stage-head">
      <span>第 2 章 · 性格拆解微关（5 关 × 1 分钟）</span>
      <span class="tag ${ev.bigfive.complete ? 'tag-blue' : ''}">${ev.bigfive.completedDomainsCount}/5</span>
    </div>
    <div class="capsule-list">
      ${['N', 'E', 'O', 'A', 'C'].map((code, idx) => {
        const rk = `bf_${code}`;
        const meta = BF_MICRO_META[rk];
        const dom = ev.bigfive.domains[code];
        return `
          <button class="capsule-btn ${dom.done ? 'done' : ''}" data-start-runner="${rk}">
            <div>
              <div class="capsule-title">${3 + idx}. ${meta.title}（8 题）</div>
              <div class="capsule-sub">${dom.done ? `${dom.name}：${dom.pct} 分（${dom.band}）` : meta.sub}</div>
            </div>
            <span class="capsule-pill">${dom.done ? `${dom.pct} 分` : meta.mins}</span>
          </button>
        `;
      }).join('')}
    </div>

    <div class="stage-head">
      <span>第 3 章 · 方向、底线与微剧场（3 关）</span>
      <span class="tag ${ev.riasec.complete && ev.valuesRisk.complete && ev.theater.complete ? 'tag-blue' : ''}">${[ev.riasec.complete, ev.valuesRisk.complete, ev.theater.complete].filter(Boolean).length}/3</span>
    </div>
    <div class="capsule-list">
      <button class="capsule-btn ${ev.riasec.complete ? 'done' : ''}" data-start-runner="riasec">
        <div>
          <div class="capsule-title">8. 天赋方向雷达（24 题）</div>
          <div class="capsule-sub">找出你最顺手的 3 类工作和副业天赋</div>
        </div>
        <span class="capsule-pill">${ev.riasec.complete ? ev.riasec.topCode : '2 分钟'}</span>
      </button>
      <button class="capsule-btn ${ev.valuesRisk.complete ? 'done' : ''}" data-start-runner="vr18">
        <div>
          <div class="capsule-title">9. 两难底线博弈（18 题）</div>
          <div class="capsule-sub">15 组二选一取舍，看清你真正不能妥协的事</div>
        </div>
        <span class="capsule-pill">${ev.valuesRisk.complete ? ev.valuesRisk.anchors[0].name : '2 分钟'}</span>
      </button>
      <button class="capsule-btn ${ev.theater.complete ? 'done' : ''}" data-start-runner="theater">
        <div>
          <div class="capsule-title">10. 现实情境微剧场（8 幕）</div>
          <div class="capsule-sub">${ev.theater.complete ? `处事段位：${ev.theater.rankLabel}（${ev.theater.totalScore}/24）` : '职场、合作与家庭真实两难秒选，测现实情商'}</div>
        </div>
        <span class="capsule-pill">${ev.theater.complete ? '已通关' : '2 分钟'}</span>
      </button>
    </div>

    <div class="stage-head">
      <span>第 4 章 · 脑力挑战实验室（3 关）</span>
      <span class="meta">${[s3.stroop.done, s3.digitSpan.done, s3.crt.done].filter(Boolean).length}/3</span>
    </div>
    <div class="capsule-list">
      <button class="capsule-btn ${s3.stroop.done ? 'done' : ''}" data-start-runner="stroop">
        <div>
          <div class="capsule-title">11. 专注力抗干扰挑战</div>
          <div class="capsule-sub">${s3.stroop.done ? `抗干扰耗时 +${s3.stroop.interferenceMs}ms，准确率 ${s3.stroop.incongAccPct}%` : '45 秒看字的颜色，测分心干扰下稳不稳'}</div>
        </div>
        <span class="capsule-pill">${s3.stroop.done ? '已通关' : '45 秒'}</span>
      </button>
      <button class="capsule-btn ${s3.digitSpan.done ? 'done' : ''}" data-start-runner="digit">
        <div>
          <div class="capsule-title">12. 大脑记忆力极限</div>
          <div class="capsule-sub">${s3.digitSpan.done ? `正背 ${s3.digitSpan.forwardMax} 位，倒背 ${s3.digitSpan.backwardMax} 位` : '正背和倒背数字，测大脑同时记事的容量'}</div>
        </div>
        <span class="capsule-pill">${s3.digitSpan.done ? '已通关' : '2 分钟'}</span>
      </button>
      <button class="capsule-btn ${s3.crt.done ? 'done' : ''}" data-start-runner="crt">
        <div>
          <div class="capsule-title">13. 7 道直觉陷阱题</div>
          <div class="capsule-sub">${s3.crt.done ? `答对 ${s3.crt.rationalScore}/${s3.crt.total}，掉坑 ${s3.crt.intuitiveTraps} 次` : '测你遇事容易凭直觉拍板，还是习惯细想'}</div>
        </div>
        <span class="capsule-pill">${s3.crt.done ? '已通关' : '2 分钟'}</span>
      </button>
    </div>
  `;
}

// ===== 标签 2：我的报告 =====
function renderReportTab(ev) {
  if (ev.precision < 12) {
    return `
      <div class="card" style="text-align:center;padding:30px 20px;">
        <span class="tag tag-blue">报告还没解锁</span>
        <h2 class="h1" style="margin-top:12px;">先花 90 秒打通第 1 关</h2>
        <p class="desc">每打通 1 个小关卡，这里就会实时点亮一段专属于你的解读，绝不套用星座套话。</p>
        <button class="btn btn-blue btn-full" style="margin-top:18px;" data-start-runner="s1_quiz">开始第 1 关：90 秒习惯快测</button>
        <button class="link-btn" style="margin-top:10px;" data-action="preview-demo">先看一份满配示例</button>
      </div>
    `;
  }

  const s1 = ev.stage1;
  return `
    <div class="card">
      <div class="row-between">
        <span class="tag tag-blue">个人使用说明书</span>
        <span style="font-size:13.5px;font-weight:800;color:var(--blue);">准确度 ${ev.precision}% · 徽章 ${ev.unlockedCount}/10</span>
      </div>
      <h2 class="h1" style="margin-top:10px;">
        ${ev.precision >= 45 ? ev.primaryArchetype.name : `${s1.prototype.name}（初判）`}
      </h2>
      <p class="desc">
        ${ev.precision >= 45
          ? `${ev.primaryArchetype.tagline}。同时带有「${ev.secondaryArchetype.name}」的底色。`
          : `${s1.prototype.summary} 继续打通后面的小关卡，画像会越来越准。`}
      </p>

      <div class="seg-bar">
        <button class="seg-btn ${nav.reportSub === 'overview' ? 'active' : ''}" data-report-sub="overview">我是谁</button>
        <button class="seg-btn ${nav.reportSub === 'avoid' ? 'active' : ''}" data-report-sub="avoid">要避的坑</button>
        <button class="seg-btn ${nav.reportSub === 'fit' ? 'active' : ''}" data-report-sub="fit">怎么用好自己</button>
      </div>

      ${nav.reportSub === 'overview' ? `
        ${ev.bigfive.complete ? `
          <div style="margin-top:6px;">
            <div class="meta" style="font-weight:700;margin-bottom:4px;">性格底色 5 维雷达</div>
            ${renderMiniRadar(Object.values(ev.bigfive.domains).map((d) => ({ label: d.short, pct: d.pct })))}
          </div>
        ` : ev.bigfive.completedDomainsCount > 0 ? `
          <div style="margin-top:8px;">
            <div class="meta" style="font-weight:700;margin-bottom:8px;">已解锁的性格维度（${ev.bigfive.completedDomainsCount}/5，全亮出雷达）</div>
            ${Object.values(ev.bigfive.domains).filter((d) => d.done).map((d) => `
              <div class="metric-row" style="margin-bottom:9px;">
                <div class="metric-head"><strong>${d.name}</strong><span>${d.pct} 分（${d.band}）</span></div>
                <div class="progress-track"><div class="progress-fill" style="width:${d.pct}%;"></div></div>
              </div>
            `).join('')}
          </div>
        ` : s1.quizDone ? `
          <div style="margin-top:8px;">
            <div class="meta" style="font-weight:700;margin-bottom:10px;">第 1 关初判：你的 4 个核心习惯</div>
            ${Object.values(s1.axes).map((ax) => `
              <div class="metric-row">
                <div class="metric-head">
                  <strong>${ax.name}</strong>
                  <span style="color:var(--blue);font-weight:700;">${ax.tendency}（${ax.pct}）</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${ax.pct}%;"></div></div>
                <div class="meta" style="margin-top:4px;">${ax.desc}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${ev.theater.complete ? `
          <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--line);">
            <div class="row-between" style="margin-bottom:6px;">
              <strong style="font-size:14.5px;">现实微剧场 · 处事段位</strong>
              <span class="tag tag-blue">${ev.theater.rankLabel}</span>
            </div>
            <p class="desc" style="margin-top:2px;margin-bottom:10px;">${ev.theater.summary}</p>
            ${Object.values(ev.theater.axes).map((a) => `
              <div class="metric-row" style="margin-bottom:8px;">
                <div class="metric-head"><span>${a.name}</span><strong>${a.pct} 分</strong></div>
                <div class="progress-track"><div class="progress-fill" style="width:${a.pct}%;"></div></div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${s1.gonogo.done ? `
          <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--line);">
            <div class="row-between" style="margin-bottom:8px;">
              <strong style="font-size:14.5px;">反应与刹车实测</strong>
              <span class="tag tag-green">${s1.gonogo.label}</span>
            </div>
            <div class="stat-strip" style="margin-top:6px;padding-top:10px;">
              <div class="stat-cell"><div class="stat-k">平均反应</div><div class="stat-v">${s1.gonogo.meanRtMs}ms</div></div>
              <div class="stat-cell"><div class="stat-k">红方误按</div><div class="stat-v">${s1.gonogo.commissionPct}%</div></div>
              <div class="stat-cell"><div class="stat-k">发挥稳定度</div><div class="stat-v">${s1.gonogo.rtCv <= 0.25 ? '很稳' : '略有波动'}</div></div>
            </div>
          </div>
        ` : ''}

        ${ev.riasec.complete ? `
          <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--line);">
            <div class="row-between" style="margin-bottom:8px;">
              <strong style="font-size:14.5px;">最顺手的方向（Top 3）</strong>
              <span class="meta">方向代码 ${ev.riasec.topCode}</span>
            </div>
            ${ev.riasec.ranked.slice(0, 4).map((t) => `
              <div class="metric-row" style="margin-bottom:9px;">
                <div class="metric-head"><span>${t.name}</span><strong>${t.pct} 分</strong></div>
                <div class="progress-track"><div class="progress-fill" style="width:${t.pct}%;"></div></div>
              </div>
            `).join('')}
            <div class="meta">${ev.riasec.consistency}</div>
          </div>
        ` : ''}

        ${ev.valuesRisk.complete ? `
          <div style="margin-top:14px;padding-top:14px;border-top:1px solid var(--line);">
            <div class="row-between" style="margin-bottom:8px;">
              <strong style="font-size:14.5px;">内心最看重什么（从高到低）</strong>
              <span class="meta">${ev.valuesRisk.circularTriads === 0 ? '选择很坚定' : `略有拉扯(${ev.valuesRisk.circularTriads})`}</span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
              ${ev.valuesRisk.anchors.map((a, i) => `<span class="tag ${i === 0 ? 'tag-blue' : ''}">#${i + 1} ${a.name}</span>`).join('')}
            </div>
            <div class="stat-strip" style="margin-top:6px;padding-top:10px;">
              <div class="stat-cell"><div class="stat-k">敢冒风险</div><div class="stat-v">${ev.valuesRisk.econ.riskPct} 分</div></div>
              <div class="stat-cell"><div class="stat-k">怕亏程度</div><div class="stat-v">${ev.valuesRisk.econ.lossAversionPct} 分</div></div>
              <div class="stat-cell"><div class="stat-k">等待耐心</div><div class="stat-v">${ev.valuesRisk.econ.patiencePct} 分</div></div>
            </div>
          </div>
        ` : ''}
      ` : ''}

      ${nav.reportSub === 'avoid' ? `
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${s1.prototype.friction ? `
            <div style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:14px;">
              <div style="font-size:14.5px;font-weight:800;color:var(--ink);">日常最常见的卡顿点</div>
              <div style="font-size:14px;color:var(--sub);line-height:1.58;margin-top:5px;">${s1.prototype.friction}</div>
            </div>
          ` : ''}
          ${ev.poisons.map((p) => `
            <div style="background:var(--red-soft);border-radius:12px;padding:14px;">
              <div style="font-size:15px;font-weight:800;color:var(--red);">${p.title}</div>
              <div style="font-size:14px;color:#7F1D1D;line-height:1.58;margin-top:5px;">${p.reason}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${nav.reportSub === 'fit' ? `
        <div style="background:var(--blue-soft);border-radius:12px;padding:14px;margin-bottom:12px;">
          <div style="font-size:14px;font-weight:800;color:var(--blue);">最适合你的工作 / 副业挑选标准</div>
          <div style="font-size:14px;color:var(--ink);line-height:1.6;margin-top:5px;">${ev.primaryArchetype.fitCriteria}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${ev.guards.map((g) => `
            <div style="background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:13px;">
              <div style="font-size:14.5px;font-weight:800;color:var(--ink);">${g.title}</div>
              <div style="font-size:14px;color:var(--sub);line-height:1.58;margin-top:4px;">${g.action}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>

    <div class="card-dark">
      <div style="font-size:15.5px;font-weight:800;">免费进阶：让 AI 帮你出具体规划</div>
      <div style="font-size:14px;color:#CBD5E1;line-height:1.6;margin-top:6px;">
        一键复制你的实测数据包，直接粘给 DeepSeek / ChatGPT / 豆包，再补 2 句你现在的工作和现状，它就能给你量身定制行动方案。
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;">
        <button class="btn btn-blue" data-action="copy-ai">一键复制给 AI</button>
        <button class="btn" style="background:transparent;color:#FFFFFF;border-color:#4B5B6E;" data-action="download-ai">下载报告文件</button>
      </div>
    </div>
  `;
}

// ===== 标签 3：好友帮测 =====
function renderMirrorTab(ev) {
  const s3 = ev.stage3;
  const isOnline = typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol);
  return `
    <div class="card">
      <span class="tag tag-blue">隐藏成就关 · 解锁「双向印证」徽章</span>
      <h2 class="h1" style="margin-top:10px;">请最了解你的人，4 分钟帮你照照镜子</h2>
      <p class="desc">自己评自己难免有盲区。让伴侣、死党或同事按日常相处盲填 28 题，就能一眼对比「你眼中的自己」和「别人眼中的你」。</p>

      <div class="step-mini">
        <div class="step-mini-row"><span class="step-dot">1</span><span>${isOnline ? '点下面按钮<strong>复制好友帮测链接</strong>，直接发微信给对方' : '把文件夹里的<strong>《好友360盲测邀请.html》</strong>发给对方'}</span></div>
        <div class="step-mini-row"><span class="step-dot">2</span><span>对方花 4 分钟点完，把生成的回传码发回微信给你</span></div>
        <div class="step-mini-row"><span class="step-dot">3</span><span>点下方导入按钮粘进来，立刻看到对照结果</span></div>
      </div>

      ${isOnline ? `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button class="btn btn-blue btn-full" data-action="copy-mirror-link">一键复制好友帮测链接（发微信）</button>
          <button class="btn btn-full" data-open-modal="import_mirror">粘贴好友发来的回传码</button>
        </div>
      ` : `
        <button class="btn btn-blue btn-full" data-open-modal="import_mirror">粘贴好友发来的回传码</button>
      `}
    </div>

    ${s3.mirrors.length > 0 ? s3.mirrors.map((m) => `
      <div class="card">
        <div class="row-between" style="margin-bottom:12px;">
          <strong style="font-size:16px;">${m.fromName} 眼中的你</strong>
          <span class="tag tag-blue">${m.relTag}</span>
        </div>
        ${m.rows.map((r) => `
          <div class="metric-row" style="margin-bottom:11px;">
            <div class="metric-head">
              <span style="font-weight:700;">${r.name}</span>
              <span style="font-size:12.5px;font-weight:700;color:${r.delta != null && Math.abs(r.delta) > 15 ? 'var(--blue)' : 'var(--muted)'};">${r.status}</span>
            </div>
            <div class="cursor-track">
              ${r.selfPct != null ? `<div class="cursor-self" style="width:${r.selfPct}%;"></div>` : ''}
              <div class="cursor-pin" style="left:${r.otherPct}%;"></div>
            </div>
            <div class="row-between meta" style="margin-top:3px;">
              <span>${r.selfPct != null ? `你的自评 ${r.selfPct}` : '通完性格关可对比'}</span>
              <span>TA 的评价 ${r.otherPct}</span>
            </div>
          </div>
        `).join('')}
        ${m.note ? `<div style="background:var(--bg);padding:12px;border-radius:10px;font-size:14px;color:var(--sub);margin-top:8px;">TA 送你的大实话：“${m.note.replace(/</g, '&lt;')}”</div>` : ''}
      </div>
    `).join('') : `
      <div class="card" style="text-align:center;padding:24px 18px;">
        <div class="h2" style="color:var(--sub);">还没有导入好友评价</div>
        <p class="desc">导入 1 位伴侣或好友的评价，既能发现你低估自己的地方，还能直接点亮「双向印证」徽章、准确度冲刺 100%。</p>
      </div>
    `}
  `;
}

// ===== 通用答题与微剧场运行器 =====
function getQuizConfig(runnerKey) {
  if (runnerKey === 's1_quiz') return { title: '第 1 关 · 做事习惯快测', items: STAGE1_ITEMS, ansObj: state.stage1Answers, scale: LIKERT_5 };
  if (runnerKey.startsWith('bf_')) {
    const meta = BF_MICRO_META[runnerKey];
    return { title: `性格微关 · ${meta.title}`, items: getBfDomainItems(meta.domain), ansObj: state.bf40Answers, scale: LIKERT_5 };
  }
  if (runnerKey === 'riasec') return { title: '第 8 关 · 天赋方向雷达', items: RIASEC24_ITEMS, ansObj: state.riasecAnswers, scale: LIKERT_INTEREST };
  if (runnerKey === 'vr18') return { title: '第 9 关 · 两难底线博弈', items: VR18_ITEMS, ansObj: state.vrAnswers, scale: null };
  if (runnerKey === 'theater') return { title: '第 10 关 · 现实情境微剧场', items: THEATER_SCENES, ansObj: state.theaterAnswers, scale: null };
  return null;
}

function renderQuizRunner() {
  const cfg = getQuizConfig(nav.runner);
  const item = cfg.items[nav.qIdx];
  const answered = cfg.items.filter((it) => cfg.ansObj[it.id] != null).length;
  const pct = Math.round((answered / cfg.items.length) * 100);
  const curVal = cfg.ansObj[item.id];

  let body = '';
  if (nav.runner === 'theater') {
    body = `
      <div class="scene-banner">
        <span class="scene-tag">${item.sceneTag}</span>
        <div class="scene-title">${item.title}</div>
      </div>
      <div style="font-size:14.5px;font-weight:700;color:var(--sub);margin-bottom:12px;">${item.prompt}</div>
      <div class="opt-stack">
        ${item.options.map((o) => `
          <button class="scene-opt ${curVal === o.key ? 'selected' : ''}" data-pick-str="${o.key}">
            <span class="opt-num">${o.key}</span>
            <span>${o.text}</span>
          </button>
        `).join('')}
      </div>
    `;
  } else if (nav.runner === 'vr18' && item.kind === 'pair') {
    body = `
      <div class="q-stem">${item.prompt}</div>
      <div class="pair-stack">
        <button class="pair-opt ${curVal === item.optionA.code ? 'selected' : ''}" data-pick-str="${item.optionA.code}">
          <span class="tag tag-blue" style="margin-bottom:8px;">选项 A</span>
          <div style="font-size:14.5px;line-height:1.55;">${item.optionA.text}</div>
        </button>
        <button class="pair-opt ${curVal === item.optionB.code ? 'selected' : ''}" data-pick-str="${item.optionB.code}">
          <span class="tag tag-blue" style="margin-bottom:8px;">选项 B</span>
          <div style="font-size:14.5px;line-height:1.55;">${item.optionB.text}</div>
        </button>
      </div>
    `;
  } else if (nav.runner === 'vr18' && item.kind === 'game') {
    body = `
      <span class="tag tag-blue">${item.title}</span>
      <div class="q-stem" style="font-size:16px;">${item.scenario}</div>
      <div class="opt-stack">
        ${item.options.map((o) => `
          <button class="opt-item ${curVal === o.key ? 'selected' : ''}" data-pick-str="${o.key}">
            <span class="opt-num">${o.key}</span>
            <span>${o.text}</span>
          </button>
        `).join('')}
      </div>
    `;
  } else {
    body = `
      <div class="q-stem">${item.text}</div>
      <div class="opt-stack">
        ${cfg.scale.map((o) => `
          <button class="opt-item ${curVal === o.val ? 'selected' : ''}" data-pick-num="${o.val}">
            <span class="opt-num">${o.val}</span>
            <span>${o.label}</span>
          </button>
        `).join('')}
      </div>
    `;
  }

  return `
    <div class="row-between" style="margin-bottom:10px;">
      <strong style="font-size:14.5px;">${cfg.title}</strong>
      <button class="btn btn-sm" data-exit-runner="1">暂存返回</button>
    </div>
    <div class="progress-track" style="margin-bottom:14px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
    <div class="card">
      <div class="row-between meta">
        <span>第 ${nav.qIdx + 1} / ${cfg.items.length} 题（凭第一直觉选）</span>
        <span>已答 ${answered} 题</span>
      </div>
      ${body}
      <div class="row-between" style="margin-top:20px;padding-top:14px;border-top:1px solid var(--line);">
        <button class="btn btn-sm" data-q-step="-1" ${nav.qIdx === 0 ? 'disabled' : ''}>上一题</button>
        ${nav.qIdx < cfg.items.length - 1
          ? '<button class="btn btn-sm" data-q-step="1">下一题</button>'
          : '<button class="btn btn-blue btn-sm" data-finish-quiz="1">完成本关</button>'}
      </div>
    </div>
  `;
}

// ===== 互动挑战运行器（刹车 / 抗干扰 / 记忆力 / 直觉陷阱） =====
function renderLabRunner() {
  if (nav.runner === 'gonogo') {
    if (gngRun.phase === 'intro') {
      return `
        <div class="card lab-stage">
          <span class="tag tag-blue">第 2 关 · 45 秒小挑战</span>
          <h2 class="h1" style="margin-top:10px;">反应与刹车挑战</h2>
          <p class="desc">看到<strong>绿色圆形</strong>立刻点中间方块；看到<strong>红色方形</strong>一定忍住别点。共 24 次，很快测完。</p>
          <button class="btn btn-blue btn-full" style="margin-top:20px;" data-gng-action="begin">开始挑战</button>
          <button class="btn btn-full" style="margin-top:10px;" data-exit-runner="1">返回</button>
        </div>
      `;
    }
    const trial = gngRun.trials[gngRun.idx];
    const stim = gngRun.showing
      ? (trial.type === 'go' ? '<div class="gng-go"></div>' : '<div class="gng-nogo"></div>')
      : '<span style="font-size:44px;color:#94A3B8;font-weight:300;">+</span>';
    return `
      <div class="row-between" style="margin-bottom:10px;">
        <strong>进度 ${Math.min(gngRun.idx + 1, gngRun.trials.length)} / ${gngRun.trials.length}</strong>
        <button class="btn btn-sm" data-exit-runner="1">退出</button>
      </div>
      <div class="card lab-stage">
        <div class="meta">绿圆快点 · 红方忍住别点</div>
        <div class="gng-pad" data-gng-action="press">${stim}</div>
        <div style="min-height:24px;font-weight:700;font-size:14px;color:var(--sub);">${gngRun.feedback || '盯住中间区域'}</div>
      </div>
    `;
  }

  if (nav.runner === 'stroop') {
    if (stroopRun.phase === 'intro') {
      return `
        <div class="card lab-stage">
          <span class="tag tag-blue">第 11 关 · 45 秒挑战</span>
          <h2 class="h1" style="margin-top:10px;">专注力抗干扰挑战</h2>
          <p class="desc">不要管汉字写的是什么，只看汉字的<strong>实际颜色</strong>，快速点下面对应的色块。共 24 题。</p>
          <button class="btn btn-blue btn-full" style="margin-top:20px;" data-stroop-action="begin">开始挑战</button>
          <button class="btn btn-full" style="margin-top:10px;" data-exit-runner="1">返回</button>
        </div>
      `;
    }
    const cur = stroopRun.trials[stroopRun.idx];
    return `
      <div class="row-between" style="margin-bottom:10px;">
        <strong>第 ${stroopRun.idx + 1} / ${stroopRun.trials.length} 题</strong>
        <button class="btn btn-sm" data-exit-runner="1">退出</button>
      </div>
      <div class="card lab-stage">
        <div class="meta">忽略字义，按汉字的实际颜色点选</div>
        <div class="stroop-word" style="color:${cur.inkHex};">${cur.wordLabel}</div>
        <div class="stroop-grid">
          ${STROOP_COLORS.map((c) => `<button class="stroop-btn" style="background:${c.hex};" data-stroop-pick="${c.id}">${c.label}色</button>`).join('')}
        </div>
        <div class="meta" style="margin-top:14px;min-height:20px;">${stroopRun.feedback || ''}</div>
      </div>
    `;
  }

  if (nav.runner === 'digit') {
    if (digitRun.phase === 'intro') {
      return `
        <div class="card lab-stage">
          <span class="tag tag-blue">第 12 关 · 2 分钟挑战</span>
          <h2 class="h1" style="margin-top:10px;">大脑记忆力极限</h2>
          <p class="desc" style="text-align:left;">1. 正背（4 位起）：按原顺序输入刚才闪过的数字。<br/>2. 倒背（3 位起）：把数字从后往前倒着输入（比如 4-9-2 输 294）。每关 2 次机会。</p>
          <button class="btn btn-blue btn-full" style="margin-top:18px;" data-digit-action="play">开始正背挑战</button>
          <button class="btn btn-full" style="margin-top:10px;" data-exit-runner="1">返回</button>
        </div>
      `;
    }
    if (digitRun.phase === 'transition') {
      return `
        <div class="card lab-stage">
          <span class="tag tag-green">正背成绩：${digitRun.forwardMax} 位</span>
          <h2 class="h1" style="margin-top:10px;">进入倒背阶段（3 位起步）</h2>
          <p class="desc">请把接下来闪过的数字<strong>从后往前倒着输入</strong>，测大脑同时记事的容量。</p>
          <button class="btn btn-blue btn-full" style="margin-top:18px;" data-digit-action="play">开始倒背挑战</button>
        </div>
      `;
    }
    return `
      <div class="row-between" style="margin-bottom:10px;">
        <strong>${digitRun.mode === 'forward' ? '正背阶段' : '倒背阶段（倒着输）'} · ${digitRun.length} 位</strong>
        <button class="btn btn-sm" data-exit-runner="1">退出</button>
      </div>
      <div class="card lab-stage">
        ${digitRun.phase === 'showing' ? `
          <div class="meta">记住数字（第 ${digitRun.pos}/${digitRun.length} 位）</div>
          <div class="digit-box">${digitRun.char || '·'}</div>
        ` : `
          <div class="meta" style="margin-bottom:10px;">${digitRun.mode === 'forward' ? '按原顺序点击输入' : '按倒序（从后往前）点击输入'}</div>
          <div class="digit-display">${digitRun.typed || ' '}</div>
          <div class="keypad">
            ${['1','2','3','4','5','6','7','8','9'].map((k) => `<button class="key-btn" data-digit-key="${k}">${k}</button>`).join('')}
            <button class="key-btn sub" data-digit-action="back">退格</button>
            <button class="key-btn sub" data-digit-action="clear">清空</button>
            <button class="key-btn go" data-digit-action="submit">提交</button>
          </div>
        `}
        <div class="meta" style="margin-top:12px;min-height:20px;">${digitRun.note || ''}</div>
      </div>
    `;
  }

  if (nav.runner === 'crt') {
    const item = CRT_ITEMS[crtRun.idx];
    return `
      <div class="row-between" style="margin-bottom:10px;">
        <strong>第 13 关 · 直觉陷阱题（${crtRun.idx + 1}/7）</strong>
        <button class="btn btn-sm" data-exit-runner="1">返回</button>
      </div>
      <div class="card">
        <div class="q-stem">${item.prompt}</div>
        <div style="display:flex;align-items:center;gap:10px;">
          <input id="crt-input" class="input-field" type="text" inputmode="numeric" placeholder="输入数字" value="${crtRun.answers[item.id] || ''}" />
          <span style="font-weight:700;color:var(--sub);flex-shrink:0;">${item.unit}</span>
        </div>
        <button class="btn btn-blue btn-full" style="margin-top:16px;" data-crt-action="next">${crtRun.idx < CRT_ITEMS.length - 1 ? '下一题' : '提交完成'}</button>
      </div>
    `;
  }
  return '';
}

// ===== 弹窗 =====
function renderModal() {
  if (!nav.modal) return '';
  if (nav.modal === 'import_mirror') {
    return `
      <div class="modal-mask">
        <div class="modal-card">
          <div class="row-between" style="margin-bottom:10px;">
            <h3 class="h2">导入好友回传码</h3>
            <button class="btn btn-sm" data-close-modal="1">关闭</button>
          </div>
          <p class="desc" style="margin-top:0;margin-bottom:12px;">把伴侣或好友发回的整段微信消息（含 <code>LS28:...</code>）粘到下面：</p>
          <textarea id="ls28-input" class="input-field" rows="4" placeholder="粘贴包含 LS28:... 的消息"></textarea>
          <button class="btn btn-blue btn-full" style="margin-top:12px;" data-action="confirm-ls28">确认导入并解锁徽章</button>
        </div>
      </div>
    `;
  }
  if (nav.modal === 'data_mgr') {
    return `
      <div class="modal-mask">
        <div class="modal-card">
          <div class="row-between" style="margin-bottom:10px;">
            <h3 class="h2">本地存档与体验</h3>
            <button class="btn btn-sm" data-close-modal="1">关闭</button>
          </div>
          <p class="desc" style="margin-top:0;margin-bottom:14px;">所有数据仅存于本机浏览器，绝不上传云端。</p>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <button class="btn btn-blue btn-full" data-action="export-json">备份我的进度 (.json)</button>
            <button class="btn btn-full" data-action="import-json">恢复已有存档 (.json)</button>
            <button class="btn btn-full" data-action="load-demo">载入满配示例（快速体验）</button>
            <button class="btn btn-full" style="color:var(--red);border-color:#FCA5A5;" data-action="reset-all">清空全部本地数据</button>
          </div>
        </div>
      </div>
    `;
  }
  return '';
}

// ===== 3 标签底部导航（首屏/答题/过关解锁时隐藏） =====
function renderTabbar(isWelcome) {
  if (isWelcome || nav.runner || nav.milestone) return '';
  const tabs = [
    ['test', '闯关'],
    ['report', '我的报告'],
    ['mirror', '好友帮测'],
  ];
  return `
    <nav class="tabbar">
      ${tabs.map(([id, label]) => `<button class="tab-btn ${nav.tab === id ? 'active' : ''}" data-tab="${id}">${label}</button>`).join('')}
    </nav>
  `;
}

function render() {
  const ev = evaluateAll(state);
  const isWelcome = !nav.entered && !nav.runner && !nav.milestone && !hasAnyProgress(ev);

  let body = '';
  if (nav.runner) {
    body = getQuizConfig(nav.runner) ? renderQuizRunner() : renderLabRunner();
  } else if (nav.milestone) {
    body = renderMilestone(ev);
  } else if (isWelcome) {
    body = renderWelcome();
  } else if (nav.tab === 'test') {
    body = renderTestTab(ev);
  } else if (nav.tab === 'report') {
    body = renderReportTab(ev);
  } else if (nav.tab === 'mirror') {
    body = renderMirrorTab(ev);
  }

  document.getElementById('app').innerHTML = `
    <div class="device-shell">
      ${renderTopbar(ev, isWelcome)}
      <main class="main-body" style="${isWelcome || nav.runner || nav.milestone ? 'padding-bottom:28px;' : ''}">${body}</main>
      ${renderTabbar(isWelcome)}
    </div>
    ${renderModal()}
  `;
}

// ===== 过关成就与即时洞察结算 =====
function showMilestoneFor(finishedKey) {
  const ev = evaluateAll(state);
  const next = getNextQuest(ev);
  const findBadge = (id) => ev.achievements.find((a) => a.id === id && a.unlocked) || null;

  let doneTitle = '这一关已通关';
  let insight = '你的个人报告已实时更新。';
  let badge = null;

  if (finishedKey === 's1_quiz') {
    doneTitle = '第 1 关通关，初步画像已解锁';
    insight = `初步判断：你是<strong>「${ev.stage1.prototype.name}」</strong>。${ev.stage1.prototype.summary}`;
    badge = findBadge('first_step');
  } else if (finishedKey === 'gonogo') {
    doneTitle = '第 1 章全部通关！';
    insight = `你的平均反应 <strong>${ev.stage1.gonogo.meanRtMs}ms</strong>，红方误按 <strong>${ev.stage1.gonogo.commissionPct}%</strong>（${ev.stage1.gonogo.label}）。`;
    badge = findBadge('brake_pro');
  } else if (finishedKey.startsWith('bf_')) {
    const code = BF_MICRO_META[finishedKey].domain;
    const dom = ev.bigfive.domains[code];
    doneTitle = `${BF_MICRO_META[finishedKey].title}已通关（${ev.bigfive.completedDomainsCount}/5）`;
    insight = `你在<strong>「${dom.name}」</strong>上的读数是 <strong>${dom.pct} 分（${dom.band}）</strong>。${ev.bigfive.complete ? '5 个性格微关全部集齐，5 维雷达图已点亮！' : '继续集齐剩下的性格小关，即可点亮完整 5 维雷达。'}`;
    if (ev.bigfive.complete) badge = findBadge('bf_radar');
  } else if (finishedKey === 'riasec') {
    doneTitle = '天赋方向雷达已解锁';
    insight = `你最顺手的 3 个方向是：<strong>${ev.riasec.ranked.slice(0, 3).map((t) => t.name.replace(/\s+[A-Z]$/, '')).join(' + ')}</strong>。${ev.riasec.consistency}`;
    badge = findBadge('compass');
  } else if (finishedKey === 'vr18') {
    doneTitle = '内心核心底线已排清';
    insight = `你最不能妥协的前两项是：<strong>#${1} ${ev.valuesRisk.anchors[0].name}</strong> 与 <strong>#${2} ${ev.valuesRisk.anchors[1].name}</strong>（敢冒风险 ${ev.valuesRisk.econ.riskPct} 分 / 等待耐心 ${ev.valuesRisk.econ.patiencePct} 分）。`;
    badge = findBadge('anchor');
  } else if (finishedKey === 'theater') {
    doneTitle = '现实情境微剧场已通关！';
    insight = `你的现实处事段位是<strong>「${ev.theater.rankLabel}」</strong>（${ev.theater.totalScore}/24 分）。${ev.theater.summary}`;
    badge = findBadge('eq_master');
  } else if (finishedKey === 'stroop') {
    doneTitle = '专注力抗干扰挑战通关';
    insight = `干扰下额外耗时 <strong>+${ev.stage3.stroop.interferenceMs}ms</strong>，冲突准确率 <strong>${ev.stage3.stroop.incongAccPct}%</strong>。`;
    badge = findBadge('focus_zen');
  } else if (finishedKey === 'digit') {
    doneTitle = '大脑记忆力极限挑战通关';
    insight = `你的瞬时记忆上限：正背 <strong>${ev.stage3.digitSpan.forwardMax} 位</strong>，倒背 <strong>${ev.stage3.digitSpan.backwardMax} 位</strong>。`;
    badge = findBadge('memory_ram');
  } else if (finishedKey === 'crt') {
    doneTitle = '7 道直觉陷阱挑战通关';
    insight = `共答对 <strong>${ev.stage3.crt.rationalScore}/7</strong>，掉进快思考直觉坑 <strong>${ev.stage3.crt.intuitiveTraps} 次</strong>。`;
    badge = findBadge('anti_trap');
  }

  nav.entered = true;
  nav.runner = null;
  nav.milestone = {
    doneTitle,
    badge,
    insight,
    nextRunner: next.runner || null,
    nextTab: next.tab || null,
    nextLabel: `继续下一关：${next.btn}`,
  };
  window.scrollTo({ top: 0 });
  render();
}

// ===== 启动关卡 =====
function startRunner(kind) {
  clearTimers();
  nav.entered = true;
  nav.milestone = null;
  nav.runner = kind;
  nav.qIdx = 0;

  if (kind === 'gonogo') {
    gngRun = { phase: 'intro', trials: buildGoNoGoTrials(Date.now() & 0xffffff), idx: 0, showing: false, startTs: 0, responded: false, results: [], feedback: '' };
  } else if (kind === 'stroop') {
    stroopRun = { phase: 'intro', trials: buildStroopTrials(Date.now() & 0xffffff), idx: 0, startTs: 0, results: [], feedback: '' };
  } else if (kind === 'digit') {
    digitRun = { phase: 'intro', mode: 'forward', length: 4, attempt: 1, forwardMax: 0, backwardMax: 0, seq: '', char: '', pos: 0, typed: '', seed: (Date.now() % 97) + 1, note: '' };
  } else if (kind === 'crt') {
    crtRun = { idx: 0, answers: { ...(state.stage3.crt?.answers || {}) } };
  } else {
    const cfg = getQuizConfig(kind);
    const firstEmpty = cfg.items.findIndex((it) => cfg.ansObj[it.id] == null);
    nav.qIdx = firstEmpty === -1 ? 0 : firstEmpty;
  }
  window.scrollTo({ top: 0 });
  render();
}

function runGngTrial() {
  if (!gngRun || gngRun.idx >= gngRun.trials.length) {
    clearTimers();
    state.gonogo = { trials: gngRun.results };
    saveState();
    return showMilestoneFor('gonogo');
  }
  const t = gngRun.trials[gngRun.idx];
  gngRun.phase = 'running';
  gngRun.showing = false;
  gngRun.responded = false;
  gngRun.feedback = '';
  render();
  later(() => {
    gngRun.showing = true;
    gngRun.startTs = performance.now();
    render();
    later(() => {
      if (gngRun.responded) return;
      gngRun.results.push({ type: t.type, responded: false, rtMs: 0 });
      gngRun.showing = false;
      gngRun.feedback = t.type === 'go' ? '漏按了' : '稳住没按 ✓';
      gngRun.idx += 1;
      render();
      later(runGngTrial, 220);
    }, t.windowMs);
  }, t.isiMs);
}

function playDigitSeq() {
  clearTimers();
  digitRun.seq = generateDigitSequence(digitRun.length, digitRun.seed++ * 37 + (digitRun.mode === 'forward' ? 11 : 71));
  digitRun.phase = 'showing';
  digitRun.pos = 0;
  digitRun.char = '';
  digitRun.typed = '';
  render();
  const step = (i) => {
    if (i >= digitRun.seq.length) {
      digitRun.phase = 'input';
      digitRun.char = '';
      render();
      return;
    }
    digitRun.char = digitRun.seq[i];
    digitRun.pos = i + 1;
    render();
    later(() => {
      digitRun.char = '';
      render();
      later(() => step(i + 1), 220);
    }, 800);
  };
  later(() => step(0), 400);
}

function downloadFile(name, text, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

document.addEventListener('click', async (e) => {
  if (e.target && e.target.classList && e.target.classList.contains('modal-mask')) {
    nav.modal = null;
    return render();
  }
  const el = e.target.closest('[data-tab],[data-start-runner],[data-exit-runner],[data-pick-num],[data-pick-str],[data-q-step],[data-finish-quiz],[data-report-sub],[data-open-modal],[data-close-modal],[data-action],[data-gng-action],[data-stroop-action],[data-stroop-pick],[data-digit-action],[data-digit-key],[data-crt-action],[data-milestone-next],[data-milestone-tab]');
  if (!el) return;

  if (el.dataset.tab) {
    clearTimers();
    nav.entered = true;
    nav.runner = null;
    nav.milestone = null;
    nav.tab = el.dataset.tab;
    window.scrollTo({ top: 0 });
    return render();
  }
  if (el.dataset.milestoneNext) return startRunner(el.dataset.milestoneNext);
  if (el.dataset.milestoneTab) {
    nav.milestone = null;
    nav.tab = el.dataset.milestoneTab;
    window.scrollTo({ top: 0 });
    return render();
  }
  if (el.dataset.startRunner) return startRunner(el.dataset.startRunner);
  if (el.dataset.exitRunner) {
    clearTimers();
    nav.runner = null;
    nav.tab = 'test';
    return render();
  }
  if (el.dataset.reportSub) {
    nav.reportSub = el.dataset.reportSub;
    return render();
  }
  if (el.dataset.openModal) {
    nav.modal = el.dataset.openModal;
    return render();
  }
  if (el.dataset.closeModal) {
    nav.modal = null;
    return render();
  }

  // 答题选择
  if (el.dataset.pickNum != null || el.dataset.pickStr != null) {
    const cfg = getQuizConfig(nav.runner);
    const item = cfg.items[nav.qIdx];
    cfg.ansObj[item.id] = el.dataset.pickNum != null ? Number(el.dataset.pickNum) : el.dataset.pickStr;
    saveState();
    render();
    clearTimers();
    if (nav.qIdx < cfg.items.length - 1) {
      later(() => { nav.qIdx += 1; render(); }, 160);
    } else if (cfg.items.every((it) => cfg.ansObj[it.id] != null)) {
      const doneKey = nav.runner;
      later(() => showMilestoneFor(doneKey), 220);
    }
    return;
  }

  if (el.dataset.qStep) {
    const cfg = getQuizConfig(nav.runner);
    nav.qIdx = Math.max(0, Math.min(cfg.items.length - 1, nav.qIdx + Number(el.dataset.qStep)));
    return render();
  }

  if (el.dataset.finishQuiz) {
    return showMilestoneFor(nav.runner);
  }

  // Go/No-Go
  if (el.dataset.gngAction === 'begin') return runGngTrial();
  if (el.dataset.gngAction === 'press' && gngRun?.showing && !gngRun.responded) {
    const t = gngRun.trials[gngRun.idx];
    const rt = Math.max(90, Math.round(performance.now() - gngRun.startTs));
    gngRun.responded = true;
    clearTimers();
    gngRun.results.push({ type: t.type, responded: true, rtMs: rt });
    gngRun.showing = false;
    gngRun.feedback = t.type === 'go' ? `✓ ${rt} ms` : '误按了红方';
    gngRun.idx += 1;
    render();
    later(runGngTrial, 220);
    return;
  }

  // Stroop
  if (el.dataset.stroopAction === 'begin') {
    stroopRun.phase = 'running';
    stroopRun.startTs = performance.now();
    return render();
  }
  if (el.dataset.stroopPick) {
    const t = stroopRun.trials[stroopRun.idx];
    const rt = Math.max(100, Math.round(performance.now() - stroopRun.startTs));
    const ok = el.dataset.stroopPick === t.inkId;
    stroopRun.results.push({ congruent: t.congruent, correct: ok, rtMs: rt });
    stroopRun.idx += 1;
    if (stroopRun.idx >= stroopRun.trials.length) {
      state.stage3.stroop = { trials: stroopRun.results };
      saveState();
      return showMilestoneFor('stroop');
    }
    stroopRun.feedback = ok ? `✓ ${rt}ms` : '注意看字的实际颜色';
    stroopRun.startTs = performance.now();
    return render();
  }

  // Digit Span
  if (el.dataset.digitAction === 'play') return playDigitSeq();
  if (el.dataset.digitKey && digitRun.typed.length < 10) {
    digitRun.typed += el.dataset.digitKey;
    return render();
  }
  if (el.dataset.digitAction === 'back') {
    digitRun.typed = digitRun.typed.slice(0, -1);
    return render();
  }
  if (el.dataset.digitAction === 'clear') {
    digitRun.typed = '';
    return render();
  }
  if (el.dataset.digitAction === 'submit') {
    const expected = digitRun.mode === 'forward' ? digitRun.seq : digitRun.seq.split('').reverse().join('');
    const ok = digitRun.typed === expected;
    if (digitRun.mode === 'forward') {
      if (ok) {
        digitRun.forwardMax = digitRun.length;
        if (digitRun.length >= 9) { digitRun.mode = 'backward'; digitRun.length = 3; digitRun.attempt = 1; digitRun.phase = 'transition'; return render(); }
        digitRun.length += 1; digitRun.attempt = 1; digitRun.note = `✓ 正背 ${digitRun.forwardMax} 位答对`; return playDigitSeq();
      } else if (digitRun.attempt === 1) {
        digitRun.attempt = 2; digitRun.note = `差一点（应为 ${expected}），再试 1 次`; return playDigitSeq();
      } else {
        digitRun.mode = 'backward'; digitRun.length = 3; digitRun.attempt = 1; digitRun.phase = 'transition'; return render();
      }
    } else {
      if (ok) {
        digitRun.backwardMax = digitRun.length;
        if (digitRun.length >= 8) {
          state.stage3.digitSpan = { done: true, forwardMax: digitRun.forwardMax, backwardMax: 8 };
          saveState(); return showMilestoneFor('digit');
        }
        digitRun.length += 1; digitRun.attempt = 1; digitRun.note = `✓ 倒背 ${digitRun.backwardMax} 位答对`; return playDigitSeq();
      } else if (digitRun.attempt === 1) {
        digitRun.attempt = 2; digitRun.note = `差一点（倒序应为 ${expected}），再试 1 次`; return playDigitSeq();
      } else {
        state.stage3.digitSpan = { done: true, forwardMax: digitRun.forwardMax, backwardMax: digitRun.backwardMax };
        saveState(); return showMilestoneFor('digit');
      }
    }
  }

  // CRT
  if (el.dataset.crtAction === 'next') {
    const val = (document.getElementById('crt-input')?.value || '').trim();
    if (!val) return showToast('请先输入数字答案');
    crtRun.answers[CRT_ITEMS[crtRun.idx].id] = val;
    if (crtRun.idx < CRT_ITEMS.length - 1) {
      crtRun.idx += 1;
      return render();
    }
    state.stage3.crt = { answers: { ...crtRun.answers } };
    saveState();
    return showMilestoneFor('crt');
  }

  // 动作按钮
  const act = el.dataset.action;
  if (act === 'toggle-badges') {
    nav.showAllBadges = !nav.showAllBadges;
    return render();
  }
  if (act === 'go-home') {
    clearTimers();
    nav.runner = null;
    nav.milestone = null;
    nav.tab = 'test';
    return render();
  }
  if (act === 'enter-map') {
    nav.entered = true;
    nav.tab = 'test';
    return render();
  }
  if (act === 'preview-demo') {
    fillBalancedDemoState();
    nav.entered = true;
    nav.milestone = null;
    nav.tab = 'test';
    showToast('已载入满配示例，点底部看报告');
    return render();
  }
  if (act === 'copy-mirror-link') {
    const mirrorUrl = new URL('mirror.html', window.location.href).href;
    const shareText = `我在用「人生刻度」给自己测个人说明书，想听听你眼中的我～花 4 分钟帮我盲点 28 题，点完把回传码发回微信给我就行：\n${mirrorUrl}`;
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('已复制邀请文案与链接，直接粘到微信即可');
    } catch {
      window.prompt('长按复制下方好友帮测链接发微信：', mirrorUrl);
    }
    return;
  }
  if (act === 'copy-ai') {
    const pack = buildAiCoachPack(state);
    try {
      await navigator.clipboard.writeText(pack);
      showToast('已复制！直接贴给 AI 即可');
    } catch {
      downloadFile('人生刻度_AI专属规划包.md', pack, 'text/markdown;charset=utf-8');
      showToast('已下载报告文件');
    }
    return;
  }
  if (act === 'download-ai') {
    downloadFile('人生刻度_AI专属规划包.md', buildAiCoachPack(state), 'text/markdown;charset=utf-8');
    showToast('已下载报告文件');
    return;
  }
  if (act === 'confirm-ls28') {
    try {
      const parsed = decodeMirrorReply(document.getElementById('ls28-input')?.value || '');
      state.stage3.mirrors.unshift({
        id: `mr_${Date.now()}`,
        fromName: parsed.fromName,
        relTag: parsed.relTag,
        note: parsed.note,
        answers: parsed.answers,
      });
      saveState();
      nav.entered = true;
      nav.modal = null;
      nav.tab = 'mirror';
      showToast(`已导入 ${parsed.fromName} 的评价，解锁「双向印证」`);
      render();
    } catch (err) {
      showToast(err.message || '回传码格式不对，请完整复制');
    }
    return;
  }
  if (act === 'export-json') {
    downloadFile(`人生刻度存档_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 2), 'application/json');
    showToast('已导出进度存档');
    return;
  }
  if (act === 'import-json') {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        state = { ...createEmptyState(), ...parsed, stage3: { ...createEmptyState().stage3, ...(parsed.stage3 || {}) } };
        saveState();
        nav.entered = true;
        nav.modal = null;
        nav.tab = 'test';
        showToast('存档已恢复');
        render();
      } catch {
        showToast('存档文件格式不对');
      }
    };
    inp.click();
    return;
  }
  if (act === 'load-demo') {
    fillBalancedDemoState();
    nav.entered = true;
    nav.modal = null;
    nav.milestone = null;
    nav.tab = 'test';
    showToast('已载入满配示例');
    return render();
  }
  if (act === 'reset-all') {
    state = createEmptyState();
    saveState();
    nav.entered = false;
    nav.modal = null;
    nav.milestone = null;
    nav.tab = 'test';
    showToast('已清空全部数据');
    return render();
  }
});

render();
