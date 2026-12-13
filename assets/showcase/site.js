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

// A shallow field of foreground stars gives the static sky depth on scroll.
const canvas = document.querySelector('.stars');
const context = canvas.getContext('2d');
const opening = document.querySelector('.opening');
const hero = document.querySelector('.hero');
const control = document.querySelector('.motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;
let frame, width, height, horizon, stars, last = 0;
let time = 0, mouseX = 0, mouseY = 0, x = 0, y = 0;

function measure() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  horizon = opening.offsetHeight;
  const ratio = Math.min(2, devicePixelRatio, Math.sqrt(4200000 / (width * height)));
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  stars = Array.from({length: Math.min(430, 65 + width * height / 5300)}, () => ({
    x: Math.random(), y: Math.random(), depth: Math.random(), phase: Math.random() * 6.28
  }));
}

function meteor(t) {
  const p = (t % 8.5 - 1.25) / 1.65;
  if (p < 0 || p > 1) return;
  const left = Math.floor(t / 8.5) % 2 === 0;
  const size = Math.min(width * .21, height * .37);
  const start = width * (left ? .31 : .87);
  const x = start - size * p;
  const y = height * .115 + size * p * .49;
  const tail = context.createLinearGradient(x, y, x + size * .55, y - size * .27);
  tail.addColorStop(0, '#fff');
  tail.addColorStop(.07, '#ceebffb0');
  tail.addColorStop(1, '#89bfff00');
  context.globalAlpha = Math.sin(p * Math.PI);
  context.strokeStyle = tail;
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(x,y);
  context.lineTo(x + size * .55,y - size * .27);
  context.stroke();
}

function render(now) {
  frame = requestAnimationFrame(render);
  if (now - last < 1000/40) return;
  time += Math.min(now - last, 60) / 1000;
  last = now;
  x += (mouseX - x) * .09;
  y += (mouseY - y) * .09;
  const scroll = Math.max(scrollY, 0);
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#cde0ff';
  for (const star of stars) {
    const {depth, phase} = star;
    const sx = (star.x * width + time * (1 + depth * 4) + x * depth + width) % width;
    const sy = (star.y * height - scroll * (.12 + depth * .46) + y * depth + height * 4) % height;
    // Mask the solid planet and reduce the brightness behind the app list.
    const v = (sy + scroll) / horizon;
    if (v > .64 && v < 1) continue;
    const alpha = .56 + .43 * Math.sin(time * (1 + depth) + phase);
    context.globalAlpha = alpha * (v >= 1 ? .45 : .96);
    context.beginPath();
    context.arc(sx, sy, .38 + .92 * depth ** 3, 0, Math.PI * 2);
    context.fill();
  }
  if (!scroll) meteor(time);
}

function syncMotion() {
  cancelAnimationFrame(frame);
  const stopped = reduced.matches || paused;
  document.documentElement.classList.toggle('paused', stopped);
  control.hidden = reduced.matches;
  control.setAttribute('aria-label', paused ? '動きを再生する' : '動きを止める');
  if (stopped) {
    context.clearRect(0, 0, width, height);
  } else if (!document.hidden) {
    frame = requestAnimationFrame(render);
  }
  updateHero();
}

function updateHero() {
  const progress = paused || reduced.matches ? 0 : Math.min(1, Math.max(scrollY, 0) / horizon);
  hero.style.opacity = Math.max(0, 1 - progress * 2.45);
  hero.style.translate = '0 ' + progress * 90 + 'px';
}

if (context) {
  measure();
  syncMotion();
  control.addEventListener('click', () => {
    paused = !paused;
    syncMotion();
  });
  reduced.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  window.addEventListener('resize', () => {
    measure();
    updateHero();
  });
  window.addEventListener('scroll', updateHero, {passive:true});
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    mouseX = (event.clientX / width - .5) * 54;
    mouseY = (event.clientY / height - .5) * 40;
  });
}
