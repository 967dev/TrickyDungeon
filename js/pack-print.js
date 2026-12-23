// Печатный слой для трёхмерной фольги. Формат и положение надрыва как у art/pack.webp.
function packPrint(winter,back=false){
  const sheet=document.createElement('canvas');
  sheet.width=1024;sheet.height=1536;
  const c=sheet.getContext('2d');
  c.scale(1.6,1.536);
  const gold='#ffd22c',ice='#9ce8ff',accent=winter?ice:gold;
  c.lineJoin='round';
  const gradient=(y0,y1,colors)=>{
    const g=c.createLinearGradient(0,y0,0,y1);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  };
  function polygon(points,color,line=0){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();
    if(line){c.lineWidth=line;c.strokeStyle=color;c.stroke()}
    else {c.fillStyle=color;c.fill()}
  }
  function star(r,color,line=0){
    polygon(Array.from({length:10},(_,i)=>{
      const a=i*Math.PI/5,l=i%2?r*.438:r;
      return [Math.sin(a)*l,-Math.cos(a)*l];
    }),color,line);
  }
  function label(text,y,h,color,italic=false,max=526){
    c.font=(italic?'italic ':'')+'900 '+h+'px "Arial Black",Arial,sans-serif';
    c.textAlign='center';c.fillStyle=color;
    c.fillText(text,320,y,max);
  }
  c.fillStyle=gradient(0,1000,winter?['#12749f','#0a316a','#071849','#040e28','#0c4e82']:['#1b1b20','#0f0f15','#09090e','#16171c']);
  c.fillRect(0,0,640,1000);
  // Тонкая печать по бокам и точечный растр на свободном поле.
  for(let y=0;y<1000;y+=20)for(let x=0;x<640;x+=20){
    c.fillStyle=winter?'#c5f8ff40':'#ffffff29';c.fillRect(x+(y%40?10:0),y,2,2);
  }
  if(!back){
    c.save();
    c.strokeStyle=winter?'#8de6ff59':'#d7dbea38';
    c.lineWidth=1.3;
    for(let i=0;i<18;i++){
      c.beginPath();
      const x=22+4.4*i;
      c.moveTo(x,90);
      c.bezierCurveTo(x+136,340,x-154,590,x+14,910);
      c.moveTo(640-x,90);
      c.bezierCurveTo(504-x,340,794-x,590,626-x,910);
      c.stroke();
    }
    c.restore();
  }
  function tape(y,h){
    c.save();c.beginPath();c.rect(0,y,640,h);c.clip();
    for(let i=-1;i<7;i++){
      const x=i*122;
      polygon([[x,y],[x+61,y],[x+61-h,y+h],[x-h,y+h]],accent);
    }
    c.restore();
  }
  if(back){
    tape(450,100);
    c.translate(320,480);c.rotate(-.11);
    star(192,'#080d1e');star(170,winter?'#47aaff':accent,12);star(126,accent,3);
    c.rotate(.11);c.translate(-320,-480);
    label('БАМ-БАМ!',770,60,'#fff',true);
    return sheet;
  }
  tape(0,103);tape(897,103);
  // Тиснение на запаянных торцах.
  for(let i=0;i<6;i++)for(const y of [10+i*8,946+i*8]){
    c.fillStyle='#02051983';c.fillRect(0,y,640,2.4);
    c.fillStyle='#ecffff85';c.fillRect(0,y+2.4,640,1.8);
  }
  c.fillStyle='#061027';c.fillRect(209,94,222,42);
  label('▼   Т Я Н И',124,24,accent);
  c.save();
  c.translate(320,375);
  if(winter){
    const glow=c.createRadialGradient(0,0,24,0,0,237);
    glow.addColorStop(0,'#31dfff');glow.addColorStop(1,'#156ed500');
    c.fillStyle=glow;c.fillRect(-280,-250,560,500);
    for(let i=0;i<12;i++){
      c.rotate(Math.PI/6);
      if(i%2===0){
        polygon([[0,-204],[-7,-190],[-4,-105],[4,-105],[7,-190]],'#efffff');
        for(const y of [146,117]){
          polygon([[-50,-y-33],[0,-y+2],[50,-y-33],[42,-y-16],[0,-y+17],[-42,-y-16]],ice);
        }
      }else polygon([[0,-182],[-9,-151],[0,-122],[9,-151]],'#9eefff');
    }
    for(const r of [98,105,215,220]){
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle='#c1ffff96';c.lineWidth=2;c.stroke();
    }
    c.save();
    c.fillStyle='#baf5ffbb';
    for(let i=0;i<120;i++){
      c.rotate(Math.PI/60);
      c.fillRect(-1,-211,2,i%5===0?13:5);
    }
    c.restore();
  }
  const r=winter?121:149;
  c.translate(3,13);star(r+14,'#03081b');c.translate(-3,-13);
  star(r+10,winter?'#deffff':'#080809');
  star(r,winter?'#1464eb':gradient(-r,r,['#fff8c0','#ffe568','#ffc126','#f49308']));
  if(winter){
    // У каждой грани собственный блик от серебристо-голубого до кобальта.
    const facets=['#48d7ff','#1763fa','#188aff','#1244cb','#156bfd',
      '#082b9c','#209bff','#1345de','#68deff','#2061fa'];
    for(let i=0;i<5;i++){
      for(const sign of [-1,1]){
        const side=facets[2*i+(sign===1?1:0)];
        const g=gradient(-r,0,[sign===1?'#287dff':'#c6fbff',side,sign===1?'#06258c':'#168bff']);
        polygon([[0,1],[0,-r],[sign*r*.257,-r*.354]],g);
      }
      c.rotate(Math.PI*2/5);
    }
    star(r-2,'#082a98',3);
    star(r-6,'#a4eaff',2);
  }
  c.restore();
  const logo=winter?'БАМ-БАМ!':'БАМ-ПАК';
  label(logo,690,94,'#020918',true);
  label(logo,678,94,winter?gradient(605,682,['#ffffbf','#ffdb44','#ffaf15']):'#fff',true);
  label(winter?'Н О В О Г О Д Н И Й   П А К':'5   К А Р Т    •    Э Х О - С Е Р И Я',733,24,winter?ice:'#b2b0af');
  if(winter){
    label('✦    2 0 2 7    ✦',830,52,'#fff',true);
    for(const x of [98,542]){
      c.fillStyle=ice;c.fillRect(x-36,809,72,3);
      polygon([[x,798],[x+10,810],[x,822],[x-10,810]],ice);
    }
  }else{
    c.fillStyle=gold;c.fillRect(204,764,232,86);
    label('⚡ '+PACK,827,54,'#0c0c11');
  }
  return sheet;
}
