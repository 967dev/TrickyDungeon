/* Ручной перенос профиля. Версия файла независима от версии игрового сейва.
   Комнаты, снимки боя, данные Telegram и журнал ошибок сюда не входят. */
const PROFILE_LIMIT=64*1024, PROFILE_PREV='bbduel_before_import';
let profileImported=false;

function profileText(s){
  const profile={};
  for(const key of Object.keys(DEF))profile[key]=s[key];
  return JSON.stringify({format:'bbduel',version:1,profile});
}

function readProfile(text){
  const fail=msg=>{throw new Error(msg||'Данные профиля повреждены. Выбери другую копию.')};
  if(text.length>PROFILE_LIMIT||new Blob([text]).size>PROFILE_LIMIT)fail('Копия больше 64 КБ.');
  let file;
  try{file=JSON.parse(text)}catch(e){fail('Не удалось прочитать JSON. Проверь файл или скопируй текст целиком.')}
  const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const int=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  if(!record(file))fail();
  // Разрешаем также прежний JSON из ключа bbduel, до появления экспорта.
  const wrapped=own(file,'format')||own(file,'version')||own(file,'profile');
  if(wrapped&&(file.format!=='bbduel'||file.version!==1))fail('Неизвестный формат копии.');
  const d=wrapped?file.profile:file;
  if(!record(d)||!int(d.v,SCHEMA))fail('Эта версия профиля не поддерживается.');
  if(Object.keys(d).some(k=>!own(DEF,k)))fail();
  for(const key of ['sparks','inv','deck','stage','done'])if(!own(d,key))fail();
  if(wrapped&&d.v===SCHEMA&&Object.keys(DEF).some(k=>!own(d,k)))fail('В копии не хватает данных.');
  // Проверяем до fixS, чтобы исправление значений по умолчанию не скрывало ошибок.
  const s={...DEF,...d};
  if(![null,'m','f'].includes(s.hero)||typeof s.name!=='string'||s.name.length>14||
     /[\u0000-\u001f]/.test(s.name)||typeof s.news!=='string'||s.news.length>64)fail();
  for(const key of ['snd','vfx','shk','anim','arrows'])if(typeof s[key]!=='boolean')fail();
  // В DEF это boolean, а applyGfx записывает 0 или 1.
  if(typeof s.foil!=='boolean'&&!int(s.foil,1))fail();
  const stages=STAGES.length-(s.v<2?1:0);
  if(!int(s.stage,stages)||!int(s.sparks)||!int(s.story,1)||!int(s.theEnd,1)||
     !int(s.mapAct,АКТЫ.length)||s.mapAct<1||!int(s.winterPacks)||
     !int(s.winterWins,winterFoes.length)||!int(s.winterMisses,winterOffer.guarantee-1))fail();

  function checkMap(obj,valid){
    if(!record(obj)||Object.entries(obj).some(([k,v])=>!valid(k,v)))fail();
  }
  for(const k of ['arc','stats','gacha','gfx']){
    checkMap(s[k],(id,n)=>own(DEF[k],id)&&int(n,k==='gfx'?1:id==='pity'?PITY_HARD:undefined));
    s[k]={...DEF[k],...s[k]};
  }
  const ids=new Set(COLLECTIBLE.map(c=>c.id));
  checkMap(s.inv,(id,n)=>ids.has(id)&&int(n,INV_CAP));
  if(!Object.values(s.inv).some(n=>n>0)||!Array.isArray(s.deck)||s.deck.length>20)fail();
  const counts=new Map();
  for(const id of s.deck){
    const n=(counts.get(id)||0)+1;
    if(!ids.has(id)||!own(s.inv,id)||n>2||n>s.inv[id])fail('Проверь состав колоды и количество карт.');
    counts.set(id,n);
  }
  checkMap(s.done,(k,n)=>n===1&&String(+k)===k&&int(+k,stages-1));
  checkMap(s.scenes,(k,n)=>n===1&&own(SCENES,k));
  checkMap(s.hints,(k,n)=>n===1&&['deck','gacha'].includes(k));
  checkMap(s.promo,(k,n)=>n===1&&own(PROMO,k));
  const chats=new Set();
  for(const [id,chat] of Object.entries(CHATS)){
    for(const part of ['pre','post'])if(chat[part])chats.add(chatKey(id,part));
  }
  for(const k of ['gifts','chats'])checkMap(s[k],(id,n)=>n===1&&chats.has(id));
  return normalizeProfile(clone(s));
}

// До подтверждения ни профиль, ни резервная копия не меняются.
// При отказе записи в рабочее хранилище не подменяем текущую игру.
function replaceProfile(next){
  const temporary=!store.ok;
  const previous=store.get(PROFILE_PREV);
  const backup=profileText(S);
  try{readProfile(backup)}catch(e){
    throw new Error('Не удалось проверить резервную копию. Текущий профиль оставлен без изменений.');
  }
  const backedUp=store.setLocal(PROFILE_PREV,backup,temporary);
  if(!backedUp&&!temporary)
    throw new Error('Не хватило места для резервной копии. Профиль не изменён.');
  const written=store.set('bbduel',JSON.stringify(next),temporary);
  if(!written&&!temporary){
    store.setLocal(PROFILE_PREV,previous);
    throw new Error('Не удалось записать профиль. Освободи место и повтори.');
  }
  S=next;
  profileImported=true;
  showSaveWarning(!written);
  dropBattleSnap();
  B=null;
}

function profileDiff(now,next){
  const name=p=>p.hero?(p.hero==='f'?'Героиня':'Герой')+' · '+p.name:'Не выбран';
  const cards=p=>Object.values(p.inv).reduce((a,b)=>a+b,0);
  const rows=[
    ['Персонаж',name],['Пройдено этапов',p=>Object.keys(p.done).length],
    ['Коллекция',cards],['Колода',p=>p.deck.length+'/20'],['Искры',p=>fmtN(p.sparks)],
    ['Зимние победы',p=>p.winterWins+'/'+winterFoes.length],['Зимние паки',p=>p.winterPacks],
    ['До гаранта',p=>winterOffer.guarantee-p.winterMisses]
  ];
  const body=$('#saveDiff');
  body.replaceChildren();
  for(const [label,value] of rows){
    const row=body.insertRow(),a=value(now),b=value(next);
    for(const cell of [label,a,b])row.insertCell().textContent=cell;
    if(a!==b)row.className='changed';
  }
  if(JSON.stringify(now.deck)!==JSON.stringify(next.deck)){
    const cell=body.insertRow().insertCell();
    cell.colSpan=3;cell.textContent='Состав или порядок карт в колоде изменится.';
  }
}

function openProfile(importAllowed){
  const dlg=$('#saveDialog');
  if(dlg.open)return;
  const home=$('#saveHome'),preview=$('#savePreview'),error=$('#saveError');
  const input=$('#saveFile'),manual=$('#saveText');
  const text=profileText(S);
  let candidate=null,original=null;
  function reset(){
    candidate=null;input.value='';
    home.hidden=false;preview.hidden=true;
    error.textContent='';
    dlg.scrollTop=0;
  }
  reset();
  $('#saveImport').hidden=!importAllowed;
  $('#saveUndo').hidden=!store.get(PROFILE_PREV);
  $('#saveAbout').textContent=(S.name||'Мой профиль')+' · '+fmtN(S.sparks)+' искр · '+S.deck.length+
    '/20 карт в колоде. Копия включает прогресс и настройки. Текущий бой в неё не входит.';
  $('#saveTransfer').hidden=window.self===window.top;
  const url=new URL(location.href);
  url.search=url.hash='';
  $('#saveTab').href=url.href;
  $('#saveClose').onclick=()=>dlg.close();
  $('#saveManual').open=$('#savePaste').open=false;
  $('#saveInput').value='';
  manual.value=text;
  $('#saveSelect').onclick=()=>{manual.focus();manual.select()};
  $('#saveDownload').onclick=()=>{
    const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
    const a=document.createElement('a');
    a.href=url;a.download='BAM-'+new Date().toISOString().slice(0,10)+'.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  function check(raw){
    try{
      candidate=readProfile(raw);
      original=profileText(S);
      profileDiff(S,candidate);
      $('#saveInfo').textContent='Заменить весь профиль, включая настройки? Предыдущий профиль можно вернуть '+
        (store.ok?'в настройках до следующей замены.':'только до перезагрузки страницы. Сначала скачай копию.');
      home.hidden=true;preview.hidden=false;error.textContent='';
      dlg.scrollTop=0;$('#saveCancel').focus({preventScroll:true});
    }catch(e){error.textContent=e.message;error.scrollIntoView({block:'nearest'})}
  }
  $('#saveChoose').onclick=()=>{input.value='';input.click()};
  input.onchange=async()=>{
    const file=input.files[0];
    if(!file)return;
    if(file.size>PROFILE_LIMIT){error.textContent='Копия больше 64 КБ.';return}
    try{
      const data=await file.text();
      if(dlg.open&&input.files[0]===file&&home.hidden===false)check(data);
    }catch(e){error.textContent='Не удалось открыть файл.'}
  };
  $('#saveCheck').onclick=()=>check($('#saveInput').value);
  $('#saveUndo').onclick=()=>check(store.get(PROFILE_PREV));
  $('#saveCancel').onclick=reset;
  $('#saveApply').onclick=()=>{
    if(!candidate||!importAllowed||CUR!=='settings')return;
    if(profileText(S)!==original){
      reset();error.textContent='Прогресс изменился. Выбери копию ещё раз.';return;
    }
    try{replaceProfile(candidate)}catch(e){error.textContent=e.message;return}
    dlg.close();
    мЗакрытьПанель();
    applyGfx();обновитьЗначокНовостей();go('menu');
    toast(store.ok?'Профиль загружен':'Профиль загружен до перезагрузки страницы');
  };
  dlg.onclose=()=>{input.value='';manual.value='';$('#saveInput').value='';candidate=null};
  dlg.showModal();
}
$('#saveQuick').onclick=()=>openProfile(false);
