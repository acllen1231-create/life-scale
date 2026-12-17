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
  if (pct >= 75) return '显著偏高';
  if (pct >= 60) return '偏高';
  if (pct >= 41) return '中等均衡';
  if (pct >= 26) return '偏低';
  return '显著偏低';
}

// ===== 1. Stage 1 计分（12 题 + Go/No-Go） =====
export function scoreStage1(answers = {}, gonogo = null) {
  const buckets = { DRIVE: [], PACE: [], SOCIAL_FUEL: [], STRESS_GUARD: [] };
  let answeredCount = 0;
  for (const it of STAGE1_ITEMS) {
    const raw = answers[it.id];
    if (raw == null) continue;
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
  if (gonogo && Array.isArray(gonogo.trials) && gonogo.trials.length > 0) {
    const goT = gonogo.trials.filter((t) => t.type === 'go');
    const nogoT = gonogo.trials.filter((t) => t.type === 'nogo');
    const hits = goT.filter((t) => t.responded);
    const rts = hits.map((t) => t.rtMs).filter((x) => x > 0);
    const comm = nogoT.filter((t) => t.responded).length;
    const meanRtMs = Math.round(meanOf(rts));
    const rtSdMs = Math.round(sdOf(rts));
    const commissionPct = nogoT.length ? Math.round((comm / nogoT.length) * 100) : 0;
    const goAccPct = goT.length ? Math.round((hits.length / goT.length) * 100) : 0;
    let label = '反应与自控均衡';
    if (commissionPct <= 17 && meanRtMs <= 460 && goAccPct >= 88) label = '又快又稳 · 刹得住车';
    else if (commissionPct >= 33) label = '反应快 · 容易抢跑';
    else if (meanRtMs > 520) label = '沉稳谨慎 · 宁慢不错';

    gng = {
      done: true,
      meanRtMs,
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
    const g = axes.STRESS_GUARD.pct;

    if (d >= 60 && p >= 60) {
      prototype = {
        name: '新鲜感驱动型',
        summary: '你学新东西上手很快，靠新鲜感和快出成果维持干劲；一成不变、长期看不到回报的事会让你很快没劲。',
        friction: '最容易卡在：刚上手很兴奋，一旦进入枯燥重复期，很容易心急换方向。',
      };
    } else if (d < 50 && p < 55) {
      prototype = {
        name: '稳扎稳打积累型',
        summary: '你喜欢规则清楚、节奏稳定的事，耐得住重复打磨，越往后越能拉开和别人的差距。',
        friction: '最容易卡在：碰到频繁变动、没标准的事，容易犹豫观望、迟迟不动手。',
      };
    } else if (s >= 65) {
      prototype = {
        name: '互动反馈充电型',
        summary: '有人一起干、有真实观众和正向夸奖时，你的干劲会翻倍；很适合能直接和人打交道的事。',
        friction: '最容易卡在：一个人长期闷头单干、没人搭理时，很容易越干越没动力。',
      };
    } else {
      prototype = {
        name: '安静专注内驱型',
        summary: '你喜欢按自己的节奏安静做事，不需要外界催促也能稳步推进；选对方向后，专注力非常稳。',
        friction: g < 45
          ? '最容易卡在：几件急事同时压过来、又推不动时，心里容易悬着、消耗很大。'
          : '最容易卡在：前期容易想得太细太完美，迟迟不肯先拿出半成品试试水。',
      };
    }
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
    if (raw == null) continue;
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
    if (raw == null) continue;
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
  const topCode = ranked.slice(0, 3).map((t) => t.code).join('');
  const differentiation = ranked.length ? ranked[0].pct - ranked[ranked.length - 1].pct : 0;

  const i1 = RIASEC_HEXAGON.indexOf(ranked[0].code);
  const i2 = RIASEC_HEXAGON.indexOf(ranked[1].code);
  const hexDist = Math.min(Math.abs(i1 - i2), 6 - Math.abs(i1 - i2));
  const consistency = hexDist === 1 ? '方向很集中（最擅长的两类天赋天然互补）' : hexDist === 2 ? '略有跨界（适合找两类天赋的结合点）' : '双面跨界（你最喜欢的两个方向反差较大，单一工作很难同时满足）';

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
    if (!chosen || !wins.hasOwnProperty(chosen)) continue;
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
  if (stage3.stroop?.trials?.length) {
    const cong = stage3.stroop.trials.filter((t) => t.congruent);
    const incong = stage3.stroop.trials.filter((t) => !t.congruent);
    const cr = cong.filter((t) => t.correct);
    const ir = incong.filter((t) => t.correct);
    const congRtMs = Math.round(meanOf(cr.map((t) => t.rtMs)));
    const incongRtMs = Math.round(meanOf(ir.map((t) => t.rtMs)));
    stroop = {
      done: true,
      congRtMs,
      incongRtMs,
      interferenceMs: Math.max(0, incongRtMs - congRtMs),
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
  if (stage3.crt?.answers && Object.keys(stage3.crt.answers).length === CRT_ITEMS.length) {
    let rationalScore = 0;
    let intuitiveTraps = 0;
    for (const it of CRT_ITEMS) {
      const cleaned = String(stage3.crt.answers[it.id] || '').trim().replace(/[^\d.-]/g, '');
      if (it.correctValues.includes(cleaned)) rationalScore += 1;
      else if (it.intuitiveValues.includes(cleaned)) intuitiveTraps += 1;
    }
    crt = { done: true, rationalScore, total: CRT_ITEMS.length, intuitiveTraps };
  }

  // 360° 好友/伴侣镜像列表
  const rawMirrors = Array.isArray(stage3.mirrors) ? stage3.mirrors : [];
  const selfRefs = {};
  if (stage2Scores?.bigfive?.complete) {
    const bf = stage2Scores.bigfive;
    selfRefs.STABLE = Math.round(((100 - (bf.subs.N_PRESS ?? 50)) + (100 - bf.domains.N.pct)) / 2);
    selfRefs.SOCIAL = bf.subs.E_SOC ?? bf.domains.E.pct;
    selfRefs.NOVEL = Math.round(((bf.subs.E_STIM ?? 50) + (bf.subs.O_NEW ?? 50)) / 2);
    selfRefs.PERSIST = bf.subs.C_GRIT ?? bf.domains.C.pct;
    selfRefs.EMPATHY = bf.domains.A.pct;
    selfRefs.EXT_FUEL = Math.round(((bf.subs.E_SOC ?? 50) + (100 - (bf.subs.A_HUM ?? 50))) / 2);
  }
  if (stage2Scores?.riasec?.complete) {
    selfRefs.MAKER = stage2Scores.riasec.types.R.pct;
  }

  const mirrors = rawMirrors.map((entry) => {
    const buckets = {};
    for (const ax of MIRROR_AXES) buckets[ax.code] = [];
    for (const it of MIRROR28_ITEMS) {
      const raw = entry.answers?.[it.id];
      if (raw != null) buckets[it.axis].push(it.keyed === 1 ? Number(raw) : 6 - Number(raw));
    }
    const rows = MIRROR_AXES.map((ax) => {
      const vals = buckets[ax.code];
      const otherPct = vals.length ? pctLikert(meanOf(vals)) : 0;
      const selfPct = selfRefs[ax.code] != null ? selfRefs[ax.code] : null;
      const delta = selfPct != null ? otherPct - selfPct : null;
      let status = '已采样';
      if (delta != null) {
        if (Math.abs(delta) <= 15) status = '高度共识';
        else if (delta > 15) status = `你低估了自己 (+${delta})`;
        else status = `视角反差 (${delta})`;
      }
      return { code: ax.code, name: ax.name, selfPct, otherPct, delta, status };
    });
    return { ...entry, rows };
  });

  const labDoneCount = [stroop.done, digitSpan.done, crt.done, mirrors.length > 0].filter(Boolean).length;
  return { stroop, digitSpan, crt, mirrors, labDoneCount };
}

// ===== 4. 通用全人群 6 大操作系统原型 + 动态交叉诊断引擎 =====
const ARCHETYPE_CATALOG = [
  {
    code: 'EXPLORER',
    name: '爱折腾的实干派',
    shortName: '实干探索',
    tagline: '上手新东西快、爱动手出实物，最适合从零破局和短周期快验证',
    scoreFn: (r, bf, vr) => (r.R || 50) * 0.4 + (bf.subs.E_STIM || 50) * 0.35 + (vr.AUT || 50) * 0.25,
    fitCriteria: '一两周就能做出看得见的成品；经常能接触新东西、不用天天机械重复；最好能直接面对真实用户拿反馈。',
  },
  {
    code: 'ARCHITECT',
    name: '爱钻研的思考派',
    shortName: '深度钻研',
    tagline: '脑子清、爱刨根问底，最擅长啃下有门槛的复杂难题',
    scoreFn: (r, bf, vr) => (r.I || 50) * 0.45 + (bf.subs.O_INT || 50) * 0.35 + (vr.FLW || 50) * 0.2,
    fitCriteria: '有安静独立思考的时间；靠专业深度和解决难题赚钱，不用天天应付无效社交；越往后越吃香的硬技能领域。',
  },
  {
    code: 'STEWARD',
    name: '稳扎稳打的守护派',
    shortName: '稳健积累',
    tagline: '有条理、重靠谱、懂避险，最擅长把一件事做成长期复利',
    scoreFn: (r, bf, vr) => (r.C || 50) * 0.35 + (bf.domains.C.pct || 50) * 0.4 + (vr.SEC || 50) * 0.25,
    fitCriteria: '规则清楚、风险可控、能一步步优化；适合靠稳健运营、精细管理或长期口碑慢慢滚雪球的事。',
  },
  {
    code: 'CONNECTOR',
    name: '懂人心的连接派',
    shortName: '人际连接',
    tagline: '好相处、懂察言观色，最擅长通过信任关系帮人或带人',
    scoreFn: (r, bf, vr) => (r.S || 50) * 0.45 + (bf.subs.E_SOC || 50) * 0.3 + (bf.domains.A.pct || 50) * 0.25,
    fitCriteria: '高频和活人打交道（咨询、教学、带社群、资源撮合或高信任服务）；能直接看到自己帮到了别人。',
  },
  {
    code: 'CREATOR',
    name: '有审美的创作派',
    shortName: '创意表达',
    tagline: '想法活、讲究美感，最擅长用内容、视觉或好点子做出辨识度',
    scoreFn: (r, bf, vr) => (r.A || 50) * 0.45 + (bf.subs.O_NEW || 50) * 0.3 + (vr.FLW || 50) * 0.25,
    fitCriteria: '自由度高、不按死板模板考核；适合做个人内容、视觉设计、自媒体或有独特风格的创意产品。',
  },
  {
    code: 'BUILDER',
    name: '敢拍板的操盘派',
    shortName: '商业操盘',
    tagline: '目标感强、嗅觉灵敏，最擅长整合资源、谈合作和拿结果变现',
    scoreFn: (r, bf, vr) => (r.E || 50) * 0.45 + (vr.WLT || 50) * 0.3 + (vr.ACH || 50) * 0.25,
    fitCriteria: '回报直接和结果挂钩、有放大空间；手里有拍板权，适合做商业变现、项目牵头或谈业务成交。',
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
    { id: 'brake_pro', name: s1.gonogo.done && s1.gonogo.commissionPct <= 17 ? '精准刹车手' : '反应实测官', desc: '通关反应挑战', unlocked: s1.gonogo.done, code: '02' },
    { id: 'bf_radar', name: '性格全图', desc: '集齐 5 性格关', unlocked: bf.complete, code: '03' },
    { id: 'compass', name: '方向罗盘', desc: '通关天赋方向', unlocked: ri.complete, code: '04' },
    { id: 'anchor', name: '底线清醒', desc: '通关底线博弈', unlocked: vr.complete, code: '05' },
    { id: 'eq_master', name: th.complete && th.pct >= 80 ? '剧场破局家' : '处事观察者', desc: '通关微剧场', unlocked: th.complete, code: '06' },
    { id: 'focus_zen', name: '抗干扰大师', desc: '通关专注挑战', unlocked: s3.stroop.done, code: '07' },
    { id: 'memory_ram', name: '大脑内存王', desc: '通关记忆挑战', unlocked: s3.digitSpan.done, code: '08' },
    { id: 'anti_trap', name: '反直觉猎手', desc: '通关直觉陷阱', unlocked: s3.crt.done, code: '09' },
    { id: 'mirror_sync', name: '双向印证', desc: '邀 1 位好友测', unlocked: s3.mirrors.length > 0, code: '10' },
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
  if (precision >= 90) { level = 5; levelTitle = '满配掌舵人'; }
  else if (precision >= 65) { level = 4; levelTitle = '清醒决策家'; }
  else if (precision >= 40) { level = 3; levelTitle = '认知拆解师'; }
  else if (precision >= 12) { level = 2; levelTitle = '自我探索者'; }

  // 计算 6 大通用主/副原型
  const rMap = Object.fromEntries(Object.values(ri.types).map((t) => [t.code, t.pct]));
  const vrMap = Object.fromEntries(vr.anchors.map((a) => [a.code, a.pct]));

  const rankedArchetypes = ARCHETYPE_CATALOG.map((arch) => ({
    ...arch,
    fitScore: Math.round(arch.scoreFn(rMap, bf, vrMap)),
  })).sort((a, b) => b.fitScore - a.fitScore);

  const primaryArchetype = rankedArchetypes[0];
  const secondaryArchetype = rankedArchetypes[1];

  // 动态交叉规则：根据真实数据生成「必躲冲突（毒药）」与「专属防卡顿外挂」（100% 随不同人变化！）
  const poisons = [];
  const guards = [];

  const stim = bf.complete ? (bf.subs.E_STIM ?? 50) : s1.axes.DRIVE.pct;
  const grit = bf.complete ? (bf.subs.C_GRIT ?? 50) : (100 - s1.axes.PACE.pct);
  const press = bf.complete ? (bf.subs.N_PRESS ?? 50) : (100 - s1.axes.STRESS_GUARD.pct);
  const plan = bf.complete ? (bf.subs.C_PLAN ?? 50) : 50;
  const soc = bf.complete ? (bf.subs.E_SOC ?? 50) : s1.axes.SOCIAL_FUEL.pct;

  if (stim >= 60 && grit <= 45) {
    poisons.push({
      title: '长时间闷头死磕、看不到反馈的事',
      reason: `你对新鲜感需求高(${stim}分)，但忍耐枯燥的能力偏弱(${grit}分)。如果一件事干满一个月都没动静、没人理，你很容易中途弃坑。`,
    });
    guards.push({
      title: '别定“年度大计划”，改成“两周交一次作业”',
      action: '别关起门筹备几个月才见人；每 14 天逼自己拿出一个哪怕只有 60 分的成品发出去，靠外界真实反馈续上干劲。',
    });
  }

  if (press >= 60) {
    poisons.push({
      title: '押重本、压货、或者 24 小时随时被催命的活',
      reason: `你的压力敏感度偏高(${press}分)，一旦碰到借钱压货、失控推不动或半夜急电不断的局面，很容易睡不好、情绪崩溃。`,
    });
    guards.push({
      title: '所有新尝试都守住「轻投入、随时能停」底线',
      action: '试错成本控制在亏得起的闲钱内，优先选不用压货、不用 24 小时待命、能按自己节奏交付的事。',
    });
  }

  if (soc <= 40) {
    poisons.push({
      title: '天天应酬陪笑、拼命推销的纯社交活',
      reason: `你偏安静内敛(${soc}分)，频繁和陌生人寒暄非常耗电，硬干这类工作反而埋没了你的专注优势。`,
    });
    guards.push({
      title: '用「好作品」替你交朋友，别硬挤圈子',
      action: '先拿出拿得出手的干货、工具或文章吸引同频的人主动来找你，把有限精力留给真正谈得来的人。',
    });
  } else if (soc >= 65) {
    guards.push({
      title: '找「搭子」或公开打卡，别靠一个人硬撑',
      action: `你很容易从互动里获得干劲(${soc}分)。做事时找个一起推进的伙伴，或者发到朋友圈/群里接受围观，执行力会直接翻倍。`,
    });
  }

  if (vr.complete && vr.econ.riskPct <= 40 && vr.econ.lossAversionPct >= 65) {
    poisons.push({
      title: '大起大落的高风险投机',
      reason: `你偏看重稳妥(${vr.econ.riskPct}分)且对亏钱很敏感(${vr.econ.lossAversionPct}分)，高杠杆搏一把的玩法会让你坐立难安、动作变形。`,
    });
  }

  if (plan >= 68 && grit >= 60 && stim <= 45) {
    poisons.push({
      title: '朝令夕改、毫无规矩的混乱团队',
      reason: `你做事讲条理(${plan}分)又重稳定，频繁推倒重来、拍脑袋瞎指挥的环境会让你特别难受。`,
    });
    guards.push({
      title: '小心「准备工作做太久，迟迟不开始」',
      action: '爱规划的人容易把方案改来改去拖延动手，给自己定个 7 天截止日，先跑通最小版本再慢慢完善。',
    });
  }

  if (ri.complete && ri.differentiation <= 25) {
    guards.push({
      title: '同一时间只干「1 件正事 + 1 个小爱好」',
      action: `你什么都觉得有点意思（兴趣分散度较高），很容易同时开三四个坑结果都半途而废，必须强行限制数量。`,
    });
  }

  if (poisons.length === 0) {
    poisons.push({
      title: '什么都能凑合干，反而没主线',
      reason: '你的各项能力比较均衡，没有明显短板，最大的风险反而是“被各种杂事摊薄精力”，几年下来没攒下核心优势。',
    });
  }
  if (guards.length === 0) {
    guards.push({
      title: '每个月做一次简单复盘',
      action: '咬定一个最值得投入的主方向，每月只看实打实的成果（做出的作品、帮到的人或赚到的钱），不瞎忙活。',
    });
  }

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
    secondaryArchetype,
    rankedArchetypes,
    poisons,
    guards,
  };
}

// ===== 5. 通用《私人 AI 深度教练数据包》生成器 =====
export function buildAiCoachPack(state = {}) {
  const ev = evaluateAll(state);
  const lines = [];
  lines.push('# 个人操作系统实测档案 · 私人 AI 深度教练数据包（人生刻度 LIFE SCALE）');
  lines.push('');
  lines.push('> 【给 AI 的角色指令】请扮演一位兼具心理测量学背景与务实商业/职业规划经验的资深顾问。禁止空洞夸奖或星座式套话，严格基于下方实测数据（而非猜测）做交叉推理；区分确定事实与待验证假设，优先指出潜在冲突与盲区，最后结合我在末尾补充的现实背景，给出 3 个极具体、低门槛、一周内可验证的落地切入方案。');
  lines.push('');
  lines.push(`- **档案标定精度**：${ev.precision}%（第 ${ev.stage} 阶）`);
  if (ev.stage1.quizDone) {
    lines.push(`- **第 1 阶初步原型**：${ev.stage1.prototype.name}`);
    lines.push(`  - 能量引擎(DRIVE)：${ev.stage1.axes.DRIVE.pct}（${ev.stage1.axes.DRIVE.tendency}）｜推进节奏(PACE)：${ev.stage1.axes.PACE.pct}（${ev.stage1.axes.PACE.tendency}）｜燃料来源(SOCIAL)：${ev.stage1.axes.SOCIAL_FUEL.pct}（${ev.stage1.axes.SOCIAL_FUEL.tendency}）｜压力耐受(GUARD)：${ev.stage1.axes.STRESS_GUARD.pct}（${ev.stage1.axes.STRESS_GUARD.tendency}）`);
  }
  if (ev.stage1.gonogo.done) {
    lines.push(`- **神经反应与刹车（Go/No-Go）**：均时 ${ev.stage1.gonogo.meanRtMs}ms（SD ${ev.stage1.gonogo.rtSdMs}ms）｜误按率 ${ev.stage1.gonogo.commissionPct}%（${ev.stage1.gonogo.label}）`);
  }
  if (ev.bigfive.complete) {
    const bf = ev.bigfive;
    lines.push('');
    lines.push('## 一、核心人格 40 题剖面');
    for (const d of Object.values(bf.domains)) {
      lines.push(`- **${d.name} (${d.code})**：${d.pct} 分（${d.band}）`);
    }
    lines.push(`- 关键子信号：寻求刺激=${bf.subs.E_STIM}｜社交亲和=${bf.subs.E_SOC}｜尝新开放=${bf.subs.O_NEW}｜智性好奇=${bf.subs.O_INT}｜自律坚持=${bf.subs.C_GRIT}｜条理审慎=${bf.subs.C_PLAN}｜高压过载=${bf.subs.N_PRESS}`);
  }
  if (ev.riasec.complete) {
    lines.push('');
    lines.push(`## 二、职业天赋六维（霍兰德核心代码：${ev.riasec.topCode}）`);
    lines.push(`- 分化度：${ev.riasec.differentiation}｜一致性：${ev.riasec.consistency}`);
    lines.push('- 六维排序：' + ev.riasec.ranked.map((t) => `${t.name} ${t.pct}`).join(' / '));
  }
  if (ev.valuesRisk.complete) {
    lines.push('');
    lines.push('## 三、核心价值锚排序与风险耐心博弈');
    lines.push('- 价值胜场排序：' + ev.valuesRisk.anchors.map((a, i) => `#${i + 1} ${a.name}(${a.wins}/5)`).join(' > ') + `（矛盾环：${ev.valuesRisk.circularTriads}）`);
    lines.push(`- 风险承受：${ev.valuesRisk.econ.riskPct}｜损失厌恶：${ev.valuesRisk.econ.lossAversionPct}｜延迟满足耐心：${ev.valuesRisk.econ.patiencePct}`);
  }
  if (ev.theater.complete) {
    lines.push('');
    lines.push(`## 三点五、现实情境微剧场（处事段位：${ev.theater.rankLabel}，${ev.theater.totalScore}/${ev.theater.maxScore} 分）`);
    lines.push('- 四维表现：' + Object.values(ev.theater.axes).map((a) => `${a.name} ${a.pct}%`).join(' / '));
  }
  if (ev.stage3.labDoneCount > 0) {
    lines.push('');
    lines.push('## 四、第 3 阶客观认知硬件与 360° 镜像');
    if (ev.stage3.stroop.done) lines.push(`- Stroop 抗干扰：冲突损耗 +${ev.stage3.stroop.interferenceMs}ms｜冲突准确率 ${ev.stage3.stroop.incongAccPct}%`);
    if (ev.stage3.digitSpan.done) lines.push(`- 数字工作记忆：顺背 ${ev.stage3.digitSpan.forwardMax} 位｜倒背 ${ev.stage3.digitSpan.backwardMax} 位`);
    if (ev.stage3.crt.done) lines.push(`- CRT-7 认知反思：答对 ${ev.stage3.crt.rationalScore}/${ev.stage3.crt.total}｜直觉陷阱 ${ev.stage3.crt.intuitiveTraps} 次`);
    for (const m of ev.stage3.mirrors) {
      lines.push(`- 360° 他评（${m.fromName} / ${m.relTag}）：` + m.rows.map((r) => `${r.name}${r.otherPct}`).join('、') + (m.note ? `｜寄语：“${m.note}”` : ''));
    }
  }
  if (ev.precision >= 50) {
    lines.push('');
    lines.push(`## 五、系统匹配主/副原型`);
    lines.push(`- **主原型**：${ev.primaryArchetype.name}（匹配度 ${ev.primaryArchetype.fitScore}）— ${ev.primaryArchetype.tagline}`);
    lines.push(`- **副原型**：${ev.secondaryArchetype.name}（匹配度 ${ev.secondaryArchetype.fitScore}）`);
  }
  lines.push('');
  lines.push('---');
  lines.push('## 我的现实背景补充（粘贴前请按实填写 3 行，让 AI 建议彻底落地）');
  lines.push('1. 我目前的城市、年龄、主业状态与可用业余时间：【请填写】');
  lines.push('2. 我过去做得最有成就感的一件事 & 最常卡壳放弃的原因：【请填写】');
  lines.push('3. 我未来 6～12 个月最想解决的 1 个具体问题（换赛道 / 副业增收 / 提效 / 摆脱迷茫）：【请填写】');
  return lines.join('\n');
}
