// Первый момент после 31 января по Москве. Уже полученные паки остаются.
const winterOffer={
  price:300, chance:.20, guarantee:6,
  resetRule:'Любая зимняя карта, даже повторная, обнуляет счётчик гаранта.',
  ends:Date.parse('2027-02-01T00:00:00+03:00'),
  active(){return Date.now()<this.ends},
  onEnd(callback){
    const remaining=this.ends-Date.now();
    if(remaining<=0){callback();return}
    // В браузере предельная задержка таймера меньше продолжительности акции.
    setTimeout(()=>this.onEnd(callback),Math.min(remaining,2147483647));
  },
  roll(misses){
    if(misses<this.guarantee-1&&Math.random()>=this.chance)return null;
    const r=Math.random();
    return r<.6?'lights':r<.8?'beauty':'moroz';
  }
};

// Общие данные для карты, новеллы и проверки баланса.
const winterRounds=[
  {hp:34,difficulty:'боевая',desc:'Пришёл за бесплатным паком.',
   time:'19:00',who:'ОЛИВЬЕ_БЕЗ_ГОРОШКА',foe:'olivier',pre:[
    ['t','Подожди, это реально ты?!'],
    ['m','А кто?','what'],
    ['t','Да я же видел, как ты ШШ на прошлом турнире {обыграла|обыграл}!'],
    ['t','Я за тебя весь финал болел!'],
    ['t','Для меня вообще честь с тобой сыграть.'],
    ['m','Спасибо! Только ты это…'],
    ['m','Сегодня тоже за меня болей.'],
    ['th','У меня что, уже и фанаты есть?!']
  ]},
  {hp:34,difficulty:'злая',desc:'На любое оскорбление желает счастья в личной жизни.',
   time:'19:30',who:'Снегурочка.exe',foe:'snow',pre:[
    ['t','Да, конечно, вот ваш текст в молодёжном оформлении:'],
    ['t','Привет, бро! Откуда такая хайповая колода??010101'],
    ['th','«Вот ваш текст»?.. Не {поняла|понял}. Это бот, что ли?'],
    ['th','А ну-ка…'],
    ['m','Лучше напиши мне рецепт голубцов.','what'],
    ['t','Конечно! Смешайте фарш с рисом и обжаренным луком.'],
    ['t','Заверните начинку в размягчённые капустные листья. Тушите в томатном соусе до готовности.'],
    ['t','А мандарин у вас на столе можно оставить на десерт. Приятного аппетита!'],
    ['th','Зачем сюда вообще кто-то регистрирует ботов?']
  ]},
  {hp:35,difficulty:'злая',desc:'Знает, какая карта у тебя следующая.',
   time:'20:00',who:'Трезвый_Водитель'},
  {hp:34,difficulty:'злая',desc:'Подарки только послушным. Список уже готов.',
   time:'20:30',who:'Дед Морозов',foe:'frost',pre:[
    ['t','А вот тебе никакого подарка НЕ БУДЕТ!'],
    ['m','Здрасьте и вам.','what'],
    ['t','Ты сюда вообще зачем {пришла|пришёл}?!'],
    ['t','На прошлом турнире мало было?!'],
    ['t','{Пришла|Пришёл} тут своё превосходство почувствовать?!'],
    ['m','А у тебя-то борода точно из ваты.','angry'],
    ['m','Ты себя вообще в зеркало видел?'],
    ['m','Вылитый вор-домушник, переодетый в Деда Мороза.','angry']
  ]}
];
const winterFoes=[
  {skill:.75,deck:'r01 r01 r04 r04 r05 r05 c02 c02 c05 c05 c13 s05 s05 r03 r08 c11 c11 lights lights s02'.split(' ')},
  {skill:.86,deck:'c11 c11 r08 c06 lights lights s04 s04 s07 s07 L01 L03 r06 r06 c04 c08 c10 c10 s01 s01'.split(' ')},
  {skill:.93,deck:'r01 r01 r02 r02 c14 c14 c01 c01 c12 c15 s10 s10 s03 L07 beauty L01 r05 r06 c05 s01'.split(' ')},
  {skill:1,deck:'r07 c03 c07 c07 s06 s06 moroz moroz c04 c10 c10 s01 s01 lights c11 c08 beauty L01 s08 L05'.split(' ')}
].map((s,i)=>({...s,winter:true,round:i,hp:winterRounds[i].hp,n:winterRounds[i].who,pool:3,
  boss:i===3,ic:i===0?"guest":"skull",лицо:[null,"art/winter/snow.png",null,"art/winter/frost.png"][i]}));
// Четыре кадра после победы. Общие для обоих героев.
const winterEnding=[
  {a:5,m:'joy',l:[['t','Есть! И кто там кому подарка не даст?']]},
  {a:5,m:'joy',l:[['t','Всё-таки хорошо, что я сюда {пришла|пришёл}. Хоть немного {развеялась|развеялся} перед Новым годом.']]},

  {a:6,m:'joy',l:[['t','Проиграл и с позором выставлен за дверь со всеми шмотками)']]},
  {a:6,l:[['t','А этих двоих я в зале не {видела|видел}… Сколько у них тут Дедов Морозов?']]},
  {a:6,l:[['t','Да, наверное, реквизит с турнира собирают. Мне-то какое дело?']]},

  {a:7,l:[]},
  {a:7,m:'surp',l:[['t','ОХРЕНЕТЬ!!!']]},
  {a:7,m:'surp',l:[['t','Это сейчас полиция в грузовик влетела?!']]},
  {a:7,m:'surp',l:[['t','Стоп… Это что, БАМ-паки?!']]},

  {a:8,l:[['c','Добрый вечер. Вы видели, кто выносил коробки из кафе?']]},
  {a:8,l:[['g','Три Деда Мороза.']]},
  {a:8,l:[['c','Кого-нибудь из них сможете опознать?']]},
  {a:8,l:[['g','Ну, с тем, который в очках, я минут пять назад в финале {играла|играл}.']]},
  {a:8,l:[['c','Тогда задержитесь, пожалуйста. Вы будете свидетелем по делу о хищении средств гранта.']]},
  {a:8,m:'surp',l:[['g','Какого ещё гранта?!']]},
  {a:8,l:[['c','ООО «Новогоднее чудо» получило из бюджета грант на проведение турнира.']]},
  {a:8,l:[['c','На эти деньги купили подарки и БАМ-паки для призового фонда. Всё это должны были разыграть среди игроков.']]},
  {a:8,m:'surp',l:[['g','То есть это наш призовой фонд сейчас по всей улице валяется?!']]},
  {a:8,l:[['c','Да. Организаторы собирались отчитаться, что всё раздали, а сами хотели забрать всё себе.']]},
  {a:8,l:[['c','А вам что-нибудь вручили?']]},
  {a:8,l:[['g','Нет. Мне ещё до финала сказали, что никакого подарка не будет.']]},
  {a:8,l:[['c','Кто вам это сказал?']]},
  {a:8,l:[['g','Дед Мороз.']]}
];

SCENES.winterIntro={winter:true,id:"winterIntro",
  art:'art/winter/ny', герои:[1],
  foe:'ПОЛИЦЕЙСКИЙ',лицоC:'art/winter/witness.png',
  caps:{1:'Вечер в комнате',2:'За окном городские службы развешивают гирлянды',
    3:'Заснеженная улица по дороге в кафе',4:'Вход в БАМ-Кофе',5:'Турнирные столы в зале',
    6:'Морозов с двумя Дедами Морозами грузит коробки в фургон',
    7:'Полицейская машина врезается в грузовик. На снег сыплются БАМ-паки.',
    8:'Полицейский с блокнотом подходит к выходу из кафе'},
  beats:[
    {a:1,l:[['t','И когда только столько времени прошло… Вроде вчера с ШШ в финале {играла|играл}.']]},
    {a:1,m:'surp',l:[['t','Так, стоп. До Нового года пять дней?!']]},
    {a:1,l:[['t','Весь город снегом завалило. Витрины в гирляндах, окна в гирляндах… Даже у меня над кроватью гирлянда.']]},
    {a:1,l:[],note:true},
    {a:2,m:'surp',l:[['t','О, это же совсем рядом!']]},
    {a:2,l:[['t','Вот и нашлось развлечение. Турнир любительский, надеюсь, потеть особо не придётся…']]},
    {a:2,m:'joy',l:[['t','Чемпион выдвигается за новым титулом!']]},
    {a:3,l:[['n','27 декабря. В тот же вечер.']]},
    {a:4,l:[['t','В конце концов, главное же участие.']]},
    {a:5,l:[['t','Так, а сколько паков за первое место дают?']]},
      ]
};
SCENES.winterEnd={...SCENES.winterIntro,id:"winterEnd",beats:winterEnding};

const winterClub={winter:true,акт:'winter',блоб:2,x:67,y:63,ш:'39%',узк:{x:58,y:25,ш:'69%'}};
// На телефоне кафе занимает собственный ряд между базой и актом 2.
// На широкой карте освобождаем место справа для вывески и ёлки.
const winterDistricts={
  2:{x:52,y:17,ш:'21%'},3:{x:83,y:18,ш:'23%'},
  4:{x:32,y:59,ш:'18%'},5:{x:11.5,y:69,ш:'17%'},6:{x:34,y:85,ш:'19%'}
};
function winterPlace(place,narrow){
  if(place.winter)return place;
  if(!narrow)return {...place,...winterDistricts[place.акт]};
  if(place.акт===1)return {...place,y:7.5};
  return {...place,x:100-place.x,y:41+(place.акт-2)*13};
}
function winterUnlocked(){
  const raids=рейдыАкта(1);
  return winterOffer.active()&&raids.length>0&&raids.every(i=>S.done[i]);
}
function drawWinterClub(city){
  city.insertAdjacentHTML('beforeend',`
    <button id="cafe" class="mapDist open" aria-label="БАМ-Кофе. Открыть новогодний турнир" aria-haspopup="dialog">
      <span class="mdEdge"></span>
      <span class="mdArt"><img src="art/winter/club.webp" alt="" draggable="false"></span>
      <svg class="cafeLights" viewBox="0 0 360 70" aria-hidden="true">
        <path d="M5 45 Q84 -14 173 17 Q259 53 353 26" fill="none" stroke="#131319" stroke-width="4"/>
      </svg>
      <span class="mdTag">СПЕЦАКТ</span>
      <span class="mdName">БАМ! И НОВЫЙ ГОД</span>
      <span class="mdSub">БАМ-КОФЕ · 27 ДЕКАБРЯ</span>
    </button>`);
  const cafe=city.querySelector('#cafe');
  cafe.style.setProperty('--блоб',БЛОБЫ[winterClub.блоб]);
  const wire=cafe.querySelector('path');
  const palette=['#ffc94a','#ff5e76','#67ddff','#ffc94a','#66efb2'];
  for(let i=0;i<19;i++){
    const {x,y}=wire.getPointAtLength(wire.getTotalLength()*(i+.5)/19);
    const star=i===9;
    const color=star?'#ffdf67':palette[i%palette.length];
    wire.parentNode.insertAdjacentHTML('beforeend',
      '<g transform="translate('+x+' '+y+')"><path d="M0 0v9" stroke="#151522" stroke-width="2"/>'+
      '<g class="lamp" style="color:'+color+';animation-delay:-'+i*.73+'s">'+
      (star?'<path fill="currentColor" stroke="#fff9cd" d="M0 6 3 12 10 13 5 18 6 25 0 21 -6 25 -5 18 -10 13 -3 12Z"/>':
        '<ellipse cy="10" rx="3.3" ry="4.3" fill="currentColor"/><circle cy="9" cx="-1" r="1.25" fill="#fff"/>')+
      '</g></g>');
  }
  return cafe;
}

function winterRow(r,i){
  const done=i<S.winterWins;
  const locked=i>S.winterWins;
  const boss=i===winterRounds.length-1;
  const number='<span class="mqN">'+(i+1)+'</span>';
  if(locked)return '<div class="mQuest lock" aria-disabled="true">'+number+
    '<div class="mqC"><div class="mqName">???</div><div class="mqDesc">Сначала зачисти предыдущий.</div></div>'+
    '<span class="mqSeal">ЗАКРЫТО</span></div>';
  const chat=r.pre?'<button class="mqChat '+(chatSeen('winter'+i,'pre')?'':'nw')+
    '" aria-label="БАМ-ЧАТ · '+r.who+'">✆</button>':'';
  return '<div class="mQuest '+(done?'done':'now')+(boss?' boss':'')+'" data-round="'+i+'">'+number+
    '<div class="mqC"><div class="mqName">'+r.who+'</div><div class="mqDesc">'+r.desc+'</div>'+
    '<div class="mqMeta">'+r.time+' · '+r.hp+' хп · ии: '+r.difficulty+(boss?' · БОСС':'')+'</div></div>'+
    chat+'<button class="mqGo">'+(done?'ЕЩЁ РАЗ':'В БОЙ')+'</button></div>';
}


for(const [i,r] of winterRounds.entries()){
  if(!r.pre)continue;
  CHATS['winter'+i]={...r,winter:true};
  if(r.foe!=='olivier')CHAT_FACE[r.foe]={calm:winterFoes[i].лицо};
}
function winterNotice(){
  const el=document.createElement('div');
  el.id='winterNotice';
  el.className='chNote';
  el.innerHTML='<div class="chPhone"><div class="chNotch"></div>'+
    '<div class="chNoteS">БАМ-ЧАТ · сейчас</div>'+
    '<div class="chNoteN">Предновогодний любительский турнир в БАМ-Кофе!</div>'+
    '<p>Регистрируйтесь и выигрывайте новогодние БАМ-паки!</p>'+
    '<button class="btn pri">Далее ▶</button></div>';
  $('#scr-story').append(el);
  el.onclick=e=>{e.stopPropagation();el.remove();vnNext()};
  requestAnimationFrame(()=>{el.classList.add('on');el.querySelector('button').focus()});
  sfx.ui();
}
function winterMap(){
  МАП.выбран=winterUnlocked()?winterClub:null;
  go('stages');
}
function showWinterPanel(){
  if(!winterUnlocked()){мЗакрытьПанель();return}
  const wins=S.winterWins;
  $('#mpAct').textContent='СПЕЦАКТ · БАМ-КОФЕ · 27 ДЕКАБРЯ';
  $('#mpTitle').textContent='БАМ! И НОВЫЙ ГОД';
  $('#mpCount').textContent='4 боя · '+wins+'/4 зачищено';
  const story=(id,title)=>'<button class="mpStory" data-winter-scene="'+id+'"><span class="msT">'+title+'</span><span class="msS">катсцена · пересмотреть</span></button>';
  $('#mpStoryBox').innerHTML=(S.scenes.winterIntro?story('winterIntro','За пять дней до Нового года'):'')+
    (wins===4?story('winterEnd','После турнира'):'');
  for(const b of $$('#mpStoryBox button'))b.onclick=()=>startScene(b.dataset.winterScene,winterMap);
  const nudge=$('#mpNudge');
  nudge.innerHTML='<button class="winterPrize">'+(wins===4?'3 БАМ-пака получены · В ларёк ►':'За первую победу в финале · 3 зимних пака')+'</button>';
  nudge.onclick=()=>openWinterShop();
  const list=$('#mpList');
  list.innerHTML=winterRounds.slice(0,wins+2).map(winterRow).join('');
  for(const row of list.querySelectorAll('[data-round]')){
    const i=Number(row.dataset.round);
    row.onclick=e=>{
      if(e.target.closest('.mqChat'))openChat('winter'+i,'pre',null);
      else enterWinterRound(i);
    };
  }
  мСцена().classList.add('open');
  const current=list.querySelector('.now')||list.lastElementChild;
  if(current)list.scrollTop=Math.max(0,current.offsetTop+current.offsetHeight-list.clientHeight+12);
}
function enterWinterRound(i){
  if(!winterUnlocked()||!winterFoes[i]||i>S.winterWins)return;
  if(S.deck.length!==20){toast('Собери колоду из 20 карт!',1);go('deck');return}
  const fight=()=>{
    if(CUR!=='stages'||!winterUnlocked())return;
    vnLoad(winterFoes[i].n.toUpperCase(),900,()=>{
      if(CUR==='stages'&&winterUnlocked())startBattle(winterFoes[i]);
    });
  };
  const chat=()=>{
    const k='winter'+i;
    if(!chatSeen(k,'pre')&&chatNote(k,'pre',fight))return;
    fight();
  };
  if(!S.scenes.winterIntro)startScene('winterIntro',()=>{winterMap();chat()});
  else chat();
}
function finishWinterBattle(battle,win,forfeit){
  const i=battle.st.round;
  // Начатый бой можно завершить после закрытия турнира, выдача призов уже закончена.
  const first=win&&i===S.winterWins&&winterOffer.active();
  const final=i===winterFoes.length-1;
  if(win)S.stats.wins++;
  if(first){
    S.winterWins++;
    if(final)S.winterPacks+=3;
  }
  save();
  if(win)sfx.win();else sfx.lose();
  PF.notify(win?'success':'error');
  setMood(win?'joy':'sad',3200);
  позже(()=>{
    if(B!==battle||CUR!=='battle')return;
    const box=document.createElement('div');
    box.className='bResult';
    box.innerHTML='<div class="bResBox"><div class="bResT '+(win?'win':'lose')+'">'+
      (win?'ПОБЕДА!!':forfeit?'ОТСТУПЛЕНИЕ':'ПРОВАЛ')+'</div><div class="bResS">'+
      winterFoes[i].n+' · '+S.winterWins+'/4'+(first&&final?' · <b>+3 зимних БАМ-пака</b>':'')+
      (winterOffer.active()?'':' · Турнир завершён')+
      '</div><div class="bResB">'+(win&&!final&&winterOffer.active()?'<button class="btn pri" id="rNext">ДАЛЬШЕ ►</button>':'')+
      (first&&final?'<button class="btn pri" id="rEnd">ПРОДОЛЖЕНИЕ ►</button>':'')+
      (winterOffer.active()?'<button class="btn" id="rRetry">ЕЩЁ РАЗ</button><button class="btn" id="rCafe">К ТУРНИРУ</button>':'')+
      '<button class="btn" id="rMenu">В МЕНЮ</button></div></div>';
    document.body.append(box);
    box.onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      box.remove();B=null;
      function after(){
        if(button.id==='rMenu'){go('menu');return}
        winterMap();
        if(button.id==='rRetry')enterWinterRound(i);
        if(button.id==='rNext')enterWinterRound(i+1);
      }
      if(first&&final)startScene('winterEnd',after);else after();
    };
  },900);
}

function installWinterMenu(){
  const banner=$('#winterBanner'),details=$('#event'),portrait=$('#portrait');
  $('#mTiles').before(banner);
  banner.hidden=!winterOffer.active();
  $('#price').textContent=winterOffer.price;
  $('#odds').textContent='В паке 5 карт. Шанс получить зимнюю — '+winterOffer.chance*100+
    '%. После пяти паков подряд без неё шестой гарантирует зимнюю карту. '+winterOffer.resetRule;
  banner.onclick=()=>{
    const hand=$('#winterCards');
    hand.replaceChildren();
    for(const c of COLLECTIBLE.filter(c=>c.winter)){
      const box=document.createElement('button');
      box.className='packSlot';
      box.setAttribute('aria-label','Рассмотреть арт · '+c.n);
      box.style.setProperty('--tc',TIER_HEX[c.t]);
      box.innerHTML=cardHTML(c,{open:1,fl:1,noAnim:1})+
        '<small>'+ЭЛ_ПОДПИСЬ[c.el]+' · '+TIER_NAMES[c.t]+(S.inv[c.id]?' · ×'+S.inv[c.id]:'')+'</small>';
      hand.append(box);
      cvWireTilt(box);
      box.onclick=()=>{
        const img=portrait.querySelector('img');
        img.alt=c.n;img.src='art/cards/'+c.id+'.webp';
        portrait.showModal();
      };
    }
    details.showModal();details.scrollTop=0;
  };
  $('#winterCode').onclick=()=>{
    details.close();go('settings');
    $('#prCode').value='BAM2027';$('#prCode').focus();
  };
  $('#winterPlay').onclick=()=>{
    details.close();
    if(!winterUnlocked())toast('БАМ-Кофе откроется после первого акта');
    winterMap();
  };
  $('#winterShop').onclick=()=>{details.close();openWinterShop()};
  details.querySelector('.close').onclick=()=>details.close();
  portrait.onclick=()=>portrait.close();
  winterOffer.onEnd(()=>{
    banner.hidden=true;
    portrait.close();details.close();
    $('.winterMenu').hidden=true;
    if(CUR==='stages')renderStages();
    if(CUR==='gacha'&&!tearing&&$('#gZone'))renderGacha(!!S.winterPacks);
  });
}
installWinterMenu();
