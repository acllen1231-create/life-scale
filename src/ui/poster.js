// 只绘制用户挑选的公开句子，不接收存档、分数或好友数据。
export async function makePoster(art, sentence, imageStyle) {
  const canvas=document.createElement('canvas');
  canvas.width=900;
  canvas.height=1200;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,900,1200);
  const src=imageStyle.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
  if(src){
    const img=new Image();
    img.src=src;
    await img.decode();
    const w=img.naturalWidth/2, h=img.naturalHeight/3;
    ctx.drawImage(img,(art%2)*w+4,Math.floor(art/2)*h+4,w-8,h-8,0,0,900,600);
  }
  ctx.fillStyle='#0047DF';
  ctx.font='bold 36px "PingFang SC",sans-serif';
  ctx.fillText('人生刻度   /   今天想记住的一句话',58,686);
  ctx.font='bold 64px "PingFang SC",sans-serif';
  ctx.fillStyle='#11161C';
  let line='',y=800;
  for(const ch of sentence){
    if(ctx.measureText(line+ch).width>770 && !'，。？！'.includes(ch)){
      ctx.fillText(line,58,y); y+=88; line='';
    }
    line+=ch;
  }
  ctx.fillText(line,58,y);
  ctx.fillStyle='#0047DF';
  ctx.fillRect(58,1082,96,9);
  ctx.font='bold 34px sans-serif';
  ctx.fillText('life.ranbox.top',58,1150);
  return canvas.toDataURL('image/png');
}
