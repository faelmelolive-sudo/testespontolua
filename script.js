const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const state = {
  laps: 0,
  maxLaps: 3,
  bestLapTime: null,
  raceStart: null,
  lapStart: null,
  finished: false,
};

const display = {
  speed: document.getElementById('speed'),
  lap: document.getElementById('lap'),
  timer: document.getElementById('timer'),
  bestLap: document.getElementById('bestLap'),
};

const keys = {
  ArrowUp: false,
  ArrowDown: false,
  ArrowLeft: false,
  ArrowRight: false,
  w: false,
  s: false,
  a: false,
  d: false,
};

const track = {
  centerX: canvas.width / 2,
  centerY: canvas.height / 2,
  width: 68,
  horizon: 120,
  points: [
    { x: 250, y: canvas.height },
    { x: 650, y: canvas.height },
    { x: 500, y: 120 },
    { x: 400, y: 120 },
  ],
  startLine: {
    a: { x: 340, y: 80 },
    b: { x: 460, y: 80 },
  },
};

const car = {
  x: (track.startLine.a.x + track.startLine.b.x) / 2,
  y: track.startLine.a.y + 60,
  angle: -Math.PI / 2,
  speed: 0,
  width: 26,
  height: 46,
  maxSpeed: 10,
  acceleration: 0.2,
  brakePower: 0.28,
  friction: 0.95,
  turnRate: 0.04,
  previousY: null,
  previousOnLine: false,
};

const soundButton = document.getElementById('soundToggle');
let audioEnabled = true;

function resetGame() {
  state.laps = 0;
  state.finished = false;
  state.raceStart = null;
  state.lapStart = null;
  state.bestLapTime = null;
  car.x = (track.startLine.a.x + track.startLine.b.x) / 2;
  car.y = track.startLine.a.y + 60;
  car.angle = -Math.PI / 2;
  car.speed = 0;
  car.previousY = car.y;
  car.previousOnLine = false;
  updateHud(0);
}

function updateHud(elapsed) {
  display.speed.textContent = Math.round(Math.max(0, car.speed) * 18);
  display.lap.textContent = `${state.laps} / ${state.maxLaps}`;
  display.timer.textContent = formatTime(elapsed);
  display.bestLap.textContent = state.bestLapTime ? formatTime(state.bestLapTime) : '--:--.--';
}

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  const centiseconds = String(Math.floor((ms % 1000) / 10)).padStart(2, '0');
  return `${minutes}:${seconds}.${centiseconds}`;
}

function pointToSegmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return Math.hypot(px - projX, py - projY);
}

function isOnTrack(x, y) {
  let minDistance = Infinity;
  for (let i = 0; i < track.points.length; i++) {
    const start = track.points[i];
    const end = track.points[(i + 1) % track.points.length];
    const dist = pointToSegmentDistance(x, y, start.x, start.y, end.x, end.y);
    if (dist < minDistance) minDistance = dist;
  }
  return minDistance <= track.width / 2 + 4;
}

function drawRoad() {
  const horizon = track.horizon;

  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath();
  ctx.moveTo(250, canvas.height);
  ctx.lineTo(650, canvas.height);
  ctx.lineTo(500, horizon);
  ctx.lineTo(400, horizon);
  ctx.closePath();
  ctx.fill();
}

function drawTrack() {
  ctx.save();
  drawRoad();
  ctx.restore();
}

function drawCar() {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle + Math.PI / 2);

  // rodas
  ctx.fillStyle = '#111';
  ctx.fillRect(-40, 10, 15, 20);
  ctx.fillRect(25, 10, 15, 20);

  // corpo
  ctx.fillStyle = '#ff2e3d';
  ctx.fillRect(-30, 0, 60, 30);

  // cockpit
  ctx.fillStyle = '#87ceeb';
  ctx.fillRect(-15, -10, 30, 15);

  ctx.restore();
}

function update(dt) {
  if (state.finished) return;

  car.previousY = car.y;

  const accelerate = keys.ArrowUp || keys.w;
  const brake = keys.ArrowDown || keys.s;
  const steerLeft = keys.ArrowLeft || keys.a;
  const steerRight = keys.ArrowRight || keys.d;

  if (accelerate) {
    car.speed += car.acceleration;
  } else if (brake) {
    car.speed -= car.brakePower;
  } else {
    car.speed *= car.friction;
  }

  car.speed = Math.max(Math.min(car.speed, car.maxSpeed), -2);

  if (steerLeft) {
    car.angle -= car.turnRate * (car.speed / car.maxSpeed + 0.3);
  }
  if (steerRight) {
    car.angle += car.turnRate * (car.speed / car.maxSpeed + 0.3);
  }

  car.x += Math.cos(car.angle) * car.speed;
  car.y += Math.sin(car.angle) * car.speed;

  if (!state.raceStart) {
    state.raceStart = performance.now();
    state.lapStart = state.raceStart;
  }

  const currentTime = performance.now();
  updateHud(currentTime - state.raceStart);

  if (!isOnTrack(car.x, car.y)) {
    car.speed *= 0.92;
  }

  const onStartLine = pointToSegmentDistance(
    car.x,
    car.y,
    track.startLine.a.x,
    track.startLine.a.y,
    track.startLine.b.x,
    track.startLine.b.y
  ) < 10;
  const passedLine = !car.previousOnLine && onStartLine;
  car.previousOnLine = onStartLine;

  if (passedLine && state.laps < state.maxLaps) {
    state.laps += 1;
    const lapTime = currentTime - state.lapStart;
    state.lapStart = currentTime;
    if (!state.bestLapTime || lapTime < state.bestLapTime) {
      state.bestLapTime = lapTime;
    }
    if (state.laps >= state.maxLaps) {
      state.finished = true;
    }
  }
}

function draw() {
  drawTrack();
  drawCar();

  if (state.finished) {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.84)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Corrida finalizada!', canvas.width / 2, canvas.height / 2 - 18);
    ctx.font = '20px Inter, sans-serif';
    ctx.fillText('Pressione R para reiniciar', canvas.width / 2, canvas.height / 2 + 24);
  }
}

function loop() {
  update(16.67);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'r' || event.key === 'R') {
    resetGame();
    return;
  }

  if (event.key === 'm' || event.key === 'M') {
    audioEnabled = !audioEnabled;
    soundButton.textContent = audioEnabled ? 'Som Ligado (M)' : 'Som Desligado (M)';
    return;
  }

  if (keys.hasOwnProperty(event.key)) {
    keys[event.key] = true;
  }
});

window.addEventListener('keyup', (event) => {
  if (keys.hasOwnProperty(event.key)) {
    keys[event.key] = false;
  }
});

if (soundButton) {
  soundButton.addEventListener('click', () => {
    audioEnabled = !audioEnabled;
    soundButton.textContent = audioEnabled ? 'Som Ligado (M)' : 'Som Desligado (M)';
  });
}

resetGame();
requestAnimationFrame(loop);
