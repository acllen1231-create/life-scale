import { THEATER_SCENES } from '../data/theater.js';
import { STORIES } from '../data/stories.js';

// 主题只决定推荐顺序和练习，不当成答题证据。id 用于本地回访，请勿复用。
export const TOPICS = [
  {
    id:'limits', label:'关系', title:'怎么开口拒绝？', art:0, route:['theater','bf_A'], story:0,
    scene:'你刚准备休息，朋友又发来一份材料。“上次你都帮我了，今晚也行吧？”',
    options:['这次我只能看一页','今晚我想留给自己'],
    replies:['“可是剩下的怎么办？”','“你是不是对我有意见？”'],
    plans:['我知道时间紧。我能看最急的一页，其余的你得另想办法。','我没有生气。今晚想早点休息，明天再聊。'],
    test:'下次有人临时求助时，先说清自己能给的时间，再看有没有照约定停下来。',
    share:'帮忙之前，我想先问清楚要多久。'
  },
  {
    id:'finish', label:'学习', title:'为什么总卡在收尾？', art:5, route:['bf_C','s1_quiz'],
    scene:'已经做了九成，最后还差几处细节。今晚只剩十分钟，你最想先解决什么？',
    options:['一直想改到满意','不知道该从哪里开始'],
    replies:['如果明早就要用，哪些地方必须改？','如果只能完成一个动作呢？'],
    plans:['今晚先列出两条完成标准。达到就收工，其余想法留到下一次。','今晚坐下后只处理最后一个小步骤，做完就打勾。'],
    test:'下次准备停工时，给收尾留两分钟，记下完成了哪一步。',
    share:'今天的练习，是给“做完”画一条线。'
  },
  {
    id:'energy', label:'状态', title:'最近为什么提不起劲？', art:4, route:['bf_N','s1_quiz'],
    scene:'平时挺喜欢做的事，这周一直没碰。今天终于空出半小时，你更想怎么过？',
    options:['先安静休息一下','换个轻松的开始方式'],
    replies:['休息时又想起没做完的事，怎么办？','如果五分钟后还是不想继续呢？'],
    plans:['我先把待办写下来，留出十分钟休息。结束后再看看精力有没有变化。','我先试五分钟，不想继续就停。记下今天最费力的是哪一步。'],
    test:'记录休息前后的感受，找一天状态不同的时候再比较。持续困扰或影响生活时，可以向专业人员求助。',
    share:'给自己一个休息的晚上，也是一种安排。'
  },
  {
    id:'home', label:'生活', title:'家里的事怎么分？', art:3, route:['vr18','bf_A'], story:1,
    scene:'原本约好轮流做饭，最近却一直是你在做。对方说“你做得快，再帮我一次吧”。',
    options:['今晚可以，下次换你','今晚请你来'],
    replies:['“那下次是什么时候？”','“我还没想好吃什么。”'],
    plans:['这次我来，明晚你负责买菜和做饭。我们现在就把时间定下来。','今晚请你挑一道简单的菜，我把常用的菜谱发给你。'],
    test:'这周试着交接一件常由你包办的小事，约好谁在何时完成，再看是否还需要提醒。',
    share:'我想把“有空帮忙”换成“我们轮流来”。'
  },
  {
    id:'work', label:'方向', title:'什么事值得我试试？', art:2, route:['riasec','vr18'], story:2,
    scene:'你想换个方向。朋友建议先试一次，周末你有一小时。最想知道什么？',
    options:['做起来还有兴趣吗','我已经能做到哪一步'],
    replies:['如果开始时很有趣，后来有些无聊呢？','要怎样才能收到具体反馈？'],
    plans:['这个周末选两项活动，各试二十分钟。隔天看看更想再做哪一项。','我会完成一件小作品，请使用过的人说出一处有用和一处不清楚的地方。'],
    test:'找一件过去做过的小事，分别记下喜欢程度、实际成果和别人给过的反馈。',
    share:'我想先试一次，再决定要不要走得更远。'
  },
  {
    id:'social', label:'相处', title:'我需要搭子还是独处？', art:3, route:['s1_quiz','bf_E'], story:2,
    scene:'你和朋友准备一起学一项技能。对方提议每天互相发进度，你想怎么试？',
    options:['先独自练，周末交流','约个时间一起开始'],
    replies:['“那你一个人能坚持吗？”','“要不要也发到群里？”'],
    plans:['我先自己练两次，周末聊聊哪里卡住了。到时候再决定要不要多约。','我们先私下约一次，不公开打卡。结束后看看有没有更容易开始。'],
    test:'同类任务一次独自开始，一次与熟人约好时间。比较开始是否容易，以及结束后还有多少精力。',
    share:'我喜欢和人聊天，也喜欢留一段安静的时间。'
  }
];

export function topicById(id) {
  return TOPICS.find(t=>t.id===id);
}

// 每条线索携带原题键或具体情境。只比较已完成的题组。
export function discoveries(state,ev) {
  const cards=[];
  const {stage1:s,bigfive:bf,riasec:ri,valuesRisk:vr}=ev;
  const answers=state.bf40Answers;
  const add=(topic,title,text,ask,keys=[],art=topicById(topic).art,story=null)=>{
    cards.push({topic,title,text,ask,keys,art,story});
  };
  if(bf.domains.C.done && answers.bf_25>=4 && answers.bf_35>=4)
    add('finish','能坚持，也会卡在收尾？','你认同没有外部回报也能推进，也提到繁琐的收尾会拖一拖。','上一次停下，是细节太琐碎，还是临时有了别的优先事项？',['bf_25','bf_35']);
  const social=bf.domains.E.done ? bf.subs.E_SOC : null;
  const fuel=s.quizDone ? s.axes.SOCIAL_FUEL.pct : null;
  if(social!==null && fuel!==null && (social-50)*(fuel-50)<0)
    add('social',social>50?'聊得来，也爱独自做事？':'慢热，也想有人一起开始？',
      '社交互动自评 '+social+'，做事时对互动反馈的偏好 '+fuel+'。能和人聊得来，跟想不想让人跟进进度，是两个问题。',
      '哪一步想独自完成，哪一步欢迎别人加入？',['s1_3','s1_7','s1_11','bf_2','bf_12','bf_22','bf_32']);
  if(ri.complete && social!==null && social<50 && ri.types.S.pct>50)
    add('social','乐意帮忙，更喜欢一对一？','帮助他人的兴趣是 '+ri.types.S.pct+'，社交互动自评是 '+social+'。两项问的场合不同。','陪一个熟人和带一群陌生人，哪种更让你有余力？',['ri_4','ri_10','ri_16','ri_22','bf_2','bf_12','bf_22','bf_32']);
  if(ri.complete && bf.domains.E.done && ri.types.R.pct>50 && bf.subs.E_STIM<50)
    add('work','喜欢动手，也喜欢重复打磨？','动手实践兴趣 '+ri.types.R.pct+'，新鲜刺激偏好 '+bf.subs.E_STIM+'。喜欢动手也可以是喜欢反复打磨。','修一件旧物和试一件新工具，你更想做哪个？',['ri_1','ri_7','ri_13','ri_19','bf_7','bf_17','bf_27','bf_37']);
  const quick=state.stage1Answers;
  if(s.quizDone && quick.s1_4>=4 && quick.s1_8>=4)
    add('energy','能稳住场面，也会挂心？','你提到，遇到几件急事能逐件处理，事情卡住时心里又会一直悬着。','想想最近的一次，事情暂时放下后，你怎样才能休息好？',['s1_4','s1_8']);
  if(s.quizDone && bf.domains.C.done && quick.s1_2>=4 && answers.bf_35>=4)
    add('finish','收尾时，进展看得见吗？','你提到，两周看不到进展会失去热情，遇到琐碎的收尾也常不想开始。两件事未必有因果关系。','试着把收尾拆成三个能打勾的小步骤，哪一步最难动手？',['s1_2','bf_35']);
  if(ri.complete)
    add('work',ri.topCode.length===1?ri.ranked[0].name.split(' ')[0]+'，想试一次吗？':
      ri.ranked[0].pct<=50?'暂时没有特别想试的？':'不止一种活动吸引你',ri.consistency+' 喜欢程度与实际表现要分开看。','上一次做类似的事，你留下了什么成果？',['interest']);
  if(vr.complete){
    const best=vr.anchors[0].wins;
    const top=vr.anchors.filter(a=>a.wins===best);
    const family=state.vrAnswers.vr_5==='REL';
    add('home','空下来的时间，留给谁？',
      '当个人时间和陪伴发生冲突时，你这次更想'+(family?'先照顾亲近的人的安排。':'留一段自己支配的时间。')+'这道题没有问家务该由谁承担。',
      '如果下周能重新分工，最想给自己或家人留出哪段时间？',['vr_5']);
    add('work','两难时，你更常选哪边？',
      top.map(t=>t.name).join('、')+'在各自 5 次对比中'+(top.length>1?'都':'')+'被选了 '+best+' 次。只反映这组取舍。','如果换到下个月，有哪次你会改选？',['pairs'],4);
  }
  if(bf.domains.N.done)
    add('energy','近来压力从哪儿来？','这 8 题里，你对担忧和压力的自评换算为 '+bf.domains.N.pct+'。答题时的处境也可能影响选择。','想想忙碌的一周和睡得好的一周，哪些答案会变？',['bf_1','bf_6','bf_11','bf_16','bf_21','bf_26','bf_31','bf_36']);
  if(bf.domains.C.done && !cards.some(c=>c.topic==='finish'))
    add('finish','开始和收尾，哪步更费力？','坚持和条理这组自评换算为 '+bf.domains.C.pct+'。一件事的不同阶段，可能有不同的难处。','哪一次你没有拖到最后？当时有哪些条件？',['bf_5','bf_10','bf_15','bf_20','bf_25','bf_30','bf_35','bf_40']);
  if(ev.theater.complete){
    const pick=THEATER_SCENES[2].options.find(o=>o.key===state.theaterAnswers.th_3);
    add('limits','朋友觉得只是顺手的事','第三幕里，你选了“'+pick.text+'”','换成一位很熟的朋友，你还会这样回答吗？',['th_3']);
  }
  if(s.quizDone)
    add('social',fuel>50?'有人给反馈，会更有干劲？':fuel<50?'一个人也能推进？':'做事时，谁来定节奏？','在三道关于互动反馈的题上，你的换算刻度为 '+fuel+'。越靠近 100，越认同互动能帮助推进。','和人讨论、被催进度、公开展示，哪一种对你有用？',['s1_3','s1_7','s1_11']);
  if(s.quizDone){
    add('finish','多久看到进展，才有动力？','关于做事节奏的 3 题，你的刻度是 '+s.axes.PACE.pct+'。越接近 100，越偏爱早点看到成果。','如果把目标拆到这周就能看到一步进展，你会怎么拆？',['s1_2','s1_6','s1_10']);
    add('energy','遇到几件急事时','这 3 题里，你对压力下保持平稳的自评刻度是 '+s.axes.STRESS_GUARD.pct+'。这几题没有测量疲劳的原因。','回想上一次，有什么帮你缓了过来？',['s1_4','s1_8','s1_12']);
  }
  for(const [id,r] of Object.entries(state.stories)){
    const story=STORIES[id], [a,,c]=r.picks;
    add(['limits','limits','social'][id],story.variable,
      '最初你选“'+story.choices[a]+'”，换条件后'+(a===c?'还是':'选了')+'“'+story.choices[c]+'”。',story.reflect,[],Number(id),Number(id));
  }
  for(const [code,topic,question] of [['E','social','在哪些场合，你更愿意先开口？'],['A','limits','什么时候你愿意让步，什么时候想守住边界？'],['O','work','面对新做法，你会先试一次，还是先弄清原理？']]){
    const d=bf.domains[code];
    if(d.done) add(topic,d.name+' · '+d.pct+' 分','这次 8 道题的自评换算结果。可以回想一个和平时不同的例子。',question,Array.from({length:8},(_,j)=>'bf_'+(j*5+'NEOAC'.indexOf(code)+1)));
  }
  if(!cards.length && ev.completedQuests)
    add('energy','这一次，状态怎么样？',
      (s.gonogo.valid||ev.stage3.stroop.valid||ev.stage3.digitSpan.done||ev.stage3.crt.done?'这次挑战只记录当时的表现。':'本轮有效反应不足，暂时没有可解释的成绩。')+'疲劳、设备和练习都会影响结果。','如果休息一下再来，哪些地方可能不同？',['labs']);
  // 同一主题优先，其余卡保留相对顺序。首页先展示跨题线索。
  return cards.sort((a,b)=>Number(b.topic===state.topic)-Number(a.topic===state.topic));
}
