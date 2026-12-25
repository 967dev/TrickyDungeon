/* 12-training.js — режиссёр обучения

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

/* ================= тренировка: режиссёр =================
   Шаг описывает: что говорит бот, что подсвечено и по какому условию шаг
   считается выполненным. Условие — предикат по состоянию боя, а не
   подписка на клик: игрок может добиться того же разными путями (перетащить
   карту или тапнуть и нажать «Разыграть»), и обучение не должно от этого
   зависеть. Предикат проверяется после каждой перерисовки боя — renderBattle
   и так зовётся после любого изменения состояния.
   Ввод режем перехватчиком в фазе всплытия-вниз (capture): всё, что вне
   подсвеченного элемента и кнопки выхода, гасится. Это надёжнее «дырки» в
   оверлее — не зависит от контекстов наложения и работает с drag'ом. */
let TR=null;
const TR_GATED=['pointerdown','mousedown','touchstart','click'];

/* Индекс карты в руке по id — рука меняется, номера плывут, привязываться
   к позиции нельзя. */
function trHand(id){return B?B.p.hand.indexOf(id):-1}
function trCard(id){const i=trHand(id);return i<0?null:document.querySelector(`#bHand .hCard[data-i="${i}"]`)}
function trOnBoard(id){return B&&B.p.board.some(u=>u.card.id===id)}
/* Конкретный юнит на поле, а не «первый попавшийся». На шаге про размен
   подсветка обязана указывать на Стрелка с РАШем, а `#rowP .unit` вернул бы
   Гончую — она стоит первой, и игрок бил бы не тем. */
function trUnit(id){
  if(!B)return null;
  const u=B.p.board.find(x=>x.card.id===id);
  return u?document.querySelector(`#rowP .unit[data-uid="${u.uid}"]`):null;
}

function trSteps(){return [
{t:'Так. Ты <b>новенький</b>. Я — <b>БОТ-КАРТЁЖНИК</b>, сдаю карты на этих турнирах с самого первого. Один бой — и ты знаешь правила. Садись.',btn:'ДАВАЙ'},

{t:'Вот <b>ты</b>. Сердце — это здоровье, у тебя <b>30</b>. Упадёт до нуля — бой проигран.',at:'#pStats'},

{t:'А это <b>соперник</b>. У него <b>14</b> — я подобрал полегче. Задача одна: <b>сбить его здоровье до нуля</b> раньше, чем он твоё.',at:'#bTop'},

{t:'Жёлтые ромбы — <b>мана</b>. Ей платят за карты. Сейчас у тебя <b>одна</b>, и каждый ход прибавляется ещё одна, до десяти. Поэтому сначала играют дешёвым, а тяжёлое ждёт своего хода.',at:'#pManaBox'},

{t:'Это <b>рука</b>. Жёлтая рамка — маны хватает, серая — нет. Тапни <b>«Перезарядку»</b>: покажу, как смотреть карту вблизи.',
 at:()=>trCard('zC0'),until:()=>!!document.querySelector('.insCard')},

{t:'Крупный вид: слева сверху цена, внизу — что карта делает. <b>«Перезарядка»</b> стоит <b>0</b> и даёт <b>+1 маны прямо сейчас</b>. Жми <b>«РАЗЫГРАТЬ»</b>.',
 /* Подсвечиваем весь инспектор, а не .insCard: кнопки лежат в соседнем
    .insBtns, и при подсветке одной карточки нажать «РАЗЫГРАТЬ» было нельзя. */
 at:'.insView',until:()=>B&&B.p.mana>=2&&trHand('zC0')<0},

{t:'Ромбов стало <b>два</b>. Ход первый, а играешь как на втором — из таких мелочей победы и складываются.',at:'#pManaBox'},

{t:'Перетащи <b>«Гончую Террас»</b> из руки на свою половину поля.',
 at:()=>trCard('r01'),to:'#rowP',until:()=>trOnBoard('r01')},

{t:'Стоит. Но <b>бить она сегодня не будет</b>: юнит в ход выхода отдыхает, потому и выглядит тускло. Со следующего хода — свободен.',at:'#rowP'},

{t:'Одна мана осталась. «Искру» прибережём. Жми <b>«КОНЕЦ ХОДА»</b>.',
 at:'#bEnd',until:()=>B&&B.eTurn>=1},

{t:'Выставил <b>Патрульного</b>: 2 атаки, 3 здоровья и <span class="kw">ТАУНТ</span>. Это стена — <b>пока он жив, бить можно только его</b>. Ни мимо, ни в лицо. На этом ломаются все новички.',at:'#rowE'},

{t:'Ломать стену будем правильно. <b>Сыграй «Стрелка Сирен»</b> — 2 маны, 3 атаки, 1 здоровья.',
 at:()=>trCard('r06'),to:'#rowP',until:()=>trOnBoard('r06')},

{t:'На нём <span class="kw">РАШ</span>: он <b>бьёт в тот же ход, когда вышел</b>. Единственное исключение из правила отдыха.',at:'#rowP'},

{t:'<b>Перетащи Стрелка на Патрульного.</b> Оба погибнут, зато стены больше нет. Это <b>размен</b>.',
 at:()=>trUnit('r06'),to:'#rowE .unit',until:()=>B&&B.e.board.length===0},

{t:'Путь свободен! <b>Тащи Гончую на верхнюю панель</b> — соперник потеряет 2 здоровья.',
 at:()=>trUnit('r01'),to:'#bTop',until:()=>B&&B.e.hp<=12},

{t:'<b>12.</b> Вот и вся арифметика: ставишь дешёвое, меняешь с умом, остаток урона уводишь в героя. Заканчивай ход.',
 at:'#bEnd',until:()=>B&&B.eTurn>=2},

{t:'Огрызнулся. Ничего, у тебя <b>три маны</b>. <b>Сыграй «Курсанта Аркадия»</b> — 3/3, крепкий парень без фокусов.',
 at:()=>trCard('r04'),to:'#rowP',until:()=>trOnBoard('r04')},

/* Между Курсантом и Искрой ОБЯЗАН стоять конец хода, и это не украшение.
   Курсант стоит 3, на третьем ходу маны ровно 3 — после него ноль. А Искра
   стоит 1, и шаг «брось её в панель» становился невыполнимым: обучение
   намертво вставало на восемнадцатом шаге. Ход кончается — на следующем маны
   четыре, и на Искру хватает. */
{t:'И снова пусто. Жми <b>«КОНЕЦ ХОДА»</b> — на следующем маны будет <b>четыре</b>.',
 at:'#bEnd',until:()=>B&&B.eTurn>=3},

/* Ждём, что Искра УШЛА ИЗ РУКИ, а не что у врага стало мало здоровья. По
   здоровью шаг закрывался чужой работой: на четвёртом ходу и Гончая, и Курсант
   уже могут бить, и двенадцать превращались в десять сами собой — заклятие
   игрок при этом так и не трогал, а урок считался пройденным. */
{t:'Брось <b>«Искру» на верхнюю панель</b>. За 1 ману это эхо-заклятие сразу нанесёт 2 урона.',
 at:()=>trCard('s01'),to:'#bTop',until:()=>B&&trHand('s01')<0},

/* Шаг про цепочки — ТЕКСТОМ, без упражнения. Прогонять здесь полноценный залп
   некуда: рука обучения расписана под пять предыдущих уроков, и три карты
   одной стихии подряд в ней не складываются. Зато счётчик прямо сейчас горит
   единицей после «Искры» — на него и показываем, дальше игрок разберётся сам.
   Запасной якорь на случай, если полоска почему-то скрыта: пустая цель дала бы
   рамку нулевого размера, и шаг выглядел бы сломанным. */
{t:'Последнее. У каждой карты есть <b>стихия</b> — вот её значок и счётчик. Сыграешь <b>три карты одной стихии подряд</b> — стихия сработает: огонь жжёт вражеское поле, лёд закрывает тебя от урона, сталь делает юнита неуязвимым. Карта не в цвет обрывает набор. Что даёт каждая — в справочнике: кнопка <b>«?»</b> рядом с журналом боя.',
 at:()=>{const b=document.querySelector('#pChain');return (b&&!b.hidden)?b:document.querySelector('#pStats')}},

/* Про замену руки — текстом и в конце. Показать её здесь нельзя: в тренировке
   рука расписана сценарием, и менять в ней нечего. Но встретить механику
   впервые в настоящем бою, без единого слова заранее, — значит не понять, что
   от тебя хотят. */
{t:'И то, чего в тренировке не было. <b>Колода тасуется заново перед каждым боем</b>, поэтому перед настоящим боем тебе покажут стартовую руку и дадут <b>вернуть в колоду до двух карт</b> — взамен придут другие. Карта уходит обратно в колоду, так что может вернуться и та же.',
 btn:'ПОНЯТНО'},

{t:'Вот и всё, что нужно знать: <b>мана растёт каждый ход, юнит выходит и отдыхает, ТАУНТ держит, РАШ бьёт сразу, заклятия летят куда скажешь, три карты одной стихии дают залп</b>. Дальше — сам.',
 btn:'ДОБИТЬ ЕГО'},

{t:'Добивай. Я не мешаю — жми что хочешь. Как закончишь, забирай <b>искры</b> и иди в настоящий рейд.',btn:'ПОНЯЛ'},
]}


function trEl(sel){return typeof sel==='function'?sel():(sel?document.querySelector(sel):null)}

/* Карта руки, на которую показываем, выдвигается из веера (.trPick в CSS).
   Иначе подсказка указывает на то, что нельзя нажать: в веере карте
   принадлежит полоска шириной 43px, а её нарисованный центр стоит ровно на
   правом краю этой полоски — палец, нацеленный в середину карты, попадает на
   соседку. Мимо подсвеченного шлюз глушит касание молча, и шаг выглядит
   сломанным: карта не отвечает вообще. Ровно это и приехало в отчёте с
   телефона про «Перезарядку».
   Класс снимается со ВСЕХ прочих карт, а не только с прошлой цели: руку
   пересобирает renderBattle целиком, узлы новые, ссылку на прошлую держать
   бесполезно. */
function trPick(карта){
  for(const n of document.querySelectorAll('#bHand .hCard.trPick'))
    if(n!==карта)n.classList.remove('trPick');
  if(карта)карта.classList.add('trPick');
}

function trBlock(e){
  /* Любая ошибка внутри должна ПРОПУСКАТЬ событие, а не глотать его. Один
     раз здесь уже был невалидный селектор, обработчик падал — и именно
     поэтому блокировка не работала. Но симметричная беда хуже: если он
     упадёт после stopPropagation, заблокированным окажется всё приложение.
     Поэтому вся логика в try, а на исключении — молча пропускаем. */
  try{ trBlockInner(e) }catch(err){ try{console.warn('[bbduel] шлюз обучения',err)}catch(_){} }
}
function trBlockInner(e){
  if(!TR||!TR.armed)return;
  const t=e.target;
  if(t.closest&&(t.closest('.trSay')||t.closest('.trBot')))return;   /* пузырь свой */
  /* Инспектор пропускаем всегда. Он открывается только тапом по разрешённой
     карте, но его кнопки в разрешённую зону не входили — и если игрок на шаге
     «перетащи карту» вместо перетаскивания тапал по ней, окно открывалось и
     закрывалось уже нечем: ни «РАЗЫГРАТЬ», ни «ЗАКРЫТЬ» не нажимались. */
  if(t.closest&&t.closest('.iWrap,#saveWarning,#saveDialog'))return;
  const allow=TR.allow&&trEl(TR.allow);
  // При выборе тапом второй тап направлен в цель, а не в исходную карту.
  const step=TR.steps[TR.i];
  if(B?.sel&&!TR.pending&&step.to&&trEl(step.to)?.contains(t))return;
  /* Ровно два условия: сам разрешённый элемент или что-то внутри него.
     Раньше тут была ещё склейка селектора по id, и на элементе без id
     получалось невалидное «# » — closest бросал исключение, перехватчик
     падал и пропускал ВСЁ. Блокировка не работала вообще. */
  if(allow&&(t===allow||allow.contains(t)))return;
  e.stopPropagation();e.preventDefault();
}

/* Отрисовка разделена намеренно.
   trRender — только при смене шага: текст, кнопка, что разрешено нажимать.
   trPlace — геометрия, каждый тик. Раньше это была одна функция, и рамка
   пересчитывалась лишь на шагах с условием: renderBattle перестраивает руку
   целиком, старый элемент отваливается, и рамка оставалась висеть на пустом
   месте. Плюс пересборка кнопки «ДАЛЬШЕ» на каждом тике могла увести клик
   из-под пальца. */
function trRender(){
  if(!TR)return;
  const st=TR.steps[TR.i];if(!st)return;
  const say=TR.say;
  for(const node of [say,TR.bot,TR.ring])node.classList.toggle('trGuide',!!st.to);
  say.querySelector('.trTxt').innerHTML=st.t;
  say.querySelector('.trStep').textContent=`${TR.i+1} / ${TR.steps.length}`;
  const btns=say.querySelector('.trBtns');
  const old=btns.querySelector('.btn');if(old)old.remove();
  if(!st.until){                       /* информационный шаг — ведём кнопкой */
    const b=document.createElement('button');
    b.className='btn pri';b.textContent=st.btn||'ДАЛЬШЕ ►';
    b.onclick=()=>{sfx.ui();trNext()};
    btns.insertBefore(b,btns.firstChild);
  }
  TR.allow=st.until?st.at:null;
  trPlace();
}

const trHits=(a,b)=>!(a.right<b.left||a.left>b.right||a.bottom<b.top||a.top>b.bottom);
function trBubbleBox(){
  const s=TR.say.getBoundingClientRect(),b=TR.bot.getBoundingClientRect();
  return {left:Math.min(s.left,b.left),right:Math.max(s.right,b.right),
          top:Math.min(s.top,b.top),bottom:Math.max(s.bottom,b.bottom)};
}
function trSide(top){TR.say.classList.toggle('top',top);TR.bot.classList.toggle('top',top)}

// Подсказка занимает самый большой свободный промежуток. На низком
// экране он может оказаться под обеими целями или над ними.
function trGuidePlace(src,dst){
  const [a,b]=src.top<dst.top?[src,dst]:[dst,src];
  const spaces=[[0,a.top],[a.bottom,b.top],[Math.max(a.bottom,b.bottom),innerHeight]];
  const [y0,y1]=spaces.sort((x,y)=>(y[1]-y[0])-(x[1]-x[0]))[0];
  const height=Math.max(TR.say.offsetHeight,TR.bot.offsetHeight);
  const y=clamp((y0+y1-height)/2,4,Math.max(4,innerHeight-height-4));
  for(const node of [TR.say,TR.bot])node.style.setProperty('--guide-y',Math.round(y)+'px');
  // Два выреза в одном слое затемнения. Тени двух обычных рамок
  // перекрыли бы друг друга и затемнили обе подсказки.
  const hole=r=>{
    const l=r.left+'px',t=r.top+'px',w=r.right+'px',h=r.bottom+'px';
    return l+' '+t+','+w+' '+t+','+w+' '+h+','+l+' '+h+','+l+' '+t+',0 0';
  };
  TR.ov.style.clipPath='polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,'+hole(src)+','+hole(dst)+')';
  Object.assign(TR.aim.style,{left:dst.left+'px',top:dst.top+'px',
    width:dst.width+'px',height:dst.height+'px'});
}

function trPlace(){
  if(!TR)return;
  const st=TR.steps[TR.i];if(!st)return;
  const el=st.at?trEl(st.at):null;
  /* Выдвигаем ЗДЕСЬ, а не в trRender: renderBattle пересобирает руку целиком
     и класс теряется вместе со старым узлом, а сюда мы попадаем и после
     каждой перерисовки, и каждый тик. */
  trPick(el&&el.classList&&el.classList.contains('hCard')?el:null);
  const r=el&&el.getBoundingClientRect();
  const dst=st.to&&trEl(st.to)?.getBoundingClientRect();
  const pair=!!(r?.width&&r.height&&dst?.width&&dst.height);
  TR.aim.hidden=!pair;
  if(!pair)TR.ov.style.clipPath='';
  /* Цели нет или она схлопнута (элемент пересоздан и ещё не разложен) —
     затемняем экран целиком, рамку прячем: лучше честное затемнение, чем
     рамка вокруг пустоты. */
  if(!r||!r.width||!r.height){
    TR.ring.classList.add('off');TR.ov.classList.remove('off');return;
  }
  TR.ov.classList.toggle('off',!pair);
  TR.ring.classList.remove('off');
  const pad=6;
  TR.ring.style.left=(r.left-pad)+'px';TR.ring.style.top=(r.top-pad)+'px';
  TR.ring.style.width=(r.width+pad*2)+'px';TR.ring.style.height=(r.height+pad*2)+'px';
  if(pair){trGuidePlace(r,dst);return}
  /* Куда убрать бота с репликой, чтобы не закрывать то, на что показываем.
     Решение считается от положения цели, а не от текущей стороны пузыря —
     иначе он бы дёргался туда-сюда на каждом тике. Проверяем замером, а не
     порогом по высоте: пузырь с ботом занимает заметный угол экрана, и
     «цель в нижней половине» ещё не значит, что он её накрыл. */
  const ringR={left:r.left-pad,right:r.right+pad,top:r.top-pad,bottom:r.bottom+pad};
  const want=(r.top+r.height/2)>innerHeight*.5;
  trSide(want);
  if(trHits(trBubbleBox(),ringR)){
    trSide(!want);
    if(trHits(trBubbleBox(),ringR))trSide(want);   /* мешает с обеих — берём предпочтительную */
  }
}

function trNext(){
  if(!TR)return;
  const st=TR.steps[TR.i];
  if(st&&st.go)try{st.go()}catch(e){}
  TR.i++;
  if(TR.i>=TR.steps.length){trFinish();return}
  trRender();
  trCheck();
}

/* Шаг с условием может оказаться уже выполненным (игрок опередил подсказку) —
   тогда проматываем сразу, иначе обучение зависнет на готовом требовании. */
function trCheck(){
  if(!TR||TR.done)return;
  const st=TR.steps[TR.i];
  if(!st)return;
  trPlace();
  if(!st.until||TR.pending)return;
  let ok=false;try{ok=!!st.until()}catch(e){ok=false}
  if(!ok)return;
  /* Между выполнением условия и переходом есть пауза, чтобы игрок увидел
     результат своего действия. Всё это время нельзя держать разрешённой
     старую цель: на шаге «тапни карту» инспектор уже открыт, а кнопка
     «РАЗЫГРАТЬ» в нём ещё заблокирована — нажатие просто не срабатывает и
     выглядит поломкой. Поэтому сразу отдаём разрешение следующему шагу. */
  TR.pending=true;
  const nxt=TR.steps[TR.i+1];
  TR.allow=nxt&&nxt.until?nxt.at:null;
  setTimeout(()=>{
    if(!TR||TR.done)return;
    TR.pending=false;
    if(TR.steps[TR.i]===st)trNext();
  },st.pause||520);
}

function startTraining(){
  stopTraining(true);
  const ov=document.createElement('div');ov.className='trOv';
  const ring=document.createElement('div');ring.className='trRing off';
  const aim=document.createElement('div');aim.className='trAim';aim.hidden=true;
  const bot=document.createElement('div');bot.className='trBot';
  bot.innerHTML=`<div class="trBotArt">
      <img src="art/bot.webp" alt="БОТ-КАРТЁЖНИК" draggable="false">
      <span class="trEye sp"></span><span class="trEye cl"></span>
    </div>`;
  const say=document.createElement('div');say.className='trSay';
  say.innerHTML=`<div class="trWho">БОТ-КАРТЁЖНИК · DEALER UNIT-07</div>
    <div class="trTxt"></div>
    <div class="trBtns"><button class="trQuit">покинуть тренировку</button>
      <span class="trStep"></span></div>`;
  document.body.append(ov,ring,aim,bot,say);
  say.querySelector('.trQuit').onclick=()=>{
    sfx.ui();
    if(confirm('Выйти из тренировки? Бой прервётся.')){stopTraining();finish(false,true)}
  };
  TR={steps:trSteps(),i:0,armed:true,allow:null,ov,ring,aim,bot,say,done:false,pending:false,tick:0};
  /* renderBattle зовётся только на изменение состояния боя, а часть условий
     смотрит на интерфейс (открылся ли инспектор). Такие шаги без опроса
     висли бы вечно. 200мс — незаметно на глаз и дёшево. */
  TR.tick=setInterval(()=>{
    /* Исключение в предикате шага или в раскладке не должно ни ронять тик,
       ни оставлять обучение с навешенным шлюзом: ловим и идём дальше. */
    try{ if(TR)trCheck() }catch(e){ try{console.warn('[bbduel] тик обучения',e)}catch(_){} }
  },200);
  /* Гасим только то, что НАЧИНАЕТ взаимодействие. pointerup/pointermove
     трогать нельзя: драг вешает их на window и получает целью то, над чем
     отпустили палец, а не карту — заблокировав их, мы бы сломали как раз
     перетаскивание карты на поле, которому и учим. Начать запрещённое
     действие всё равно нечем, а click гасится отдельно: блокировка
     pointerdown его не отменяет. */
  for(const ev of TR_GATED)document.addEventListener(ev,trBlock,true);
  addEventListener('resize',trPlace);
  trRender();trCheck();
}

function stopTraining(silent){
  if(!TR)return;
  TR.done=true;TR.armed=false;
  if(TR.tick)clearInterval(TR.tick);
  for(const ev of TR_GATED)document.removeEventListener(ev,trBlock,true);
  removeEventListener('resize',trPlace);
  for(const n of [TR.ov,TR.ring,TR.aim,TR.bot,TR.say])if(n&&n.parentNode)n.remove();
  trPick(null);            /* иначе выдвинутая карта останется торчать из веера */
  TR=null;
  if(!silent)closeInspector();
}

function trFinish(){
  /* Последний шаг отработал — снимаем блокировку и отдаём бой игроку.
     Добивание он делает сам, победа приходит обычным путём. */
  stopTraining();
}
