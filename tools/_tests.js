/* Набор проверок игры целиком. Гоняется в браузере:

     fetch('tools/_tests.js').then(r=>r.text()).then(t=>(0,eval)(t))
     await __тесты()

   Зачем именно такой: разрезание файлов ломается не «немного криво», а
   отсутствующим символом и порядком выполнения. Поэтому проверки нарочно
   ходят по ШИРОКИМ путям — экраны, колода, крутки, бой целиком, чат,
   обучение, — каждый из которых дёргает десятки глобалей. Молчаливый провал
   тут невозможен: не нашлась функция — тест упал.

   Состояние игры сохраняется до прогона и возвращается после. */
(() => {
  let провалы = [], всего = 0, текущий = '';
  /* Какие группы успели начаться. Исключение внутри группы обрывает ВЕСЬ
     прогон — всё, что ниже, молча не выполняется, а отчёт показывает одно
     упавшее и выглядит почти хорошо. Считаем группы, чтобы обрыв нельзя
     было принять за успех. */
  const ВСЕГО_ГРУПП = 16;
  const пройдено = [];
  const группа = имя => { текущий = имя; пройдено.push(имя) };
  /* Ожидание. В БЫСТРОМ режиме — микрозадача, а не таймер: браузер душит
     setTimeout в спрятанной вкладке до одного в минуту, и прогон вставал не
     на своих ошибках, а на паузах подачи. Микрозадачи он не трогает. */
  let БЫСТРО = false;
  const жди = ms => БЫСТРО ? тик() : new Promise(r => setTimeout(r, ms));

  const ок = (условие, что, детали) => {
    всего++;
    if (!условие) провалы.push({ группа: текущий, что, детали: детали === undefined ? '' : String(детали) });
  };
  const равно = (а, б, что) => ок(а === б, что, 'ожидалось ' + JSON.stringify(б) + ', получено ' + JSON.stringify(а));

  /* ---------- вспомогательное ---------- */
  const тихо = fn => { try { return fn() } catch (e) { return '❌ ' + e.message } };

  const чисто = () => {
    document.querySelectorAll('.iWrap,.toast,.flyCard,.atkArc,.ghost,.mullWrap,.chAsk,.bResult').forEach(n => n.remove());
    if (typeof B !== 'undefined' && B) B.mull = 0;
    if (typeof lockUI === 'function') lockUI(0);
  };

  /* Полный бой на автопилоте. Возвращает, чем кончился и что успел записать
     журнал. Ограничение по времени обязательно: зависший ход — это как раз
     то, что тест и должен ловить, а не висеть вместе с ним. */
  const отыграть = async (этап, предел = 90000) => {
    /* Пауза перед новым боем: у прошлого могли остаться отложенные вызовы
       начала хода, и им надо дать сработать по СТАРОМУ бою, а не по новому. */
    await жди(900);
    /* Бой отыгрывается на мгновенном темпе. Правила от этого не меняются —
       в том и смысл их отделения: скорость показа их не касается. Анимации
       тоже гасим: их обещания в спрятанной вкладке не резолвятся вовсе. */
    /* Живой игрок читает панель залпа и тычет в своего юнита. Бот делает то же
       и теми же обработчиками. Панели может ещё не быть на экране — рассказ
       асинхронный, — поэтому сначала дожидаемся показа, а если её всё равно
       нет, встаём в прицел сами: цель важнее, чем кнопка. */
    const закрытьЗалп = async () => {
      if (!B || !B.pend) return;
      if (typeof ИДЁТ !== 'undefined' && ИДЁТ) await ИДЁТ;
      const кнопка = document.querySelector('.chAsk #chAskGo');
      if (кнопка) кнопка.click(); else B.sel = { type: 'chain' };
      const цель = B.p.board[0];
      if (цель) onUnitTap(цель.uid);
      if (typeof ИДЁТ !== 'undefined' && ИДЁТ) await ИДЁТ;
      await жди(60);
    };
    const темпБыл = ТЕМП, анимБыла = S.anim;
    ТЕМП = 0; S.anim = false; БЫСТРО = true;
    const вернуть = () => { ТЕМП = темпБыл; S.anim = анимБыла; БЫСТРО = false };
    dropBattleSnap();
    startBattle(этап);
    /* Перед боем встаёт экран замены стартовой руки. Живой игрок его закрывает,
       бот делает то же — иначе прогон встанет на первом же бою. Руку не меняем:
       баланс замены мерится симулятором, а тут проверяется бой. */
    await жди(60);
    const мул = document.querySelector('.mullWrap #mullGo');
    if (мул) мул.click();
    const старт = performance.now();
    while (B && !B.over) {
      if (performance.now() - старт > предел) {
        const р = { завис: true, ходовНаСрок: (B.log || []).filter(z => z.k === 'turn').length,
          hp: [B.p.hp, B.e.hp] };
        вернуть(); return р;
      }
      /* Пока идёт показ, поле заперто и живой игрок ходить не может —
         бот не имеет права ходить сквозь эту блокировку, иначе он проверяет
         не ту игру, в которую играют. */
      if (typeof ИДЁТ !== 'undefined' && ИДЁТ) { await жди(120); continue }
      /* Незакрытый залп стихии держит «конец хода» выключённым — это не затык,
         а законное ожидание выбора цели. Закрываем его ДО проверки кнопки:
         залп может прийти откуда угодно, и полагаться на то, что он случится
         ровно после розыгрыша карты, нельзя — один такой промах запирал ход
         насмерть, и весь прогон вставал молча. */
      if (B.phase === 'p' && !B.over && B.pend) { await закрытьЗалп(); continue }
      if (B.phase === 'p' && !document.getElementById('bEnd').disabled) {
        /* Автоигрок ДЕЙСТВУЕТ, а не только жмёт «конец хода». Раньше хватало
           и пассивного: врага в обучении добивала его же усталость. Теперь её
           там нет, и бой обязан кончаться тем, чем должен — игроком. */
        for (let i = B.p.hand.length - 1; i >= 0 && B.phase === 'p' && !B.over; i--) {
          const c = byId(B.p.hand[i]);
          if (!c || c.ty !== 'u' || c.c > B.p.mana) continue;
          if (c.eff && c.eff.tg) continue;          /* прицельным нужен выбор */
          if (B.p.board.length >= 5) break;
          playCard(i, null);
          if (typeof ИДЁТ !== 'undefined' && ИДЁТ) await ИДЁТ;
          await жди(120);
          await закрытьЗалп();
        }
        for (const u of [...B.p.board]) {
          if (B.over || B.phase !== 'p') break;
          if (!u.canAtk || u.atk <= 0) continue;
          /* Нет таунта — бьём в ГЕРОЯ. Бот, разменивающийся с юнитами, до
             героя не доходит вовсе: враг подставляет новых, и бой не
             сходится — на первом рейде он так и стоял на 16 здоровья
             семь ходов. */
          const таунты = B.e.board.filter(x => x.taunt);
          const цель = таунты.length ? таунты[0] : { hero: 1 };
          u.canAtk = false;
          /* Дожидаться саму атаку, а не круглое число: смерть существа
             доигрывается внутри неё, и без await бот успевал ударить по уже
             умирающему второй раз — в журнале один и тот же юнит погибал
             дважды. */
          await doAttack('p', u, цель);
          await жди(250);
        }
        if (B && !B.over && B.phase === 'p' && !document.getElementById('bEnd').disabled) endTurn();
      }
      await жди(120);
    }
    /* Правила кончают бой мгновенно, а итог — часть РАССКАЗА: строку
       «— ПОБЕДА —» пишет finish, когда показ дойдёт до события 'over'.
       Не дождавшись, тест читал журнал без итога и поле ещё запертым. */
    if (typeof ИДЁТ !== 'undefined' && ИДЁТ) await ИДЁТ;
    вернуть();
    const L = (B && B.log) || [];
    const хода = L.filter(z => z.k === 'turn').map(z => z.t);
    let сбойПорядка = null;
    for (let i = 1; i < хода.length; i++) {
      const a = хода[i - 1], b = хода[i];
      if (!a.includes('ХОД') || !b.includes('ХОД')) continue;
      if (a.includes('ТЫ') === b.includes('ТЫ')) { сбойПорядка = a + ' → ' + b; break }
    }
    return { завис: false, ходов: хода.length, записей: L.length,
      атак: L.filter(z => z.k === 'atk').length, сбойПорядка,
      итог: хода[хода.length - 1] || '', hp: [B.p.hp, B.e.hp] };
  };

  /* Прогнать переписку от начала до конца настоящим путём: открыть, дожать все
     свои реплики, закрыть. Синтетически ставить S.sparks нельзя — проверяется
     именно то, что подарок начисляет ПОКАЗ, а не запись в сейве. */
  const новыйЧат = async (si, part) => {
    openChat(si, part, null);
    /* Ждём КОНЦА, а не отсчитываем шаги: между репликами стоит «печатает» на
       260–1160 мс, и фиксированный цикл обрывал переписку на середине —
       подарок при этом не успевал прийти, и тест врал бы про механику.
       Потолок в 30 секунд — только чтобы не висеть вечно на поломке. */
    const край = Date.now() + 30000;
    while (Date.now() < край) {
      const b = document.querySelector('#chSend');
      if (!b) break;
      if (b.classList.contains('go')) break;
      if (!b.disabled) b.click();
      await жди(120);
    }
    await жди(200);
    chatDone(true);
    await жди(120);
  };

  window.__тесты = async () => {
    провалы = []; всего = 0;
    const сейв = localStorage.getItem('bbduel');
    const ошибкиКонсоли = [];
    const старыйError = console.error;
    console.error = function () { ошибкиКонсоли.push([...arguments].join(' ')); return старыйError.apply(this, arguments) };
    let упало = null;
    window.onerror = (m, f, l) => { упало = m + ' @' + l };

    const начать = () => {
      localStorage.removeItem('bbduel_battle');
      S = load();
      S.hero = 'f'; S.name = 'ТЕСТ'; S.sparks = 100000; S.stage = 10; S.story = 1;
      for (const c of CARDS) if (!c.noColl) S.inv[c.id] = 2;
      S.deck = autoDeck(); S.promo = {}; S.chats = {}; S.done = {};
      S.snd = false; S.anim = true; S.arrows = true; S.vfx = true; S.shk = true;
      save(); чисто();
    };

    try {
      /* ============ 1. целостность загрузки ============ */
      группа('загрузка');

      /* ---- ОДНО ИМЯ — ОДИН ФАЙЛ ----
         Файлы делят одну глобаль: это обычные теги, не модули. Значит две
         функции с одним именем в разных файлах не конфликтуют шумно — та, что
         грузится позже, молча съедает первую, и зовущий получает чужое тело.

         Так уже случилось: в правилах появилась `сыграть(st,ход)` для перебора
         ИИ, а в подаче `сыграть(событие)` жила с самого разделения. Подача
         грузится позже — перебор звал проигрыватель событий, тот делал
         `switch(e.t)` по описанию хода (никакого `t` там нет), возвращал
         обещание, а обещание ИСТИННО. Проверка `if(!сыграть(...))` проходила,
         и ИИ считал ход применённым, не применив ничего.

         Хуже всего, что в node этого не видно: bench.js грузит правила без
         подачи, и стенд честно показывал работающий перебор, пока в самой игре
         враг не делал ничего.

         Поэтому проверка читает ФАЙЛЫ, а не глобали: по глобалям видно только
         победителя, проигравшего там уже нет. */
      {
        const файлы = [...document.querySelectorAll('script[src]')]
          .map(s => s.getAttribute('src')).filter(s => /^js\//.test(s));
        ок(файлы.length >= 10, 'файлы скрипта нашлись', 'найдено: ' + файлы.length);
        const где = {};
        const тексты = await Promise.all(файлы.map(f => fetch(f).then(r => r.text()).catch(() => '')));
        файлы.forEach((f, i) => {
          /* Только объявления верхнего уровня: с начала строки, без отступа. */
          const re = /^(?:async\s+)?function\s+([A-Za-zА-Яа-яЁё_$][\w$А-Яа-яЁё]*)\s*\(/gm;
          let m;
          while ((m = re.exec(тексты[i]))) (где[m[1]] || (где[m[1]] = [])).push(f.split('/').pop().split('?')[0]);
        });
        const двойные = Object.keys(где).filter(k => new Set(где[k]).size > 1);
        равно(двойные.length, 0, 'одно имя функции — один файл',
          двойные.map(k => k + ': ' + [...new Set(где[k])].join(' + ')).join('; '));
      }

      /* Объявленные через function попадают на window, объявленные через
         const — нет. Проверяем то и другое одинаково, через сам идентификатор. */
      for (const имя of ['go','save','load','startBattle','renderBattle','endTurn','playCard',
        'doAttack','dealDamage','damageHero','aiTurn','blog','openLog','openInspector',
        /* слой правил — он же то, чем меряется баланс без экрана */
        'newBattle','rDraw','rHeroDmg','rHeroHeal','rUnitDmg','rEffect','rPlayCard','rAttack',
        'rStartTurn','rAiTurn','rTrainEnemyTurn','aiSpellTarget','simulate','simplePolicy',
        'canTarget','needTargetCard','проиграть','сыграть','откат','effText',
        /* перебор ИИ */
        'клонБоя','ходыВрага','применитьХод','оценкаВрага','aiDeckFor',
        'зерно','случ','раскрыть','отпечаток','принятьХод','сверить',
        'openUnitCard','cardHTML','effDesc','kwLine','autoDeck','defaultDeck','mkUnit','byId',
        'redeemPromo','renderSettings','renderDeck','renderGacha','renderStages','renderMenu',
        'atkLine','flyCard','burst','elCols','elBurst','syncEnemyHand','placeEnemyHand',
        'unitRect','lockUI','fitHand','plural','sub','esc'])
        ок(тихо(() => typeof eval(имя)) === 'function', 'есть функция ' + имя, тихо(() => typeof eval(имя)));
      for (const имя of ['CARDS','STAGES','TIER_NAMES','EL_COLS','CARD_ART','PROMO','CHATS','GFX_PRESETS','DEF'])
        ок(тихо(() => eval(имя)) !== undefined, 'есть данные ' + имя);
      for (const id of ['scr-menu','scr-hero','scr-stages','scr-deck','scr-gacha','scr-settings',
        'scr-battle','scr-story','chWrap','toasts','fx'])
        ок(!!document.getElementById(id), 'есть узел #' + id);
      равно(document.querySelectorAll('link[rel=stylesheet]').length, 13, 'подключено 13 файлов стилей');
      const скрипты = [...document.querySelectorAll('script[src^="js/"]')].map(s => s.getAttribute('src').split('?')[0]);
      равно(скрипты.length, 22, 'подключено 22 скрипта игры');
      равно(скрипты.filter(f => f === 'js/profile.js').length, 1, 'перенос профиля подключён один раз');
      равно(скрипты.filter(f => f === 'js/winter.js').length, 1, 'зимнее оформление подключено один раз');

      /* ============ 2. данные карт ============ */
      группа('данные карт');
      /* Число прибито нарочно: карта, добавленная и забытая в описаниях или в
         замерах, иначе проедет молча. Меняешь набор — меняй и здесь. */
      равно(CARDS.length, 46, 'карт всего');
      равно(new Set(CARDS.map(c => c.id)).size, 46, 'все id уникальны');
      равно(new Set(CARDS.map(c => c.n)).size, 46, 'все имена уникальны');
      for (const c of CARDS) {
        ок(c.t >= 0 && c.t <= 4, 'тир в диапазоне: ' + c.id, c.t);
        ок(c.ty === 'u' || c.ty === 's', 'тип верный: ' + c.id, c.ty);
        ок(!!EL_COLS[c.el], 'стихия известна: ' + c.id, c.el);
        ок(Number.isFinite(c.c) && c.c >= 0, 'цена число: ' + c.id, c.c);
        if (c.ty === 'u') ок(Number.isFinite(c.a) && Number.isFinite(c.h), 'у юнита есть статы: ' + c.id);
        ок(typeof c.fl === 'string' && c.fl.length > 0, 'есть флейвор: ' + c.id);
        if (c.eff) {
          const d = effDesc(c);
          ок(typeof d === 'string' && d.length > 20, 'описание эффекта не пустое: ' + c.id, d);
          ок(!/undefined|NaN/.test(d), 'в описании нет дыр: ' + c.id, d);
        }
      }
      равно(defaultDeck().length, 20, 'стартовая колода — 20 карт');
      равно(autoDeck().length, 20, 'авто-набор — 20 карт');
      for (const id of CARD_ART) ок(!!byId(id), 'арт указан для существующей карты: ' + id);

      /* ============ 3. сохранение ============ */
      группа('сохранение');
      начать();
      S.sparks = 4242; save();
      S = load();
      равно(S.sparks, 4242, 'искры переживают перезагрузку');
      равно(S.hero, 'f', 'герой переживает перезагрузку');
      {
        const профиль=fixS(clone(DEF));
        for(const id of профиль.deck)профиль.inv[id]=2;
        Object.assign(профиль,{hero:'f',name:'Ася',stage:2,done:{0:1,1:1},
          winterPacks:3,winterWins:4,winterMisses:5,promo:{BAM2027:1},foil:1,
          scenes:{winterIntro:1},chats:{winter0:1},room:'private',token:'secret'});
        профиль.inv.moroz=1;
        профиль.deck[0]='moroz';
        const текст=profileText(профиль);
        ок(!текст.includes('secret')&&!текст.includes('private'),'переносим только профиль');
        равно(profileText(readProfile(текст)),текст,'профиль с зимними наградами переносится целиком');
        const старый=JSON.parse(текст).profile;
        старый.v=1; старый.stage=1; старый.done={0:1}; delete старый.winterPacks;
        const новый=readProfile(JSON.stringify(старый));
        ок(новый.v===SCHEMA&&новый.stage===2&&новый.done[1]&&новый.winterPacks===0,'применена миграция старого профиля');
        профиль.deck.pop();
        равно(readProfile(profileText(профиль)).deck.length,19,'сохраняем незавершённую колоду');
        const до=profileText(S);
        const отклонён=raw=>{try{readProfile(raw);return false}catch(e){return true}};
        ок(отклонён('{')&&отклонён(' '.repeat(PROFILE_LIMIT+1)),'битый и слишком большой файл');
        for(const [признак,значение] of Object.entries({
          v:SCHEMA+1,hero:'x',inv:{r01:INV_CAP+1},deck:['moroz','moroz'],sparks:-1,
          name:[],done:{999:1},winterPacks:1.5,winterWins:5,winterMisses:6,
          gacha:{pity:PITY_HARD+1},scenes:{unknown:1},promo:{unknown:1},stats:{wins:'1'}
        })){
          const копия=JSON.parse(текст);
          копия.profile[признак]=значение;
          ок(отклонён(JSON.stringify(копия)),'отклонён повреждённый профиль — '+признак);
        }
        const чужой=JSON.parse(текст);
        чужой.profile.inv.unknown=2;
        ок(отклонён(JSON.stringify(чужой)),'неизвестная карта отклонена');
        ок(отклонён(JSON.stringify({...чужой,version:999,profile:новый})),'неизвестная версия файла');
        равно(profileText(S),до,'проверка файла не меняет текущий профиль');
      }
      localStorage.setItem('bbduel', '{это не json');
      const битый = load();
      ок(битый && Array.isArray(битый.deck) && битый.deck.length === 20,
        'битый сейв не роняет загрузку', JSON.stringify(битый && битый.deck && битый.deck.length));
      начать();
      S.inv['r01'] = 99999; S = (fixS(S), S);
      ок(S.inv['r01'] <= 100, 'перебор в инвентаре срезается', S.inv['r01']);

      /* --- «ЧТО НОВОГО»: список и значок ---
         Здесь уже была ошибка, и молчаливая. Отметку о прочтении сначала
         ставили по признаку «поля нет в сейве» — а поле есть в DEF, значит
         Object.assign подставляет его И новичку, И старому сейву. Проверка
         не срабатывала никогда, новичка встречал список правок вместо игры.
         Ловится только запуском с чистым сейвом, поэтому проверяем оба пути. */
      ок(Array.isArray(НОВОСТИ) && НОВОСТИ.length > 0, 'список новостей не пуст');
      равно(new Set(НОВОСТИ.map(з => з.id)).size, НОВОСТИ.length, 'id записей уникальны');
      for (const з of НОВОСТИ) {
        ок(typeof з.id === 'string' && з.id.length > 3, 'у записи есть id', з.id);
        ок(typeof з.д === 'string' && з.д.length > 2, 'у записи есть дата: ' + з.id, з.д);
        ок(Array.isArray(з.п) && з.п.length > 0, 'у записи есть пункты: ' + з.id);
        for (const т of (з.п || []))
          ок(typeof т === 'string' && т.length > 10, 'пункт не пустой: ' + з.id, т);
      }
      {
        const свежий = fixS(clone(DEF), 1);
        равно(свежий.news, НОВОСТИ[0].id, 'новичку свежая запись сразу прочитана');
        const старый = fixS(clone(DEF));
        равно(старый.news, '', 'сейву без признака новичка отметку не ставим');
      }
      {
        начать();
        S.news = '';
        ок(естьНовое(), 'непрочитанное видно');
        прочитаноНовое();
        равно(S.news, НОВОСТИ[0].id, 'чтение записывается в сейв');
        ок(!естьНовое(), 'после чтения непрочитанного нет');
        const т = тихо(() => новостиHTML());
        ок(т.indexOf(НОВОСТИ[0].п[0].slice(0, 20)) > 0, 'первый пункт попал в разметку');
        ок(!/<script/i.test(т), 'разметка новостей без скриптов');
      }

      /* ============ 4. экраны ============ */
      группа('экраны');
      начать();
      for (const id of ['menu','hero','stages','deck','gacha','settings','story']) {
        const до = упало;
        go(id); await жди(160);
        равно(упало, до, 'переход на экран ' + id + ' без ошибок');
        ок(!!document.querySelector('#scr-' + id + '.on'), 'экран ' + id + ' показан');
      }
      go('menu'); await жди(120);
      ок(document.querySelectorAll('#mTiles .mTile,#mTiles [data-go]').length > 0, 'плитки меню отрисованы');
      go('deck'); await жди(200);
      ок(document.querySelectorAll('#dGrid .dCard').length >= 30, 'коллекция отрисована',
        document.querySelectorAll('#dGrid .dCard').length);
      равно(document.querySelectorAll('#dDeck .dRow').length,
        new Set(S.deck).size, 'в боковой панели строка на каждую карту колоды');
      равно(S.deck.length, 20, 'в колоде 20 карт');
      /* Экран рейдов — карта города. Проверяем три вещи, которые ломаются
         молча: районы отрисованы ВСЕ (в том числе те, что под туманом — иначе
         открытие снова станет дорисовкой), слой тумана собран (пелены на месте)
         и табло с боями наполняется по клику на район. */
      go('stages'); await жди(250);
      равно(document.querySelectorAll('#mapCity .mapDist').length, АКТЫ.length,
        'все районы отрисованы');
      ок(document.querySelectorAll('#mapFog image').length === 3, 'туман собран',
        document.querySelectorAll('#mapFog image').length);
      равно(document.querySelectorAll('.mapDist.fog[data-act="1"]').length, 0,
        'район первого акта не в тумане');
      document.querySelector('.mapDist[data-act="1"]').click(); await жди(120);
      ок(document.querySelectorAll('#mpList .mQuest').length === боиАкта(1).length,
        'табло миссий наполнено', document.querySelectorAll('#mpList .mQuest').length);
      /* Бои открываются ПООЧЕРЁДНО. Раньше весь акт лежал списком с именами и
         описаниями врагов, до которых игрок не дошёл: и спойлер, и обесценивание
         — открывшееся имя перестаёт быть событием. Видно пройденное, доступное
         и ровно один шаг вперёд, у которого имени ещё нет. */
      S.stage = 1; S.done = {}; save();
      document.querySelector('.mapDist[data-act="1"]').click(); await жди(150);
      равно(document.querySelectorAll('#mpList .mQuest').length, 3,
        'на старте в табло только тренировка, первый бой и один шаг вперёд');
      const посл = [...document.querySelectorAll('#mpList .mQuest')].pop();
      ок(посл.classList.contains('lock'), 'шаг вперёд закрыт');
      равно(посл.querySelector('.mqName').textContent, '???',
        'у закрытого боя имени не видно');
      ок(!посл.querySelector('.mqGo'), 'у закрытого боя нет кнопки в бой');
      S.stage = 10; save();
      ок($('#mapScene').classList.contains('open'), 'табло выехало');
      /* Клик мимо табло закрывает его. Дважды пришлось ловить руками: сперва
         обработчики не были навешены вовсе, потом закрытие не сбрасывало
         выбранный район и табло возвращалось само. */
      $('#mapBack').click(); await жди(120);
      ок(!$('#mapScene').classList.contains('open'), 'клик по карте закрывает табло');
      ок(!МАП.выбран, 'закрытие сбрасывает выбранный район');

      /* Граница выпуска. Проверяем именно её, а не «у акта нет боёв»: черновик
         боя для следующего акта кто-нибудь дописал бы раньше, чем акт готов, и
         недоделанное уехало бы к игрокам само. */
      ок(мАктовОткрыто() <= ФИНАЛ, 'открытых актов не больше границы выпуска',
        мАктовОткрыто());
      ок(АКТЫ.filter(а => а.акт > ФИНАЛ).every(а => мСост(а, ФИНАЛ) === 'fog'),
        'акты за границей выпуска всегда в тумане');
      /* Дорога до района в тумане обязана быть глухой. По номеру, а не по
         состоянию, выходило, что после зачистки акта 1 бегущий жёлтый пунктир
         вёл в муть, за которой ничего нет. */
      ок([...document.querySelectorAll('#mapRoads path')]
         .filter(n => n.style.display !== 'none')
         .every(n => n.classList.contains('dead')),
        'дороги в туман — глухие');

      /* Финал доступного содержимого. */
      ок(!мВсёПройдено(), 'на чистом сейве финал ещё не наступил');
      рейдыАкта(1).forEach(i => S.done[i] = 1);
      /* Катсцены помечаем просмотренными вместе с боями: дошедший до конца акта
         игрок их уже видел, а недосмотренная сцена теперь ЗАКОННО задерживает
         «ПРОДОЛЖЕНИЕ СЛЕДУЕТ» — иначе концовка обгоняет то, ради чего он шёл. */
      S.scenes = {}; Object.keys(SCENES).forEach(id => S.scenes[id] = 1);
      S.theEnd = 0; S.mapAct = 1; save();
      ок(мВсёПройдено(), 'после зачистки акта 1 всё доступное пройдено');
      go('stages'); await жди(500);
      равно(CUR, 'end', 'финал показывается сам');

      /* Обратная сторона того же правила: сцена не показана — финала нет. Это
         ловит ровно тот случай, ради которого проверка и заведена: концовка,
         обогнавшая последнюю катсцену акта. */
      S.theEnd = 0; delete S.scenes.dark; save();
      /* Ждём дольше пятисот: перед сценой стоит заставка с её названием на
         900мс, и на пятистах экран ещё честно показывает карту. */
      go('stages'); await жди(1600);
      равно(CUR, 'story', 'недосмотренная катсцена придерживает финал');
      vnScene = null; vnAfter = null; vnI = 0;
      S.scenes.dark = 1; S.theEnd = 1; save();
      go('stages'); await жди(600);
      равно(S.theEnd, 1, 'финал помечен показанным');
      ок(!!document.querySelector('#scr-end .endGo'), 'на финале есть выход в меню');
      равно(document.querySelectorAll('#scr-end .endAct').length, ФИНАЛ,
        'на финале строка на каждый акт выпуска');
      go('stages'); await жди(400);
      равно(CUR, 'stages', 'второй раз финал сам не встаёт');
      // Проверяем геометрию, а не только click(): замок над вывеской
      // перехватывал настоящее нажатие, хотя программный клик работал.
      {
        const конец=winterOffer.ends;
        try {
          winterOffer.ends=Date.now()+60000;
          renderStages();
          const кафе=$('#cafe'), город=$('#mapCity'), прокрутка=$('#mapScroll');
          const r=кафе.getBoundingClientRect();
          for(const район of $$('#mapCity [data-act]')){
            const b=район.getBoundingClientRect();
            ок(b.right<=r.left||b.left>=r.right||b.bottom<=r.top||b.top>=r.bottom,
              'кафе не пересекается с районом '+район.dataset.act);
          }
          if(мУзкий()){
            ок(прокрутка.scrollHeight>=город.clientHeight&&getComputedStyle(прокрутка).overflowY==='auto',
              'закрытые районы доступны прокруткой');
            прокрутка.scrollTop=кафе.offsetTop-прокрутка.clientHeight/2;
          }
          for(const узел of [кафе,кафе.querySelector('.mdName'),кафе.querySelector('.mdSub')]){
            const b=узел.getBoundingClientRect();
            ок(кафе.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)),
              'нажатие попадает в кафе — '+узел.className);
          }
          if(мУзкий())прокрутка.scrollTop=прокрутка.scrollHeight;
          go('menu');go('stages');
          равно(прокрутка.scrollTop,0,'из меню снова видны база и кафе');
          ок(кафе===$('#cafe')&&город.querySelectorAll('#cafe').length===1,'при повторном входе кафе не пересоздаётся');
          кафе.click();
          ок(МАП.выбран===winterClub&&мСцена().classList.contains('open'),'открылся зимний турнир');
          winterOffer.ends=Date.now()-1;
          renderStages();
          ок(!$('#cafe')&&!МАП.выбран&&!мСцена().classList.contains('winterBranch'),'после сезона вернулась обычная карта');
        } finally {
          winterOffer.ends=конец;
          renderStages();
        }
      }
      /* Показанный один раз финал должен остаться доступным: экран-заглушка,
         который больше нельзя открыть, — это потерянная концовка. */
      document.querySelector('.mapDist[data-act="1"]').click(); await жди(150);
      ок(!!$('#mpEnd'), 'финал можно открыть снова из табло');
      $('#mpEnd').click(); await жди(200);
      равно(CUR, 'end', 'кнопка в табло ведёт на финал');

      /* ============ 5. колода ============ */
      группа('колода');
      начать(); go('deck'); await жди(200);
      /* toggleDeck снимает ВСЕ копии разом (правило: клик по карте, у которой
         в колоде максимум, убирает её целиком), поэтому ждём -2, а не -1. */
      const карта = S.deck[0], копий = S.deck.filter(x => x === карта).length;
      const былоВКолоде = S.deck.length;
      toggleDeck(карта);
      равно(S.deck.length, былоВКолоде - копий, 'карта убирается из колоды целиком');
      равно(S.deck.filter(x => x === карта).length, 0, 'копий не осталось');
      toggleDeck(карта);
      равно(S.deck.filter(x => x === карта).length, 1, 'карта возвращается одной копией');
      S.deck = autoDeck();
      равно(new Set(S.deck).size <= 20, true, 'в авто-наборе нет лишних');
      const счёт = {};
      for (const id of S.deck) счёт[id] = (счёт[id] || 0) + 1;
      ок(Object.values(счёт).every(n => n <= 2), 'не больше двух копий одной карты');

      /* ============ 6. крутки ============ */
      группа('крутки');
      начать();
      const искрыДо = S.sparks, паков = 12;
      let выпало = 0;
      for (let i = 0; i < паков; i++) {
        const до = S.sparks;
        const пак = Array.from({ length: 5 }, () => rollOne());
        ок(пак.every(c => c && byId(c.id)), 'пак выдаёт существующие карты');
        ок(пак.every(c => !c.noColl), 'из паков не падает служебное');
        ок(пак.every(c => !c.winter), 'зимние карты не выпадают в обычном паке');
        выпало += пак.length;
      }
      // Старый профиль и полный цикл зимнего пака. Тест не зависит от календаря.
      const legacy = clone(S);
      for(const key of ['winterWins','winterPacks','winterMisses'])delete legacy[key];
      store.set('bbduel',JSON.stringify(legacy));
      S=load();
      равно(S.stage,legacy.stage,'сохранили этап старого профиля');
      равно(S.deck.join(),legacy.deck.join(),'сохранили колоду старого профиля');
      равно(S.winterPacks+S.winterWins+S.winterMisses,0,'новые поля начинаются с нуля');
      const ends=winterOffer.ends, random=Math.random;
      try{
        winterOffer.ends=Date.now()+60000;
        const before=S.sparks;
        ок(!applyPromo(S,' bam2027 ',PROMO).error,'доступен промокод');
        ок(!!applyPromo(S,'BAM2027',PROMO).error,'промокод одноразовый');
        равно(S.winterPacks,1,'один подарочный пак');
        for(let i=0;i<5;i++)ок(buyWinterPack(),'покупка зимнего пака');
        равно(S.sparks,before-1500,'пять паков по 300');
        Math.random=()=>.58;
        for(let i=1;i<=5;i++){
          const pack=issuePack(true);
          равно(pack.length,5,'пять карт в зимнем паке');
          ок(!pack.some(c=>c.winter),'нет зимней карты при промахе');
          равно(S.winterMisses,i,'гарант считает промахи');
        }
        S=load();
        равно(S.winterMisses,5,'счётчик сохранился');
        issuePack(false);
        равно(S.winterMisses,5,'обычный пак не влияет на зимний гарант');
        winterOffer.ends=Date.now()-1;
        ок(!buyWinterPack(),'покупка после окончания закрыта');
        ок(!!applyPromo({promo:{}},'BAM2027',PROMO).error,'промокод после окончания закрыт');
        const guaranteed=issuePack(true);
        равно(guaranteed.filter(c=>c.winter).length,1,'в шестом паке есть зимняя даже после окончания');
        равно(S.winterMisses,0,'повторная карта сбросила гарант');
        равно(issuePack(true),null,'пустой инвентарь не выдаёт новый пак');
        S.winterMisses=2;S.winterPacks=1;
        Math.random=()=>.11;
        ок(issuePack(true).some(c=>c.winter),'раннее выпадение зимней карты');
        равно(load().winterMisses,0,'раннее выпадение тоже обнуляет гарант');
      }finally{winterOffer.ends=ends;Math.random=random}
      // Карты начислены до раскрытия. «Забрать» только закрывает результат.
      const анимации = S.anim;
      try {
        S.anim=false;
        winterOffer.ends=Date.now()+60000;
        S.winterPacks=1;
        go('gacha');
        for(const winter of [false,true]){
          $(winter?'#gWinter':'#gBase').click();
          $('#gOpen').click();
          равно($$('#gHand .packSlot').length,5,'пять карт на экране выдачи');
          const профиль=JSON.stringify(S);
          $('#gDone').click();
          равно(CUR,'gacha','после «Забрать» остаёмся в ларьке');
          ок(!!$('#gZone')&&!$('#gHand'),'снова видна упаковка');
          равно(winterTab,winter,'сохранена вкладка ларька');
          равно(JSON.stringify(S),профиль,'«Забрать» не меняет профиль повторно');
        }
      } finally {
        winterOffer.ends=ends;
        S.anim=анимации;
        go('menu');
      }
      winterFoes.forEach((foe,i)=>{
        const b=newBattle(foe,S.deck);
        равно(b.p.hp,40,'здоровье героя в кафе');
        равно(b.e.hp,[34,34,35,34][i],'здоровье соперника в кафе');
        равно(b.skill,foe.skill,'сложность фиксирована');
        равно(foe.deck.length,20,'20 карт у соперника');
        ок(foe.deck.every(id=>byId(id)),'все карты соперника существуют');
        ок(simulate(foe,S.deck).st.over,'бой в кафе завершается');
      });
      равно(выпало, паков * 5, 'в паке ровно 5 карт');
      ок(legChance(0) < legChance(PITY_HARD), 'гарант растит шанс', legChance(0) + ' → ' + legChance(PITY_HARD));
      ок(legChance(PITY_HARD) >= 1, 'на жёстком пороге гарант', legChance(PITY_HARD));

      /* ============ 7. промокоды ============ */
      группа('промокоды');
      начать();
      const было = S.sparks;
      redeemPromo('НЕТ ТАКОГО');
      равно(S.sparks, было, 'неверный код ничего не даёт');
      redeemPromo('  prerelease  ');
      равно(S.sparks, было + PROMO.PRERELEASE.sparks, 'код начисляет искры');
      redeemPromo('PRERELEASE');
      равно(S.sparks, было + PROMO.PRERELEASE.sparks, 'повторно не начисляет');
      S = load();
      ок(!!S.promo.PRERELEASE, 'активация сохраняется');

      /* ============ 8. правила боя ============ */
      группа('правила боя');

      /* ---- перебор ИИ не портит настоящий бой ----
         Самая опасная поломка этой схемы, и молчаливая: ИИ примеряет каждый ход
         на КОПИИ состояния, и если копия окажется мелкой — сыграв пробный ход,
         он сыграет его по-настоящему. Снаружи это выглядит как «враг сходил
         дважды» или «карта пропала из руки сама», а поймать связь с перебором
         почти нельзя. Поэтому: снимок до, все законные ходы на копиях, снимок
         после — и они обязаны совпасть. */
      if (typeof клонБоя === 'function' && typeof ходыВрага === 'function') {
        const снять = st => JSON.stringify({
          eh: st.e.hp, ph: st.p.hp, мана: st.e.mana, колода: st.e.deck.length,
          рука: st.e.hand.slice(), pend: !!st.pend, over: st.over,
          доска: st.e.board.map(u => u.uid + ':' + u.atk + '/' + u.hp)
            .concat(st.p.board.map(u => u.uid + ':' + u.atk + '/' + u.hp)),
          цепь: (st.e.chain && st.e.chain.el) + '/' + (st.e.chain && st.e.chain.n)
        });
        let течей = 0, проб = 0;
        for (let k = 0; k < 40; k++) {
          const st = newBattle(6, defaultDeck());
          rStartTurn(st, 'p'); st.phase = 'wait'; rStartTurn(st, 'e');
          const до = снять(st);
          for (const д of ходыВрага(st)) { проб++; const к = клонБоя(st); сыграть(к, д); оценкаВрага(к) }
          if (снять(st) !== до) течей++;
        }
        ок(проб > 0, 'перебор вообще находит ходы', 'ходов примерено: ' + проб);
        равно(течей, 0, 'копия боя не протекает в настоящий');
      }

      начать();
      const тау = CARDS.find(c => c.ty === 'u' && c.kw && c.kw.includes('taunt'));
      const раш = CARDS.find(c => c.ty === 'u' && c.kw && c.kw.includes('rush'));
      const простой = CARDS.find(c => c.ty === 'u' && !c.kw);
      ок(!!тау && !!раш && !!простой, 'в базе есть таунт, раш и обычный юнит');

      равно(mkUnit(раш).canAtk, true, 'раш может бить сразу');
      равно(mkUnit(простой).canAtk, false, 'обычный юнит ждёт хода');
      равно(mkUnit(тау).taunt, true, 'таунт помечается');

      /* startBattle заводит начало хода на 600мс. Пока таймер не отработал,
         любая расстановка будет затёрта: мана вернётся к максимуму, а рука
         доберёт карту. Ждём его, и только потом раскладываем. */
      const бой = async () => {
        dropBattleSnap(); startBattle(4);
        /* Экран замены стартовой руки закрываем сразу: тут проверяется не он. */
        document.querySelector('.mullWrap #mullGo')?.click();
        await жди(900);
        B.p.board = []; B.e.board = []; B.over = false; B.phase = 'p';
        B.p.hand = []; B.p.deck = []; lockUI(0);
      };

      /* таунт держит АТАКИ */
      await бой();
      B.e.board = [mkUnit(тау)];
      B.p.board = [mkUnit(раш)]; B.p.board[0].canAtk = true;
      B.e.hp = 30;
      onUnitTap(B.p.board[0].uid); onEnemyTap('hero');
      await жди(1600);
      равно(B.e.hp, 30, 'таунт не пускает атаку в героя (тап)');
      await бой();
      B.e.board = [mkUnit(тау)]; B.p.board = [mkUnit(раш)]; B.p.board[0].canAtk = true; B.e.hp = 30;
      DRAG = { kind: 'unit', ref: B.p.board[0].uid, sx: 0, sy: 0, moved: true, ghost: null, srcEl: null };
      const бт = document.getElementById('bTop').getBoundingClientRect();
      onDragUp({ clientX: Math.round(бт.left + 40), clientY: Math.round(бт.top + 10) });
      await жди(1600);
      равно(B.e.hp, 30, 'таунт не пускает атаку в героя (перетаскивание)');

      /* заклятие таунт НЕ держит — так задумано */
      await бой();
      B.e.board = [mkUnit(тау)]; B.e.hp = 30; B.p.mana = 9; B.p.mmax = 9;
      const искра = CARDS.find(c => c.n === 'Искра');
      B.p.hand = [искра.id]; renderBattle();
      B.sel = { type: 'hand', i: 0 }; onEnemyTap('hero');
      await жди(1800);
      равно(B.e.hp, 30 - искра.eff.v, 'заклятие проходит сквозь таунт');

      /* размен и смерть */
      await бой();
      const сильный = mkUnit(CARDS.find(c => c.ty === 'u' && c.a >= 3));
      const слабый = mkUnit(CARDS.find(c => c.ty === 'u' && c.h <= 2));
      сильный.canAtk = true;
      B.p.board = [сильный]; B.e.board = [слабый];
      await doAttack('p', сильный, слабый);
      await жди(900);
      равно(B.e.board.length, 0, 'убитый уходит с доски');
      ок(!document.querySelector('#rowE .unit'), 'узел убитого удалён');

      /* усталость */
      await бой();
      B.p.deck = []; B.p.fatigue = 0; B.p.hp = 30;
      drawCard('p');
      равно(B.p.hp, 29, 'пустая колода бьёт усталостью');
      drawCard('p');
      равно(B.p.hp, 27, 'усталость растёт');

      /* переполнение руки */
      await бой();
      B.p.hand = CARDS.slice(0, 7).map(c => c.id);
      B.p.deck = [CARDS[0].id];
      drawCard('p');
      равно(B.p.hand.length, 7, 'восьмая карта сгорает');

      /* ============ 9. эффекты карт ============ */
      /* --- ЗЕРНО: одинаковое зерно даёт одинаковый бой ---
         На этом будет держаться игра вдвоём: двое считают бой каждый у себя и
         обязаны получить один и тот же результат, иначе они играют в разные
         бои и узнают об этом не сразу. Сломается это молча — поэтому сторож.
         Заодно проверяем, что зерно вообще влияет: генератор, который его
         игнорирует, прошёл бы первую половину проверки на ура. */
      {
        const кол = defaultDeck();
        const отпечаток = () => {
          const r = simulate(5, кол.slice());
          return [r.win, r.turns, r.st.p.hp, r.st.e.hp].join('/');
        };
        зерно(12345); const а = отпечаток();
        зерно(12345); const б = отпечаток();
        равно(б, а, 'одно зерно — один и тот же бой');
        зерно(777);   const в = отпечаток();
        ок(в !== а, 'другое зерно — другой бой', а + ' против ' + в);
        зерно(4242); const р1 = newBattle(5, кол.slice());
        зерно(4242); const р2 = newBattle(5, кол.slice());
        равно(JSON.stringify(р2.p.hand), JSON.stringify(р1.p.hand), 'раздача повторяется');
        равно(JSON.stringify(р2.e.deck), JSON.stringify(р1.e.deck), 'колода врага повторяется');
        /* Возвращаем случайность: дальше идут бои автоигроком, и им незачем
           повторять один и тот же расклад. */
        зерно((Date.now() ^ 0x9e3779b9) >>> 0);
      }

      /* --- ИГРА ВДВОЁМ: у дальней стороны только рубашки ---
         Своя колода тасуется у себя, чужая нам не положена вовсе: иначе рука
         соперника лежит у нас в памяти и читается из консоли. Проверяем и
         обратное — что ОДИНОЧНЫЙ бой от этой правки не изменился: правки в
         правилах, и сломать ими бой с автоматом легче лёгкого. */
      {
        const кол = defaultDeck();
        зерно(31337); const один = newBattle(5, кол.slice());
        зерно(31337); const два  = newBattle(5, кол.slice(), 1);

        ок(один.e.deck.every(id => id !== РУБАШКА.id), 'в одиночном бою колода врага настоящая');
        ок(один.e.hand.every(id => id !== РУБАШКА.id), 'в одиночном бою рука врага настоящая');
        ок(!один.вдвоём, 'одиночный бой не помечен как парный');

        равно(JSON.stringify(два.p.hand), JSON.stringify(один.p.hand),
          'своя рука от режима не зависит');
        ок(два.e.hand.length === 5 && два.e.hand.every(id => id === РУБАШКА.id),
          'у соперника рука из рубашек', два.e.hand.join(','));
        ок(два.e.deck.every(id => id === РУБАШКА.id), 'и колода из рубашек');
        /* ДВАДЦАТЬ ОДНА, а не двадцать: у настоящего игрока к двадцати картам
           колоды добавляется «Перезарядка» сверх неё, и рубашки обязаны
           повторять это ровно. Проверка сначала стояла на двадцати и поймала
           мою же ошибку в другую сторону. */
        равно(два.e.hand.length + два.e.deck.length, 21, 'рубашек столько же, сколько карт у игрока');
        равно(два.p.hand.length + два.p.deck.length, 21, 'и у самого игрока их столько же');
        ок(!!byId(РУБАШКА.id), 'byId отдаёт рубашку, а не пустоту');

        /* Автомат в парном бою не ходит: там человек. */
        rStartTurn(два, 'e');
        const доска = JSON.stringify(два.e.board);
        rAiTurn(два);
        равно(JSON.stringify(два.e.board), доска, 'автомат в парном бою не играет');

        /* Подстановка объявленной карты — только на место рубашки и только раз. */
        ок(раскрыть(два, 0, 'r01'), 'объявленная карта встаёт на место рубашки');
        равно(два.e.hand[0], 'r01', 'в слоте теперь настоящая карта');
        ок(!раскрыть(два, 0, 'r01'), 'второе объявление в тот же слот отклонено');
        ок(!раскрыть(два, 1, РУБАШКА.id), 'объявить рубашку нельзя');
        ок(!раскрыть(два, 1, 'нетакойid'), 'объявить небылицу нельзя');
        зерно((Date.now() ^ 0x9e3779b9) >>> 0);
      }

      /* --- ДВА УСТРОЙСТВА ИГРАЮТ ОДИН БОЙ ---
         Главная гарантия игры вдвоём: у двоих состояния зеркальны (каждый у
         себя «свой»), и сойтись они обязаны на каждом шаге. Расхождение иначе
         не заметить — двое просто продолжат играть в разные бои.

         Этот прогон уже поймал три настоящие ошибки, и ни одну из них не было
         видно в коде: зеркальный отпечаток, разное здоровье у игроков (в дуэли
         нет этапа, и каждый считал себя героем) и раздачу сопернику пяти карт
         из колоды вместо четырёх плюс «Перезарядки». */
      {
        const кол = defaultDeck();
        зерно(555); const бA = newBattle(5, кол.slice(), { первый: true });
        зерно(555); const бБ = newBattle(5, кол.slice(), { первый: false });
        rStartTurn(бA, 'p');           /* у A свой ход */
        rStartTurn(бБ, 'e');           /* у Б ходит соперник */
        равно(отпечаток(бБ), отпечаток(бA), 'после раздачи состояния сошлись');
        равно(бA.p.hp, бA.e.hp, 'в дуэли здоровье у обоих одинаковое');

        /* ЗАМЕНА РУКИ НЕ ВИДНА СОПЕРНИКУ — на этом держится вся игра вдвоём с
           заменой. Если бы она сдвигала хоть что-то из общего знания, замену
           пришлось бы пересылать; она не сдвигает, и потому весь разговор
           сводится к одному слову «готов».

           Проверяем ровно то, на что опирается вывод: A меняет две карты у
           себя, Б не меняет ничего — и отпечатки обязаны остаться равными.
           Заодно ловится и обратное: если однажды в отпечаток попадёт сама
           рука, а не её длина, эта проверка упадёт первой. */
        {
          const былоРука = бA.p.hand.length, былоКолода = бA.p.deck.length;
          const отпА = отпечаток(бA);
          const р = rMulligan(бA, [0, 1]);
          бA.ev.length = 0;
          равно(р.заменено, 2, 'замена вернула две карты');
          равно(бA.p.hand.length, былоРука, 'после замены рука той же длины');
          равно(бA.p.deck.length, былоКолода, 'после замены колода той же длины');
          равно(отпечаток(бA), отпА, 'замена не сдвинула свой отпечаток');
          равно(отпечаток(бA), отпечаток(бБ), 'замена у одного не развела состояния');
        }
        /* Не длины колод (у одного уже начался ход, у другого нет), а ОБЩЕЕ
           число карт: сколько их всего у каждой стороны. */
        равно(бA.e.hand.length + бA.e.deck.length, бA.p.hand.length + бA.p.deck.length,
          'карт у обоих поровну');

        let кругов = 0;
        for (let ход = 0; ход < 3; ход++) {
          const с = бA.p.hand.findIndex(id => byId(id).c <= бA.p.mana);
          if (с >= 0) {
            const к = бA.p.hand[с];
            ок(rPlayCard(бA, 'p', с, null).ok, 'A сыграл у себя: ' + byId(к).n);
            const r = принятьХод(бБ, { т: 'карта', с, id: к, ц: null });
            ок(r.ok, 'Б принял ход A: ' + byId(к).n, r.why);
            равно(отпечаток(бБ), отпечаток(бA), 'сошлись после хода A (круг ' + ход + ')');
          }
          rStartTurn(бA, 'e');
          ок(принятьХод(бБ, { т: 'конец' }).ok, 'Б принял конец хода A');
          равно(отпечаток(бБ), отпечаток(бA), 'сошлись после конца хода A');

          const с2 = бБ.p.hand.findIndex(id => byId(id).c <= бБ.p.mana);
          if (с2 >= 0) {
            const к2 = бБ.p.hand[с2];
            ок(rPlayCard(бБ, 'p', с2, null).ok, 'Б сыграл у себя: ' + byId(к2).n);
            const r2 = принятьХод(бA, { т: 'карта', с: с2, id: к2, ц: null });
            ок(r2.ok, 'A принял ход Б: ' + byId(к2).n, r2.why);
            равно(отпечаток(бA), отпечаток(бБ), 'сошлись после хода Б (круг ' + ход + ')');
          }
          rStartTurn(бБ, 'e');
          ок(принятьХод(бA, { т: 'конец' }).ok, 'A принял конец хода Б');
          равно(отпечаток(бA), отпечаток(бБ), 'сошлись после круга ' + ход);
          кругов++;
        }
        равно(кругов, 3, 'три круга отыграны целиком');
        /* НОМЕРА ЮНИТОВ совпадают у обоих. Ради этого номер и считается от боя,
           а не от страницы: протокол адресует удары именно по номерам, и
           расхождение здесь означало бы удар не в того или в никуда. Именно
           это и разошлось на первом же прогоне с юнитом на доске. */
        равно(бБ.e.board.map(u => u.uid + ':' + u.card.id).join(' '),
              бA.p.board.map(u => u.uid + ':' + u.card.id).join(' '),
              'доска A у обоих с одинаковыми номерами');
        равно(бA.e.board.map(u => u.uid + ':' + u.card.id).join(' '),
              бБ.p.board.map(u => u.uid + ':' + u.card.id).join(' '),
              'доска Б у обоих с одинаковыми номерами');

        /* СВЕРКА ОБЯЗАНА ЛОВИТЬ. Отпечаток равен у сошедшихся — это проверено
           выше двадцать раз. Здесь проверяется обратное и куда более важное:
           что он РАЗЛИЧАЕТ. Сверка, которая всегда говорит «сошлись», не
           отличима от отсутствующей, и заметить это можно только так —
           разведя состояния нарочно.

           Ломаем самым дешёвым из возможного: единица здоровья. Именно
           единица и есть страшный случай — расхождение на неё не видно ни на
           экране, ни в журнале, и двое доигрывают разные бои до конца. */
        {
          ок(сверить(бA, отпечаток(бБ)).ok, 'сошедшиеся состояния сверка пропускает');
          const было = бA.p.hp;
          бA.p.hp -= 1;
          ок(!сверить(бA, отпечаток(бБ)).ok, 'сверка ловит расхождение в одно здоровье');
          бA.p.hp = было;
          ок(сверить(бA, отпечаток(бБ)).ok, 'после починки сверка снова пропускает');
          /* И вторая половина: отпечаток не должен зависеть от того, ЧТО у
             тебя в руке, — иначе он развалит любой честный матч, ведь рук
             друг друга двое не знают. */
          const рука = бA.p.hand.slice();
          бA.p.hand.reverse();
          ок(сверить(бA, отпечаток(бБ)).ok, 'порядок карт в своей руке отпечатку безразличен');
          бA.p.hand = рука;
        }

        /* Сдача заканчивает бой у принявшего. */
        ок(принятьХод(бA, { т: 'сдаюсь' }).ok, 'сдача принята');
        ок(бA.over, 'бой кончился после сдачи');
        ок(!принятьХод(бA, { т: 'конец' }).ok, 'в законченный бой ходы не идут');
        зерно((Date.now() ^ 0x9e3779b9) >>> 0);
      }

      группа('эффекты карт');
      const проверитьЭффект = async (вид, подготовить, проверить) => {
        await бой();
        const c = CARDS.find(x => x.eff && x.eff.k === вид && x.ty === 's') ||
                  CARDS.find(x => x.eff && x.eff.k === вид);
        if (!c) { ок(false, 'нашлась карта с эффектом ' + вид); return }
        B.p.mana = 10; B.p.mmax = 10; B.p.hand = [c.id];
        const цель = подготовить(c);
        renderBattle();
        playCard(0, цель);
        await жди(1500);
        проверить(c);
      };
      /* Мишень берём с запасом жизней: на первом попавшемся юните (1 жизнь)
         заклятие на 2 просто убивало его, и проверка «сколько отняли» меряла
         пустоту. */
      const толстый = CARDS.find(x => x.ty === 'u' && x.h >= 5) || простой;
      await проверитьЭффект('dmg', c => { B.e.board = [mkUnit(толстый)]; return B.e.board[0] },
        c => равно(B.e.board[0] ? толстый.h - B.e.board[0].hp : 'юнит убит', c.eff.v, 'урон по юниту'));
      await проверитьЭффект('healHero', c => { B.p.hp = 10; return null },
        c => равно(B.p.hp, 10 + c.eff.v, 'лечение героя'));
      await проверитьЭффект('healAll', c => { B.p.hp = 10; B.p.board = [mkUnit(простой)]; B.p.board[0].hp = 1; return null },
        c => ок(B.p.hp === 10 + c.eff.v && B.p.board[0].hp === Math.min(простой.h, 1 + c.eff.v), 'лечение всем',
          B.p.hp + '/' + B.p.board[0].hp));
      await проверитьЭффект('draw', c => { B.p.deck = CARDS.slice(0, 5).map(x => x.id); return null },
        c => равно(B.p.hand.length, c.eff.v, 'добор карт'));
      await проверитьЭффект('buff', c => { B.p.board = [mkUnit(простой)]; return B.p.board[0] },
        c => ок(B.p.board[0].atk === простой.a + (c.eff.a || 0) && B.p.board[0].hp === простой.h + (c.eff.h || 0),
          'усиление своего', B.p.board[0].atk + '/' + B.p.board[0].hp));
      await проверитьЭффект('aoe', c => { B.e.board = [mkUnit(простой), mkUnit(простой)]; return null },
        c => ок(B.e.board.every(u => u.hp === простой.h - c.eff.v) || B.e.board.length === 0,
          'аое бьёт всех', B.e.board.map(u => u.hp).join(',')));
      await проверитьЭффект('weaken', c => { B.e.board = [mkUnit(простой)]; return null },
        c => равно(B.e.board[0].atk, Math.max(0, простой.a - c.eff.v), 'ослабление'));
      await проверитьЭффект('mana', c => { B.p.mana = 3; return null },
        c => равно(B.p.mana, 3 + c.eff.v, 'прибавка маны'));
      await проверитьЭффект('drain', c => { B.e.hp = 30; B.p.hp = 10; return null },
        c => ок(B.e.hp === 30 - c.eff.v && B.p.hp === 10 + c.eff.v, 'высасывание',
          B.e.hp + '/' + B.p.hp));

      /* ============ 10. журнал ============ */
      группа('журнал боя');
      await бой();
      B.log = [];
      blog('p', 'проба', 'card');
      равно(B.log.length, 1, 'запись попадает в журнал');
      ок(document.querySelectorAll('#bFeed b').length >= 1, 'строка появляется в ленте');
      openLog();
      ок(!!document.querySelector('.iWrap .lgList'), 'история открывается');
      ок(!!document.querySelector('.iWrap .xbtn'), 'у истории есть крестик');
      чисто();

      /* ============ 11. бои целиком ============ */
      группа('бои целиком');
      /* Ловим ЗАВИСАНИЕ, а не неумение бота. Финальный босс лечится, и
         простой автоигрок может не додавить его за отведённое время — это не
         поломка. Поэтому упёршийся в срок бой считаем нормой, если он всё это
         время ЖИЛ: ходы шли, ошибок нет, поле не заперто. */
      for (const этап of [0, 1, 5, 9, 10]) {
        начать();
        const р = await отыграть(этап, 120000);
        if (р.завис) {
          ок(р.ходовНаСрок >= 4, 'этап ' + этап + ': бой шёл, не встал', JSON.stringify(р));
          ок(!document.getElementById('bWrap').classList.contains('locked'),
            'этап ' + этап + ': поле не заперто на затяжном бою');
          чисто();
          continue;
        }
        ок(!р.сбойПорядка, 'этап ' + этап + ': ходы чередуются', р.сбойПорядка);
        ок(р.ходов >= 2, 'этап ' + этап + ': ходы записаны', р.ходов);
        ок(/ПОБЕДА|ПОРАЖЕНИЕ|СДАЛСЯ/.test(р.итог), 'этап ' + этап + ': итог записан', р.итог);
        ок(document.querySelectorAll('.flyCard').length === 0, 'этап ' + этап + ': летящих карт не осталось');
        ок(document.querySelectorAll('.atkArc').length === 0, 'этап ' + этап + ': дуг не осталось');
        ок(!document.getElementById('bWrap').classList.contains('locked'),
          'этап ' + этап + ': поле разблокировано');
        ок([...document.querySelectorAll('.unit')].every(e => e.style.opacity !== '0'),
          'этап ' + этап + ': нет спрятанных существ');
        чисто();
      }

      /* ============ 12. чат и сюжет ============ */
      группа('чат и сюжет');
      начать();
      for (const [этап, чат] of Object.entries(CHATS)) {
        ок(Array.isArray(чат.pre) || Array.isArray(чат.post), 'чат ' + этап + ' не пустой');
        for (const реплика of [...(чат.pre || []), ...(чат.post || [])]) {
          ок(Array.isArray(реплика) && реплика.length >= 2, 'реплика оформлена: чат ' + этап);
          const t = sub(реплика[1]);
          /* Ищем именно неподставленный шаблон {ж|м}: голые скобки бывают в
             никах — «@нге/\ в кед@}{» их содержит законно. */
          ок(!/\{[^{}]*\|[^{}]*\}/.test(t), 'подстановка пола сработала: ' + t.slice(0, 40));
          /* Тип реплики — из известных. Опечатка в нём («sy» вместо «sys»)
             тихо превращает реплику в пузырь собеседника: chStep разбирает
             только 'th' и 'sys', всё прочее выкладывает как чужую речь. */
          ок(['t','m','th','sys','gift'].includes(реплика[0]),
            'тип реплики известен: чат ' + этап + ' · ' + реплика[0]);
        }
      }
      /* Разговоры второй половины акта. Проверяем именно наличие: текст живёт
         в одном объекте, и потерять целый чат при правке соседнего легко. */
      for (const si of [6, 9, 10])
        ок(CHATS[si] && (CHATS[si].pre || CHATS[si].post),
          'у этапа ' + si + ' есть разговор');
      ок(CHATS[6].post.some(р => р[0] === 'sys'),
        'в чате шестого боя есть служебная строка');
      /* Подарок обязан быть НАСТОЯЩИМ. Обещание в тексте, за которым не меняется
         баланс, — обман игрока, и заметен он сразу. Начисление один раз: чат
         остаётся доступен под значком телефона, и перечитывание не должно
         печатать искры. */
      const дар = CHATS[9].post.find(р => р[0] === 'gift');
      ок(!!дар, 'у Донни есть подарок');
      if (дар) {
        начать(); S.sparks = 0; S.gifts = {}; save();
        await новыйЧат(9, 'post');
        равно(S.sparks, дар[1], 'подарок начислен показом переписки');
        ок(!!(S.gifts && Object.keys(S.gifts).length), 'подарок помечен выданным');
        /* Чат остаётся доступен под значком телефона, и перечитывание не
           должно печатать искры. */
        await новыйЧат(9, 'post');
        равно(S.sparks, дар[1], 'перечитывание переписки искр не добавляет');
      }
      S.hero = 'm';
      ок(sub('Играл{а|}') === 'Играл', 'мужской род подставляется', sub('Играл{а|}'));
      S.hero = 'f';
      ок(sub('Играл{а|}') === 'Играла', 'женский род подставляется', sub('Играл{а|}'));

      /* ============ 13. настройки ============ */
      группа('настройки');
      начать(); go('settings'); await жди(200);
      ок(document.querySelectorAll('#setWrap .tgl').length >= 5, 'переключатели отрисованы',
        document.querySelectorAll('#setWrap .tgl').length);
      ок(!!document.getElementById('prCode'), 'поле промокода на месте');
      ок(!!document.getElementById('prGo'), 'кнопка промокода на месте');
      S.anim = false;
      равно(gfxAnim(), false, 'выключатель анимаций слушается');
      S.anim = true;
      равно(gfxAnim(), true, 'включатель анимаций слушается');
      S.arrows = false;
      const дуг = document.querySelectorAll('.atkArc').length;
      atkLine({ left: 0, top: 0, width: 10, height: 10 }, { left: 100, top: 100, width: 10, height: 10 }, 300, 'p');
      равно(document.querySelectorAll('.atkArc').length, дуг, 'выключенные стрелки не рисуются');
      S.arrows = true;

      /* ============ 14. обучение ============ */
      группа('обучение');
      начать();
      // Автоигрок обходит проверку попадания. Отдельно проверяем экран
      // перед броском Искры, в том числе после перестройки руки.
      B = newBattle(0, S.deck);
      B.phase = 'p';
      B.p.hand = ['s01', 'r02', 's02', 'r03'];
      B.p.mana = B.p.mmax = 4;
      go('battle');
      dressBattle(B.st);
      renderBattle();
      startTraining();
      try {
        TR.i = 18;
        trRender();
        renderBattle();
        await жди(550);
        равно(TR.steps.length, 23, 'сохранены все шаги тренировки');
        равно(TR.steps[14].to, '#bTop', 'Гончая атакует верхнюю панель');
        равно(TR.steps[18].to, '#bTop', 'цель Искры — верхняя панель');
        const панель = $('#bTop');
        const вЦентре = узел => {
          const r = узел.getBoundingClientRect();
          return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        };
        for (const id of ['#eIc', '#eHp', '#bTop']) {
          const верхний = вЦентре($(id));
          ок(панель.contains(верхний), 'можно бросить Искру на ' + id, верхний?.outerHTML.slice(0,100));
        }
        ок(trCard('s01').contains(вЦентре(trCard('s01'))), 'Искру можно взять из руки');
        ок($('.trQuit').contains(вЦентре($('.trQuit'))), 'выход из тренировки доступен');
      } finally {
        stopTraining();
      }
      ок(!$('.trAim'), 'рамка цели удалена после тренировки');
      const тр = await отыграть(0, 60000);
      ок(!тр.завис, 'тренировка доигрывается', JSON.stringify(тр));
      чисто();

      /* ============ 15. описание против правил ============
         Карта обещает игроку словами, правила делают дело. Разойтись они
         могут молча — так уже было: «Зуб Тишины» обещал «выбранной цели», а
         бил всегда в героя, а `healAll` у врага не лечил ему героя, хотя на
         карте написано «герою и всем своим».
         Проверяем не текст, а ПОВЕДЕНИЕ — каждое утверждение из effDesc и
         kwLine прогоняется настоящими правилами без экрана. И каждое — за
         ОБЕ стороны: расхождение сторон и было тем самым классом ошибок. */
      группа('описание против правил');

      /* Чистый стенд: настоящий бой, но с пустыми досками и руками. */
      const стенд = () => {
        const st = newBattle(4, defaultDeck());
        st.p.board = []; st.e.board = []; st.p.hand = []; st.e.hand = [];
        st.p.mana = st.e.mana = 10; st.p.mmax = st.e.mmax = 10;
        st.ev.length = 0;
        return st;
      };
      const другой = кто => кто === 'p' ? 'e' : 'p';
      /* Сыграть карту c за сторону `кто`, вернув состояние. */
      const сыграл = (st, кто, id, tgt) => {
        st[кто].hand = [id];
        st[кто].mana = 10;
        return rPlayCard(st, кто, 0, tgt || null);
      };
      const поставить = (st, кто, id) => {
        const u = mkUnit(byId(id)); st[кто].board.push(u); return u;
      };
      /* Одна и та же проверка за обе стороны: асимметрия — главный риск. */
      const заОбе = (имя, тело) => {
        for (const кто of ['p', 'e']) {
          try { тело(кто, другой(кто)) }
          catch (e) { ок(false, имя + ' (' + кто + ')', 'ИСКЛЮЧЕНИЕ ' + e.message) }
        }
      };

      /* --- dmg: «одной цели на выбор: юниту ИЛИ герою» --- */
      заОбе('dmg бьёт выбранного юнита и только его', (кто, враг) => {
        const st = стенд();
        const a = поставить(st, враг, 'r02'), b = поставить(st, враг, 'r02');
        const hp0 = st[враг].hp;
        сыграл(st, кто, 's01', a);                        /* Искра, 2 урона */
        равно(a.hp, 3 - 2, 'dmg: цель получила ровно 2 (' + кто + ')');
        равно(b.hp, 3, 'dmg: соседа не задело (' + кто + ')');
        равно(st[враг].hp, hp0, 'dmg: героя не задело (' + кто + ')');
      });
      заОбе('dmg без цели бьёт вражеского героя', (кто, враг) => {
        const st = стенд();
        const hp0 = st[враг].hp, свой = st[кто].hp;
        сыграл(st, кто, 's01', null);
        равно(st[враг].hp, hp0 - 2, 'dmg в героя: ровно 2 (' + кто + ')');
        равно(st[кто].hp, свой, 'dmg в героя: себя не задело (' + кто + ')');
      });
      /* --- ЗЕРКАЛЬНЫЙ ЩИТ: «отражает последний урон, нанесённый тебе КАРТОЙ;
             удар существа не в счёт» --- */
      заОбе('зеркало помнит урон ОТ КАРТЫ', (кто, враг) => {
        const st = стенд();
        сыграл(st, враг, 's01', null);                    /* Искра врага, 2 в лицо */
        равно(st[кто].зеркало, 2, 'зеркало запомнило 2 (' + кто + ')');
      });
      заОбе('зеркало НЕ помнит удар существа', (кто, враг) => {
        const st = стенд();
        const бьёт = поставить(st, враг, 'r01');           /* Гончая 2/1 */
        бьёт.canAtk = true; бьёт.sick = false;
        rAttack(st, враг, бьёт, { hero: 1 });
        равно(st[кто].зеркало, 0, 'удар существа мимо зеркала (' + кто + ')');
      });
      заОбе('щит отражает ровно столько и очищается', (кто, враг) => {
        const st = стенд();
        сыграл(st, враг, 's04', null);                    /* Пустая Клетка, 3 в лицо */
        равно(st[кто].зеркало, 3, 'накопилось 3 (' + кто + ')');
        const ц = поставить(st, враг, 'r07');              /* Дежурный 3/5 */
        сыграл(st, кто, 's11', ц);                         /* Зеркальный щит */
        равно(ц.hp, 5 - 3, 'щит отразил ровно 3 (' + кто + ')');
        равно(st[кто].зеркало, 0, 'зеркало очищено (' + кто + ')');
      });
      заОбе('щит по пустому зеркалу не делает ничего', (кто, враг) => {
        const st = стенд();
        const ц = поставить(st, враг, 'r07');
        const hp0 = st[враг].hp;
        сыграл(st, кто, 's11', ц);
        равно(ц.hp, 5, 'цель цела (' + кто + ')');
        равно(st[враг].hp, hp0, 'герой цел (' + кто + ')');
      });
      заОбе('щит без цели бьёт вражеского героя', (кто, враг) => {
        const st = стенд();
        сыграл(st, враг, 's01', null);                    /* 2 в лицо */
        const hp0 = st[враг].hp;
        сыграл(st, кто, 's11', null);
        равно(st[враг].hp, hp0 - 2, 'отражено в героя (' + кто + ')');
      });

      /* Обещание «Таунт этому не мешает — он держит только атаки». */
      заОбе('таунт НЕ закрывает героя от заклятия', (кто, враг) => {
        const st = стенд();
        поставить(st, враг, 'r02');                        /* Патрульный, ТАУНТ */
        const hp0 = st[враг].hp;
        сыграл(st, кто, 's01', null);
        равно(st[враг].hp, hp0 - 2, 'заклятие прошло сквозь таунт (' + кто + ')');
      });
      /* И обратное обещание: атаку таунт держит. */
      заОбе('таунт закрывает героя от атаки', (кто, враг) => {
        const st = стенд();
        const t = поставить(st, враг, 'r02');
        ок(!rCanAttackTarget(st, кто, { hero: 1 }), 'по герою мимо таунта нельзя (' + кто + ')');
        ок(rCanAttackTarget(st, кто, t), 'по самому таунту можно (' + кто + ')');
        st[враг].board.length = 0;
        ок(rCanAttackTarget(st, кто, { hero: 1 }), 'без таунта по герою можно (' + кто + ')');
      });

      /* --- healHero: «ТВОЕМУ герою, но не выше максимума. Юнитов не лечит» --- */
      заОбе('healHero лечит своего героя и упирается в максимум', (кто, враг) => {
        const st = стенд();
        const u = поставить(st, кто, 'r02'); u.hp = 1;
        st[кто].hp = st[кто].max - 1;
        const чужой = st[враг].hp;
        сыграл(st, кто, 'c09', null);                      /* Меднес, +4 */
        равно(st[кто].hp, st[кто].max, 'healHero: не выше максимума (' + кто + ')');
        равно(u.hp, 1, 'healHero: юнита не лечит (' + кто + ')');
        равно(st[враг].hp, чужой, 'healHero: чужого героя не трогает (' + кто + ')');
      });

      /* --- healAll: «герою И каждому твоему юниту» --- */
      заОбе('healAll лечит и героя, и своих юнитов', (кто, враг) => {
        const st = стенд();
        const свой = поставить(st, кто, 'r02'); свой.hp = 1;
        const чужой = поставить(st, враг, 'r02'); чужой.hp = 1;
        st[кто].hp = 10;
        сыграл(st, кто, 'L06', null);                      /* Веста, +4 всем */
        равно(st[кто].hp, 14, 'healAll: герой получил 4 (' + кто + ')');
        равно(свой.hp, 3, 'healAll: свой юнит вылечен до максимума (' + кто + ')');
        равно(чужой.hp, 1, 'healAll: чужого не лечит (' + кто + ')');
      });

      /* --- draw: «берёшь N карт. Если в руке уже 7 — лишнее сгорает» --- */
      заОбе('draw берёт из своей колоды', (кто, враг) => {
        const st = стенд();
        st[кто].deck = ['r01', 'r02', 'r03', 'r04'];
        const колода = st[кто].deck.length;
        сыграл(st, кто, 's03', null);                      /* Ночной Чайник, +2 */
        равно(st[кто].hand.length, 2, 'draw: в руке 2 карты (' + кто + ')');
        равно(st[кто].deck.length, колода - 2, 'draw: колода уменьшилась на 2 (' + кто + ')');
      });
      заОбе('draw при полной руке сжигает', (кто, враг) => {
        const st = стенд();
        st[кто].deck = ['r01', 'r02', 'r03'];
        st[кто].hand = ['r01', 'r01', 'r01', 'r01', 'r01', 'r01', 'r01'];
        st[кто].mana = 10;
        rDraw(st, кто);
        равно(st[кто].hand.length, 7, 'сгорание: рука не растёт выше 7 (' + кто + ')');
        равно(st[кто].deck.length, 2, 'сгорание: карта всё равно ушла из колоды (' + кто + ')');
        ок(st.ev.some(e => e.t === 'burn'), 'сгорание: событие есть (' + кто + ')');
      });

      /* --- buff: «одному ТВОЕМУ юниту на выбор. Навсегда» --- */
      заОбе('buff усиливает только выбранного своего', (кто, враг) => {
        const st = стенд();
        const a = поставить(st, кто, 'r02'), b = поставить(st, кто, 'r02');
        const c = поставить(st, враг, 'r02');
        сыграл(st, кто, 's05', a);                         /* Гвоздь, +3 к урону */
        равно(a.atk, 2 + 3, 'buff: цель усилена (' + кто + ')');
        равно(b.atk, 2, 'buff: сосед не тронут (' + кто + ')');
        равно(c.atk, 2, 'buff: чужой не тронут (' + кто + ')');
      });
      заОбе('buff без своей цели не играется', (кто, враг) => {
        const st = стенд();
        const р = сыграл(st, кто, 's05', null);
        ок(!р.ok, 'buff без цели отказан (' + кто + ')', JSON.stringify(р));
        равно(st[кто].mana, 10, 'buff без цели: мана не потрачена (' + кто + ')');
      });
      заОбе('buff даёт и жизни, и потолок', (кто, враг) => {
        const st = стенд();
        const a = поставить(st, кто, 'r02');
        сыграл(st, кто, 's06', a);                         /* Осколок, +1/+3 */
        равно(a.hp, 3 + 3, 'buff: жизни выросли (' + кто + ')');
        равно(a.maxhp, 3 + 3, 'buff: максимум вырос вместе с ними (' + кто + ')');
      });

      /* --- buffAll: «каждому твоему юниту на поле» --- */
      заОбе('buffAll задевает всех своих и никого чужого', (кто, враг) => {
        const st = стенд();
        const a = поставить(st, кто, 'r02'), b = поставить(st, кто, 'r01');
        const c = поставить(st, враг, 'r02');
        сыграл(st, кто, 'c02', null);                      /* Румба, +1/+1 всем */
        равно(a.atk, 3, 'buffAll: первый свой (' + кто + ')');
        равно(b.atk, 3, 'buffAll: второй свой (' + кто + ')');
        равно(c.atk, 2, 'buffAll: чужой не тронут (' + кто + ')');
        ок(st[кто].board.every(u => u.hp === u.maxhp),
          'buffAll: жизни и потолок выросли вместе (' + кто + ')');
      });

      /* --- aoe: «КАЖДОМУ юниту врага. Героя не задевает» --- */
      заОбе('aoe бьёт всех чужих юнитов и не трогает героя', (кто, враг) => {
        const st = стенд();
        const a = поставить(st, враг, 'r02'), b = поставить(st, враг, 'r02');
        const свой = поставить(st, кто, 'r02');
        const hp0 = st[враг].hp;
        сыграл(st, кто, 's07', null);                      /* Фонотека, 2 по всем */
        равно(a.hp, 1, 'aoe: первый чужой (' + кто + ')');
        равно(b.hp, 1, 'aoe: второй чужой (' + кто + ')');
        равно(свой.hp, 3, 'aoe: свой не тронут (' + кто + ')');
        равно(st[враг].hp, hp0, 'aoe: чужой герой не тронут (' + кто + ')');
      });

      /* --- weaken: «теряет N урона (не ниже нуля). Жизни не трогает» --- */
      заОбе('weaken срезает урон до нуля и не ниже', (кто, враг) => {
        const st = стенд();
        const a = поставить(st, враг, 'r02');
        const слабый = поставить(st, враг, 'r02'); слабый.atk = 0;
        сыграл(st, кто, 'L04', null);                      /* Люмень, −1 урона */
        равно(a.atk, 1, 'weaken: урон срезан (' + кто + ')');
        равно(слабый.atk, 0, 'weaken: ниже нуля не уходит (' + кто + ')');
        равно(a.hp, 3, 'weaken: жизни не тронуты (' + кто + ')');
      });

      /* --- drain: «вражескому ГЕРОЮ и +N твоему. Цель не выбирается» --- */
      заОбе('drain бьёт только героя и лечит своего', (кто, враг) => {
        const st = стенд();
        const щит = поставить(st, враг, 'r02');
        const hp0 = st[враг].hp;
        st[кто].hp = 10;
        сыграл(st, кто, 's09', null);                      /* Шип Тишины, 6 */
        равно(st[враг].hp, hp0 - 6, 'drain: герой получил 6 (' + кто + ')');
        равно(щит.hp, 3, 'drain: юнита не задело даже под таунтом (' + кто + ')');
        равно(st[кто].hp, 16, 'drain: свой герой вылечен на 6 (' + кто + ')');
      });

      /* --- mana: «+N прямо сейчас, только на этот ход» --- */
      заОбе('mana добавляет ману сверх запаса хода', (кто, враг) => {
        const st = стенд();
        st[кто].mana = 3; st[кто].mmax = 3;
        st[кто].hand = ['zC0'];
        rPlayCard(st, кто, 0, null);                       /* Перезарядка, +1 */
        равно(st[кто].mana, 4, 'mana: стало на 1 больше (' + кто + ')');
        равно(st[кто].mmax, 3, 'mana: запас хода не вырос (' + кто + ')');
      });

      /* --- ключевые слова --- */
      ок(mkUnit(byId('r01')).sick && !mkUnit(byId('r01')).canAtk,
        'без РАША юнит ходит только со следующего хода');
      ок(mkUnit(byId('r06')).canAtk, 'РАШ: атакует в тот же ход');
      ок(mkUnit(byId('r02')).taunt, 'ТАУНТ: метка стоит');

      /* --- поле на пятерых --- */
      {
        const st = стенд();
        for (let i = 0; i < 5; i++) поставить(st, 'p', 'r01');
        const р = сыграл(st, 'p', 'r01', null);
        ок(!р.ok, 'шестой юнит на поле не встаёт', JSON.stringify(р));
      }

      /* --- ряд не разъезжается, пока падают клетки ---
         Пустые клетки считались по ЖИВЫМ юнитам, а в ряду при этом ещё висят
         узлы падающих: ячеек становилось больше пяти, ряд расползался шире
         соседнего и живые клетки съезжали в сторону. Видно было в размене. */
      {
        dropBattleSnap(); startBattle(4);
        /* Экран замены стартовой руки закрываем сразу: тут проверяется не он. */
        document.querySelector('.mullWrap #mullGo')?.click();
        B.p.hand = []; B.e.hand = [];
        const св = [], вр = [];
        for (let i = 0; i < 4; i++) { const u = mkUnit(byId('r02')); B.p.board.push(u); св.push(u) }
        for (let i = 0; i < 2; i++) { const u = mkUnit(byId('r06')); u.canAtk = true; u.sick = false; B.e.board.push(u); вр.push(u) }
        B.ev.length = 0; renderBattle();
        равно(document.getElementById('rowP').children.length, 5, 'ряд: пять ячеек до размена');
        B.ev.length = 0;
        rAttack(B, 'e', вр[0], св[0]);
        rAttack(B, 'e', вр[1], св[1]);
        renderBattle();
        равно(document.getElementById('rowP').children.length, 5,
          'ряд: пять ячеек и посреди размена, пока падение не показано');
        ок(B.p.board.length === 2, 'правила убрали павших с доски сразу', B.p.board.length);
        B = null; чисто();
      }

      /* --- поле вокруг арта того же цвета, что подложка самих артов ---
         У всех артов верхний ряд пикселей = 0,0,0 (замерено по файлам).
         Карта заливает поле вокруг картинки своим цветом, и стоило там
         оказаться #0b0b11, как расхождения в 17 по синему хватало на еле
         заметную рамку вокруг арта. Держим ноль. */
      {
        const к = document.createElement('div');
        к.style.cssText = 'position:fixed;left:-9999px;width:200px';
        к.innerHTML = cardHTML(byId('r05'), { open: 1, noAnim: 1 });
        document.body.appendChild(к);
        const арт = к.querySelector('.cfArtImg');
        равно(арт ? getComputedStyle(арт).backgroundColor : 'нет узла', 'rgb(0, 0, 0)',
          'поле вокруг арта — чистый чёрный, как подложка картинок');
        к.remove();
      }

      /* --- НА ЛИЦЕ КАРТЫ ЭФФЕКТ НАЗВАН ---
         Новый вид эффекта вписывается в четыре места: правила, разбор карты,
         строку журнала и короткий текст на самой карте. Четвёртое пропустили,
         добавляя «Зеркальный щит», и карта с эффектом написала на себе «без
         эффекта». Глазами это ловится только если открыть именно её. */
      for (const c of CARDS) {
        if (!c.eff) continue;
        const узел = document.createElement('div');
        узел.innerHTML = тихо(() => cardHTML(c, { open: 1, noAnim: 1 }));
        const т = ((узел.querySelector('.cfText') || {}).textContent || '').trim();
        ок(т.length > 0, 'на лице карты есть строка эффекта: ' + c.n, т);
        ок(!/без эффекта/.test(т), 'эффект назван, а не «без эффекта»: ' + c.n, т);
      }

      /* --- ни одна карта не осталась без описания --- */
      for (const c of CARDS) {
        const т = тихо(() => effDesc(c).replace(/<[^>]+>/g, '').trim());
        ок(typeof т === 'string' && т.length > 10, 'есть описание: ' + c.n, т);
        if (c.eff && (c.eff.k === 'dmg' || c.eff.k === 'aoe' || c.eff.k === 'drain'
                   || c.eff.k === 'healHero' || c.eff.k === 'healAll' || c.eff.k === 'mana'))
          ок(т.includes(String(c.eff.v)), 'в описании стоит число ' + c.eff.v + ': ' + c.n, т);
        ок(!!c.fl && c.fl.length > 3, 'есть флейвор: ' + c.n, c.fl);

        /* Описание не должно противоречить ключевому слову. Ловится случай,
           который в игре и жил: у карты РАШ, а строка про отсутствие клича
           обещала «со следующего хода атакует». Две соседние строки в разборе
           говорили противоположное. */
        if (c.ty === 'u' && c.kw && c.kw.includes('rush')) {
          const весь = тихо(() => (effDesc(c) + ' ' + kwLine(c)).replace(/<[^>]+>/g, ' '));
          ок(!/со следующего хода/.test(весь),
            'у карты с РАШем не обещают ход ожидания: ' + c.n, весь);
          ок(/РАШ|в тот же ход/.test(весь), 'РАШ назван в разборе: ' + c.n, весь);
        }
      }
      чисто();

      /* ============ 16. лестница размера ============
         РАЗМЕР карты (атака + здоровье) держится на ЦЕНЕ: цена × 2, а за одну
         ману 3. Замерено по 32 юнитам, подробности у РАЗМЕР_ПО_ЦЕНЕ в
         js/02-data.js.

         Зачем сторож: правило записано, чтобы новые карты не мерить по одной,
         а набор растёт с 37 карт до сотни. Без проверки лестница расползётся
         молча — ровно так разошлись стихии со своими же присказками, и это
         нашлось только при чтении текстов вручную.

         Предел ±2, а не «ровно по лестнице»: отклонение — это плата за
         способность. ТАУНТ идёт выше (стене положено быть крупнее), добор
         ниже (карта в руку тоже стоит). Сегодня самые крайние — Демен Ция +2
         (таунт и добор сразу) и Связист −2. */
      группа('лестница размера');
      {
        /* Сама лестница: цена × 2, за одну ману 3. Проверяем и её — таблицу
           правят руками, и опечатка в ней тихо разрешила бы любой размер. */
        for (let ц = 1; ц <= 10; ц++)
          равно(РАЗМЕР_ПО_ЦЕНЕ[ц], ц === 1 ? 3 : ц * 2, 'лестница за ' + ц + ' маны');

        const мимо = [];
        for (const c of CARDS) {
          if (c.ty !== 'u') {
            равно(отклонениеРазмера(c), null, 'у ЭХО размера нет: ' + c.n);
            continue;
          }
          const о = отклонениеРазмера(c);
          ок(о !== null, 'для цены ' + c.c + ' лестница задана: ' + c.n, c.c);
          if (о === null) { мимо.push(c.n + ' (цены ' + c.c + ' нет в лестнице)'); continue }
          ок(Math.abs(о) <= ОТКЛОНЕНИЕ_ПРЕДЕЛ,
            'размер по лестнице: ' + c.n,
            c.c + ' маны, размер ' + размерКарты(c) + ', по лестнице ' +
            РАЗМЕР_ПО_ЦЕНЕ[c.c] + ', отклонение ' + (о > 0 ? '+' + о : о));
          if (Math.abs(о) > ОТКЛОНЕНИЕ_ПРЕДЕЛ) мимо.push(c.n + ' ' + (о > 0 ? '+' + о : о));
        }
        ок(мимо.length === 0, 'все юниты в пределах лестницы', мимо.join('; '));

        /* Закономерность отклонений, а не только их предел. Если таунты
           поедут НИЖЕ лестницы, а добор ВЫШЕ, каждая карта по отдельности
           останется в пределах ±2, но набор перевернётся наизнанку, и
           проверка выше этого не увидит. */
        /* СЕКРЕТ в средние не берём. Карта там одна, «Билет в Один Конец», и
           она нарочно выбита из правил (`ult`): +2 к лестнице при доборе. На
           средней из четырёх карт она одна перевешивала знак — выходило −0.25
           вместо −1.0, и проверка держалась на волоске. Одна карта не задаёт
           закономерности, а исключение из правил тем более. */
        const средн = отбор => {
          const g = CARDS.filter(c => c.ty === 'u' && c.t !== 4 && отбор(c)).map(отклонениеРазмера);
          return g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0;
        };
        /* Карты, несущие И ТАУНТ, И ДОБОР, не берём ни в одну среднюю: две
           платы тянут размер в разные стороны, и такая карта не говорит ни о
           той закономерности, ни о другой. Сегодня это «Демен Ция» (+2), и
           одна она уводила среднюю по добору с −1.00 на −0.25. */
        const таунт = c => !!(c.kw && c.kw.includes('taunt'));
        const добор = c => !!(c.eff && c.eff.k === 'draw');
        const таунты = средн(c => таунт(c) && !добор(c));
        const доборы = средн(c => добор(c) && !таунт(c));
        ок(таунты >= 0, 'таунты в среднем не ниже лестницы', таунты.toFixed(2));
        ок(доборы <= 0, 'карты с добором в среднем не выше лестницы', доборы.toFixed(2));
      }
      чисто();

    } catch (e) {
      провалы.push({ группа: текущий, что: 'ИСКЛЮЧЕНИЕ', детали: e.message + ' | ' + (e.stack || '').split('\n')[1] });
    }

    console.error = старыйError;
    if (сейв !== null) localStorage.setItem('bbduel', сейв);
    чисто();

    if (пройдено.length !== ВСЕГО_ГРУПП)
      провалы.push({ группа: 'прогон', что: 'прогон оборвался: групп ' + пройдено.length +
        ' из ' + ВСЕГО_ГРУПП, детали: 'дошли: ' + пройдено.join(', ') });

    return {
      всего, групп: пройдено.length + '/' + ВСЕГО_ГРУПП,
      прошло: всего - провалы.length, упало: провалы.length,
      ошибкаНаСтранице: упало,
      ошибкиКонсоли: ошибкиКонсоли.slice(0, 8),
      провалы
    };
  };
  return 'тесты загружены — зови __тесты()';
})();
