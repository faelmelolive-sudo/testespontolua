const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const state = {
  laps: 0,
  maxLaps: 3,
  bestLapTime: null,
  raceStart: null,
  lapStart: null,
  overtakes: 0,
  finished: false,
  collided: false,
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
  horizon: 120,
  bottomLeft: 250,
  bottomRight: 650,
  topLeft: 400,
  topRight: 500,
  width: 68,
  laneWidth: 80,
  length: 3000,
};

const car = {
  x: canvas.width / 2,
  y: canvas.height - 150,
  laneOffset: 0,
  speed: 0,
  width: 26,
  height: 46,
  maxSpeed: 14,
  acceleration: 0.25,
  brakePower: 0.4,
  friction: 0.95,
  turnRate: 4,
};

const enemyLanes = [-160, -80, 0, 80, 160];
const enemyColors = ['#f59e0b', '#14b8a6', '#2563eb', '#e11d48', '#a855f7'];
const enemies = [];
let lastSpawnTime = 0;
const spawnInterval = 20000;

const soundButton = document.getElementById('soundToggle');
let audioEnabled = true;

let roadPosition = 0;

function resetGame() {
  state.laps = 0;
  state.finished = false;
  state.raceStart = null;
  state.lapStart = null;
  state.bestLapTime = null;
  state.overtakes = 0;
  state.collided = false;
  car.laneOffset = 0;
  car.speed = 0;
  roadPosition = 0;
  enemies.length = 0;
  lastSpawnTime = performance.now();
  updateHud(0);
}

function updateHud(elapsed) {
  display.speed.textContent = Math.round(Math.max(0, car.speed) * 18);
  display.lap.textContent = `${state.laps} / ${state.maxLaps}`;
  display.timer.textContent = formatTime(elapsed);
  display.bestLap.textContent = state.bestLapTime ? formatTime(state.bestLapTime) : '--:--.--';
  const overtakeElement = document.getElementById('overtakes');
  if (overtakeElement) overtakeElement.textContent = state.overtakes;
}

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  const centiseconds = String(Math.floor((ms % 1000) / 10)).padStart(2, '0');
  return `${minutes}:${seconds}.${centiseconds}`;
}


function drawRoad() {
  const horizon = track.horizon;
  const roadShift = car.laneOffset * 0.2;

  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath();
  ctx.moveTo(track.bottomLeft + roadShift, canvas.height);
  ctx.lineTo(track.bottomRight + roadShift, canvas.height);
  ctx.lineTo(track.topRight + roadShift, horizon);
  ctx.lineTo(track.topLeft + roadShift, horizon);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.lineDashOffset = roadPosition * 0.8;
  ctx.beginPath();
  ctx.moveTo((track.bottomLeft + track.bottomRight) / 2 + roadShift, canvas.height);
  ctx.lineTo((track.topLeft + track.topRight) / 2 + roadShift, horizon);
  ctx.stroke();
  ctx.setLineDash([]);
}

function spawnEnemies() {
  const usedLanes = new Set();
  for (let i = 0; i < 3; i += 1) {
    let lane = enemyLanes[Math.floor(Math.random() * enemyLanes.length)];
    while (usedLanes.has(lane)) {
      lane = enemyLanes[Math.floor(Math.random() * enemyLanes.length)];
    }
    usedLanes.add(lane);

    enemies.push({
      laneOffset: lane,
      y: -120 - i * 80,
      speed: 1.2 + Math.random() * 1.2,
      width: 26,
      height: 46,
      color: enemyColors[Math.floor(Math.random() * enemyColors.length)],
      counted: false,
      collided: false,
    });
  }
}

function drawEnemy(enemy) {
  const x = car.x + enemy.laneOffset;
  const y = enemy.y;

  ctx.fillStyle = enemy.color;
  ctx.fillRect(x - 30, y, 60, 30);
  ctx.fillStyle = '#111';
  ctx.fillRect(x - 32, y + 8, 12, 16);
  ctx.fillRect(x + 20, y + 8, 12, 16);
}

function updateEnemies() {
  for (const enemy of enemies) {
    enemy.y += enemy.speed + car.speed * 0.6;

    const x = car.x + enemy.laneOffset;
    const playerX = car.x + car.laneOffset;
    const overlapX = Math.abs(x - playerX) < (enemy.width + car.width) / 2;
    const overlapY = enemy.y + enemy.height > car.y && enemy.y < car.y + car.height;

    if (overlapX && overlapY && !state.collided) {
      state.collided = true;
      car.speed = 0;
      break;
    }

    if (!enemy.counted && enemy.y > car.y + car.height * 0.5 && Math.abs(enemy.laneOffset - car.laneOffset) < 80) {
      enemy.counted = true;
      state.overtakes += 1;
      if (state.overtakes >= 30) {
        state.finished = true;
        car.speed = 0;
      }
    }
  }

  for (let i = enemies.length - 1; i >= 0; i -= 1) {
    if (enemies[i].y > canvas.height + 60) {
      enemies.splice(i, 1);
    }
  }
}

function drawTrack() {
  ctx.save();
  drawRoad();
  for (const enemy of enemies) {
    drawEnemy(enemy);
  }
  ctx.restore();
}

function drawCar() {
  const x = car.x + car.laneOffset;
  const y = car.y;

  // rodas
  ctx.fillStyle = '#111';
  ctx.fillRect(x - 40, y + 10, 15, 20);
  ctx.fillRect(x + 25, y + 10, 15, 20);

  // corpo
  ctx.fillStyle = '#ff2e3d';
  ctx.fillRect(x - 30, y, 60, 30);

  // cockpit
  ctx.fillStyle = '#87ceeb';
  ctx.fillRect(x - 15, y - 10, 30, 15);
}

function update(dt) {
  const accelerate = keys.ArrowUp || keys.w;
  const brake = keys.ArrowDown || keys.s;
  const steerLeft = keys.ArrowLeft || keys.a;
  const steerRight = keys.ArrowRight || keys.d;

  if (!state.collided && !state.finished) {
    if (accelerate) {
      car.speed += car.acceleration;
    } else if (brake) {
      car.speed -= car.brakePower;
    } else {
      car.speed *= car.friction;
    }

    if (steerLeft) {
      car.laneOffset -= car.turnRate;
    }
    if (steerRight) {
      car.laneOffset += car.turnRate;
    }
  } else {
    car.speed *= car.friction;
  }

  car.speed = Math.max(0, Math.min(car.speed, car.maxSpeed));
  car.laneOffset = Math.max(-160, Math.min(160, car.laneOffset));

  roadPosition += car.speed;

  if (!state.raceStart) {
    state.raceStart = performance.now();
    state.lapStart = state.raceStart;
  }

  const currentTime = performance.now();
  updateHud(currentTime - state.raceStart);

  if (!state.finished) {
    if (currentTime - lastSpawnTime >= spawnInterval) {
      spawnEnemies();
      lastSpawnTime = currentTime;
    }
    updateEnemies();
  }

  const completedLap = Math.min(state.maxLaps, Math.floor(roadPosition / 1000));
  if (completedLap > state.laps) {
    state.laps = completedLap;
    const lapTime = currentTime - state.lapStart;
    state.lapStart = currentTime;
    if (!state.bestLapTime || lapTime < state.bestLapTime) {
      state.bestLapTime = lapTime;
    }
  }
}

function draw() {
  drawTrack();
  drawCar();

  if (state.finished || state.collided) {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.84)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px Inter, sans-serif';
    ctx.textAlign = 'center';
    if (state.finished) {
      ctx.fillText('30 ultrapassagens alcançadas!', canvas.width / 2, canvas.height / 2 - 18);
    } else {
      ctx.fillText('Colisão! Seu carro parou.', canvas.width / 2, canvas.height / 2 - 18);
    }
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
