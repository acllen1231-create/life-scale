import test from 'node:test';
import assert from 'node:assert/strict';

import { STAGE1_ITEMS, buildGoNoGoTrials } from '../src/data/stage1.js';
import { BF40_ITEMS, RIASEC24_ITEMS, VALUE_PAIR_ITEMS, VR18_ITEMS } from '../src/data/stage2.js';
import { MIRROR28_ITEMS, decodeMirrorReply, encodeMirrorReply } from '../src/data/stage3.js';
import { THEATER_SCENES } from '../src/data/theater.js';
import { buildAiCoachPack, evaluateAll } from '../src/engine/diagnosis.js';

test('All universal test banks match expected counts and complete pairwise structure', () => {
  assert.equal(STAGE1_ITEMS.length, 12);
  assert.equal(buildGoNoGoTrials().length, 24);
  assert.equal(BF40_ITEMS.length, 40);
  assert.equal(RIASEC24_ITEMS.length, 24);
  assert.equal(VALUE_PAIR_ITEMS.length, 15);
  assert.equal(VR18_ITEMS.length, 18);
  assert.equal(THEATER_SCENES.length, 8);
  assert.equal(MIRROR28_ITEMS.length, 28);
  const pairKeys = new Set(VALUE_PAIR_ITEMS.map((it) => [...it.pair].sort().join('-')));
  assert.equal(pairKeys.size, 15);
});

test('Universal engine dynamically classifies distinct user personas without personal bias', () => {
  // 画像 A：稳态复利护航型（高自律 C、高秩序常规、高确定安稳 SEC、低风险）
  const stewardBf = {};
  for (const it of BF40_ITEMS) {
    const t = it.domain === 'C' ? 5 : it.domain === 'N' ? 2 : it.sub === 'E_STIM' ? 1 : 3;
    stewardBf[it.id] = it.keyed === 1 ? t : 6 - t;
  }
  const stewardRi = {};
  for (const it of RIASEC24_ITEMS) stewardRi[it.id] = it.type === 'C' ? 5 : it.type === 'I' ? 4 : 2;
  const stewardVr = {};
  const secOrder = ['SEC', 'REL', 'WLT', 'FLW', 'ACH', 'AUT'];
  for (const it of VR18_ITEMS) {
    if (it.kind === 'pair') {
      const [a, b] = it.pair;
      stewardVr[it.id] = secOrder.indexOf(a) < secOrder.indexOf(b) ? a : b;
    } else {
      stewardVr[it.id] = it.axis === 'LOSS_AVERSION' ? 'D' : 'A';
    }
  }
  const evSteward = evaluateAll({ bf40Answers: stewardBf, riasecAnswers: stewardRi, vrAnswers: stewardVr });
  assert.equal(evSteward.primaryArchetype.code, 'STEWARD');
  assert.ok(evSteward.poisons.some((p) => p.title.includes('高风险') || p.title.includes('混乱团队')));

  // 画像 B：深度系统架构型（高研究 I、高智性好奇 O_INT、高创造心流 FLW）
  const archBf = {};
  for (const it of BF40_ITEMS) {
    const t = it.sub === 'O_INT' ? 5 : it.sub === 'E_SOC' ? 1 : 3;
    archBf[it.id] = it.keyed === 1 ? t : 6 - t;
  }
  const archRi = {};
  for (const it of RIASEC24_ITEMS) archRi[it.id] = it.type === 'I' ? 5 : it.type === 'R' ? 3 : 2;
  const archVr = {};
  const flwOrder = ['FLW', 'AUT', 'WLT', 'SEC', 'REL', 'ACH'];
  for (const it of VR18_ITEMS) {
    if (it.kind === 'pair') {
      const [a, b] = it.pair;
      archVr[it.id] = flwOrder.indexOf(a) < flwOrder.indexOf(b) ? a : b;
    } else archVr[it.id] = 'C';
  }
  const evArch = evaluateAll({ bf40Answers: archBf, riasecAnswers: archRi, vrAnswers: archVr });
  assert.equal(evArch.primaryArchetype.code, 'ARCHITECT');
  assert.ok(evArch.poisons.some((p) => p.title.includes('应酬')));
});

test('Gamified 13-quest precision 0% -> 100%, 10 achievements, theater scoring, and LS28 round-trip', () => {
  const fresh = evaluateAll({});
  assert.equal(fresh.precision, 0);
  assert.equal(fresh.achievements.length, 10);
  assert.equal(fresh.unlockedCount, 0);

  const s1 = {};
  for (const it of STAGE1_ITEMS) s1[it.id] = 4;
  const gng = {
    trials: [
      ...Array.from({ length: 18 }, () => ({ type: 'go', responded: true, rtMs: 390 })),
      ...Array.from({ length: 6 }, () => ({ type: 'nogo', responded: false, rtMs: 0 })),
    ],
  };
  const atCh1 = evaluateAll({ stage1Answers: s1, gonogo: gng });
  assert.equal(atCh1.precision, 22);
  assert.equal(atCh1.unlockedCount, 2);

  // Theater scoring (high EQ choices)
  const thHigh = { th_1: 'A', th_2: 'B', th_3: 'C', th_4: 'A', th_5: 'B', th_6: 'C', th_7: 'B', th_8: 'C' };
  const evTh = evaluateAll({ theaterAnswers: thHigh });
  assert.equal(evTh.theater.complete, true);
  assert.equal(evTh.theater.totalScore, 24);
  assert.equal(evTh.theater.rankLabel, '人间清醒破局家');

  const mirrorAns = {};
  MIRROR28_ITEMS.forEach((it, idx) => { mirrorAns[it.id] = (idx % 5) + 1; });
  const code = encodeMirrorReply('朋友小陈', '死党', mirrorAns, '逻辑极强但别太纠结细节');
  assert.ok(code.startsWith('LS28:'));
  const decoded = decodeMirrorReply(`填好啦！\n${code}\n快导入看看`);
  assert.equal(decoded.answeredCount, 28);
  assert.equal(decoded.fromName, '朋友小陈');
  assert.equal(decoded.note, '逻辑极强但别太纠结细节');

  const md = buildAiCoachPack({ stage1Answers: s1, gonogo: gng, theaterAnswers: thHigh });
  assert.ok(md.includes('个人操作系统实测档案'));
  assert.ok(md.includes('人间清醒破局家'));
  assert.ok(md.includes('我的现实背景补充'));
});
