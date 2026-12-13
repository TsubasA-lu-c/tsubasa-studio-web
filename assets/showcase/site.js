const works = document.querySelector('.works');
const desktop = matchMedia('(min-width: 901px) and (min-height: 541px)');
const apps = Array.from(works.querySelectorAll('article'), article => {
  const heading = article.querySelector('h3');
  const panel = article.querySelector('.panel');
  const button = document.createElement('button');
  button.type = 'button';
  button.append(...heading.childNodes);
  button.setAttribute('aria-controls', panel.id);
  heading.append(button);
  return {article, panel, button};
});

function select(app) {
  for (const item of apps) {
    const current = item === app;
    item.panel.hidden = !current;
    item.button.setAttribute('aria-expanded', String(current));
    item.button.setAttribute('aria-disabled', String(current && desktop.matches));
  }
}

// Wide layouts share a single device area. Anchor links must include that area.
function reveal(app, behavior = 'auto') {
  if (!desktop.matches) {
    app.article.scrollIntoView({block:'start', behavior});
    return;
  }
  const bounds = works.getBoundingClientRect();
  if (bounds.height > innerHeight) {
    app.article.scrollIntoView({block:'nearest', behavior});
  } else if (bounds.top < 0 || bounds.bottom > innerHeight) {
    works.scrollIntoView({block:'center', behavior});
  }
}

function fromHash() {
  return apps.find(item => '#' + item.article.id === location.hash);
}

select(fromHash() || apps[0]);
works.classList.add('enhanced');
desktop.addEventListener('change', () => {
  select(apps.find(item => !item.panel.hidden) || apps[0]);
});
window.addEventListener('load', () => {
  const target = fromHash();
  if (target) requestAnimationFrame(() => reveal(target, 'instant'));
});
window.addEventListener('hashchange', () => {
  const target = fromHash();
  if (target) {
    select(target);
    reveal(target);
  }
});

apps.forEach((app, index) => {
  app.button.addEventListener('click', () => {
    if (app.panel.hidden) {
      select(app);
      reveal(app);
    } else if (!desktop.matches) {
      select(null);
    }
  });
  app.button.addEventListener('keydown', event => {
    const adjacent = {ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: apps.length - 1};
    if (!Object.hasOwn(adjacent, event.key)) return;
    event.preventDefault();
    const next = apps[(adjacent[event.key] + apps.length) % apps.length];
    next.button.focus({preventScroll:true});
    select(next);
    reveal(next);
  });
});

// The still artwork is also the fallback for devices without WebGL.
const canvas = document.querySelector('.stars');
const opening = document.querySelector('.opening');
const hero = document.querySelector('.hero');
const replay = document.querySelector('.replay');
const title = hero.querySelector('h1');
const lead = hero.querySelector('.lead');
const control = document.querySelector('.motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
let scene, frame, previous, loading, audio, score, finish;
let elapsed = 0, paused = false;
let x = 0, y = 0, mouseX = 0, mouseY = 0;

function compose() {
  const height = canvas.clientHeight;
  const scroll = Math.max(0, Math.min(1, scrollY/opening.offsetHeight));
  const art = works.querySelector('.panel:not([hidden]) .art');
  const target = {x:-.8, y:-.85, radius:.24};
  if (art && scroll) {
    const box = art.getBoundingClientRect();
    target.x = (box.left + box.width/2 - canvas.clientWidth/2)/height;
    target.y = (height/2 - box.top - box.height/2)/height + (1-scroll);
    target.radius = Math.min(box.width*.425,box.height*.40)/height;
  }
  hero.style.opacity = Math.min(1,Math.max(0,1-scroll*2.5));
  hero.style.translate = '0 ' + scroll*110 + 'px';
  const intro = Math.min(1,Math.max(0,(elapsed-1.04)/1.65));
  title.style.opacity = 1-(1-intro)**3;
  title.style.transform = 'scale(' + (1 + .14*(1-intro)**3) + ')';
  lead.style.opacity = Math.min(1,Math.max(0,(elapsed-2.10)/.97));
  scene.draw(elapsed,scroll,target,x,y);
}

function render(now) {
  frame = requestAnimationFrame(render);
  const dt = (now-previous)/1000;
  if (dt < (elapsed < 4 || scrollY > 0 && scrollY < opening.offsetHeight ? 1/65 : 1/32)) return;
  previous = now;
  elapsed += Math.min(dt,.25);
  x += (mouseX-x)*.08;
  y += (mouseY-y)*.08;
  compose();
}

function syncMotion() {
  cancelAnimationFrame(frame);
  const stopped = reduced.matches || paused;
  if (stopped || !scene || document.hidden) stopMusic();
  replay.hidden = !scene || reduced.matches || !window.AudioContext;
  root.classList.toggle('paused',stopped);
  control.hidden = reduced.matches;
  control.setAttribute('aria-label',paused ? '動きを再生する' : '動きを止める');
  if (reduced.matches || !scene) {
    root.classList.remove('cinema');
    hero.removeAttribute('style');
    title.removeAttribute('style');
    lead.removeAttribute('style');
    return;
  }
  root.classList.add('cinema');
  compose();
  if (!stopped && !document.hidden) {
    previous = performance.now();
    frame = requestAnimationFrame(render);
  }
}

async function start() {
  if (loading || scene || reduced.matches || typeof Sunrise === 'undefined') return;
  loading = true;
  const enter = !scrollY && !location.hash && performance.now() < 1000;
  if (enter) root.classList.add('waiting');
  const timeout = setTimeout(() => root.classList.remove('waiting'),1200);
  try {
    scene = await Sunrise.load(canvas);
    if (!root.classList.contains('waiting') || scrollY || paused) elapsed = 4;
  } catch {
    scene = null;
  } finally {
    loading = false;
    clearTimeout(timeout);
    root.classList.remove('waiting');
    syncMotion();
  }
}

// A short, opt-in score. The second chord blooms as the sun crosses the limb.
function sunriseTheme(context, start) {
  const output = context.createGain();
  output.connect(context.destination);
  function tone(frequency, when, attack, release, volume, balance) {
    const osc = context.createOscillator();
    const envelope = context.createGain();
    const pan = context.createStereoPanner();
    osc.frequency.value = frequency;
    pan.pan.value = balance;
    osc.connect(envelope).connect(pan).connect(output);
    const t = start + when;
    envelope.gain.setValueAtTime(0,t);
    envelope.gain.linearRampToValueAtTime(volume,t+attack);
    envelope.gain.exponentialRampToValueAtTime(.00001,t+attack+release);
    osc.start(t);
    osc.stop(t+attack+release);
  }
  // Gmaj9 to Dadd9, with gently detuned stereo pairs.
  [98,146.83,220,246.94,369.99,440].forEach((hz,i) => {
    tone(hz,.03*i,1.29,3.2,.062/(1+i*.42),-.55);
    tone(hz*1.003,.03*i,1.48,3.5,.06/(1+i*.42),.55);
  });
  [73.42,110,146.83,220,293.66,329.63,369.99,554.37].forEach((hz,i) => {
    tone(hz,1.33,1.15,4.4,.088/(1+i*.39),-.48);
    tone(hz*.997,1.53,1.13,4.6,.081/(1+i*.39),.48);
  });
  for (const [at,hz] of [[.17,440],[.79,659.25],[1.72,880],[2.94,739.99],[3.56,587.33]]) {
    tone(hz,at,.022,3.6,.093,-.16);
    tone(hz*2.002,at,.015,1.6,.016,.15);
    tone(hz*.999,at+.27,.14,3.4,.028,.68);
    tone(hz*.5,at,.1,3.95,.037,.14);
  }
  return output;
}

function stopMusic() {
  if (!score) return;
  clearTimeout(finish);
  const output = score;
  output.gain.setTargetAtTime(0,audio.currentTime,.02);
  setTimeout(() => output.disconnect(),150);
  score = null;
  replay.classList.remove('playing');
  replay.querySelector('span').textContent = '音付きで再生';
}

replay.addEventListener('click', async () => {
  if (score) return stopMusic();
  if (!scene || reduced.matches) return;
  try {
    audio ??= new AudioContext();
    await audio.resume();
    if (score || document.hidden || reduced.matches || !scene) return;
    score = sunriseTheme(audio,audio.currentTime);
    finish = setTimeout(stopMusic,7600);
    replay.classList.add('playing');
    replay.querySelector('span').textContent = '消音';
  } catch {
    stopMusic();
    replay.hidden = true;
  }
  elapsed = 0;
  paused = false;
  window.scrollTo({top:0,behavior:'instant'});
  syncMotion();
});

control.addEventListener('click', () => {
  paused = !paused;
  if (paused) elapsed = Math.max(elapsed,4);
  syncMotion();
});
reduced.addEventListener('change', () => {
  syncMotion();
  start();
});
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  scene = null;
  syncMotion();
});
canvas.addEventListener('webglcontextrestored', start);
document.addEventListener('visibilitychange', syncMotion);
window.addEventListener('resize', () => {
  if (!scene) return;
  scene.resize();
  syncMotion();
});
window.addEventListener('scroll', () => {
  if (paused && scene && !reduced.matches) compose();
}, {passive:true});
window.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') return;
  mouseX = event.clientX/innerWidth-.5;
  mouseY = event.clientY/innerHeight-.5;
});
syncMotion();
start();
