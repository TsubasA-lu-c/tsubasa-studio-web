const collection = document.getElementById('collection');
const views = document.querySelector('.views');
views.hidden = false;
views.querySelectorAll('button').forEach(button => {
  button.addEventListener('click', () => {
    collection.classList.toggle('screens', button.dataset.view === 'screen');
    for (const option of views.children) {
      option.setAttribute('aria-pressed', String(option === button));
    }
  });
});

// Sky Cat uses the same 160 × 124 coordinates as the pixel artwork.
const computer = document.querySelector('.computer');
const game = document.getElementById('game');
const field = game.querySelector('.field');
const player = field.querySelector('.player');
const star = field.querySelector('.star');
const hearts = field.querySelector('.lives');
const score = field.querySelector('.score');
const promptText = field.querySelector('.prompt');
const statusText = game.querySelector('[role="status"]');
const sound = game.querySelector('.sound');
const instructions = statusText.textContent;
const galleryLink = game.querySelector('.cta');
const rewards = game.querySelector('.rewards');
const sprites = collection.querySelectorAll('.sprite');
const goal = sprites.length;
for (const sprite of sprites) rewards.append(sprite.cloneNode());
const playerX = 40;
let points, lives, height, velocity, starX, starY;
let playing = false;
let frame, lastTime, audio;

function tone(frequency, duration = 0.09) {
  if (sound.getAttribute('aria-pressed') !== 'true') return;
  const note = audio.createOscillator();
  const volume = audio.createGain();
  const time = audio.currentTime;
  note.type = 'square';
  note.frequency.value = frequency;
  volume.gain.setValueAtTime(0.03, time);
  volume.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  note.connect(volume).connect(audio.destination);
  note.start();
  note.stop(time + duration);
}

sound.hidden = !window.AudioContext;
sound.addEventListener('click', () => {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  const enabled = sound.getAttribute('aria-pressed') !== 'true';
  sound.setAttribute('aria-pressed', String(enabled));
  sound.textContent = enabled ? 'Sound on' : 'Sound off';
  tone(880);
  field.focus({preventScroll:true});
});

function draw() {
  player.style.top = height / 124 * 100 + '%';
  player.style.rotate = Math.max(-15, Math.min(12, velocity / 10)) + 'deg';
  star.style.left = starX / 160 * 100 + '%';
  star.style.top = starY / 124 * 100 + '%';
}

function updateScore() {
  score.textContent = points + ' / ' + goal;
  hearts.style.clipPath = 'inset(0 ' + (3 - lives) / 3 * 100 + '% 0 0)';
  Array.from(rewards.children).forEach((sprite, i) => {
    sprite.classList.toggle('found', i < points);
  });
}

function reset() {
  points = 0;
  lives = 3;
  height = 62;
  velocity = 0;
  starX = 127;
  starY = 52;
  star.hidden = false;
  galleryLink.hidden = true;
  statusText.textContent = instructions;
  updateScore();
  draw();
}

function tick(now) {
  const dt = Math.min(0.04, (now - lastTime) / 1000);
  lastTime = now;
  velocity += 270 * dt;
  height += velocity * dt;
  if (height < 13 || height > 101) {
    height = Math.max(13, Math.min(101, height));
    velocity = 0;
  }
  starX -= (62 + points * 4) * dt;
  const caught = Math.abs(starX - playerX) < 16 && Math.abs(starY - height) < 17;
  if (caught || starX < -8) {
    if (caught) {
      points++;
      tone(660 + 80 * points, 0.2);
    } else {
      lives--;
      tone(145, 0.22);
    }
    updateScore();
    starX = 168;
    starY = 24 + Math.random() * 68;
    if (points === goal || !lives) {
      playing = false;
      promptText.textContent = 'もう一度遊ぶ';
      promptText.hidden = false;
      star.hidden = true;
      galleryLink.hidden = false;
      statusText.textContent = points === goal
        ? 'クリア！ すべてのアプリがそろったよ。'
        : '星を' + points + '個集めたよ。星を3個逃すとゲーム終了。';
      return;
    }
  }
  draw();
  frame = requestAnimationFrame(tick);
}

function fly() {
  if (!playing) {
    reset();
    playing = true;
    promptText.hidden = true;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }
  velocity = -116;
  tone(390);
}

field.addEventListener('click', fly);
field.addEventListener('keydown', event => {
  if (event.code !== 'Space' && event.key !== 'Enter') return;
  event.preventDefault();
  if (!event.repeat) fly();
});
game.querySelector('.close').addEventListener('click', () => game.close());
galleryLink.addEventListener('click', () => game.close());
game.addEventListener('click', event => {
  if (event.target !== game) return;
  const box = game.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) game.close();
});
game.addEventListener('close', () => {
  playing = false;
  cancelAnimationFrame(frame);
});
computer.disabled = typeof game.showModal !== 'function';
computer.addEventListener('click', () => {
  reset();
  promptText.textContent = 'タップしてスタート';
  promptText.hidden = false;
  game.showModal();
});
