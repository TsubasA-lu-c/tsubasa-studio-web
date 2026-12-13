const works = document.querySelector('.works');
const modes = document.querySelector('.modes');
const showcase = document.querySelector('.showcase');
const stage = showcase.querySelector('.stage');
const phones = stage.querySelector('.phones');
const controls = showcase.querySelector('.controls');
const featured = controls.querySelector('.featured');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const fine = matchMedia('(pointer:fine)');

// Use the gallery as the source for the device screens, names and destinations.
const order = ['niji-calendar', 'phototodo', 'sofubi', 'kusuri', 'doudemo', 'ashiato', 'kakuzatou', 'tabigaman'];
const slides = order.map(id => {
  const article = document.getElementById(id);
  const project = article.querySelector('.project');
  const title = article.querySelector('h3').textContent;
  let link = phones.querySelector('[data-app="' + id + '"]');
  if (!link) {
    link = document.createElement('a');
    link.className = 'slide';
    link.dataset.app = id;
    link.href = project.href;
    link.append(project.querySelector('.phone').cloneNode(true));
    link.querySelector('img').loading = 'eager';
    phones.append(link);
  }
  return {link, title};
});
let current = 0;

function show(index) {
  const size = slides.length;
  current = (index + size) % size;
  slides.forEach(({link, title}, i) => {
    const offset = (i - current + size) % size;
    const place = offset === 0 ? 'front' : offset === 1 ? 'next' : offset === size - 1 ? 'prev' : '';
    if (place) link.dataset.place = place;
    else delete link.dataset.place;
    link.tabIndex = place === 'front' ? 0 : -1;
    link.inert = !place;
    link.setAttribute('aria-label', title + 'の紹介');
  });
  featured.querySelector('span').textContent = slides[current].title;
  featured.href = slides[current].link.href;
}

function step(direction) {
  stage.classList.remove('arrive');
  const hasFocus = phones.contains(document.activeElement);
  show(current + direction);
  if (hasFocus) slides[current].link.focus({preventScroll:true});
  if (motion.matches) {
    featured.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:350});
  }
}

show(0);
stage.classList.add('arrive');
stage.addEventListener('animationend', event => {
  if (event.animationName === 'unfold' && event.target.dataset.place !== 'front') stage.classList.remove('arrive');
});
controls.hidden = false;
controls.querySelector('.prev').addEventListener('click', () => step(-1));
controls.querySelector('.next').addEventListener('click', () => step(1));
showcase.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  step(event.key === 'ArrowLeft' ? -1 : 1);
});

let drag = null;
let moved = false;
stage.addEventListener('dragstart', event => event.preventDefault());
stage.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY};
  moved = false;
});
stage.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  if (!moved && Math.abs(dx) > Math.max(8, Math.abs(event.clientY - drag.y))) {
    moved = true;
    stage.setPointerCapture(drag.id);
    stage.classList.add('dragging');
  }
  if (moved && motion.matches) {
    phones.style.setProperty('--swipe', Math.max(-68, Math.min(68, dx * .32)) + 'px');
  }
});
function release(event) {
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  drag = null;
  stage.classList.remove('dragging');
  phones.style.removeProperty('--swipe');
  if (moved && event.type === 'pointerup' && Math.abs(dx) > 38) step(dx < 0 ? 1 : -1);
}
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('pointerleave', release);
phones.addEventListener('click', event => {
  if (moved && event.detail) {
    event.preventDefault();
    return;
  }
  const place = event.target.closest('.slide')?.dataset.place;
  if (place === 'front' || !place || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  step(place === 'prev' ? -1 : 1);
});

showcase.addEventListener('pointermove', event => {
  if (!motion.matches || !fine.matches || drag) return;
  const box = showcase.getBoundingClientRect();
  phones.style.setProperty('--ry', ((event.clientX - box.left) / box.width - .5) * 10 + 'deg');
  phones.style.setProperty('--rx', (.5 - (event.clientY - box.top) / box.height) * 8 + 'deg');
});
showcase.addEventListener('pointerleave', () => {
  phones.style.removeProperty('--ry');
  phones.style.removeProperty('--rx');
});

modes.hidden = false;
for (const button of modes.children) {
  button.addEventListener('click', () => {
    works.classList.toggle('list', button.dataset.mode === 'list');
    for (const mode of modes.children) mode.setAttribute('aria-pressed', String(button === mode));
    if (motion.matches) works.animate([{opacity:.4,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:350});
  });
}
if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      if (motion.matches) entry.target.animate([
        {opacity:.15,transform:'translateY(36px)'}, {opacity:1,transform:'none'}
      ], {duration:800,easing:'cubic-bezier(.2,.78,.21,1)'});
    }
  });
  for (const article of works.children) reveal.observe(article);
}
