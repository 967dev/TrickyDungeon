/* 07-cards.js — отрисовка карточки, гача, ролик вскрытия, экран колоды

   Часть скрипта, разрезанного из одного файла. ПОРЯДОК ПОДКЛЮЧЕНИЯ В
   index.html ЗНАЧИМ: это обычные скрипты, они выполняются подряд, и вместе
   дают ровно тот же порядок, что был в одном файле.

   Из этого следует ограничение: код, выполняющийся ПРИ ЗАГРУЗКЕ, не может
   звать функцию, объявленную в файле ниже — всплытие работает внутри одного
   скрипта, но не между ними. На момент разрезания таких обращений не было ни
   одного. Проверять при переносах.

   Глобали общие на все файлы: это не модули. Перевод на модули — отдельный
   шаг, он меняет семантику и ломает инструменты, которые водят игру через
   те же глобали. */

/* ================= рендер карточки ================= */
/* Подпись к значку стихии — всплывающая, для мыши. Имена те же, что в журнале
   боя и в справочнике. */
const ЭЛ_ПОДПИСЬ={fire:'ОГОНЬ',ice:'ЛЁД',volta:'ВОЛЬТА',ether:'ЭФИР',steel:'СТАЛЬ'};
const winterMark='<svg class="nyMark" aria-hidden="true" viewBox="-80 -23 160 46" fill="none">'+
  '<path d="M-78 0H-38M38 0H78" stroke="currentColor" opacity=".55"/>'+
  '<path d="M-39 0l6-2 6 2-6 2zM39 0l-6-2-6 2 6 2z" fill="currentColor"/>'+
  '<g stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+
  Array.from({length:6},(_,i)=>'<path transform="rotate('+60*i+')" d="M0 -3V-19M-5 -15L0 -10 5 -15M-3.5 -6L0 -8 3.5 -6"/>').join('')+
  '</g><path fill="white" d="M0 -5 4 0 0 5-4 0Z"/></svg>';

function cardHTML(c,opts={}){
  const hex=c.ult?'#ff3355':TIER_HEX[c.t];
  const stars='★'.repeat(c.t+1);
  const kw=(c.kw||[]).map(k=>k==='taunt'?'ТАУНТ':'РАШ').join(' · ');
  let eff='';
  if(c.eff){const e=c.eff;
    /* НОВЫЙ ВИД ЭФФЕКТА ВПИСЫВАЕТСЯ В ЧЕТЫРЕ МЕСТА: правила (rEffect),
       разбор карты (effDesc), строка журнала (effText) и вот этот короткий
       текст на лице карты. Про четвёртое легко забыть — так и вышло с
       «Зеркальным щитом»: карта с эффектом честно написала на себе «без
       эффекта». Теперь это ловит проверка в группе 15. */
    const names={dmg:'урон',healHero:'лечение',healAll:'лечение всем',draw:'взять карту',buff:'усиление',
      buffAll:'усиление всем',aoe:'по всем врагам',weaken:'ослабление',drain:'урон+лечение',mana:'+1 маны',
      reflect:'отражение'};
    eff=`${names[e.k]||''} ${e.v||''}${e.a?` (+${e.a}/+${e.h})`:''}`.trim()}
  /* Подписи под числами. Два цветных квадрата без подписи читались только
     тем, кто уже знает, что красный слева — сила удара: цвет и место
     конвенция, но конвенцию надо откуда-то узнать.

     АТАКА, а не УРОН, и это не вкусовщина. «Урон» стоял в двух местах разом и
     означал разное: подпись под числом 2 (сколько юнит бьёт каждый ход) и
     строка «урон 1» в рамке (разовый боевой клич при выходе). На Огнемётчике
     это читалось как ошибка — одно слово, два числа. Везде в игре, кроме этой
     подписи, оно и так называется атакой: и в обучении («3 атаки, 1
     здоровья»), и в справочнике («атака/здоровье»), и в описании заморозки
     («−1 атаки»). Так что выбивалась именно карта. */
  const atkHp=c.ty==='u'
    ?`<div class="cfAtkHp"><span><b class="a">${c.a}</b><i>АТАКА</i></span>`
      +`<span><b class="h">${c.h}</b><i>ЖИЗНИ</i></span>${c.winter?winterMark:""}</div>`:'';
  const holo=S.foil
    ? `<div class="holo"><i></i></div><div class="cShine"></div><div class="cScan"></div><div class="cGrain"></div>`
    : '';
  const art=CARD_ART.has(c.id);
  return `<div class="cWrap${c.winter?" winterCard":""} t${c.t}${c.ult?' sec':''}${S.foil?' foil':''}${opts.open?' open':''}" ${opts.noAnim?'style="animation:none"':''}>
   <div class="cFlip">
    <div class="cFace cBack">
      <span class="bTape"></span>
      <span class="bStar"><svg viewBox="0 0 100 100"><path d="M50 8 L60 37 L91 38 L66 57 L75 88 L50 69 L25 88 L34 57 L9 38 L40 37 Z"/></svg></span>
      <span class="bT">БАМ-БАМ!!</span>
    </div>
    <div class="cFace cFront${art?' art':''}" style="--tc:${hex}">
      ${art?`<div class="cfArtImg" style="background-image:url(art/cards/${c.id}.webp)"></div>`:''}
      ${holo}${c.winter?'<div class="nyRime" aria-hidden="true"></div>':""}
      ${/* Значок стихии. До появления цепочек стихия нигде на карте не была
            написана: цвет искр, звук выкладывания и эмблема на карте БЕЗ арта —
            вот и всё, а с артом не видно было и её. Теперь три карты одной
            стихии подряд решают бой, и знать стихию надо ДО того, как карта
            сыграна, а не после. */''}
      <div class="cfHead"><span class="cfCost">${c.c}</span>
        <span class="cfMeta"><span class="cfEl" data-el="${c.el}" title="${ЭЛ_ПОДПИСЬ[c.el]||''}">${svgWrap(EMB[c.el]||EMB.steel)}</span><span class="cfStars">${stars}</span></span></div>
      <div class="cfArt">${svgWrap(c.ty==='u'?(EMB[c.el]||EMB.steel):(EMB[spellIcon(c)]||EMB.boom))}</div>
      <div class="cfName">${c.n}</div>
      ${/* Коробка с эффектом теперь ВСЕГДА, и у бойца без способностей в ней
            написано, что способностей нет. Прежде она просто не рисовалась, и
            четыре карты из тридцати семи выглядели так, будто у них текст
            потерялся. «Без эффекта» — это не пустое место, это сведение: карта
            проверена, прятать в ней нечего. */''}
      <div class="cfText">${kw?`<span class="cfKw">${kw}.</span> `:''}${eff||(kw?'':'без эффекта')}</div>
      ${/* Голос карты — ТОЛЬКО в увеличенном виде (opts.fl). В руке, в колоде
            и в списке коллекции он мешает: там карту выбирают по цене, силе и
            эффекту, а лишняя строка курсивом отодвигает как раз их. Показываем
            его там, где карту РАССМАТРИВАЮТ: в разборе во время боя и в
            карточке из коллекции.
            Ставить его запасным вариантом описания, как было когда-то, тоже
            нельзя: тогда голос доставался одним лишь бойцам без эффекта, а на
            остальных 26 картах его не видел никто. */''}
      ${opts.fl&&c.fl?`<div class="cfFl">${c.fl}</div>`:''}
      ${atkHp}
      <div class="cfFoot"><span>${c.ty==='u'?'ЮНИТ':'ЭХО'}</span><span>${TIER_NAMES[c.t]}</span></div>
      ${opts.stk?`<div class="cfStk">${pick(c.stk||['!'])}</div>`:''}
    </div>
   </div>
  </div>`;
}
/* Карты, для которых нарисован арт. Остальные 27 продолжают рисоваться
   эмблемой — проверка по этому списку, а не попытка загрузить файл и
   обработать ошибку: несуществующий файл в background-image просто молча
   не покажется, и вместо карты был бы пустой прямоугольник. */
const CARD_ART=new Set([
  'lights','beauty','moroz',
  'r01','r02','r03','r04','r05','r06','r07','r08','s01','s02',
  'c01','c02','c03','c05','c08','c09','c11','s03','s04',
  /* третья партия, 2 сентября 2026 — тир ФРАКЦИЯ целиком */
  'c04','c06','c07','c10','c12','c13','s05','s06','s07',
  /* четвёртая партия, 3 сентября 2026 — тир ЛЕГЕНДА целиком, оба эха и
     секретный «Билет в Один Конец».
     На этом КОЛЛЕКЦИЯ ЗАКРЫТА: арт есть у всех 37 собираемых карт. Без него
     осталась одна zC0 «Перезарядка» — она обучающая, в коллекцию не попадает
     вовсе (noColl), и рисовать её незачем. */
  'L01','L02','L03','L04','L05','L06','s08','s09','X01',
  /* пятая партия, 9 сентября 2026 — первая партия стальных карт.
     Исходники пришли вертикальными, 1024×1536, и кадрировались под квадрат
     поштучно: у четырёх взято окно по вертикали, а «Зеркальный щит» вписан
     целиком с чёрными полями по бокам — у него остриё внизу, и срезать его
     значило бы испортить силуэт. */
  'c14','c15','s10','s11','L07',
]);
function spellIcon(c){return{dmg:'boom',reflect:'boom',healHero:'heal',healAll:'heal',draw:'card',buff:'up',buffAll:'up',aoe:'boom',weaken:'skull',drain:'skull',mana:'up'}[c.eff.k]||'boom'}

/* ================= гача ================= */
const BASE=[.7992,.1598,.0320,.0064,.0026];
/* Цена пака 150, а не 100. Замерено моделью на настоящей гаче: за полный
   первый проход акта (2775 искр с бонусами первой зачистки, плюс распыл
   дублей) при сотне выходило 34 пака, 169 карт и 2,8 ЛЕГЕНДЫ — то есть
   колода из легенд собиралась за один заход, а она, по отдельному замеру,
   превращает середину акта в коридор: 97/95/93/89 побед против 88/86/80/69
   средней колодой.
   При 150 выходит 20 паков и 1,7 легенды. Полнота коллекции при этом почти
   не меняется (69% против 59%) — цена вообще слабо на неё влияет, зато на
   легенды влияет вдвое. Резать награды за бои дало бы то же число, но
   ощущается хуже: победа над боссом должна платить щедро.
   Гарант (PITY_HARD) не трогаем: он и так почти не срабатывает — счётчик
   сбрасывается, когда легенда приходит сама. Работает мягкий с 55-й карты. */
const PITY_START=55,PITY_HARD=90,ULTRA_IN=.10,PACK=150;
/* Сколько искр даёт распыление лишней карты каждого тира.
   Считать эти числа надо против ФАКТИЧЕСКИХ частот, а не против BASE:
   гарант вытягивает ЛЕГЕНДУ с 0.64% до 2.03%, втрое, и подбор «на глаз» по
   базовым ставкам промахивается в разы. При старых [30,90,260,900,2600]
   средний пак возвращал 341 искру при цене 100 — печатал по +241 из воздуха,
   и бои теряли смысл. Сейчас возврат ≈63 при цене 100: пак остаётся стоком,
   искры приходят с рейдов, а распылить легенду всё ещё событие (два пака).
   Правишь BASE или PITY_* — пересчитывай и это. */
const DUST=[4,18,55,200,600];
function legChance(p){if(p>=PITY_HARD)return 1;if(p<PITY_START)return BASE[4];
  return BASE[4]+(1-BASE[4])*Math.pow((p-(PITY_START-1))/(PITY_HARD-(PITY_START-1)),2.6)}
function rollOne(){
  const pL=legChance(S.gacha.pity),scale=(1-pL)/(1-BASE[4]),r=Math.random();
  let tier=4,acc=0;
  for(let t=0;t<4;t++){acc+=BASE[t]*scale;if(r<acc){tier=t;break}}
  if(tier===4)S.gacha.pity=0;else S.gacha.pity++;
  let card;
  if(tier===4)card=(Math.random()<ULTRA_IN)?byId('X01'):pick(CARDS.filter(c=>c.t===3&&!c.ult&&!c.winter));
  else card=pick(CARDS.filter(c=>c.t===tier&&!c.noColl&&!c.winter));
  return card}
// Резервный ролик для устройств без WebGL 2.
const PACK_VIDEO='art/pack-open.mp4', PACK_VIDEO_CUT=4.6;
let packVid=null,packVidDead=false;
function primePackVideo(){
  /* Заходя в ларёк, просим догрузиться ещё раз. preload="auto" —
     всего лишь пожелание, и Safari его игнорирует: до жеста пользователя
     файл может не качаться вовсе. Поэтому ролик оказывался не готов ровно
     тогда, когда он нужен. load() на уже готовом элементе безвреден. */
  /* load() ровно один раз. Повторный вызов бросает уже скачанное и тянет
     822 КБ заново — а сюда заходят при каждом показе ларька. */
  if(packVid){
    if(!packVidDead&&!packVid.__pulled&&packVid.readyState<3){
      packVid.__pulled=1;crumb('догружаю-ролик');try{packVid.load()}catch(e){}
    }
    return;
  }
  const v=document.createElement('video');
  v.src=PACK_VIDEO;
  v.muted=true;                 /* у ролика своя дорожка, но звук у нас свой,
                                   процедурный, и он завязан на настройку S.snd */
  v.playsInline=true;v.preload='auto';v.setAttribute('playsinline','');
  v.className='pVid';v.style.display='none';
  crumb('ролик-создан');
  v.addEventListener('error',()=>{packVidDead=true});
  packVid=v;
}
/* Готовность спрашиваем у элемента, а не храним флаг, взведённый по
   canplaythrough. Это событие можно попросту не поймать — оно одноразовое и
   браузер вправе выстрелить им до навешивания слушателя или придержать в
   фоновой вкладке. Один пропуск — и ролик не включится уже никогда, молча.
   readyState>=3 (HAVE_FUTURE_DATA) отвечает по факту в любой момент. */
function packVidReady(){
  return !!(packVid&&!packVidDead&&!packVid.error&&packVid.readyState>=3);
}
function playPackVideo(pk,r,done){
  const zone=$('#gZone');
  if(!zone){done();return}
  const v=packVid,zr=zone.getBoundingClientRect();
  /* Пачка занимает 74.80% ширины кадра и начинается на 13.16% — растягиваем
     кадр так, чтобы эти 74.80% стали шириной статичной пачки, и сдвигаем
     влево-вверх на её отступы внутри кадра. Тогда переход со статики на
     ролик происходит без единого пикселя смещения. */
  /* Соотношение берём у самого файла, а не константой: ролик уже один раз
     пережали (1246x1662 -> 720x960), и зашитое число пережило бы это молча,
     разъехавшись с вёрсткой. Доли положения пачки в кадре от разрешения не
     зависят, поэтому их пережатие не трогает. */
  const ar=(v.videoWidth&&v.videoHeight)?v.videoWidth/v.videoHeight:0.75;
  const VW=r.width/0.7480, VH=VW/ar;
  v.style.display='';v.style.width=VW+'px';v.style.height=VH+'px';
  v.style.left=(r.left-zr.left-0.1316*VW)+'px';
  v.style.top=(r.top-zr.top-0.0517*VH)+'px';
  try{v.currentTime=0}catch(e){}
  zone.appendChild(v);
  const fade=document.createElement('div');
  fade.className='pVidFade';
  fade.style.cssText+=`left:${v.style.left};top:${v.style.top};width:${VW}px;height:${VH}px`;
  zone.appendChild(fade);
  zone.classList.add('vid');
  crumb('ролик-пошёл');
  pk.style.visibility='hidden';
  const skip=document.createElement('div');
  skip.className='pVidSkip';skip.textContent='тап — пропустить';
  skip.style.left=(r.left-zr.left+r.width/2)+'px';
  skip.style.top=(r.top-zr.top+r.height+10)+'px';
  skip.style.bottom='auto';
  zone.appendChild(skip);
  let fired=false,cleanup=null;
  zone.stopVideo=()=>finish();
  const finish=()=>{
    if(fired)return;fired=true;
    clearInterval(watch);if(cleanup)cleanup();
    try{v.pause()}catch(e){}
    v.remove();skip.remove();fade.remove();zone.classList.remove('vid');
    v.style.display='none';
    /* Видимость пачке НЕ возвращаем: ролик заканчивается вспышкой, и
       вернувшаяся статичная пачка мелькала одним кадром перед самыми
       картами — тот самый топорный рывок. */
    done();
  };
  /* Склейка по currentTime, а не по 'ended': последние 0.4с ролика — уже
     полностью засвеченный кадр, ждать их значит держать паузу впустую.
     Тот же таймер сторожит простой. Webview ставит медиа на паузу, когда
     приложение уходит в фон, — а в Telegram это происходит постоянно. Без
     сторожа игрок вернулся бы к застывшему кадру навсегда: искры списаны,
     карт нет, следующий пак заблокирован флагом tearing. Пробуем снять с
     паузы один раз, и если время всё равно не пошло — показываем карты. */
  let last=-1,stall=0,armed=false;
  const t0=performance.now();
  /* Абсолютный предел поверх счётчика простоя. Без него дёрганое
     воспроизведение растягивает ожидание как угодно долго: каждая попытка
     снять с паузы чуть двигает время, счётчик простоя обнуляется, и цикл
     начинается заново — замерено 7.7с вместо ожидаемых двух. Ролик обязан
     уложиться в свою длительность с запасом, иначе показываем карты. */
  const DEADLINE=(PACK_VIDEO_CUT+2.5)*1000;
  const watch=setInterval(()=>{
    const el=performance.now()-t0;
    if(el>DEADLINE){finish();return}
    /* Пока не убедились, что перемотка в ноль применилась, проверять порог
       склейки нельзя: элемент один на все паки, и со второго раза currentTime
       ещё держит значение с прошлого показа — сторож видел «уже досмотрено» и
       рубил ролик через 60мс. Взводимся, только увидев время в начале. */
    if(!armed){if(v.currentTime<.5)armed=true;else return}
    if(v.currentTime>=PACK_VIDEO_CUT){finish();return}
    /* Совсем не стартовал за полторы секунды — считаем ролик нерабочим и не
       держим игрока до общего предела. */
    if(el>1500&&v.currentTime<.1){finish();return}
    if(v.currentTime>last+.01){last=v.currentTime;stall=0;return}
    stall++;
    if(stall===12){const p=v.play();if(p&&p.catch)p.catch(()=>{})}   /* ~0.7с простоя */
    if(stall>=34)finish();                                            /* ~2с подряд — сдаёмся */
  },60);
  v.addEventListener('ended',finish,{once:true});
  v.addEventListener('click',finish);
  /* Отдельно ловим возврат из фона: не ждать сторожа лишнюю секунду. */
  const onVis=()=>{if(!document.hidden&&!fired&&v.paused){const p=v.play();if(p&&p.catch)p.catch(()=>{})}};
  document.addEventListener('visibilitychange',onVis);
  cleanup=()=>document.removeEventListener('visibilitychange',onVis);
  const pr=v.play();
  if(pr&&pr.catch)pr.catch(()=>finish());
}

/* ================= колода ================= */
/* ФИЛЬТР КОЛЛЕКЦИИ. Раньше здесь стояла одна строка кнопок по редкости — и
   всё. Стихии не было вовсе, хотя колоду собирают как раз под неё: цепочка
   решает поздние бои, а перебирать сорок карт и вспоминать, кто какого цвета,
   невозможно. Карт уже 42 и будет сотня.

   Списками, а не кнопками, потому что осей стало пять. Кнопками это на
   телефоне съело бы пол-экрана, а тремя списками укладывается в строку. */
const dФ={эл:'',тир:'',ум:'',поиск:'',мои:false,вколоде:false};
/* Умения сведены в ГРУППЫ, а не по видам эффектов: игрок ищет «чем бить» и
   «чем лечить», а не `drain` против `reflect`. */
const dУМЕНИЯ=[
  ['taunt','ТАУНТ'],['rush','РАШ'],
  ['урон','урон'],['площадь','по площади'],['лечение','лечение'],
  ['добор','добор карт'],['усиление','усиление'],
];
function dПодходит(c,умение){
  if(umenieПусто(умение))return true;
  const k=c.eff&&c.eff.k;
  switch(умение){
    case 'taunt':   return !!(c.kw&&c.kw.includes('taunt'));
    case 'rush':    return !!(c.kw&&c.kw.includes('rush'));
    case 'урон':    return k==='dmg'||k==='drain'||k==='reflect';
    case 'площадь': return k==='aoe';
    case 'лечение': return k==='healHero'||k==='healAll';
    case 'добор':   return k==='draw';
    case 'усиление':return k==='buff'||k==='buffAll';
  }
  return true;
}
const umenieПусто=v=>!v;
function deckCount(id){return S.deck.filter(x=>x===id).length}

/* Панель строится ОДИН РАЗ. Пересобирать её на каждую перерисовку нельзя:
   поле поиска теряло бы фокус после каждой набранной буквы, и напечатать в
   нём больше одного знака было бы невозможно. Меняется только сетка. */
function строитьФильтр(){
  const о=(зн,им,выбр)=>`<option value="${зн}"${зн===выбр?' selected':''}>${им}</option>`;
  const эл=(typeof ЭЛ_ИМЯ!=='undefined')?ЭЛ_ИМЯ:{};
  $('#dFilters').innerHTML=`
    <div class="dФРяд">
      <input id="dПоиск" class="dПоиск" type="search" placeholder="поиск по имени"
        autocomplete="off" value="${dФ.поиск.replace(/"/g,'&quot;')}">
    </div>
    <div class="dФРяд">
      <select id="dЭл" class="dСел" aria-label="Стихия">
        ${о('','ВСЕ СТИХИИ',dФ.эл)}
        ${Object.keys(эл).map(k=>о(k,эл[k],dФ.эл)).join('')}
      </select>
      <select id="dТир" class="dСел" aria-label="Редкость">
        ${о('','ЛЮБАЯ РЕДКОСТЬ',dФ.тир)}
        ${TIER_NAMES.map((n,i)=>о(String(i),n,dФ.тир)).join('')}
      </select>
      <select id="dУм" class="dСел" aria-label="Умение">
        ${о('','ЛЮБОЕ УМЕНИЕ',dФ.ум)}
        ${dУМЕНИЯ.map(u=>о(u[0],u[1],dФ.ум)).join('')}
      </select>
    </div>
    <div class="dФРяд">
      <label class="dГал"><input type="checkbox" id="dМои"${dФ.мои?' checked':''}> только мои</label>
      <label class="dГал"><input type="checkbox" id="dВК"${dФ.вколоде?' checked':''}> только в колоде</label>
      <button class="chip" id="dСброс">СБРОСИТЬ</button>
      <span class="dПоказано" id="dПоказано"></span>
    </div>`;
  const перерисовать=()=>{sfx.ui();рисоватьСетку()};
  $('#dЭл').onchange=e=>{dФ.эл=e.target.value;перерисовать()};
  $('#dТир').onchange=e=>{dФ.тир=e.target.value;перерисовать()};
  $('#dУм').onchange=e=>{dФ.ум=e.target.value;перерисовать()};
  $('#dМои').onchange=e=>{dФ.мои=e.target.checked;перерисовать()};
  $('#dВК').onchange=e=>{dФ.вколоде=e.target.checked;перерисовать()};
  /* На ввод — БЕЗ звука: он щёлкал бы на каждую букву. */
  $('#dПоиск').oninput=e=>{dФ.поиск=e.target.value;рисоватьСетку()};
  $('#dСброс').onclick=()=>{
    dФ.эл=dФ.тир=dФ.ум=dФ.поиск='';dФ.мои=dФ.вколоде=false;
    sfx.ui();строитьФильтр();рисоватьСетку();
  };
}
function видноВСетке(c){
  const have=S.inv[c.id]||0;
  if(dФ.мои&&!have)return false;
  if(dФ.вколоде&&!deckCount(c.id))return false;
  if(dФ.эл&&c.el!==dФ.эл)return false;
  if(dФ.тир!==''&&c.t!==+dФ.тир)return false;
  if(!dПодходит(c,dФ.ум))return false;
  if(dФ.поиск&&c.n.toLowerCase().indexOf(dФ.поиск.trim().toLowerCase())<0)return false;
  return true;
}
function renderDeck(){
  $('#dSub').textContent=`коллекция ${Object.keys(S.inv).length}/${COLLECTIBLE.length} карт`;
  if(!$('#dПоиск'))строитьФильтр();
  const sp=surplus();
  $('#dDust').innerHTML=sp.cards
    ? `<button class="btn pri" id="dDustBtn">РАСПЫЛИТЬ ЛИШНИЕ · +${fmtN(sp.sparks)} ⚡</button>
       <span class="dDustT">${sp.cards} шт · сверх двух копий · искры на паки</span>`
    : `<span class="dDustT">лишних копий нет · искры дают рейды</span>`;
  if(sp.cards)$('#dDustBtn').onclick=dustSurplus;
  рисоватьСетку();
  renderDeckSide();
}

/* Только сетка и счётчик. Отдельно от renderDeck, потому что фильтр меняет
   ИМЕННО ЭТО: перерисовывать заодно и панель — значит выбивать фокус из поля
   поиска на каждой букве. */
function рисоватьСетку(){
  let видно=0;
  $('#dGrid').innerHTML=COLLECTIBLE.map(c=>{
    const have=S.inv[c.id]||0,inDeck=deckCount(c.id);
    if(!видноВСетке(c))return '';
    видно++;
    const full=inDeck>=Math.min(have,2);
    /* open только у своих карт: без него cardHTML показывает рубашку, и чужая
       карта не выдаёт о себе вообще ничего. Отдельной заглушки рисовать не
       нужно — она уже нарисована. */
    return `<div class="dCard ${have?'':'locked'} ${inDeck?'sel':''}" data-id="${c.id}">
      ${have>1?`<span class="dCnt ${have>2?'extra':''}">×${have}</span>`:''}
      ${inDeck?`<span class="dIn">${inDeck}</span>`:''}
      ${cardHTML(c,{open:have?1:0,noAnim:1})}
      ${have?`<button class="dAdd ${full?'rem':''}" data-add="${c.id}"
        aria-label="${full?'Убрать из колоды':'В колоду'}">${full?'−':'+'}</button>`
           :`<span class="dLock">ЗАКРЫТО</span>`}
    </div>`}).join('');
  $$('#dGrid .dCard').forEach(el=>{
    /* Клик по карте открывает её крупно, а не кладёт в колоду. Режим
       «просмотр/выбор» для этого не нужен: набор колоды переехал на кнопку
       в углу карточки, и оба действия остались по одному касанию — просто
       у каждого своя цель. Режим пришлось бы помнить, и половина нажатий
       уходила бы «не туда». */
    el.onclick=()=>openCardView(el.dataset.id);
  });
  $$('#dGrid .dAdd').forEach(b=>b.onclick=e=>{
    e.stopPropagation();          /* иначе следом откроется просмотр */
    toggleDeck(b.dataset.add);
  });
  /* Сколько осталось после отсева. Без этой строки пустой экран читается как
     поломка, а не как «под такой отбор ничего нет». */
  const п=$('#dПоказано');
  if(п)п.textContent=видно===COLLECTIBLE.length
    ? `все ${COLLECTIBLE.length} ${plural(COLLECTIBLE.length,'карта','карты','карт')}`
    : `показано ${видно} из ${COLLECTIBLE.length}`;
  const сетка=$('#dGrid');
  if(сетка&&!видно)сетка.innerHTML=`<div class="dПусто">Под такой отбор карт нет.<br>
    Сбрось фильтр или ослабь условия.</div>`;
}
/* Лишние копии — всё сверх двух: третью в колоду всё равно не положить,
   поэтому она мертвый груз, пока её не распылят. Распыляем только излишек,
   первые две копии не трогаем никогда — потерять играбельную карту одним
   промахом по кнопке на телефоне было бы слишком дорого. */
function surplus(){
  return COLLECTIBLE.reduce((a,c)=>{
    const n=(S.inv[c.id]||0)-2;
    return n>0?{cards:a.cards+n,sparks:a.sparks+n*DUST[c.t]}:a},{cards:0,sparks:0});
}
function dustSurplus(){
  const s=surplus();
  if(!s.cards){toast('Лишних карт нет',1);return}
  for(const c of COLLECTIBLE)if((S.inv[c.id]||0)>2)S.inv[c.id]=2;
  S.sparks+=s.sparks;save();
  sfx.sparks();PF.notify('success');
  toast(`Распылено ${s.cards} карт: +${fmtN(s.sparks)} искр`);
  renderDeck();
}
