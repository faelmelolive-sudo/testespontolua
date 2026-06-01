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
  outerRx: 360,
  outerRy: 220,
  innerRx: 180,
  innerRy: 100,
  startLineY: canvas.height / 2 - 220,
  startLineWidth: 120,
};

const car = {
  x: canvas.width / 2,
  y: track.startLineY + 60,
  angle: -Math.PI / 2,
  speed: 0,
  width: 24,
  height: 44,
  maxSpeed: 10,
  acceleration: 0.18,
  brakePower: 0.24,
  friction: 0.96,
  turnRate: 0.04,
  previousY: null,
};

function resetGame() {
  state.laps = 0;
  state.finished = false;
  state.raceStart = null;
  state.lapStart = null;
  state.bestLapTime = null;
  car.x = canvas.width / 2;
  car.y = track.startLineY + 60;
  car.angle = -Math.PI / 2;
  car.speed = 0;
  car.previousY = car.y;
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

function isOnTrack(x, y) {
  const dxOuter = (x - track.centerX) / track.outerRx;
  const dyOuter = (y - track.centerY) / track.outerRy;
  const dxInner = (x - track.centerX) / track.innerRx;
  const dyInner = (y - track.centerY) / track.innerRy;
  const outsideOuter = dxOuter * dxOuter + dyOuter * dyOuter > 1;
  const insideInner = dxInner * dxInner + dyInner * dyInner < 1;
  return !outsideOuter && insideInner === false;
}

function drawTrack() {
  ctx.save();
  ctx.fillStyle = '#1b2a4a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#2d2d2d';
  ctx.beginPath();
  ctx.ellipse(track.centerX, track.centerY, track.outerRx, track.outerRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0b1220';
  ctx.beginPath();
  ctx.ellipse(track.centerX, track.centerY, track.innerRx, track.innerRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffffcc';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.ellipse(track.centerX, track.centerY, track.innerRx + 16, track.innerRy + 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#f2f5ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(track.centerX - track.startLineWidth / 2, track.startLineY);
  ctx.lineTo(track.centerX + track.startLineWidth / 2, track.startLineY);
  ctx.stroke();

  ctx.restore();
}

function drawGrass() {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, '#0b1220');
  gradient.addColorStop(1, '#15223c');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawCar() {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  ctx.fillStyle = '#ff2e3d';
  
  ctx.beginPath();
  ctx.moveTo(0, -car.height / 2);
  ctx.lineTo(car.width / 2, car.height / 3);
  ctx.lineTo(0, car.height / 4);
  ctx.lineTo(-car.width / 2, car.height / 3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#111827';
  ctx.fillRect(-car.width / 2 + 4, car.height / 4, car.width - 8, 6);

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

  if (steerLeft) car.angle -= car.turnRate * (car.speed / car.maxSpeed + 0.3);
  if (steerRight) car.angle += car.turnRate * (car.speed / car.maxSpeed + 0.3);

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

  const withinLine = car.y < track.startLineY + 12 && car.y > track.startLineY - 12;
  const withinX = Math.abs(car.x - track.centerX) < track.startLineWidth / 2;
  const passedLine = car.previousY < track.startLineY && car.y >= track.startLineY;

  if (withinX && passedLine && state.laps < state.maxLaps) {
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
  drawGrass();
  drawTrack();
  drawCar();

  if (state.finished) {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.82)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Corrida finalizada!', canvas.width / 2, canvas.height / 2 - 18);
    ctx.font = '20px Inter, sans-serif';
    ctx.fillText('Pressione R para reiniciar', canvas.width / 2, canvas.height / 2 + 24);
  }
}

function loop(timestamp) {
  const dt = 16.67;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'r' || event.key === 'R') {
    resetGame();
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

resetGame();
requestAnimationFrame(loop);
