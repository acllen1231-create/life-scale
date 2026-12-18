import { STAGE1_ITEMS, buildGoNoGoTrials } from '../data/stage1.js';
import { BF40_ITEMS, RIASEC24_ITEMS, VR18_ITEMS, pairOptions } from '../data/stage2.js';
import {
  CRT_ITEMS, MIRROR28_ITEMS,
  STROOP_COLORS,
  buildStroopTrials,
  decodeMirrorReply,
  generateDigitSequence,
} from '../data/stage3.js';
import { THEATER_SCENES } from '../data/theater.js';
import { buildAiCoachPack, evaluateAll } from '../engine/diagnosis.js';

import { STORIES, storyRound } from '../data/stories.js';
import { createEmptyState, restoreState } from '../engine/storage.js';
import { picture, choices, heading, masthead, escapeText, copyText } from './cards.js';

const STORAGE_KEY = 'life_scale_v1_state';

const LIKERT_5 = [
  { val: 1, label: '完全不符合' },
  { val: 2, label: '不太符合' },
  { val: 3, label: '一般 / 说不准' },
  { val: 4, label: '比较符合' },
  { val: 5, label: '非常符合' },
];

const LIKERT_MIRROR = ['非常不符合','比较不符合','一般 / 说不准','比较符合','非常符合'].map(label=>({label}));
const LIKERT_INTEREST = [
  { val: 1, label: '完全没兴趣' },
  { val: 2, label: '不太感兴趣' },
  { val: 3, label: '无所谓 / 一般' },
  { val: 4, label: '比较感兴趣' },
  { val: 5, label: '非常感兴趣' },
];

function getBfDomainItems(domainCode) {
  return BF40_ITEMS.filter((it) => it.domain === domainCode);
}


let cannotRead=false;
function loadState(){
  try {
    const raw=localStorage.getItem(STORAGE_KEY);
    return raw ? restoreState(JSON.parse(raw)) : createEmptyState();
  } catch { cannotRead=true; return createEmptyState(); }
}
let state=loadState();
let realState=null;
let nav={tab:'test',entered:false,index:state.draft?.index??0,view:state.draft?'story':null};
const direct=location.hash.match(/^#story-([0-2])$/);
if(direct && !state.draft){
  nav.index=+direct[1];
  nav.view=state.stories[nav.index]?'outcome':'story';
}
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


function saveState(){
  if(realState||cannotRead)return;
  state.updatedAt=new Date().toISOString();
  try {localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
  catch {cannotRead=true;showToast('保存失败，请先备份进度');}
}
function showToast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role','status');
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
// ===== 通用雷达图 SVG =====
function renderMiniRadar(axes) {
  const w = 320, h = 214, cx = 160, cy = 107, r = 58;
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
  const poly = axes.map((a, i) => pt(i, a.pct).map((v) => v.toFixed(1)).join(',')).join(' ');
  const labels = axes.map((a, i) => {
    const [lx, ly] = pt(i, 100, r + 18);
    const anc = Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end';
    return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anc}" dominant-baseline="middle" font-size="17" font-weight="700" fill="#11161C">${a.label} ${a.pct}</text>`;
  }).join('');
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="340" height="212" style="display:block;max-width:100%;height:auto;margin:4px auto;">
      ${rings}${spokes}
      <polygon points="${poly}" fill="rgba(0,71,223,0.16)" stroke="#0047DF" stroke-width="2.4" stroke-linejoin="round" />
      ${labels}
    </svg>
  `;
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
    ...createEmptyState(),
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

}
const checkLabels = ['试过，有帮助','试过，没帮上忙','还没机会试'];
const primary = (attrs,label)=>`<button class="btn btn-blue btn-full" ${attrs}>${label}</button>`;
function openView(view, tab='test') {
  clearTimers();
  Object.assign(nav,{entered:true,tab,view,runner:null,milestone:null,modal:null});
  render();
  window.scrollTo(0,0);
}

function storyChoices(index,picks) {
  const s=STORIES[index], step=picks.length;
  const [title,text,list]=storyRound(index,picks);
  return `<article class="feature">
    ${picture(step===0?index:step===1?[2,0,1][index]:[1,3,2][index])}
    <div class="paper">
      <div class="row-between">
        <span class="eyebrow">答应之后　0${index+1} / 03</span>
        <span class="meta">${['约 1 分钟','接下来','换个条件'][step]}</span>
      </div>
      ${heading(title,step?'':s.punch)}
      <p>${text}</p>
      ${choices(list,'decision')}
    </div>
  </article>
  <div class="under">
    ${step?'<button class="link-btn" data-story="back">上一步</button>':'<button class="link-btn" data-action="preview-demo">先看示例报告</button>'}
    <button class="link-btn" data-tab="test">全部故事和 13 关自测 ›</button>
  </div>
  ${step?'<button class="link-btn" data-story="skip">都不像我，跳过这一集</button>':'<p class="footnote">先玩 1 分钟故事热身，再解锁 13 关性格天赋自测与个人说明书（进度仅存本机）</p>'}`;
}

function summaryCard(index,record) {
  const s=STORIES[index], [a,b,c]=record.picks;
  return `<b class="eyebrow">第 ${index+1} 集 · ${s.name}</b>
    ${heading(s.variable, a===c?'你没有改主意':'你换了个选择')}
    <div class="contrast"><span>起初</span><strong>${s.choices[a]}</strong>
      <span>后来</span><strong>${s.branches[a][2][b]}</strong>
      <span>换条件</span><strong>${s.choices[c]}</strong></div>
    <p>${s.reflect}</p>
    <details><summary>这条发现从哪来？</summary>
      <p>只比较本集第一次和第三次选择。你也可能受中间情节影响，一次选择不能给性格定型。</p>
      <p>关于“我会怎么做”和“哪种做法更好”的差别，可读${cite('McDaniel 等的情境判断研究','10.1111/j.1744-6570.2007.00065.x')}。研究没有验证这段自编故事。</p></details>`;
}

function outcome(index) {
  const s=STORIES[index], record=state.stories[index];
  return `${picture(5,'short')}<article class="paper">
    ${summaryCard(index,record)}
    <h2>${record.line?'我练过的话':'回到开头，可以这样说'}</h2>
    <blockquote>${escapeText(record.line||s.lines[record.picks[0]])}</blockquote>
    ${primary('data-story="practice"','换我来练一句')}
    <button class="btn btn-full" data-share="${index}">让朋友猜我的第一步</button>
    </article>
    <article class="card">${checkIn(index)}</article>
    ${index<2?storyLink(index+1,'接着玩') : primary('data-tab="report"','回看我的三次选择')}
    <div class="under"><button class="link-btn" data-replay="${index}">重玩这一集</button>
    <button class="link-btn" data-tab="test">返回闯关</button></div>`;
}
function checkIn(index) {
  const sel=state.stories[index].check;
  return `<h2>后来，试过了吗？</h2><p>回到生活里试一次，再来记下感受。</p>
    <div class="checks">${checkLabels.map((l,i)=>`<button data-review="${index}-${i}" aria-pressed="${sel===i}">${l}</button>`).join('')}</div>`;
}

function rehearsal(index) {
  const s=STORIES[index], record=state.stories[index], [a,b]=nav.practice;
  return `${picture(index,'short')}<article class="paper">
    <div class="eyebrow">开口练习 · 免费体验</div>
    ${heading(b!=null?'改成自己的话':'对方又追问了')}
    <p>${s.practice}</p>
    ${a==null?choices(s.responses,'practice'):`
       <blockquote>${s.responses[a]}</blockquote><p>${s.follow[a]}</p>
       ${b==null?choices(s.close[a],'practice'):`
        <label for="draft">写下你想说的话，保存后只留在本机。</label>
        <textarea class="input-field" id="draft" rows="4" maxlength="200">${escapeText(s.responses[a]+' '+s.close[a][b])}</textarea>
        ${record.line?`<p>已保存的版本：${escapeText(record.line)}</p>`:''}
        ${primary('data-story="keep"','保存到我的报告')}
        <button class="btn btn-full" data-story="copy-line">复制这句话</button>`}`}
    <div class="under"><button class="link-btn" data-story="practice">重来</button>
    <button class="link-btn" data-story="end">回到本集</button></div></article>`;
}

function storyLink(i,label) {
  const done=state.stories[i], resume=state.draft?.index===i;
  return `<button class="episode" data-episode="${i}">${picture(i)}
    <span><small>${label||('第 0'+(i+1)+' 集')}　${resume?'继续':done?'回看':'约 1 分钟'}</small>
    <strong>${STORIES[i].name}</strong></span><b>›</b></button>`;
}

async function handleStory(el) {
  const {episode,replay,decision,story,practice,share,review}=el.dataset;
  if(episode!=null||replay!=null) {
    const i=Number(episode??replay);
    if(replay!=null && !confirm('再玩一次？完成后会替换这集的选择和练习。'))return;
    if(state.draft?.index!==i && (!state.stories[i]||replay!=null) && state.draft?.picks.length && !confirm('换一集会放弃正在答的这几步。确定要换吗？'))return;
    nav.index=i;
    if(state.draft?.index===i && replay==null) return openView('story');
    if(state.stories[i] && replay==null) return openView('outcome');
    state.draft={index:i,picks:[]};
    saveState();
    return openView('story');
  }
  const i=nav.index??0, s=STORIES[i];
  if(decision!=null){
    if(!state.draft) state.draft={index:i,picks:[]};
    const draft=state.draft;
    nav.index=draft.index;
    draft.picks.push(+decision);
    if(draft.picks.length===3) {
      state.stories[draft.index]={picks:draft.picks,line:'',check:null};
      state.draft=null;
    }
    saveState();
    return openView(state.draft?'story':'outcome');
  }
  if(story==='skip'){ state.draft=null;saveState();return openView(null); }
  if(story==='back'){ state.draft.picks.pop(); saveState(); return openView('story'); }
  if(story==='practice'){ nav.practice=[]; return openView('practice'); }
  if(practice!=null){ nav.practice.push(+practice); return openView('practice'); }
  if(story==='end') return openView('outcome');
  if(story==='keep'||story==='copy-line'){
    const line=document.getElementById('draft').value.trim();
    if(!line)return showToast('先写一句想说的话');
    if(story==='copy-line'){if(await copyText(line))showToast('已复制');return;}
    state.stories[i].line=line;
    saveState();
    return openView('outcome');
  }
  if(review!=null){
    const [id,n]=review.split('-').map(Number);
    state.stories[id].check=n;
    saveState();
    el.parentElement.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(n===j)));
    showToast('已更新这次回看');
    return;
  }
  if(share!=null){
    const q=STORIES[+share];
    const msg=`你猜我会怎么选？\n${q.setup}${+share===0?'他说只要十分钟。':''}${+share===1?'对方还说了句“以前你都会帮”。':''}\n`+
      q.choices.map((x,j)=>'ABC'[j]+' '+x).join('\n')+
      (/^https?:$/.test(location.protocol)?'\n'+new URL('mirror.html#guess-'+share,location.href).href:'');
    if(await copyText(msg)) showToast('已复制问题，没有附上你的回答');
  }
}
const QUESTS=[
  ['s1_quiz','做事习惯快测','12 题 · 1.5 分钟',4,'看你靠什么来劲、适合快节奏还是慢打磨'],
  ['gonogo','反应与刹车挑战','45 秒',1,'绿圆快点、红方忍住，客观测速度与冲动刹车'],
  ['bf_N','情绪与抗压关','8 题 · 1 分钟',1,'测遇事稳不稳得住、面对高压的承压余量'],
  ['bf_E','社交与精力关','8 题 · 1 分钟',3,'测靠人群充电还是独处充电、对新鲜感的需求'],
  ['bf_O','开放与实操关','8 题 · 1 分钟',4,'测偏动手出实物还是爱钻抽象规律与尝新'],
  ['bf_A','相处与分寸关','8 题 · 1 分钟',3,'测人际信任、协作顺和与自我锋芒的平衡'],
  ['bf_C','坚持与条理关','8 题 · 1 分钟',5,'测抗枯燥耐力和行动前的规划习惯'],
  ['riasec','职业与副业方向','24 题 · 2 分钟',2,'找出你最顺手的 3 类工作和副业兴趣方向'],
  ['vr18','两难底线取舍','18 题 · 2 分钟',0,'15 组二选一取舍，排清最不能妥协的核心底线'],
  ['theater','现实情境微剧场','8 幕 · 2 分钟',3,'职场、合作与家庭真实两难秒选，回看处事习惯'],
  ['stroop','专注力抗干扰','45 秒',4,'忽略汉字字义只看颜色，测干扰下的专注切换'],
  ['digit','顺背与倒背记忆','2 分钟',5,'自适应递增数字，测大脑同时记事与翻转容量'],
  ['crt','7 道直觉陷阱题','2 分钟',2,'测遇事容易凭第一直觉拍板，还是习惯冷静复核'],
];
function doneList(ev) {
  const s=ev.stage3;
  return [ev.stage1.quizDone,ev.stage1.gonogo.done,...['N','E','O','A','C'].map(c=>ev.bigfive.domains[c].done),
    ev.riasec.complete,ev.valuesRisk.complete,ev.theater.complete,s.stroop.done,s.digitSpan.done,s.crt.done];
}
function renderTestTab(ev) {
  const done=doneList(ev);
  const nextIdx=done.findIndex(v=>!v);
  const nextQ=nextIdx>=0?QUESTS[nextIdx]:null;
  const groups=[
    { title:'第 1 章 · 新手摸底（测完出初判）', range:[0,2] },
    { title:'第 2 章 · 性格拆解微关（5 关 × 1 分钟）', range:[2,7] },
    { title:'第 3 章 · 方向、底线与微剧场', range:[7,10] },
    { title:'第 4 章 · 脑力挑战（选做）', range:[10,13] },
  ];
  return `<div class="row-between"><h2>答应之后</h2><b class="eyebrow">生活小剧场 ${Object.keys(state.stories).length}/3</b></div>
    <p>一分钟小故事，换个条件再选一次，先热热身。</p>
    ${STORIES.map((_,i)=>storyLink(i)).join('')}

    <div class="chapter quest-hub">
      <div class="quest-hub-top">
        <span class="lv-chip"><b>Lv.${ev.level}</b>${ev.levelTitle}</span>
        <span class="eyebrow">已通关 ${ev.completedQuests} / 13 · 徽章 ${ev.unlockedCount}/10</span>
      </div>
      <progress max="13" value="${ev.completedQuests}"></progress>
      ${nextQ ? `
        <p style="margin:0 0 10px;font-size:15px;"><b>下一关推荐：</b>${nextIdx+1}. ${nextQ[1]}（${nextQ[2]}）— ${nextQ[4]}</p>
        ${primary(`data-start-runner="${nextQ[0]}"`, `继续第 ${nextIdx+1} 关：${nextQ[1]}`)}
      ` : `
        <p style="margin:0 0 10px;font-size:15px;">全部 13 关已通关！随时去报告页查看避坑清单和 AI 规划包。</p>
        ${primary('data-tab="report"', '查看我的完整报告')}
      `}
    </div>

    ${groups.map((g)=>{
      const items=QUESTS.slice(g.range[0], g.range[1]);
      const gDone=done.slice(g.range[0], g.range[1]).filter(Boolean).length;
      return `<div class="ch-head"><span>${g.title}</span><small>${gDone}/${items.length}</small></div>
        <div class="quest-rows">${items.map(([id,name,time,,desc],offset)=>{
          const idx=g.range[0]+offset;
          const isDone=done[idx];
          return `<button class="quest-row ${isDone?'done':''}" data-start-runner="${id}">
            <div><strong>${idx+1}. ${name}</strong><small>${desc}</small></div>
            <span class="quest-pill">${isDone?'已完成 ✓':time}</span>
          </button>`;
        }).join('')}</div>`;
    }).join('')}

    <details class="card"><summary>成就徽章墙（${ev.unlockedCount} / 10）</summary>
      ${ev.achievements.map(a=>`<div class="statline">${renderBadgeSvg(a.id,a.unlocked)} ${a.name}<small>${a.unlocked?'已点亮':a.desc}</small></div>`).join('')}</details>
    <p class="footnote">可自由选关，进度仅存本机，随时可停。</p>`;
}

function renderMirrorTab(ev) {
  const list=ev.stage3.mirrors;
  return `${picture(3,'short')}<article class="paper">
    <b class="eyebrow">好友帮测 · 先玩一道题</b>
    ${heading('你猜，','我会怎么选？')}
    <p>只分享问题，猜完在聊天里揭晓。</p>
    ${STORIES.map((s,i)=>`<button class="btn btn-full" data-share="${i}">复制问题 · ${s.name}</button>`).join('')}</article>
    <article class="card"><h2>想听听朋友眼中的你？</h2>
    <p>请熟悉你的人独立回答 28 题，再把回传码私发给你。</p>
    ${/^https?:$/.test(location.protocol)?primary('data-action="copy-mirror-link"','复制 28 题邀请链接'):'<p>把同目录的《好友360盲测邀请.html》发给对方。</p>'}
    <button class="btn btn-full" data-open-modal="import_mirror">导入好友回传码</button></article>
    ${list.map((m,i)=>`<article class="card"><h2>${escapeText(m.fromName)} 眼中的你</h2>
      <small>${escapeText(m.relTag)}</small>
      ${m.note?`<blockquote>${escapeText(m.note)}</blockquote>`:''}
      ${m.rows.filter(r=>r.code!=='EXT_FUEL').map(r=>`${bar(r.name+' · 好友观察',r.otherPct)}${r.selfPct==null?'':`<small>相关自评 ${r.selfPct} · 题目不同，仅供讨论</small>`}`).join('')}
      <details><summary>看看好友的 28 个回答</summary>
      <p>每项观察用 4 题换算。另 4 题同时涉及自主和外界鼓励，分开看更清楚。</p>
      ${rowsOf(MIRROR28_ITEMS,m.answers,LIKERT_MIRROR)}</details>
      <p>试着问问对方，最近哪件事让你有这种印象？</p>
      <button class="link-btn" data-remove="${i}">移除这份反馈</button></article>`).join('')}
    <details class="card"><summary>两个人的看法不同，谁更准？</summary><p>观察角度不同，都可能有道理。自评和好友题目不完全相同，不能把分差直接当作盲点。</p>
    <p>参考${cite('Vazire 的自评与他评研究','10.1037/a0017908')}。本站题目仍待验证。</p></details>`;
}

function renderMilestone(ev) {
  const key=nav.milestone;
  const [,name,,img]=QUESTS.find(q=>q[0]===key);
  let text=labLines(ev)[key];
  if(key==='s1_quiz') text='初步印象：'+ev.stage1.prototype.name+'。报告里可以查看每一题的依据。';
  if(key.startsWith('bf_')) text=ev.bigfive.domains[key.slice(-1)].name+'自评 '+ev.bigfive.domains[key.slice(-1)].pct+' 分。这里只反映你的回答，不代表人群排名。';
  if(key==='riasec') text=ev.riasec.consistency;
  if(key==='vr18') {
    const best=ev.valuesRisk.anchors[0].wins;
    const names=ev.valuesRisk.anchors.filter(a=>a.wins===best).map(a=>a.name);
    text=names.join('、')+'在各自 5 次取舍中'+(names.length>1?'都':'')+'被选了 '+best+' 次。';
  }
  if(key==='theater') text='8 种场景，8 个决定。去报告里看看，你和不同的人相处时，做法有什么不同。';
  const next=QUESTS[doneList(ev).findIndex(v=>!v)];
  return `${picture(img)}<div class="paper"><b class="eyebrow">自测进度 · ${ev.completedQuests} / 13</b>
    ${heading(name,'这一关完成了')}
    <p>${text}</p>
    ${next?primary(`data-start-runner="${next[0]}"`,'下一关 · '+next[1]):''}
    <button class="btn btn-full" data-tab="report">查看我的报告</button>
    <button class="btn btn-full" data-tab="test">回到闯关地图</button></div>`;
}
function cite(label,doi) {
  return `<a href="https://doi.org/${doi}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
}
function labLines(ev){
  const {stroop:t,digitSpan:d,crt:c}=ev.stage3, g=ev.stage1.gonogo;
  const digits=n=>n?n+' 位':'未通过起始长度';
  return {
    gonogo:g.valid?`绿圆命中 ${g.hits}/18，红方误按 ${g.commissionErrors}/6。命中用时中位数 ${g.medianRtMs} 毫秒。`:'有效反应不足，休息一下再试试。',
    stroop:t.valid?`颜色一致时答对 ${t.congCorrect}/12，平均 ${t.congRtMs} 毫秒。冲突时答对 ${t.incongCorrect}/12，平均 ${t.incongRtMs} 毫秒。只计算答对的用时。`:'两组都需要有效的正确反应，建议重试。',
    digit:`顺背：${digits(d.forwardMax)}。倒背：${digits(d.backwardMax)}。`,
    crt:`这次答对 ${c.rationalScore}/7 题。可以在报告里查看解法。`,
  };
}
function rowsOf(items,answers,scale=LIKERT_5) {
  return items.map(q=>`<p class="source-answer">${q.text}<br><b>${scale[answers[q.id]-1]?.label||'未答'}${q.keyed===-1 && q.axis!=='EXT_FUEL'?' · 反向计分':''}</b></p>`).join('');
}
function bar(label,n){
  return `<div class="metric-row"><div class="metric-head"><b>${label}</b><strong>${n}</strong></div>
    <progress max="100" value="${n}"></progress></div>`;
}
function reportLead(ev,records) {
  const bf=state.bf40Answers;
  if(ev.bigfive.domains.C.done && bf.bf_25>=4 && bf.bf_35>=4) {
    return `${heading('你能坚持，','也会卡在收尾？')}
      <p>你认同没有表扬也能推进，也提到碰上繁琐的收尾会拖一拖。上次停下来时，是最后一步太琐碎，还是有别的事更重要？</p>
      <details><summary>看看我当时怎么答</summary>${rowsOf(BF40_ITEMS.filter(t=>[25,35].includes(t.index)),bf)}</details>`;
  }
  if(records.length) {
    const id=records.find(i=>state.stories[i].picks[0]!==state.stories[i].picks[2])??records[0];
    const [a,,c]=state.stories[id].picks, s=STORIES[id];
    return `${heading(s.variable,a===c?'你没有改主意':'你换了个选择')}
      <p>一开始你选了“${s.choices[a]}”，换个条件后${a===c?'还是':'选了'}“${s.choices[c]}”。${s.reflect}</p>`;
  }
  if(ev.stage1.quizDone) {
    const axis=Object.values(ev.stage1.axes).sort((a,b)=>Math.abs(b.pct-50)-Math.abs(a.pct-50))[0];
    return `${heading(ev.stage1.prototype.name)}
      <p>${axis.name}？这一组的三题里，你的回答${axis.pct===50?'平均在中间':'偏向“'+axis.tendency+'”'}。最近有没有一次例外？</p>`;
  }
  if(ev.riasec.complete) return heading('你愿意尝试什么？')+'<p>'+ev.riasec.consistency+'</p>';
  if(ev.bigfive.completedDomainsCount) {
    const d=Object.values(ev.bigfive.domains).find(d=>d.done);
    return heading(d.name,'这次换算为 '+d.pct+' 分')+'<p>这是 8 道题换算后的结果。哪一题最像最近的你？</p>';
  }
  return heading('我的探索笔记')+'<p>往下看这次的记录。哪一点和你预想的不一样？</p>';
}

function renderReportTab(ev) {
  const s=ev.stage1, bf=ev.bigfive, ri=ev.riasec, vr=ev.valuesRisk, labs=ev.stage3;
  const records=Object.keys(state.stories).map(Number);
  const lab=labLines(ev);
  const action = bf.domains.C.done && state.bf40Answers.bf_35>=4
    ? '你提到收尾时容易拖着不做。如果今晚准备停工，就先花两分钟处理一件收尾小事。'
    : s.quizDone && state.stage1Answers.s1_2>=4
    ? '你提到两周看不到进展时容易没劲。这周开始一件事前，先写下周五能拿出来看的一个小成果。'
    : s.quizDone && state.stage1Answers.s1_3>=4
    ? '你提到和别人一起推进时更快。下次准备开始时，约个朋友，结束后互相说说各自做到了哪一步。'
    : '挑一件最近想做的事，给它一个明确时机。比如，晚饭后放下碗筷，就出门走五分钟。';
  const opened=records.length || ev.completedQuests;
  return `${picture(5,'short')}<div class="paper">
    <b class="eyebrow">我的报告 · ${records.length} 集故事 / ${ev.completedQuests} 关自测</b>
    ${opened?reportLead(ev,records):heading('从一次选择开始')}
    ${!opened?`<p>给朋友帮忙，你会答应到哪一步？</p>${primary('data-episode="0"','先玩一集 · 约 1 分钟')}
      <button class="btn btn-full" data-start-runner="s1_quiz">直接做习惯快测</button>
      <button class="link-btn" data-action="preview-demo">先看看示例</button>`:
      ''}
    </div>
    ${ev.primaryArchetype?`<article class="card"><b class="eyebrow">综合画像 · 仅供参考</b>
      <h2>${ev.primaryArchetype.name}</h2>
      <p style="margin-top:4px;">${ev.primaryArchetype.tagline}。</p>
      <div class="fit-box"><strong>最顺手的工作 / 副业筛选标准</strong><p>${ev.primaryArchetype.fitCriteria}</p></div>
      <details style="margin-top:12px;"><summary>这个画像怎么算出来的？</summary>
      <p>六个类型各自把三项刻度按比例相加，四舍五入。只有最高分超过 50 且没有并列时才显示。权重由本站设定，供自我对照参考。</p>
      ${ev.rankedArchetypes.map(a=>`<p><b>${a.name} · ${a.fitScore}</b><br>${a.parts.map(([name,n,w])=>name+' '+n+' × '+w+'%').join(' + ')}</p>`).join('')}</details></article>`:''}
    ${(ev.poisons.length||ev.guards.length)?`<article class="insight-card">
      <b class="eyebrow">基于自评的避坑与实操清单（请结合经历核对）</b>
      <h2>怎么避开内耗、用好自己？</h2>
      ${ev.poisons.map(p=>`<div class="poison-box"><strong>可能消耗你的模式：${p.title}</strong><p>${p.reason}</p></div>`).join('')}
      ${ev.guards.map(g=>`<div class="guard-box"><strong>可试的防弃坑做法：${g.title}</strong><p>${g.action}</p></div>`).join('')}
    </article>`:''}
    ${records.length?`<h2 class="chapter">答应之后 · 我的选择</h2>${records.map(i=>storyLink(i)).join('')}
      ${records.map(i=>state.stories[i].line?`<div class="card"><b>第 ${i+1} 集 · 练过的话</b><blockquote>${escapeText(state.stories[i].line)}</blockquote>${checkIn(i)}</div>`:'').join('')}`:''}
    ${s.quizDone?`<article class="card"><b class="eyebrow">第 1 关 / 12 题</b><h2>你习惯怎么做事？</h2>
      ${Object.values(s.axes).map(a=>`<details><summary>${a.name} · ${a.pct}</summary><p>0 靠近“${a.lowLabel}”，100 靠近“${a.highLabel}”。</p><p>${a.desc}</p>
        ${rowsOf(STAGE1_ITEMS.filter(q=>q.axis===a.code),state.stage1Answers)}</details>`).join('')}
      </article>`:''}
    ${bf.completedDomainsCount?`<article class="card"><b class="eyebrow">性格自评 · ${bf.completedDomainsCount}/5</b><h2>你如何描述自己？</h2>
      ${bf.complete?renderMiniRadar(Object.values(bf.domains).map(d=>({label:d.short.slice(0,2),pct:d.pct}))):''}
      ${Object.values(bf.domains).filter(d=>d.done).map(d=>`<details><summary>${d.name} · ${d.pct} 分</summary><p>${d.desc}</p>${rowsOf(BF40_ITEMS.filter(q=>q.domain===d.code),state.bf40Answers)}</details>`).join('')}
      <p>中文大五的研究可参考${cite('Zhang 等，2022','10.1177/10731911211008245')}。本站 40 题是自编题，尚未独立验证。</p></article>`:''}
    ${ri.complete?`<article class="card"><h2>更愿意尝试什么？</h2><p>${ri.consistency}</p>
      ${ri.ranked.map(t=>bar(t.name.split(' ')[0],t.pct)+`<details><summary>看这四题</summary>${rowsOf(RIASEC24_ITEMS.filter(q=>q.type===t.code),state.riasecAnswers,LIKERT_INTEREST)}</details>`).join('')}
      <p>这里问的是兴趣。能力还要结合实际经历。<a href="https://www.onetcenter.org/dl_files/IP_Manual.pdf" target="_blank" rel="noopener">职业兴趣手册 ↗</a></p></article>`:''}
    ${vr.complete?`<article class="card"><h2>两难时，你更常选什么？</h2>
      ${vr.anchors.map(a=>`<div class="statline">${a.name}<b>${a.wins} / 5 次</b></div>`).join('')}
      <details><summary>回看 15 次选择</summary><p>每个方向参与 5 次比较，每选一次记 1 次。次数相同视为并列。</p>
      ${VR18_ITEMS.filter(q=>q.kind==='pair').map(q=>`<p>${q.prompt}<br><b>${pairOptions(q).find(o=>o.code===state.vrAnswers[q.id]).text}</b></p>`).join('')}</details>
      <details><summary>另外三次取舍</summary>${VR18_ITEMS.filter(q=>q.kind==='game').map(q=>`<p>${q.title} · ${q.options.find(o=>o.key===state.vrAnswers[q.id]).text}</p>`).join('')}
      <p>这是三次情境选择，不能判断投资能力。参考${cite('风险偏好研究','10.1126/sciadv.1701381')}。</p></details></article>`:''}
    ${ev.theater.complete?`<article class="card"><h2>遇到分歧，你会怎么做？</h2>
      <p>回看当时的想法。选项只记录处事习惯，不给情商打分。</p>
      ${THEATER_SCENES.map(q=>`<details><summary>${q.sceneTag}</summary><p>${q.title}</p><blockquote>${q.options.find(o=>o.key===state.theaterAnswers[q.id]).text}</blockquote></details>`).join('')}</article>`:''}
    ${s.gonogo.done||labs.stroop.done||labs.digitSpan.done||labs.crt.done?`<article class="card"><h2>这次挑战的表现</h2>
      ${[['反应',s.gonogo,'gonogo'],['颜色',labs.stroop,'stroop'],['记忆',labs.digitSpan,'digit'],['直觉',labs.crt,'crt']].filter(([,v])=>v.done).map(([name,,key])=>`<p><b>${name}</b>　${lab[key]}</p>`).join('')}
      ${labs.crt.done?`<details><summary>逐题看解法</summary>${CRT_ITEMS.map(q=>`<p>${q.prompt}</p><b>你写了 ${escapeText(state.stage3.crt.answers[q.id])}</b><p>${q.explanation}</p>`).join('')}</details>`:''}
      <p>状态、设备和练习都会影响表现。短任务难以判断长期能力。参考${cite('认知任务重测研究','10.3758/s13428-017-0935-1')}。</p></article>`:''}
    ${ev.completedQuests?`<div class="card"><h2>怎么理解这些分数？</h2>
      <p>五档自评按 1～5 分计算，反向题用 6 减去原分。均值减 1 后乘 25，得到 0～100 的刻度。75 分指均值为 4，不是人群排名。</p>
      <details><summary>本周可以试的一件小事</summary><p>${action}</p>
      <p>回头记下有没有开始。做法参考${cite('行动计划元分析','10.1080/10463283.2024.2334563')}，效果因人而异。</p></details></div>
      <div class="ai-dark-card">
        <span class="eyebrow" style="color:#93B4F8;">免费进阶 · 零 API 费用</span>
        <h2>把这份报告交给 AI 帮你出具体规划</h2>
        <p>一键复制你的结构化自测摘要（已自动剔除好友名字与私人留言），贴给 DeepSeek / ChatGPT / 豆包，再补 2 句你现在的工作和现状，就能拿到量身定制的行动建议。</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0 8px;">
          <button class="btn btn-blue" data-action="copy-ai">一键复制给 AI</button>
          <button class="btn" style="background:transparent;color:#FFFFFF;border-color:#4B5B6E;" data-action="download-ai">下载 .md 文件</button>
        </div>
        <details><summary>预览即将复制的摘要内容</summary>
          <textarea readonly class="input-field" rows="6">${escapeText(buildAiCoachPack(state))}</textarea>
        </details>
      </div>`:''}
    ${ev.stage3.mirrors.length?primary('data-tab="mirror"','查看好友观察'):''}
    ${!s.quizDone&&opened?primary('data-start-runner="s1_quiz"','做一次习惯快测'):''}
    <p class="footnote">仅供自我探索，不用于诊断、招聘或投资决策。</p>`;
}
// ===== 通用答题与微剧场运行器 =====
function getQuizConfig(runnerKey) {
  if (runnerKey === 's1_quiz') return { title: '第 1 关 · 做事习惯快测', items: STAGE1_ITEMS, ansObj: state.stage1Answers, scale: LIKERT_5 };
  if (runnerKey.startsWith('bf_')) {
    const title = QUESTS.find(q=>q[0]===runnerKey)[1];
    return { title: `性格自评 · ${title}`, items: getBfDomainItems(runnerKey.slice(-1)), ansObj: state.bf40Answers, scale: LIKERT_5 };
  }
  if (runnerKey === 'riasec') return { title: '第 8 关 · 职业兴趣', items: RIASEC24_ITEMS, ansObj: state.riasecAnswers, scale: LIKERT_INTEREST };
  if (runnerKey === 'vr18') return { title: '第 9 关 · 两难取舍', items: VR18_ITEMS, ansObj: state.vrAnswers, scale: null };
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
        ${pairOptions(item).map((o,i)=>`
          <button class="pair-opt ${curVal===o.code?'selected':''}" data-pick-str="${o.code}">
            <span class="tag tag-blue">选项 ${'AB'[i]}</span>
            <div>${o.text}</div>
          </button>`).join('')}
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
    ${picture(QUESTS.find(q=>q[0]===nav.runner)[3],'strip')}
    <div class="card question-card">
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
        <button class="gng-pad" aria-label="反应按钮" data-gng-action="press">${stim}</button>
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
          <h2 class="h1" style="margin-top:10px;">顺背与倒背</h2>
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
          <p class="desc">请把接下来闪过的数字<strong>从后往前倒着输入</strong>，比如看到 492 就输入 294。</p>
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
          <input id="crt-input" class="input-field" type="text" inputmode="numeric" placeholder="输入数字" value="${escapeText(crtRun.answers[item.id])}" />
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
          <p class="desc" style="margin-top:0;margin-bottom:14px;">进度保存在此浏览器。备份含私人回答和好友留言，请妥善保管。</p>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <button class="btn btn-blue btn-full" data-action="export-json">备份我的进度 (.json)</button>
            <button class="btn btn-full" data-action="import-json">恢复已有存档 (.json)</button>
            <button class="btn btn-full" data-action="load-demo">预览报告（不改存档）</button>
            <button class="btn btn-full" style="color:var(--red);border-color:#FCA5A5;" data-action="reset-all">清空全部本地数据</button>
          </div>
        </div>
      </div>
    `;
  }
  return '';
}

// ===== 3 标签底部导航（首屏/答题/过关解锁时隐藏） =====
function renderTabbar() {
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


function render(){
  const ev=evaluateAll(state);
  const welcome=!nav.entered && !nav.runner && !nav.view && !nav.milestone &&
    !Object.keys(state.stories).length && !state.stage3.mirrors.length && !ev.precision && ![ev.stage1,ev.bigfive,ev.riasec,ev.valuesRisk,ev.theater].some(t=>t.answeredCount);
  const solo=welcome||nav.runner||nav.milestone||nav.view;
  let body;
  if(nav.runner){
    const cfg=getQuizConfig(nav.runner);
    const img=QUESTS.find(q=>q[0]===nav.runner)[3];
    const intro=[gngRun,stroopRun,digitRun][['gonogo','stroop','digit'].indexOf(nav.runner)]?.phase==='intro';
    body=cfg?renderQuizRunner():(intro||nav.runner==='crt'?picture(img,'short'):'')+renderLabRunner();
  } else if (nav.milestone) body=renderMilestone(ev);
  else if(welcome||nav.view==='story') body=storyChoices(nav.index,state.draft?.picks||[]);
  else if(nav.view==='outcome') body=outcome(nav.index);
  else if(nav.view==='practice') body=rehearsal(nav.index);
  else if(nav.tab==='test') body=renderTestTab(ev);
  else if(nav.tab==='report') body=renderReportTab(ev);
  else body=renderMirrorTab(ev);
  const action=realState?'<button class="btn btn-blue btn-sm" data-action="exit-demo">示例 · 退出</button>':
    nav.runner?'<span class="eyebrow">自测中</span>':nav.view?'<button class="btn btn-sm" data-tab="test">回到闯关</button>':
    '<button class="btn btn-sm" data-open-modal="data_mgr">存档</button>';
  document.getElementById('app').innerHTML=`<div class="device-shell">
    ${masthead(action)}
    ${cannotRead?'<div class="warning">无法安全保存进度。请在存档中备份或恢复。</div>':''}
    <main class="main-body ${solo?'solo':''}">${body}</main>
    ${solo||realState?'':renderTabbar()}</div>${renderModal()}`;
}
function showMilestoneFor(key){
  clearTimers();
  nav.runner=null;
  nav.milestone=key;
  render(); window.scrollTo(0,0);
}
// ===== 启动关卡 =====
function startRunner(kind) {
  clearTimers();
  nav.entered = true;
  nav.milestone = null;
  nav.view=null;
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

  const button=e.target.closest('button');
  if(button?.hasAttribute('data-remove')){
    if(confirm('只移除这份好友评价？')){
      state.stage3.mirrors.splice(+button.dataset.remove,1);saveState();render();
    }
    return;
  }
  if(button?.matches('[data-review],[data-replay],[data-decision],[data-episode],[data-share],[data-story],[data-practice]'))return handleStory(button);
  const el = e.target.closest('[data-tab],[data-start-runner],[data-exit-runner],[data-pick-num],[data-pick-str],[data-q-step],[data-finish-quiz],[data-open-modal],[data-close-modal],[data-action],[data-gng-action],[data-stroop-action],[data-stroop-pick],[data-digit-action],[data-digit-key],[data-crt-action]');
  if (!el) return;

  if (el.dataset.tab) return openView(null, el.dataset.tab);
  if (el.dataset.startRunner) return startRunner(el.dataset.startRunner);
  if (el.dataset.exitRunner) return openView(null);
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
      later(() => { nav.qIdx += 1; render(); window.scrollTo(0,0); }, 210);
    } else if (cfg.items.every((it) => cfg.ansObj[it.id] != null)) {
      const doneKey = nav.runner;
      later(() => showMilestoneFor(doneKey), 220);
    }
    return;
  }


  if(el.dataset.qStep || el.dataset.finishQuiz) clearTimers();
  if (el.dataset.qStep) {
    const cfg = getQuizConfig(nav.runner);
    nav.qIdx = Math.max(0, Math.min(cfg.items.length - 1, nav.qIdx + Number(el.dataset.qStep)));
    return render();
  }

  if (el.dataset.finishQuiz) {

    const cfg=getQuizConfig(nav.runner);
    const missing=cfg.items.findIndex(q=>cfg.ansObj[q.id]==null);
    if(missing>=0){nav.qIdx=missing;render();return showToast('还有题没答，已回到第一道空题');}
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
    if (!/^\d{1,7}$/.test(val)) return showToast('请先输入数字答案');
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

  if(act==='exit-demo'||(act==='go-home' && realState)){
    state=realState;realState=null;
    nav={tab:'test',index:state.draft?.index??0,view:state.draft?'story':null,entered:false};
    render();window.scrollTo(0,0);return;
  }
  if(act==='go-home')return openView(null);
  if(act==='preview-demo'||act==='load-demo'){
    realState=state;fillBalancedDemoState();return openView(null,'report');
  }
  if (act === 'copy-mirror-link') {
    const mirrorUrl = new URL('mirror.html', window.location.href).href;
    const shareText = `我在用「人生刻度」给自己测个人说明书，想听听你眼中的我～花 4 分钟帮我答 28 题，点完把回传码发回微信给我就行：\n${mirrorUrl}`;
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

      if(state.stage3.mirrors.some(m=>m.fromName===parsed.fromName && m.relTag===parsed.relTag &&
        m.note===parsed.note && JSON.stringify(m.answers)===JSON.stringify(parsed.answers))) return showToast('这份反馈已导入');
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
      showToast(err instanceof SyntaxError || err instanceof DOMException ? '回传码格式不对，请完整复制' : err.message);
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

        const restored=restoreState(parsed);
        evaluateAll(restored);
        if(!confirm('将用这份备份替换本机全部进度，继续吗？'))return;
        state=restored;cannotRead=false;nav.index=state.draft?.index??0;
        saveState();openView(state.draft?'story':null);
      }catch{showToast('存档格式不对，原进度未改变');}
    };
    inp.click();
    return;
  }
  if(act==='reset-all' && confirm('确定清空本机答题、故事和好友记录？清空后不能撤销。')){
    state=createEmptyState(); cannotRead=false;
    nav={tab:'test',index:0,entered:false};
    saveState();render();window.scrollTo(0,0);
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && ['gonogo','digit','stroop'].includes(nav.runner)){
    openView(null);showToast('本次挑战中断，回来后请重新开始');
  }
});
render();
