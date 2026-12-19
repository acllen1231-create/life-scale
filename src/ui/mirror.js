import { MIRROR28_ITEMS, encodeMirrorReply } from '../data/stage3.js';
import { STORIES } from '../data/stories.js';
import { picture, choices, heading, masthead, escapeText, copyText } from './cards.js';

const root = document.getElementById('app');
const route = location.hash.match(/^#guess-([0-2])$/);
const story = route && STORIES[+route[1]];
const model = { view: story ? 'guess':'intro', idx:0, answers:{}, fields: ['','',''] };
let advance;
const button = (id,label,primary=false)=>`<button class="btn btn-full ${primary?'btn-blue':''}" id="${id}">${label}</button>`;
const home = /^https?:$/.test(location.protocol) ? 'index.html':'人生刻度.html';

function mirrorBody() {
  const m = model;
  if (m.view === 'guess') {
    return `${picture(+route[1])}<div class="paper">
      <b class="eyebrow">好友猜一猜 · 答应之后</b>
      ${heading('猜猜你的朋友','会怎么选？')}
      <p>把自己想成发来邀请的朋友。<br>${story.setup}${+route[1]===0?'他说只要十分钟。':''}</p>
      ${+route[1]===1?'<p>朋友还说了句“以前你都会帮”。</p>':''}
      ${choices(story.choices,'guess')}
      <p class="meta">邀请里不含答案。猜完后，在聊天里一起揭晓。</p></div>`;
  }
  if (m.view === 'reply') {
    m.reply = `《${story.name}》我猜你会选“${story.choices[m.pick]}”。猜对了吗？你当时怎么想的？`;
    return `${picture(3)}<div class="paper">${heading('你们想的','一样吗？')}
      <blockquote>${m.reply}</blockquote>${button('copy','复制这句话，发给朋友',true)}
      <a class="btn btn-full" href="${home}#story-${route[1]}">换我来玩这一集</a>
      ${button('again','重新猜一次')}</div>`;
  }
  if (m.view === 'intro') return `${picture(3)}<div class="paper">
    <b class="eyebrow">好友帮测（28 题，约 4 分钟）</b>
    ${heading('在你眼里，','TA 是怎样的人？')}
    <p>只答你亲眼见过的事。回传后，朋友可以看到每一道回答和留言。</p>
    ${button('start','开始帮测',true)}
    <p class="meta">无需登录。完成后由你决定是否发送，关闭页面后不保留进度。</p></div>`;
  if (m.view === 'quiz') {
    const q = MIRROR28_ITEMS[m.idx];
    const value=m.answers[q.id];
    return `<div class="row-between"><b>你观察到的 TA</b><b>${m.idx+1} / 28</b></div>
      <progress max="28" value="${Object.keys(m.answers).length}"></progress>
      ${picture([3,4,1,5,2,0,3][m.idx%7],'strip')}
      <h1 class="q-stem">${q.text}</h1>
      ${choices(['非常不符合','比较不符合','一般','比较符合','非常符合','没观察过'],'answer',value===null?5:(value||0)-1,'12345–')}
      <div class="row-between"><button class="link-btn" id="prev" ${m.idx?'':'disabled'}>上一题</button>
      <button class="link-btn" id="next" ${value!==undefined?'':'disabled'}>下一步</button></div>`;
  }
  if (m.view === 'note') return `${picture(5,'short')}<div class="paper">
    ${heading('还有一句话，','想说给 TA 吗？')}
    <p>有观察的题目 ${Object.values(m.answers).filter(v=>v!==null).length} / 28。没观察过的题不计分。</p>
    <label>称呼（选填）<input id="name" class="input-field" maxlength="12" value="${escapeText(m.fields[0])}"></label>
    <label>关系（选填）<input class="input-field" maxlength="8" id="relation" value="${escapeText(m.fields[1])}"></label>
    <label>想起的一件小事（选填）<textarea class="input-field" rows="3" maxlength="120" id="note">${escapeText(m.fields[2])}</textarea></label>
    <p class="meta">回传码含逐题答案、称呼、关系和留言，未经加密。请只发给你信任的人。</p>
    ${button('generate','生成回传码',true)}${button('prev','返回检查答案')}</div>`;
  return `${picture(3,'short')}<div class="paper">${heading('最后一步','把回传码发给 TA')}
    <p>长按也可以复制。请只在私聊里发送。</p>
    <textarea readonly class="input-field" rows="4" id="code">${m.reply}</textarea>
    ${button('copy','复制回传码',true)}${button('edit','修改留言')}
    <a class="btn btn-full" href="${home}">我也想认识自己</a></div>`;
}
function drawMirror() {
  root.innerHTML = `<div class="device-shell">${masthead('<span class="eyebrow">好友视角</span>')}
    <main class="main-body solo">${mirrorBody()}</main></div>`;
  window.scrollTo(0,0);
}
function nextMirror() {
  if (model.idx<27) model.idx++;
  else if(Object.keys(model.answers).length===28) model.view='note';
  drawMirror();
}
root.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if (!b) return;
  clearTimeout(advance);
  const m=model;
  if (m.view==='note') m.fields=['name','relation','note'].map(id=>document.getElementById(id).value.trim());
  if(b.dataset.action==='go-home') { m.view=story?'guess':'intro'; }
  else if(b.dataset.guess!=null) { m.pick=+b.dataset.guess; m.view='reply'; }
  else if(b.dataset.answer!=null){
    m.answers[MIRROR28_ITEMS[m.idx].id]=b.dataset.answer==='5'?null:+b.dataset.answer+1;
    drawMirror(); advance=setTimeout(nextMirror,210); return;
  } else if(b.id==='copy'){
    if(await copyText(m.reply)) b.textContent='已复制，回到聊天发送';
    return;
  } else if(b.id==='start') m.view='quiz';
  else if(b.id==='next') return nextMirror();
  else if(b.id==='prev'){ if(m.view==='quiz') m.idx=Math.max(0,m.idx-1); m.view='quiz'; }
  else if(b.id==='edit') m.view='note';
  else if(b.id==='again') m.view='guess';
  else if(b.id==='generate'){
    m.reply='【人生刻度 · 好友回传码】\n'+encodeMirrorReply(m.fields[0],m.fields[1],m.answers,m.fields[2]);
    m.view='done';
  }
  drawMirror();
});
drawMirror();
