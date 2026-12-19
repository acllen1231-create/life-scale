// 只绘制用户挑选的公开句子，不接收存档、分数或好友数据。
export async function makePoster(art, sentence, imageStyle) {
  const canvas=document.createElement('canvas');
  canvas.width=900;
  canvas.height=1200;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,900,1200);
  const src=imageStyle.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
  // 插画在弱网下可能迟迟不返回。到时直接排出文字卡，仍可离线保存。
  let illustrated=false;
  if(src){
    const img=new Image();
    img.src=src;
    let timeout;
    try {
      const ready=await Promise.race([
        img.decode().then(()=>true),
        new Promise(resolve=>{timeout=setTimeout(()=>resolve(false),4500);}),
      ]);
      if(ready){
        const w=img.naturalWidth/2, h=img.naturalHeight/3;
        ctx.drawImage(img,(art%2)*w+4,Math.floor(art/2)*h+4,w-8,h-8,0,0,900,600);
        illustrated=true;
      }
    } catch {
      // 文件缺失或浏览器不能解码时使用文字版。
    } finally { clearTimeout(timeout); }
  }
  if(!illustrated){
    ctx.fillStyle='#F4F6F9';
    ctx.fillRect(0,0,900,1200);
    ctx.fillStyle='#0047DF';
    ctx.fillRect(0,0,900,18);
    ctx.font='bold 220px Georgia,serif';
    ctx.fillText('“',48,370);
    for(let i=0;i<29;i++) ctx.fillRect(58+28*i,1000,3,i%4===0?44:20);
  }
  ctx.fillStyle='#0047DF';
  ctx.font='bold 36px "PingFang SC",sans-serif';
  ctx.fillText('人生刻度   /   今天想记住的一句话',58,illustrated?686:432);
  ctx.font='bold 64px "PingFang SC",sans-serif';
  ctx.fillStyle='#11161C';
  // 优先在逗号后断行，避免让最后一两个字单独成行。
  const lines=[];
  let rest=sentence;
  while(ctx.measureText(rest).width>770){
    let end=rest.length-1;
    while(end>1 && ctx.measureText(rest.slice(0,end)).width>770) end--;
    const pause=rest.slice(0,end).lastIndexOf('，')+1;
    if(pause>=4) end=pause;
    else if(rest.length-end<4) end=Math.ceil(rest.length/2);
    if(end>1 && '，。？！”'.includes(rest[end])) end--;
    lines.push(rest.slice(0,end));
    rest=rest.slice(end);
  }
  lines.push(rest);
  lines.forEach((line,i)=>ctx.fillText(line,58,(illustrated?800:580)+88*i));
  ctx.fillStyle='#0047DF';
  ctx.fillRect(58,1082,96,9);
  ctx.font='bold 34px sans-serif';
  ctx.fillText('life.ranbox.top',58,1150);
  return canvas.toDataURL('image/png');
}
