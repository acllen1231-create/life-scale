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
  assert.ok(!md.includes('人间清醒破局家'));
  assert.ok(md.includes('情境选择（自述，不代表情商）'));
  assert.ok(md.includes(THEATER_SCENES[0].options.find(o=>o.key==='A').text));
  assert.ok(md.includes('我的现实背景补充'));
});

import { STORIES, storyRound, validStory } from '../src/data/stories.js';
import { VALUE_CODES, pairOptions } from '../src/data/stage2.js';
import { buildStroopTrials, CRT_ITEMS } from '../src/data/stage3.js';
import { createEmptyState, restoreState } from '../src/engine/storage.js';

const fill = (items,value) => Object.fromEntries(items.map(q=>[q.id,value]));

test('All 81 story paths and rehearsal replies are defined, restorable and score-neutral',()=>{
  assert.equal(STORIES.length,3);
  for(const [id,s] of STORIES.entries()){
    assert.deepEqual(storyRound(id,[]),[s.title,s.setup,s.choices]);
    for(const [i,text] of s.responses.entries()){
      assert.ok(text && s.follow[i] && s.close[i].length===2 && s.close[i].every(Boolean));
    }
    for(let a=0;a<3;a++)for(let b=0;b<3;b++)for(let c=0;c<3;c++){
      assert.ok(storyRound(id,[a])[2][b]);
      assert.equal(storyRound(id,[a,b])[2][c],s.choices[c]);
      const state=createEmptyState();
      state.stories[id]={picks:[a,b,c],line:'练习文本',check:0};
      assert.deepEqual(restoreState(state),state);
      assert.deepEqual(evaluateAll(state),evaluateAll({}));
    }
  }
  assert.equal(validStory(-1,[0]),false);
  assert.equal(validStory(1,[2,'3']),false);
});

test('Old unversioned progress survives. Broken or unknown records fail before replacement',()=>{
  const legacy={stage1Answers:{s1_1:4},stage3:{mirrors:[]}};
  const restored=restoreState(legacy);
  assert.equal(restored.stage1Answers.s1_1,4);
  assert.deepEqual(restored.stories,{});
  restored.draft={index:1,picks:[1,0]};
  assert.deepEqual(restoreState(restored),restored);
  for(const bad of [{version:99},{stage1Answers:{s1_1:0}},{stage1Answers:{s1_1:4.5}},
    {vrAnswers:{vr_1:'A'}},{theaterAnswers:{th_1:'<img>'}},{draft:{index:3,picks:[]}},
    {stories:{0:{picks:[0]}}},{gonogo:{trials:[]}},{stage3:{mirrors:[{answers:{}}]}}]){
    assert.throws(()=>restoreState({...legacy,...bad}));
  }
});

test('Missing and invalid ratings do not count. A real zero survives reverse scoring and weighted rules',()=>{
  const incomplete=fill(STAGE1_ITEMS,4);
  incomplete.s1_5=0;
  assert.equal(evaluateAll({stage1Answers:incomplete}).stage1.quizDone,false);
  assert.equal(evaluateAll({}).primaryArchetype,null);
  const bf40Answers=Object.fromEntries(BF40_ITEMS.map(q=>[q.id,q.keyed===1?1:5]));
  const ev=evaluateAll({bf40Answers,riasecAnswers:fill(RIASEC24_ITEMS,1)});
  assert.equal(ev.bigfive.completedDomainsCount,5);
  assert.equal(ev.bigfive.domains.E.pct,0);
  assert.equal(ev.rankedArchetypes.find(a=>a.code==='CONNECTOR').fitScore,0);
  assert.equal(ev.primaryArchetype,null);
  assert.equal(ev.completedQuests,6);
});

test('No arbitrary top three for ties or low interest, and every value gets 2 or 3 first positions',()=>{
  for(const n of [1,3,5]){
    assert.equal(evaluateAll({riasecAnswers:fill(RIASEC24_ITEMS,n)}).riasec.topCode,'');
  }
  const ri=Object.fromEntries(RIASEC24_ITEMS.map(q=>[q.id,['A','I'].includes(q.type)?5:3]));
  assert.equal(evaluateAll({riasecAnswers:ri}).riasec.topCode,'IA');
  for(const code of VALUE_CODES){
    assert.ok([2,3].includes(VALUE_PAIR_ITEMS.filter(q=>pairOptions(q)[0].code===code).length));
  }
  for(const q of VALUE_PAIR_ITEMS)assert.deepEqual(pairOptions(q).map(o=>o.code).sort(),[...q.pair].sort());
});

test('Reaction tasks distinguish a missed trial, no valid responses, and a faster conflict group',()=>{
  const trials=buildGoNoGoTrials(1).map(t=>({...t,responded:false,rtMs:0}));
  assert.equal(trials.filter(t=>t.type==='nogo').length,6);
  assert.notDeepEqual(trials.map(t=>t.type),buildGoNoGoTrials(8053).map(t=>t.type));
  const score=()=>evaluateAll({gonogo:{trials}}).stage1.gonogo;
  assert.equal(score().valid,false);
  assert.equal(score().medianRtMs,null);
  trials.filter(t=>t.type==='go').slice(0,4).forEach((t,i)=>Object.assign(t,{responded:true,rtMs:[380,210,250,920][i]}));
  assert.equal(score().medianRtMs,315);
  trials.pop();
  assert.equal(score().done,false);
  const stroop={trials:buildStroopTrials().map(t=>({...t,correct:true,rtMs:t.congruent?700:650}))};
  const timed=()=>evaluateAll({stage3:{stroop}}).stage3.stroop;
  assert.equal(timed().interferenceMs,-50);
  stroop.trials.forEach(t=>{t.correct=t.congruent;});
  assert.equal(timed().valid,false);
  assert.equal(timed().interferenceMs,null);
  const answers=fill(CRT_ITEMS,'');
  assert.equal(evaluateAll({stage3:{crt:{answers}}}).stage3.crt.done,false);
});

test('LS28 requires 28 whole ratings. Private notes, names and rehearsal lines stay out of AI export',()=>{
  const answers=fill(MIRROR28_ITEMS,4);
  for(const n of [0,6,2.5,undefined]){
    assert.throws(()=>decodeMirrorReply(encodeMirrorReply('友','友',{...answers,m_9:n})));
  }
  const entry=decodeMirrorReply(encodeMirrorReply('私人名字','同学',answers,'不要分享'));
  const state=createEmptyState();
  state.stage3.mirrors=[entry];
  state.stories[1]={picks:[0,2,1],line:'私人练习',check:2};
  assert.equal(evaluateAll(state).stage3.mirrors[0].rows.every(r=>r.selfPct===null),true);
  assert.equal(buildAiCoachPack(state),buildAiCoachPack({}));
});
