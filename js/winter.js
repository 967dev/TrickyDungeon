// Зимнее меню и стенд новеллы используют один и тот же снег.
(() => {
  const menu = document.querySelector('#scr-menu');
  const chat = menu ? null : document.querySelector('#chWrap');
  const layers = [...document.querySelectorAll('.winterSky')].map(el => el.getContext('2d'));
  if (!layers.length || layers.some(ctx => !ctx)) return;
  const random = Math.random;
  const flakes = [];
  let w, h, frame, last, time = 0, x = 0, y = 0, targetX = 0, targetY = 0;

  // Дальние хлопья — точки. У ближних на просвет видны шесть лучей.
  const crystal = new Path2D();
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
    crystal.moveTo(0, 0);
    crystal.lineTo(c, s);
    for (const side of [-.22, .22]) {
      crystal.moveTo(.52*c, .52*s);
      crystal.lineTo(.76*c - side*s, .76*s + side*c);
    }
  }
  // Провода и лампочки строим только при изменении размера окна.
  function garland() {
    const svg = menu.querySelector('.winterLights');
    const count = Math.max(1, Math.round(w / 430));
    const span = w / count;
    const compact = w <= 760 || h <= 700;
    const drop = Math.min(compact ? 24 : 60, Math.max(8, (h - 530) * .19), span * .16);
    const size = Math.min(compact ? .68 : 1, Math.max(.48, h / 860), span / 340);
    const colors = ['#ffc452','#ff567b','#66e8ff','#ffc452','#67ffbd'];
    const bulbs = Math.max(6, Math.round(span / (64 * size)) * 2);
    let markup = '';
    for (let i=0; i<count; i++) {
      const start=i*span;
      markup += `<path d="M${start} 0 q${span/2} ${drop*2} ${span} 0"
        fill="none" stroke="#455261" stroke-width="2"/>`;
      for (let j=0; j<bulbs; j++) {
        const t=j/bulbs, k=i*bulbs+j;
        const star=j===bulbs/2;
        const color=star?'#ffcd59':colors[k%colors.length];
        markup += `<g transform="translate(${start+t*span} ${4*t*(1-t)*drop}) scale(${size}) rotate(${12*Math.sin(k*13)})">
          <path stroke="#38404b" stroke-width="2" d="M0 0v${star?18:7}"/>
          <rect x="-3.5" y="${star?15:5}" width="7" height="6" rx="1" fill="#89704a"/>
          <g class="winterBulb" style="color:${color};animation-delay:-${k*.73}s">
          ${star?'<path fill="currentColor" stroke="#fff4b8" d="M0 18 4 27 15 28 7 35 9 46 0 40 -9 46 -7 35 -15 28 -4 27Z"/>'
                :'<ellipse cy="17" rx="5" ry="7.5" fill="currentColor"/><ellipse cx="-1" cy="15" rx="1.7" ry="3" fill="#fffada"/>'}
          </g></g>`;
      }
    }
    svg.innerHTML = markup;
  }
  function resize() {
    w = innerWidth;
    h = innerHeight;
    if (menu) garland();
    const ratio = Math.min(devicePixelRatio, 1.5);
    for (const ctx of layers) {
      ctx.canvas.width = Math.round(w * ratio);
      ctx.canvas.height = Math.round(h * ratio);
      ctx.scale(ratio, ratio);
      ctx.fillStyle = ctx.strokeStyle = '#d5edff';
      ctx.lineCap = 'round';
      ctx.lineWidth = .16;
    }
    const count = Math.min(290, Math.ceil(w*h / 4300) + 32);
    while (flakes.length < count) {
      const depth = [.28, .28, .28, .28, .28, .5, .5, 1][flakes.length % 8];
      flakes.push({
        depth, u:random(), v:random(), phase:random()*Math.PI*2,
        size:depth * (depth === 1 ? 3.5 + random()*4 : 1.8 + random()*2),
        speed:depth * (25 + random()*21), opacity:.22 + random()*.44
      });
    }
    flakes.length = count;
    restart();
  }
  function paint(now) {
    const dt = Math.min((now - last) / 1000, .08);
    last = now;
    time += dt;
    x += (targetX-x) * (1-Math.exp(-4*dt));
    y += (targetY-y) * (1-Math.exp(-4*dt));
    const ctx = layers[(chat && !chat.hidden) || (menu && layers.length>1 && !menu.classList.contains("on")) ? 1 : 0];
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      const d = f.depth;
      const drift = Math.sin(time*.6 + f.phase) * 23 + 8*time;
      const px = (f.u*(w+100) + (drift - x*20)*d) % (w+100) - 50;
      const py = (f.v*(h+60) + f.speed*time - y*12*d) % (h+60) - 30;
      ctx.globalAlpha = f.opacity * (.8 + .2*Math.sin(time + f.phase));
      if (d < 1) {
        ctx.beginPath();
        ctx.arc(px, py, f.size, 0, Math.PI*2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(px,py);
        ctx.rotate(f.phase + time*.26);
        ctx.scale(f.size,f.size);
        ctx.stroke(crystal);
        ctx.restore();
      }
    }
    frame = requestAnimationFrame(paint);
  }
  function restart() {
    cancelAnimationFrame(frame);
    if (document.hidden || (menu && !layers.some(ctx=>ctx.canvas.offsetWidth))) return;
    last = performance.now();
    paint(last);
  }
  addEventListener('pointermove', e => {
    targetX = e.clientX / w * 2 - 1;
    targetY = e.clientY / h * 2 - 1;
  }, {passive:true});
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', restart);
  if(menu)new MutationObserver(restart).observe(document.body,{attributeFilter:['class']});
  new MutationObserver(restart).observe(menu || chat, {attributeFilter:[menu?'class':'hidden']});
  resize();
})();
