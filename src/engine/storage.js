import { STAGE1_ITEMS } from '../data/stage1.js';
import { BF40_ITEMS, RIASEC24_ITEMS, VR18_ITEMS } from '../data/stage2.js';
import { CRT_ITEMS, MIRROR28_ITEMS } from '../data/stage3.js';
import { THEATER_SCENES } from '../data/theater.js';
import { validStory } from '../data/stories.js';

export function createEmptyState() {
  return {
    version: 2, stage1Answers:{}, bf40Answers:{}, riasecAnswers:{}, vrAnswers:{},
    theaterAnswers:{}, gonogo:null, stage3:{stroop:null,digitSpan:null,crt:null,mirrors:[]},
    stories:{}, draft:null, updatedAt:null,
  };
}

function expectValid(ok) {
  if (!ok) throw Error('无法识别这份存档，请选择原始备份。');
}
function ratings(items, values, complete=false) {
  expectValid(values && typeof values==='object' && !Array.isArray(values));
  const result={};
  for (const [id,value] of Object.entries(values)) {
    const item=items.find(i=>i.id===id);
    expectValid(item && (item.pair ? item.pair.includes(value) :
      item.options ? item.options.some(o=>o.key===value) :
      Number.isInteger(value) && value>=1 && value<=5));
    result[id]=value;
  }
  if (complete) expectValid(Object.keys(result).length===items.length);
  return result;
}

// 用白名单重建旧存档与导入数据，先校验整份内容，再允许替换本机进度。
export function restoreState(input) {
  const s=createEmptyState();
  expectValid(input && [undefined,1,2].includes(input.version) && ('stage3' in input || 'stage1Answers' in input));
  for(const [key,items] of Object.entries({stage1Answers:STAGE1_ITEMS,bf40Answers:BF40_ITEMS,
    riasecAnswers:RIASEC24_ITEMS,vrAnswers:VR18_ITEMS,theaterAnswers:THEATER_SCENES})) {
    s[key]=ratings(items,input[key]??{});
  }
  const labs=input.stage3||{};
  for(const [task,isGo] of [[input.gonogo,true],[labs.stroop,false]]) {
    if(!task) continue;
    expectValid(Array.isArray(task.trials) && task.trials.length===24);
    const trials=task.trials.map(t=>{
      expectValid(t && Number.isFinite(t.rtMs) && t.rtMs>=0);
      if(isGo){
        expectValid(['go','nogo'].includes(t.type) && typeof t.responded==='boolean');
        return {type:t.type,responded:t.responded,rtMs:t.rtMs};
      }
      expectValid(typeof t.congruent==='boolean' && typeof t.correct==='boolean');
      return {congruent:t.congruent,correct:t.correct,rtMs:t.rtMs};
    });
    expectValid(isGo ? trials.filter(t=>t.type==='go').length===18 : trials.filter(t=>t.congruent).length===12);
    if(isGo) s.gonogo={trials};
    else s.stage3.stroop={trials};
  }
  if(labs.digitSpan){
    const {forwardMax,backwardMax}=labs.digitSpan;
    expectValid([forwardMax,backwardMax].every(n=>Number.isInteger(n)&&n>=0)&&forwardMax<=9&&backwardMax<=8);
    s.stage3.digitSpan={done:true,forwardMax,backwardMax};
  }
  if(labs.crt){
    const answers={};
    for(const q of CRT_ITEMS){
      const value=labs.crt.answers?.[q.id];
      expectValid(typeof value==='string' && value.length<=100);
      answers[q.id]=value;
    }
    s.stage3.crt={answers};
  }
  for(const m of labs.mirrors||[]){
    s.stage3.mirrors.push({fromName:String(m.fromName||'好友').slice(0,12),
      relTag:String(m.relTag||'好友').slice(0,8),note:String(m.note||'').slice(0,120),
      answers:ratings(MIRROR28_ITEMS,m.answers,true)});
  }
  for(const [id,r] of Object.entries(input.stories||{})){
    expectValid(/^[012]$/.test(id) && validStory(+id,r.picks) && r.picks.length===3);
    s.stories[id]={picks:r.picks, line:String(r.line||'').slice(0,200),
      check:[0,1,2].includes(r.check)?r.check:null};
  }
  if(input.draft){
    const {index,picks}=input.draft;
    expectValid(validStory(index,picks) && picks.length<3);
    s.draft={index,picks};
  }
  return s;
}
