// Оба вида паков используют одну сцену и общий экран раскрытия карт.
let tearing=false, winterTab=false, packFrame=0, packRenderer;
const packCanvas=document.createElement('canvas'), packBacks={};
function leavePackShop(){
  cancelAnimationFrame(packFrame);
  if(tearing)toast('Пак вскрыт — 5 карт в коллекции');
  crumb('ok-ушёл');
  tearing=false;
  winterTab=false;
  const zone=$('#gZone');
  $('#gBody').replaceChildren();
  zone?.stopVideo?.();
}
function openWinterShop(){
  winterTab=true;
  go('gacha');
}
function buyWinterPack(){
  if(tearing||!winterOffer.active()||S.sparks<winterOffer.price)return false;
  S.sparks-=winterOffer.price;
  S.winterPacks++;
  save();
  return true;
}
// Списываем и выдаём в одном сохранении, даже если игрок сразу закроет игру.
function issuePack(winter){
  if(winter?S.winterPacks<1:S.sparks<PACK)return null;
  let special=null;
  if(winter){
    S.winterPacks--;
    special=winterOffer.roll(S.winterMisses);
    S.winterMisses=special?0:S.winterMisses+1;
  }else S.sparks-=PACK;
  const slot=special?Math.floor(Math.random()*5):-1;
  const items=Array.from({length:5},(_,i)=>{
    const card=i===slot?byId(special):rollOne();
    const had=S.inv[card.id]||0;
    S.inv[card.id]=Math.min(INV_CAP,had+1);
    return {...card,_extra:had>=2};
  });
  S.gacha.packs++;
  S.stats.packs++;
  save();
  return items;
}
function renderGacha(winter=winterTab){
  if(tearing)return;
  cancelAnimationFrame(packFrame);
  const active=winterOffer.active(), seasonal=active||S.winterPacks>0;
  winterTab=winter=!!(winter&&seasonal);
  const price=winter?winterOffer.price:PACK;
  const ready=winter?S.winterPacks>0:S.sparks>=price;
  const action=winter?'Вскрыть один пак':'Вскрыть за ⚡ '+price;
  const body=$('#gBody');
  body.classList.toggle('icy',winter);
  document.body.classList.toggle('winterScene',winter);
  $('#tbPack').textContent=winter&&!active?'зимний пак · 5 карт':'пак: 5 карт · '+price+' искр';
  $('#gTok').textContent=fmtN(S.sparks);
  body.innerHTML=`<div class="packShop">
    ${seasonal?`<div class="packTabs">
      <button class="btn ${winter?'':'pri'}" id="gBase">Обычный</button>
      <button class="btn ${winter?'pri':''}" id="gWinter">❄ Зимний · ${S.winterPacks}</button>
    </div>`:''}
    <div class="gZone" id="gZone">
      <div class="pkRays"></div>
      <button id="pack" aria-label="${action}" ${ready?'':'disabled'}></button>
    </div>
    <div class="packInfo">
      <div class="gActions">
        ${ready?`<button class="btn pri" id="gOpen">${action}</button>`:winter?'':'Мало искр — зачисти рейд!'}
        ${winter&&active?`<button class="btn ${ready?'':'pri'}" id="gBuy" ${S.sparks<price?'disabled':''}>Купить за ⚡ ${price}</button>`:''}
      </div>
      ${winter?`<b>В запасе: ${S.winterPacks} · Зимний гарант ${S.winterMisses}/${winterOffer.guarantee}</b>
        <div class="packProgress">${Array.from({length:winterOffer.guarantee},(_,i)=>`<i class="${i<S.winterMisses?'lit':''}"></i>`).join('')}</div>
        <p>${S.winterMisses===winterOffer.guarantee-1?'В следующем зимнем паке точно будет зимняя карта!':'Шанс на зимнюю карту — '+winterOffer.chance*100+'% за пак. После пяти промахов шестой пак гарантирует её.'} ${winterOffer.resetRule}</p>
        <p>${active?'В продаже до 31 января 2027 включительно (МСК).':'Продажа завершена. Можно открыть оставшиеся паки.'}</p>`:
        `<div class="gPity">гарант: <b>${S.gacha.pity}/${PITY_HARD}</b>${S.gacha.pity>=PITY_START?' · шанс растёт!':''}</div>`}
    </div></div>`;
  if(seasonal){
    $('#gBase').onclick=()=>renderGacha(false);
    $('#gWinter').onclick=()=>renderGacha(true);
  }
  if($('#gBuy'))$('#gBuy').onclick=()=>{buyWinterPack();renderGacha(true)};
  wirePack(winter);
  crumb('ларёк-готов');
}

function wirePack(winter){
  const pk=$('#pack'),zone=$('#gZone');
  let rip=null,x=0,y=0,down=null,last=0;
  if(packRenderer===undefined){
    try{packRenderer=createPackScene(packCanvas)}
    catch(e){packRenderer=null}
  }
  function frame(now){
    if(!zone.isConnected||CUR!=='gacha')return;
    const t=rip?(now-rip.start)/1000:0;
    if(rip&&(!packRenderer||t>=2.64)){rip.done();return}
    if(rip||now-last>32){
      packRenderer(winter,t,now/1000,x,y);
      last=now;
    }
    packFrame=requestAnimationFrame(frame);
  }
  if(packRenderer){
    pk.before(packCanvas);
    frame(performance.now());
  }else{
    pk.className='pack';
    pk.innerHTML='<span class="pPrice">⚡ '+(winter?winterOffer.price:PACK)+'</span>';
    primePackVideo();
  }
  function open(){
    if(tearing||pk.disabled||!zone.isConnected)return;
    const items=issuePack(winter);
    if(!items)return;
    tearing=true;
    $('#gTok').textContent=fmtN(S.sparks);
    for(const b of $$('#gBody button'))b.disabled=true;
    zone.parentElement.classList.add('ripping');
    const done=()=>{
      if(!zone.isConnected||CUR!=='gacha')return;
      tearing=false;
      cancelAnimationFrame(packFrame);
      revealPack(items,winter);
    };
    crumb('пак-вскрыт');
    sfx.tear();PF.hit('heavy');
    if(!S.anim){done();return}
    if(packRenderer){x=y=0;rip={start:performance.now(),done}}
    else if(packVidReady())playPackVideo(pk,pk.getBoundingClientRect(),done);
    else setTimeout(done,400);
  }
  if($('#gOpen'))$('#gOpen').onclick=open;
  pk.onclick=open;
  pk.onpointerdown=e=>{
    if(pk.disabled||e.button!==0)return;
    pk.setPointerCapture(e.pointerId);
    down=[e.clientX,e.clientY];
  };
  pk.onpointermove=e=>{
    if(tearing)return;
    const r=pk.getBoundingClientRect();
    x=(e.clientX-r.left)/r.width*2-1;
    y=(e.clientY-r.top)/r.height*2-1;
    if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>42)open();
  };
  pk.onpointerup=pk.onpointerleave=pk.onpointercancel=()=>{down=null;x=y=0};
}
packCanvas.addEventListener('webglcontextlost',()=>{
  packRenderer=null;
  if(!tearing&&packCanvas.isConnected)renderGacha();
});

function revealPack(items,winter){
  const holder=$('#gBody');
  crumb('ok-карты');
  packBacks[winter]??=packPrint(winter,true).toDataURL();
  holder.style.setProperty('--packBack','url('+packBacks[winter]+')');
  holder.innerHTML=`<div class="packResults">
    <div class="gHand" id="gHand">${items.map((c,i)=>`<button class="packSlot" aria-label="Карта ${i+1}">${cardHTML(c,{fl:1,noAnim:1})}</button>`).join('')}</div>
    <div class="packReset" role="status"></div>
    <div class="gActions">
      <button class="btn pri" id="gAll">ОТКРЫТЬ ВСЕ</button>
      <button class="btn" id="gAgain">ЕЩЁ ПАК</button>
      <button class="btn" id="gDone">ЗАБРАТЬ</button>
    </div></div>`;
  holder.scrollTop=0;
  const cards=[...holder.querySelectorAll('.cWrap')];
  const extras=new Set();
  let extraTimer;
  function reveal(w,i){
    if(!w.isConnected||w.classList.contains('open'))return;
    w.classList.add('open');
    const c=items[i];
    w.parentElement.setAttribute('aria-label',c.n);
    PF.hit(c.t>=3?'heavy':c.t>=2?'medium':'light');
    tone(220+i*90,.1,{v:.06});
    sfx.play(c.t);
    const r=w.getBoundingClientRect();
    burst(r.left+r.width/2,r.top+r.height/2,fxCols(c.t),10+c.t*8,.8+c.t*.3);
    if(c.t>=3)bang(c.t===4?'ГРААЛЬ!!':'ЛЕГЕНДА!!',50,30);
    if(c.ult){sfx.secret();shake(document.body);burst(innerWidth/2,innerHeight/2,fxCols(4),80,2)}
    if(c.winter)holder.querySelector('.packReset').textContent='Выпала зимняя карта! Счётчик гаранта обнулён.';
    if(c._extra&&!extras.has(i)){
      extras.add(i);
      clearTimeout(extraTimer);
      extraTimer=setTimeout(()=>{
        if(w.isConnected)toast(extras.size===1?c.n+' — лишняя, распыли в коллекции':
          'Лишних карт: '+extras.size+'. Можно распылить в коллекции.');
      },400);
    }
    if(cards.every(card=>card.classList.contains('open')))$('#gAll').disabled=true;
  }
  cards.forEach((w,i)=>{
    const slot=w.parentElement;
    w.querySelector('.cBack').replaceChildren();
    cvWireTilt(slot);
    slot.onclick=()=>{
      if(w.classList.contains('open')){
        w.classList.remove('open');$('#gAll').disabled=false;
        slot.setAttribute('aria-label','Карта '+(i+1));sfx.ui();
      }else reveal(w,i);
    };
  });
  $('#gAll').onclick=()=>{
    $('#gAll').disabled=true;
    let delay=0;
    cards.forEach((w,i)=>{if(!w.classList.contains('open'))setTimeout(()=>reveal(w,i),delay++*160)});
  };
  $('#gAgain').onclick=()=>renderGacha(winter);
  $('#gDone').onclick=()=>go('menu');
}
