// Stage 1：3 分钟破冰快筛（全人群通用 12 题 + 24 试次 Go/No-Go 毫秒刹车实测）
// 覆盖 4 条通用底层运转轴（每轴 3 题，严格正反向），不预设任何特定人群痛点

export const STAGE1_AXES = {
  DRIVE: {
    code: 'DRIVE',
    name: '什么让你来劲',
    highLabel: '偏爱新鲜变化',
    lowLabel: '偏爱安稳规律',
    desc: '看你是靠新鲜感和变化来劲，还是在稳定、有规律的节奏里最舒服。',
  },
  PACE: {
    code: 'PACE',
    name: '适合的做事节奏',
    highLabel: '快出成果型',
    lowLabel: '长线深磨型',
    desc: '看你是适合一两周就见到小成果，还是耐得住几个月慢慢打磨。',
  },
  SOCIAL_FUEL: {
    code: 'SOCIAL_FUEL',
    name: '干劲从哪儿来',
    highLabel: '靠互动反馈充电',
    lowLabel: '靠独自专注充电',
    desc: '看你是有搭子、有观众夸奖时更有冲劲，还是一个人安静干效率最高。',
  },
  STRESS_GUARD: {
    code: 'STRESS_GUARD',
    name: '抗压余量',
    highLabel: '遇事稳得住',
    lowLabel: '容易操心过载',
    desc: '看几件急事同时压过来、或者事情推不动时，你的情绪承压能力如何。',
  },
};

// 12 题交替排布（4 轴 × 3 题）
const RAW_S1 = [
  ['DRIVE', 1, '比起按部就班的安稳日常，接触新工具、新路线或新变化更容易让我来精神。'],
  ['PACE', 1, '做一件事时，如果前两周看不到明显进展或小成果，我的投入热情会迅速降温。'],
  ['SOCIAL_FUEL', 1, '比起一个人闷头干，有人一起讨论、追问进度或给我即时反馈时，我推进得快得多。'],
  ['STRESS_GUARD', 1, '几件突发急事同时压过来时，我通常能稳住心神、有条不紊地逐件拆解。'],

  ['DRIVE', -1, '如果生活和工作节奏长期保持规律、少有意外变动，我会觉得踏实又舒服。'],
  ['PACE', -1, '我其实挺享受把同一项枯燥基础功日复一日磨到炉火纯青的过程，并不觉得难熬。'],
  ['SOCIAL_FUEL', -1, '就算完全没人围观、没人夸奖也没人催，我自己一个人也能把长期计划干得津津有味。'],
  ['STRESS_GUARD', -1, '一旦遇到责任沉重、或者因为外部原因卡壳推不动的事，我心里会一直悬着、消耗很大。'],

  ['DRIVE', 1, '重复做完全相同流程的工作超过一个月，我就会明显感到无聊、想折腾点新花样。'],
  ['PACE', 1, '我上手新东西通常很快，但最怕进入漫长、机械、缺少变化的后期维护阶段。'],
  ['SOCIAL_FUEL', 1, '在人群或真实受众面前展示成果、分享见解并获得认可，对我来说是很强的正激励。'],
  ['STRESS_GUARD', -1, '长时间处于高不确定性或随时可能被追责的状态下，我的睡眠和情绪会明显受影响。'],
];

export const STAGE1_ITEMS = RAW_S1.map(([axis, keyed, text], idx) => ({
  id: `s1_${idx + 1}`,
  index: idx + 1,
  axis,
  keyed,
  text,
}));

// Go / No-Go 移动端黄金 24 试次（18 Go + 6 No-Go，约 45 秒完成，丝滑不拖沓）
export function buildGoNoGoTrials(seed = 20261215) {

  const trials = [];
  let s = seed >>> 0;
  // 每组四次中一次刹车，同一组内位置随种子改变。
  const nogoIndices = new Set();
  for (let i=0; i<6; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    nogoIndices.add(i*4 + (s >>> 30));
  }
  for (let i = 0; i < 24; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const isiMs = 580 + (s % 420);
    trials.push({
      index: i,
      type: nogoIndices.has(i) ? 'nogo' : 'go',
      isiMs,
      windowMs: 1100,
    });
  }
  return trials;
}
