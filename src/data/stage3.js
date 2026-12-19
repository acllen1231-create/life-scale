// Stage 3：深度校准实验室（Stroop + 顺倒序数字广度 + CRT-7 + 通用 360° 好友/伴侣盲测 28 题）

export const STROOP_COLORS = [
  { id: 'red', label: '红', key: '1', hex: '#DC2626' },
  { id: 'blue', label: '蓝', key: '2', hex: '#2563EB' },
  { id: 'green', label: '绿', key: '3', hex: '#16A34A' },
  { id: 'amber', label: '黄', key: '4', hex: '#D97706' },
];

export function buildStroopTrials(seed = 20261216) {
  const pool = [];
  for (let i = 0; i < 4; i++) {
    for (let rep = 0; rep < 3; rep++) {
      pool.push({
        wordId: STROOP_COLORS[i].id,
        wordLabel: STROOP_COLORS[i].label,
        inkId: STROOP_COLORS[i].id,
        inkHex: STROOP_COLORS[i].hex,
        congruent: true,
      });
    }
  }
  let offset = 1;
  for (let rep = 0; rep < 3; rep++) {
    for (let i = 0; i < 4; i++) {
      const inkIdx = (i + offset) % 4;
      pool.push({
        wordId: STROOP_COLORS[i].id,
        wordLabel: STROOP_COLORS[i].label,
        inkId: STROOP_COLORS[inkIdx].id,
        inkHex: STROOP_COLORS[inkIdx].hex,
        congruent: false,
      });
    }
    offset = (offset % 3) + 1;
  }
  let s = seed >>> 0;
  for (let i = pool.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.map((t, index) => ({ ...t, index }));
}

export function generateDigitSequence(length, seed) {
  let s = (seed * 2654435761) >>> 0;
  const digits = [];
  while (digits.length < length) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const d = (s % 9) + 1;
    if (digits.length > 0 && digits[digits.length - 1] === d) continue;
    if (
      digits.length >= 2 &&
      Math.abs(digits[digits.length - 1] - digits[digits.length - 2]) === 1 &&
      d - digits[digits.length - 1] === digits[digits.length - 1] - digits[digits.length - 2]
    ) {
      continue;
    }
    digits.push(d);
  }
  return digits.join('');
}

export const CRT_ITEMS = [
  { id: 'crt_1', index: 1, prompt: '一副球拍加一筒球共 330 元，球拍比球贵 300 元。一筒球多少钱？', unit: '元', correctValues: ['15'], intuitiveValues: ['30'], explanation: '设球为 x，2x+300=330，解得 15 元。' },
  { id: 'crt_2', index: 2, prompt: '6 台机器同时工作，生产 6 个零件需 6 分钟。100 台同样机器生产 100 个零件需几分钟？', unit: '分钟', correctValues: ['6'], intuitiveValues: ['100'], explanation: '每台机器产 1 件需 6 分钟，并行仍为 6 分钟。' },
  { id: 'crt_3', index: 3, prompt: '池塘浮萍每天面积翻倍，铺满全塘需 36 天，铺满一半需几天？', unit: '天', correctValues: ['35'], intuitiveValues: ['18'], explanation: '第 35 天是一半，次日翻倍铺满。' },
  { id: 'crt_4', index: 4, prompt: '长跑比赛中你刚超过了排第 2 名的选手，你现在是第几名？', unit: '名', correctValues: ['2'], intuitiveValues: ['1'], explanation: '超过第 2 名即取代其名次，为第 2 名。' },
  { id: 'crt_5', index: 5, prompt: '花 600 元买进相机 700 元卖出，又花 800 元买回 900 元卖出，净赚多少元？', unit: '元', correctValues: ['200'], intuitiveValues: ['100', '300'], explanation: '两笔独立交易各赚 100 元，共净赚 200 元。' },
  { id: 'crt_6', index: 6, prompt: '甲独自喝完一桶水需 6 天，乙独自需 12 天，两人一起喝需几天？', unit: '天', correctValues: ['4'], intuitiveValues: ['9', '3'], explanation: '1/6 + 1/12 = 1/4，合喝需 4 天。' },
  { id: 'crt_7', index: 7, prompt: '一列队伍中，小张正数第 15 位、倒数也是第 15 位，这队共有几人？', unit: '人', correctValues: ['29'], intuitiveValues: ['30'], explanation: '15 + 15 - 1 = 29 人。' },
];

// 通用 360° 伴侣/好友/同事盲测校准（7 轴 × 4 题 = 28 题，支持跨设备短码回传 LS28:）
export const MIRROR_AXES = [
  { code: 'STABLE', name: '遇事冷静度', desc: '面对急事和压力时稳不稳得住' },
  { code: 'SOCIAL', name: '社交亲和力', desc: '在人群里放不放得开、好不好相处' },
  { code: 'NOVEL', name: '爱折腾尝新', desc: '碰到新鲜事物的热情和行动力' },
  { code: 'PERSIST', name: '坚持与收尾', desc: '事情变枯燥后能不能稳稳干完' },
  { code: 'MAKER', name: '动手实操力', desc: '解决具体难题、摆弄工具的上手速度' },
  { code: 'EMPATHY', name: '共情与分寸', desc: '懂不懂别人情绪、处事稳不稳妥' },
  { code: 'EXT_FUEL', name: '自主与怕管', desc: '有多看重自己说了算和别人认可' },
];

const RAW_MIRROR28 = [
  ['STABLE', 1, '平时遇到棘手事或突发状况时，TA 整体上比一般人更冷静稳重。'],
  ['SOCIAL', 1, 'TA 在社交场合很放得开，不太怯场，很快就能和陌生人聊熟。'],
  ['NOVEL', 1, '只要看到新玩意、新工具或新鲜玩法，TA 眼睛立刻会亮、行动很快。'],
  ['PERSIST', 1, '只要是 TA 决定要干的事，哪怕后面枯燥进展慢，也能稳稳坚持到底。'],
  ['MAKER', 1, '遇到数码设备、软件配置、工具或现实动手类难题，TA 摸索搞定特别快。'],
  ['EMPATHY', 1, 'TA 平时很能察觉身边人的情绪变化，对方心情不好时能稳稳接住。'],
  ['EXT_FUEL', 1, '只要身边人特别期待、追着问进度或夸 TA 厉害，TA 立刻战斗力翻倍。'],

  ['STABLE', -1, '几件急事同时压过来时，TA 很容易表现出明显慌乱或睡不踏实。'],
  ['SOCIAL', 1, 'TA 身上有种让人亲切好相处的劲儿，身边人大多信任并爱找 TA 聊。'],
  ['NOVEL', 1, '平淡重复、没有变化的日子过久了，TA 会肉眼可见地提不起精神。'],
  ['PERSIST', -1, 'TA 经常对新东西前几天热情爆棚，过了新鲜期或遇卡壳就容易换方向。'],
  ['MAKER', 1, '比起空谈抽象大道理，TA 更擅长亲手把东西跑通、做出看得见的成品。'],
  ['EMPATHY', 1, '在外面与人打交道或处理分歧时，TA 很懂分寸、能顾全大局。'],
  ['EXT_FUEL', 1, 'TA 骨子里非常看重“自己说了算”的自由感，不喜欢被人按死规矩管着。'],

  ['STABLE', 1, '哪怕最近遇到不顺心的事，TA 也能较快自己消化调平，很少持续崩盘。'],
  ['SOCIAL', 1, 'TA 其实挺享受在圈子里展示自己的本事或分享新发现，不排斥当焦点。'],
  ['NOVEL', -1, 'TA 更喜欢按熟悉稳妥的老习惯过日子，对折腾新花样通常兴趣不大。'],
  ['PERSIST', -1, '遇到进展卡壳或迟迟看不到回报时，TA 会明显心急烦躁、想绕道。'],
  ['MAKER', -1, '对于动手折腾硬件、配置工具或研究装备参数这类实操活，TA 不太拿手。'],
  ['EMPATHY', -1, '有时 TA 比较粗线条，不太能读懂身边人的言外之意或细腻情绪。'],
  ['EXT_FUEL', -1, '就算完全没人关注、没人夸、没人催，TA 一个人也能长期干得津津有味。'],

  ['STABLE', -1, '一旦背上沉重责任或遇到失控推不动的事，TA 心里会一直悬着、消耗极大。'],
  ['SOCIAL', -1, 'TA 在不太熟的人面前往往比较拘谨放不开，很在意别人怎么评价自己。'],
  ['NOVEL', 1, 'TA 脑子里的点子经常跳得很快，常常同时对好几个新鲜方向跃跃欲试。'],
  ['PERSIST', 1, 'TA 做事情很有条理和收尾意识，很少把开头的计划丢在一边吃灰。'],
  ['MAKER', 1, '只要是 TA 感兴趣的具体技能或实用工具，从零上手的效率极高。'],
  ['EMPATHY', 1, '在日常相处与家庭沟通中，TA 情绪总体温和有耐心，很少无故失控。'],
  ['EXT_FUEL', 1, '对 TA 来说，“被人需要、有实打实的外部反馈”比独自埋头苦干重要得多。'],
];

export const MIRROR28_ITEMS = RAW_MIRROR28.map(([axis, keyed, text], idx) => ({
  id: `m_${idx + 1}`,
  index: idx + 1,
  axis,
  keyed,
  text,
}));

function bytesToBase64(bytes) {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64) {
  if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeMirrorReply(fromName, relTag, answers = {}, note = '') {
  const arr = MIRROR28_ITEMS.map((it) => {
    const v = answers[it.id];
    if (v === null || (Number.isInteger(v) && v>=1 && v<=5)) return v;
    throw new Error('请为每一题选一个回答，也可以选“没观察过”。');
  });
  const payload = JSON.stringify({
    v: 2,
    f: String(fromName || '好友').slice(0, 12),
    r: String(relTag || '好友').slice(0, 8),
    a: arr,
    n: String(note || '').trim().slice(0, 120),
  });
  return `LS28:${bytesToBase64(new TextEncoder().encode(payload))}`;
}

export function decodeMirrorReply(rawText = '') {
  const match = String(rawText || '').match(/LS28:([A-Za-z0-9+/=\s]+)/);
  if (!match) throw new Error('未识别到有效的 LS28 回传码');
  const cleanB64 = match[1].replace(/\s+/g, '');
  const data = JSON.parse(new TextDecoder().decode(base64ToBytes(cleanB64)));
  if (![1,2].includes(data.v) || !Array.isArray(data.a) || data.a.length !== MIRROR28_ITEMS.length) {
    throw new Error('回传码题数不匹配');
  }
  const answers = {};
  for (let i = 0; i < MIRROR28_ITEMS.length; i++) {
    const v = data.a[i];
    if (data.v===2 && v===null) {
      answers[MIRROR28_ITEMS[i].id]=null;
      continue;
    }
    if (!Number.isInteger(v) || v<1 || v>5) throw Error('需要 28 个完整答案');
    if (v >= 1 && v <= 5) answers[MIRROR28_ITEMS[i].id] = v;
  }
  return {
    fromName: String(data.f || '好友').slice(0, 12),
    relTag: String(data.r || '好友').slice(0, 8),
    note: String(data.n || '').trim().slice(0, 120),
    answers,
    mirrorVersion: data.v,
    answeredCount: data.a.filter(v=>v!==null).length,
  };
}
