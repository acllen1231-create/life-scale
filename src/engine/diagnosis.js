// 人生刻度 · LIFE SCALE — 通用全人群计分与多维交叉诊断引擎
// 零个人预设，动态适配全部 6 大通用底层操作系统原型 + 4 类动态冲突预警 + 通用 AI 教练数据包

import { STAGE1_AXES, STAGE1_ITEMS } from '../data/stage1.js';
import {
  BF40_ITEMS,
  BIGFIVE_DOMAINS,
  ECON_GAME_ITEMS,
  RIASEC24_ITEMS,
  RIASEC_HEXAGON,
  RIASEC_TYPES,
  VALUE_ANCHORS,
  VALUE_CODES,
  VALUE_PAIR_ITEMS,
  VR18_ITEMS,
} from '../data/stage2.js';
import { CRT_ITEMS, MIRROR28_ITEMS, MIRROR_AXES } from '../data/stage3.js';
import { THEATER_AXES, THEATER_SCENES } from '../data/theater.js';

function meanOf(arr) {
  if (!arr || !arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function sdOf(arr) {
  if (!arr || arr.length < 2) return 0;
  const m = meanOf(arr);
  return Math.sqrt(arr.reduce((sum, x) => sum + (x - m) ** 2, 0) / arr.length);
}

function pctLikert(mean) {
  return Math.max(0, Math.min(100, Math.round(((mean - 1) / 4) * 100)));
}

export function bandOf(pct) {
  if (pct > 50) return '更倾向认同';
  if (pct < 50) return '更倾向不认同';
  return '接近中间选项';
}

// ===== 1. Stage 1 计分（12 题 + Go/No-Go） =====
export function scoreStage1(answers = {}, gonogo = null) {
  const buckets = { DRIVE: [], PACE: [], SOCIAL_FUEL: [], STRESS_GUARD: [] };
  let answeredCount = 0;
  for (const it of STAGE1_ITEMS) {
    const raw = answers[it.id];
    if (!Number.isInteger(raw) || raw < 1 || raw > 5) continue;
    answeredCount += 1;
    buckets[it.axis].push(it.keyed === 1 ? Number(raw) : 6 - Number(raw));
  }

  const axes = {};
  for (const [code, meta] of Object.entries(STAGE1_AXES)) {
    const vals = buckets[code];
    const mean = vals.length ? meanOf(vals) : 0;
    const pct = vals.length ? pctLikert(mean) : 0;
    axes[code] = {
      ...meta,
      mean: Number(mean.toFixed(2)),
      pct,
      tendency: pct >= 55 ? meta.highLabel : meta.lowLabel,
    };
  }

  // Go/No-Go 硬件实测
  let gng = { done: false };
  if (gonogo && Array.isArray(gonogo.trials) && gonogo.trials.length === 24) {
    const goT = gonogo.trials.filter((t) => t.type === 'go');
    const nogoT = gonogo.trials.filter((t) => t.type === 'nogo');
    const hits = goT.filter((t) => t.responded);
    const rts = hits.map((t) => t.rtMs).filter((x) => x > 0);
    const comm = nogoT.filter((t) => t.responded).length;
    const meanRtMs = Math.round(meanOf(rts));
    const rtSdMs = Math.round(sdOf(rts));
    const commissionPct = nogoT.length ? Math.round((comm / nogoT.length) * 100) : 0;
    const goAccPct = goT.length ? Math.round((hits.length / goT.length) * 100) : 0;
    const sorted = rts.slice().sort((a,b)=>a-b);
    const mid = Math.floor(sorted.length/2);
    const valid = rts.length > 0 && goT.length===18 && nogoT.length===6;
    const label = valid ? '本轮记录' : '有效反应不足';
    gng = {
      done: true,
      valid, hits:hits.length, goTotal:goT.length,
      medianRtMs:valid ? Math.round((sorted[mid]+sorted[Math.floor((sorted.length-1)/2)])/2) : null,
      meanRtMs:valid ? meanRtMs : null,
      rtSdMs,
      rtCv: meanRtMs ? Number((rtSdMs / meanRtMs).toFixed(2)) : 0,
      commissionErrors: comm,
      nogoTotal: nogoT.length,
      commissionPct,
      goAccPct,
      label,
      sampleRts: rts.slice(-6),
    };
  }

  const quizDone = answeredCount === STAGE1_ITEMS.length;
  const complete = quizDone && gng.done;

  // Stage 1 通用 4 型初判
  let prototype = { name: '待测试', summary: '花 3 分钟做完第 1 步两项快测，就能拿到你的初步画像。', friction: '' };
  if (quizDone) {
    const d = axes.DRIVE.pct;
    const p = axes.PACE.pct;
    const s = axes.SOCIAL_FUEL.pct;
    const name = d>=60 && p>=60 ? '偏爱变化和快速反馈' :
      d<50 && p<55 ? '喜欢稳定的节奏' : s>=65 ? '喜欢边交流边推进' :
      s<=35 ? '喜欢独自推进' : '没有单一倾向';
    prototype = {name,summary:'这次回答体现了你对节奏和合作方式的偏好。',friction:''};
  }

  return {
    answeredCount,
    totalCount: STAGE1_ITEMS.length,
    quizDone,
    gonogo: gng,
    complete,
    axes,
    prototype,
  };
}

// ===== 2. Stage 2 计分（三颗 5 分钟核心胶囊） =====
export function scoreBigFive40(answers = {}) {
  const dBuckets = { N: [], E: [], O: [], A: [], C: [] };
  const sBuckets = {};
  let answeredCount = 0;

  for (const it of BF40_ITEMS) {
    const raw = answers[it.id];
    if (!Number.isInteger(raw) || raw < 1 || raw > 5) continue;
    answeredCount += 1;
    const val = it.keyed === 1 ? Number(raw) : 6 - Number(raw);
    dBuckets[it.domain].push(val);
    if (!sBuckets[it.sub]) sBuckets[it.sub] = [];
    sBuckets[it.sub].push(val);
  }

  const domains = {};
  let completedDomainsCount = 0;
  for (const [code, meta] of Object.entries(BIGFIVE_DOMAINS)) {
    const vals = dBuckets[code];
    const mean = vals.length ? meanOf(vals) : 0;
    const pct = vals.length ? pctLikert(mean) : 0;
    const done = vals.length === 8;
    if (done) completedDomainsCount += 1;
    domains[code] = { ...meta, mean: Number(mean.toFixed(2)), pct, band: bandOf(pct), answered: vals.length, total: 8, done };
  }

  const subs = {};
  for (const [k, vals] of Object.entries(sBuckets)) {
    subs[k] = vals.length ? pctLikert(meanOf(vals)) : 0;
  }

  return {
    answeredCount,
    totalCount: BF40_ITEMS.length,
    completedDomainsCount,
    complete: answeredCount === BF40_ITEMS.length,
    domains,
    subs,
  };
}

// ===== 2.5 现实情境微剧场计分（8 幕高情商与处事博弈） =====
export function scoreTheater(answers = {}) {
  const buckets = { BOUNDARY: [], EMPATHY: [], NEGOTIATE: [], CALM: [] };
  let answeredCount = 0;
  let totalScore = 0;
  for (const sc of THEATER_SCENES) {
    const picked = answers[sc.id];
    if (!picked) continue;
    const opt = sc.options.find((o) => o.key === picked);
    if (!opt) continue;
    answeredCount += 1;
    totalScore += opt.score;
    buckets[sc.axis].push(opt.score);
  }
  const complete = answeredCount === THEATER_SCENES.length;
  const maxScore = THEATER_SCENES.length * 3;
  const pct = answeredCount ? Math.round(((totalScore - answeredCount) / (answeredCount * 2)) * 100) : 0;
  const axes = {};
  for (const [code, meta] of Object.entries(THEATER_AXES)) {
    const vals = buckets[code];
    const axPct = vals.length ? Math.round(((vals.reduce((a, b) => a + b, 0) - vals.length) / (vals.length * 2)) * 100) : 0;
    axes[code] = { ...meta, pct: axPct, done: vals.length === 2 };
  }
  let rankLabel = '待解锁';
  let summary = '完成 8 幕现实两难小剧场，测出你在真实冲突与合作里的处事段位。';
  if (complete) {
    if (pct >= 80) {
      rankLabel = '人间清醒破局家';
      summary = '遇到利益冲突和情绪场面时极少失态，既能稳住关系面子，又能守住自己的实际利益。';
    } else if (pct >= 55) {
      rankLabel = '务实稳健沟通派';
      summary = '日常处事整体分寸感不错，但在少数情绪紧绷或人情博弈场面里，偶尔会偏隐忍或急于讲理。';
    } else {
      rankLabel = '直率真性情行动派';
      summary = '你不太爱拐弯抹角，容易按第一情绪硬刚或憋在心里独自消化，加上一点缓和策略会让推进顺很多。';
    }
  }
  return { answeredCount, totalCount: THEATER_SCENES.length, complete, totalScore, maxScore, pct, rankLabel, summary, axes };
}

export function scoreRiasec24(answers = {}) {
  const buckets = { R: [], I: [], A: [], S: [], E: [], C: [] };
  let answeredCount = 0;
  for (const it of RIASEC24_ITEMS) {
    const raw = answers[it.id];
    if (!Number.isInteger(raw) || raw < 1 || raw > 5) continue;
    answeredCount += 1;
    buckets[it.type].push(Number(raw));
  }

  const types = {};
  for (const code of RIASEC_HEXAGON) {
    const vals = buckets[code];
    const mean = vals.length ? meanOf(vals) : 0;
    const pct = vals.length ? pctLikert(mean) : 0;
    types[code] = { ...RIASEC_TYPES[code], mean: Number(mean.toFixed(2)), pct, band: bandOf(pct) };
  }

  const ranked = Object.values(types).sort((a, b) => b.pct - a.pct || b.mean - a.mean);
  const leaders = ranked.filter(t=>t.pct===ranked[0].pct);
  const topCode = answeredCount!==RIASEC24_ITEMS.length || leaders.length===6 || ranked[0].pct<=50 ? '' : leaders.map(t=>t.code).join('');
  const differentiation = ranked.length ? ranked[0].pct - ranked[ranked.length - 1].pct : 0;

  const consistency = answeredCount!==RIASEC24_ITEMS.length ? '完成 24 题后再比较。' :
    ranked[0].pct<=50 ? '目前看不出特别感兴趣的方向。最近的精力和接触机会也可能影响回答。' :
    leaders.length===6 ? '六类活动同分，可以从一次小尝试开始。' :
    '这次更感兴趣的是' + leaders.map(t=>t.name.split(' ')[0]).join('、') + '。';

  return {
    answeredCount,
    totalCount: RIASEC24_ITEMS.length,
    complete: answeredCount === RIASEC24_ITEMS.length,
    types,
    ranked,
    topCode,
    differentiation,
    consistency,
  };
}

export function scoreValuesRisk18(answers = {}) {
  const wins = {};
  const beats = {};
  for (const c of VALUE_CODES) {
    wins[c] = 0;
    beats[c] = new Set();
  }
  let pairAnswered = 0;
  for (const it of VALUE_PAIR_ITEMS) {
    const chosen = answers[it.id];
    if (!chosen || !it.pair.includes(chosen)) continue;
    pairAnswered += 1;
    const loser = it.pair[0] === chosen ? it.pair[1] : it.pair[0];
    wins[chosen] += 1;
    beats[chosen].add(loser);
  }

  let circularTriads = 0;
  if (pairAnswered === VALUE_PAIR_ITEMS.length) {
    for (let i = 0; i < VALUE_CODES.length; i++) {
      for (let j = i + 1; j < VALUE_CODES.length; j++) {
        for (let k = j + 1; k < VALUE_CODES.length; k++) {
          const [a, b, c] = [VALUE_CODES[i], VALUE_CODES[j], VALUE_CODES[k]];
          if ((beats[a].has(b) && beats[b].has(c) && beats[c].has(a)) || (beats[a].has(c) && beats[c].has(b) && beats[b].has(a))) {
            circularTriads += 1;
          }
        }
      }
    }
  }

  const anchors = VALUE_CODES.map((code) => ({
    ...VALUE_ANCHORS[code],
    wins: wins[code],
    pct: Math.round((wins[code] / 5) * 100),
  })).sort((a, b) => b.wins - a.wins);

  const econ = { RISK: 0, LOSS_AVERSION: 0, PATIENCE: 0 };
  let gameAnswered = 0;
  for (const g of ECON_GAME_ITEMS) {
    const key = answers[g.id];
    if (!key) continue;
    const opt = g.options.find((o) => o.key === key);
    if (opt) {
      gameAnswered += 1;
      econ[g.axis] = opt.score;
    }
  }

  return {
    answeredCount: pairAnswered + gameAnswered,
    totalCount: VR18_ITEMS.length,
    complete: pairAnswered + gameAnswered === VR18_ITEMS.length,
    anchors,
    circularTriads,
    econ: {
      riskPct: econ.RISK,
      lossAversionPct: econ.LOSS_AVERSION,
      patiencePct: econ.PATIENCE,
    },
  };
}

// ===== 3. Stage 3 计分（硬件扩展三件套 + 360° 好友镜像） =====
export function scoreStage3(stage3 = {}, stage2Scores = null) {
  // Stroop
  let stroop = { done: false };
  if (stage3.stroop?.trials?.length === 24) {
    const cong = stage3.stroop.trials.filter((t) => t.congruent);
    const incong = stage3.stroop.trials.filter((t) => !t.congruent);
    const cr = cong.filter((t) => t.correct && t.rtMs>0);
    const ir = incong.filter((t) => t.correct && t.rtMs>0);
    const congRtMs = Math.round(meanOf(cr.map((t) => t.rtMs)));
    const incongRtMs = Math.round(meanOf(ir.map((t) => t.rtMs)));
    stroop = {
      done: true,
      congRtMs:cr.length?congRtMs:null,
      incongRtMs:ir.length?incongRtMs:null,
      congCorrect:cr.length, incongCorrect:ir.length,
      valid: !!(ir.length && cr.length),
      interferenceMs: ir.length && cr.length ? incongRtMs - congRtMs : null,
      correctCount: ir.length + cr.length,
      incongAccPct: incong.length ? Math.round((ir.length / incong.length) * 100) : 0,
    };
  }

  // Digit Span
  let digitSpan = { done: false };
  if (stage3.digitSpan?.done) {
    digitSpan = {
      done: true,
      forwardMax: Number(stage3.digitSpan.forwardMax || 0),
      backwardMax: Number(stage3.digitSpan.backwardMax || 0),
    };
  }

  // CRT-7
  let crt = { done: false };
  if (stage3.crt?.answers && CRT_ITEMS.every(q=>/^\d{1,7}$/.test(stage3.crt.answers[q.id]))) {
    let rationalScore = 0;
    let intuitiveTraps = 0;
    for (const it of CRT_ITEMS) {
      const cleaned = String(Number(stage3.crt.answers[it.id]));
      if (it.correctValues.includes(cleaned)) rationalScore += 1;
      else if (it.intuitiveValues.includes(cleaned)) intuitiveTraps += 1;
    }
    crt = { done: true, rationalScore, total: CRT_ITEMS.length, intuitiveTraps };
  }

  // 360° 好友/伴侣镜像列表
  const rawMirrors = (Array.isArray(stage3.mirrors) ? stage3.mirrors : []).filter(entry=>
    MIRROR28_ITEMS.every(q=>[1,2,3,4,5].includes(entry?.answers?.[q.id]) || (entry?.mirrorVersion===2 && entry.answers?.[q.id]===null)));
  const selfRefs = {};
  if (stage2Scores?.bigfive?.complete) {
    const bf = stage2Scores.bigfive;
    selfRefs.STABLE = 100 - bf.domains.N.pct;
    selfRefs.SOCIAL = bf.subs.E_SOC ?? bf.domains.E.pct;
    selfRefs.NOVEL = Math.round(((bf.subs.E_STIM ?? 50) + (bf.subs.O_NEW ?? 50)) / 2);
    selfRefs.PERSIST = bf.subs.C_GRIT ?? bf.domains.C.pct;
    selfRefs.EMPATHY = bf.domains.A.pct;

  }
  // 活动兴趣和实际能力、社交和自主需求无法直接比较。


  const mirrors = rawMirrors.map((entry) => {
    const buckets = {};
    for (const ax of MIRROR_AXES) buckets[ax.code] = [];
    for (const it of MIRROR28_ITEMS) {
      const raw = entry.answers?.[it.id];
      if (raw != null) buckets[it.axis].push(it.keyed === 1 ? Number(raw) : 6 - Number(raw));
    }
    const rows = MIRROR_AXES.map((ax) => {
      const vals = buckets[ax.code];
      // 题组完整时才展示刻度，部分观察保留原题。
      const otherPct = vals.length===4 ? pctLikert(meanOf(vals)) : null;
      const selfPct = otherPct!=null && selfRefs[ax.code] != null ? selfRefs[ax.code] : null;
      const delta = selfPct != null ? otherPct - selfPct : null;
      const status = selfPct == null ? '仅展示观察' : '题目不同，仅供讨论';
      return { code: ax.code, name: ax.name, observed:vals.length, selfPct, otherPct, delta, status };
    });
    return { ...entry, observed:Object.values(entry.answers).filter(v=>v!==null).length, rows };
  });

  const labDoneCount = [stroop.done, digitSpan.done, crt.done, mirrors.length > 0].filter(Boolean).length;
  return { stroop, digitSpan, crt, mirrors, labDoneCount };
}

// ===== 4. 通用全人群 6 大操作系统原型 + 动态交叉诊断引擎 =====
const ARCHETYPE_CATALOG = [
  {
    code: 'EXPLORER',
    name: '爱折腾的实干派',
    interest: 'R',
    components: (r,bf,vr) => [['动手实践',r.R,40], ['新鲜刺激',bf.subs.E_STIM,35], ['自主自由',vr.AUT,25]],
  },
  {
    code: 'ARCHITECT',
    name: '爱钻研的思考派',
    interest: 'I',
    components: (r,bf,vr) => [['研究分析',r.I,45], ['深入思考',bf.subs.O_INT,35], ['创造心流',vr.FLW,20]],
  },
  {
    code: 'STEWARD',
    name: '稳扎稳打的守护派',
    interest: 'C',
    components: (r,bf,vr) => [['整理核对',r.C,35], ['尽责自律',bf.domains.C.pct,40], ['确定安稳',vr.SEC,25]],
  },
  {
    code: 'CONNECTOR',
    name: '喜欢交流的连接派',
    interest: 'S',
    components: (r,bf,vr) => [['帮助他人',r.S,45], ['社交互动',bf.subs.E_SOC,30], ['宜人协作',bf.domains.A.pct,25]],
  },
  {
    code: 'CREATOR',
    name: '喜欢表达的创作派',
    interest: 'A',
    components: (r,bf,vr) => [['审美创意',r.A,45], ['开放尝新',bf.subs.O_NEW,30], ['创造心流',vr.FLW,25]],
  },
  {
    code: 'BUILDER',
    name: '愿意带头的行动派',
    interest: 'E',
    components: (r,bf,vr) => [['组织说服',r.E,45], ['财务回报',vr.WLT,30], ['社会成就',vr.ACH,25]],
  },
];

export function evaluateAll(state = {}) {
  const s1 = scoreStage1(state.stage1Answers || {}, state.gonogo || null);
  const bf = scoreBigFive40(state.bf40Answers || {});
  const ri = scoreRiasec24(state.riasecAnswers || {});
  const vr = scoreValuesRisk18(state.vrAnswers || {});
  const th = scoreTheater(state.theaterAnswers || {});
  const s3 = scoreStage3(state.stage3 || {}, { bigfive: bf, riasec: ri });

  // 4 章节 13 微关卡 + 好友照镜 = 0% → 100% 精确进度
  let precision = 0;
  if (s1.quizDone) precision += 12;
  if (s1.gonogo.done) precision += 10;              // 第 1 章满 = 22%
  precision += bf.completedDomainsCount * 4;        // 第 2 章 5 小关满 = +20% (42%)
  if (ri.complete) precision += 12;
  if (vr.complete) precision += 12;
  if (th.complete) precision += 10;                 // 第 3 章满 = +34% (76%)
  if (s3.stroop.done) precision += 6;
  if (s3.digitSpan.done) precision += 6;
  if (s3.crt.done) precision += 6;
  if (s3.mirrors.length > 0) precision += 6;        // 第 4 章 + 好友满 = 100%

  const stage = precision >= 80 ? 4 : precision >= 45 ? 3 : precision >= 22 ? 2 : precision >= 12 ? 1 : 0;

  // 10 枚精密工业风成就徽章 + 玩家等级（Lv.1 ~ Lv.5）
  const achievements = [
    { id: 'first_step', name: '初探者', desc: '通关第 1 关', unlocked: s1.quizDone, code: '01' },
    { id: 'brake_pro', name: s1.gonogo.valid && s1.gonogo.goAccPct>=88 && s1.gonogo.commissionPct <= 17 ? '精准刹车手' : '反应实测官', desc: '通关反应挑战', unlocked: s1.gonogo.done, code: '02' },
    { id: 'bf_radar', name: '性格全图', desc: '集齐 5 性格关', unlocked: bf.complete, code: '03' },
    { id: 'compass', name: '方向罗盘', desc: '通关兴趣方向', unlocked: ri.complete, code: '04' },
    { id: 'anchor', name: '取舍记录员', desc: '通关两难取舍', unlocked: vr.complete, code: '05' },
    { id: 'eq_master', name: '处事观察者', desc: '通关微剧场', unlocked: th.complete, code: '06' },
    { id: 'focus_zen', name: '专注体验官', desc: '通关专注挑战', unlocked: s3.stroop.done, code: '07' },
    { id: 'memory_ram', name: '记忆探索者', desc: '通关记忆挑战', unlocked: s3.digitSpan.done, code: '08' },
    { id: 'anti_trap', name: '反直觉猎手', desc: '通关直觉陷阱', unlocked: s3.crt.done, code: '09' },
    { id: 'mirror_sync', name: '听见好友', desc: '邀 1 位好友测', unlocked: s3.mirrors.length > 0, code: '10' },
  ];

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const completedQuests = [
    s1.quizDone,
    s1.gonogo.done,
    bf.domains.N.done,
    bf.domains.E.done,
    bf.domains.O.done,
    bf.domains.A.done,
    bf.domains.C.done,
    ri.complete,
    vr.complete,
    th.complete,
    s3.stroop.done,
    s3.digitSpan.done,
    s3.crt.done,
  ].filter(Boolean).length;

  const xp = precision * 10 + unlockedCount * 20;
  let level = 1;
  let levelTitle = '见习观察员';
  if (precision >= 90) { level = 5; levelTitle = '探索常客'; }
  else if (precision >= 65) { level = 4; levelTitle = '生活记录者'; }
  else if (precision >= 40) { level = 3; levelTitle = '认知拆解师'; }
  else if (precision >= 12) { level = 2; levelTitle = '自我探索者'; }

  // 计算 6 大通用主/副原型
  const rMap = Object.fromEntries(Object.values(ri.types).map((t) => [t.code, t.pct]));
  const vrMap = Object.fromEntries(vr.anchors.map((a) => [a.code, a.pct]));

  const rankedArchetypes = ARCHETYPE_CATALOG.map(arch=>{
    const parts=arch.components(rMap,bf,vrMap);
    const fitScore=Math.round(parts.reduce((sum,[,score,weight])=>sum+(score??50)*weight,0)/100);
    return {...arch,parts,fitScore};
  }).sort((a,b)=>b.fitScore-a.fitScore);

  // 仅作为可跳过的偏好昵称。候选必须与单独领先的兴趣一致，
  // 并且三项都有正向支持，不允许加权平均掩盖相反的分项。
  const first = rankedArchetypes[0];
  const matched = bf.complete && ri.complete && vr.complete &&
    ri.topCode===first.interest && first.parts.every(([,n])=>n>50) &&
    first.fitScore>rankedArchetypes[1].fitScore;
  const primaryArchetype = matched ? first : null;

  return {
    precision,
    stage,
    stage1: s1,
    bigfive: bf,
    riasec: ri,
    valuesRisk: vr,
    theater: th,
    stage3: s3,
    achievements,
    unlockedCount,
    completedQuests,
    totalQuests: 13,
    xp,
    level,
    levelTitle,
    primaryArchetype,
    secondaryArchetype:null,
    rankedArchetypes,
    poisons:[], guards:[], // 旧字段留空，具体问题与练习由 exploration.js 生成
  };
}

// ===== 5. 通用《私人 AI 深度教练数据包》生成器 =====
export function buildAiCoachPack(state = {}, ev = evaluateAll(state)) {
  const lines = [];
  lines.push('# 个人操作系统实测档案 · 人生刻度（自我探索）',
    '请把下列内容当成个人自述和当次表现。先追问一个真实经历，再给两种可能的解释和一项可验证的小行动。不得作临床、智力、职业胜任或投资判断。',
    '量表是自编题。1～5 分统一方向后，均值减 1 乘 25。没有人群排名，未测项不推断。');
  if(ev.stage1.quizDone) for(const a of Object.values(ev.stage1.axes)) lines.push(a.name+'：'+a.pct+' / 100，靠近高分端表示'+a.highLabel);
  for(const d of Object.values(ev.bigfive.domains)) if(d.done) lines.push(d.name+'：'+d.pct+' / 100');
  if(ev.riasec.complete) lines.push('活动兴趣（自述） '+ev.riasec.ranked.map(t=>t.name+' '+t.pct).join('、'));
  if(ev.valuesRisk.complete) lines.push('两难选择 '+ev.valuesRisk.anchors.map(t=>t.name+' '+t.wins+'/5').join('、'));
  if(ev.theater.complete) lines.push('情境选择（自述，不代表情商）',...THEATER_SCENES.map(q=>q.sceneTag+' '+q.options.find(o=>o.key===state.theaterAnswers[q.id]).text));
  const g=ev.stage1.gonogo, {stroop:t,digitSpan:d,crt:c}=ev.stage3;
  if(g.valid) lines.push('本次反应命中 '+g.hits+'/18，误按 '+g.commissionErrors+'/6');
  if(t.valid) lines.push('本次颜色任务正确 '+t.correctCount+'/24');
  if(d.done) lines.push('本次顺背、倒背通过长度 '+d.forwardMax+'、'+d.backwardMax+'，0 表示未通过起始长度');
  if(c.done) lines.push('本次直觉练习正确 '+c.rationalScore+'/7');
  if(lines.length===3) return '';
  lines.push('参考框架：中文版大五研究 https://doi.org/10.1177/10731911211008245 （未验证本站题目）',
    '## 我的现实背景补充','想解决的问题：','最近的一次例子：','可以投入的时间：');
  return lines.join('\n');
}
