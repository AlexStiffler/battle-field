const canvas = document.querySelector('#field');
const ctx = canvas.getContext('2d');
const run = document.querySelector('#run');
const size = document.querySelector('#size');
const status = document.querySelector('#status');
const counters = [document.querySelector('#ember'), document.querySelector('#tide')];
const colors = ['#ff9671', '#7edac5'];
const units = [];
const sparks = [];
const limit = 420;
const roleSelect = document.querySelector('#role');
const scenarioSelect = document.querySelector('#scenario');
const roles = {
  scout: { health: .85, speed: 74, reach: 12, power: 1.05 },
  guard: { health: 2.2, speed: 36, reach: 15, power: 1.35 },
  ranger: { health: .65, speed: 46, reach: 85, power: .65 }
};
let terrain = 'open';

function addUnit(x, y, team, role) {
  if (units.length >= limit) return;
  const stats = roles[role];
  units.push({
    x: Math.max(8, Math.min(width - 8, x)),
    y: Math.max(8, Math.min(height - 8, y)),
    team, role, health: stats.health, speed: stats.speed * (.9 + Math.random() * .2),
    heading: team === 0 ? 0 : Math.PI
  });
}

function loadScenario() {
  if (!width) resize();
  running = false;
  units.length = 0;
  sparks.length = 0;
  terrain = scenarioSelect.value;
  for (let i = 0; i < 30 && terrain !== 'open'; i++) {
    const row = i % 10;
    const column = Math.floor(i / 10);
    const y = .22 + row * .062;
    const angle = i * Math.PI * 2 / 30;
    if (terrain === 'ring') {
      addUnit(width * (.5 + Math.cos(angle) * .12), height * (.5 + Math.sin(angle) * .15), 0, i % 3 ? 'guard' : 'ranger');
      addUnit(width * (.5 + Math.cos(angle) * .36), height * (.5 + Math.sin(angle) * .39), 1, i % 3 ? 'scout' : 'ranger');
    } else if (terrain === 'cross') {
      addUnit(width * (.21 + column * .035), height * y, 0, column ? 'guard' : 'scout');
      addUnit(width * (.59 + row * .026), height * ((column % 2 ? .72 : .25) + column * .045), 1, column ? 'ranger' : 'scout');
    } else {
      addUnit(width * (.34 - column * .035), height * y, 0, column ? 'scout' : 'guard');
      addUnit(width * (.66 + column * .035), height * y, 1, column ? 'ranger' : 'guard');
    }
  }
  message = 'Ready';
  updateControls();
}
document.querySelector('#load').addEventListener('click', loadScenario);
let width = 0;
let height = 0;
let ratio = 1;
let tool = 0;
let pointer = null;
let hover = null;
let running = false;
let message = 'Ready';

function resize() {
  const rect = canvas.getBoundingClientRect();
  const oldWidth = width || rect.width;
  const oldHeight = height || canvas.clientHeight;
  width = rect.width;
  height = canvas.clientHeight;
  ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  for (const unit of units) {
    unit.x *= width / oldWidth;
    unit.y *= height / oldHeight;
  }
}
new ResizeObserver(resize).observe(canvas);

function updateControls() {
  const ember = units.filter(unit => unit.team === 0).length;
  counters[0].textContent = ember;
  counters[1].textContent = units.length - ember;
  run.textContent = running ? 'Pause' : 'Start battle';
  if (status.textContent !== message) status.textContent = message;
}

function stamp(x, y, activeTool) {
  const radius = Number(size.value);
  if (activeTool === 'erase') {
    for (let i = units.length - 1; i >= 0; i--) {
      const unit = units[i];
      if (Math.hypot(unit.x - x, unit.y - y) <= radius) units.splice(i, 1);
    }
    return;
  }
  for (let i = 0; i < Math.ceil(radius / 9) && units.length < limit; i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.sqrt(Math.random()) * radius * .78;
    addUnit(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, activeTool, roleSelect.value);
  }
}

function point(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top - canvas.clientTop };
}

canvas.addEventListener('pointerdown', event => {
  if (pointer || (event.button !== 0 && event.button !== 2)) return;
  const position = point(event);
  pointer = { ...position, id: event.pointerId, tool: event.button === 2 ? 'erase' : tool };
  hover = position;
  canvas.setPointerCapture(event.pointerId);
  stamp(position.x, position.y, pointer.tool);
  if (!running) message = 'Ready';
  updateControls();
});
canvas.addEventListener('pointermove', event => {
  const position = point(event);
  if (event.pointerType !== 'touch') hover = position;
  if (pointer?.id !== event.pointerId) return;
  const dx = position.x - pointer.x;
  const dy = position.y - pointer.y;
  const distance = Math.hypot(dx, dy);
  const spacing = Math.max(5, Number(size.value) * .38);
  if (distance < spacing) return;
  const steps = Math.min(100, Math.floor(distance / spacing));
  for (let i = 1; i <= steps; i++) stamp(pointer.x + dx * i / steps, pointer.y + dy * i / steps, pointer.tool);
  Object.assign(pointer, position);
  updateControls();
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(eventName, event => {
    if (pointer?.id === event.pointerId) pointer = null;
    if (event.pointerType === 'touch') hover = null;
  });
}
canvas.addEventListener('pointerleave', () => { hover = null; });
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('wheel', event => {
  if (event.ctrlKey || !event.deltaY) return;
  event.preventDefault();
  size.valueAsNumber += event.deltaY < 0 ? 3 : -3;
}, { passive: false });

document.querySelectorAll('[data-tool]').forEach(button => {
  button.addEventListener('click', () => {
    tool = button.dataset.tool === 'erase' ? 'erase' : Number(button.dataset.tool);
    document.querySelectorAll('[data-tool]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  });
});

function toggleBattle() {
  if (running) {
    running = false;
    message = 'Paused';
  } else if (!units.some(unit => unit.team === 0) || !units.some(unit => unit.team === 1)) {
    message = 'Paint both teams';
  } else {
    running = true;
    message = 'Battle in progress';
  }
  updateControls();
}
run.addEventListener('click', toggleBattle);
document.querySelector('#clear').addEventListener('click', () => {
  running = false;
  units.length = 0;
  sparks.length = 0;
  message = 'Ready';
  updateControls();
});
document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.repeat || event.target.closest('button, input')) return;
  event.preventDefault();
  toggleBattle();
});

function advance(dt) {
  const teams = [[], []];
  for (const unit of units) teams[unit.team].push(unit);
  if (!teams[0].length || !teams[1].length) {
    running = false;
    message = teams[0].length ? 'Ember wins' : teams[1].length ? 'Tide wins' : 'Draw';
    updateControls();
    return;
  }
  for (const unit of units) {
    let target;
    let nearest = Infinity;
    for (const opponent of teams[1 - unit.team]) {
      const dx = opponent.x - unit.x;
      const dy = opponent.y - unit.y;
      const distance = dx * dx + dy * dy;
      if (distance < nearest) {
        nearest = distance;
        target = opponent;
      }
    }
    unit.heading = Math.atan2(target.y - unit.y, target.x - unit.x);
    const stats = roles[unit.role];
    if (nearest <= stats.reach ** 2) {
      target.health -= dt * stats.power;
      if (unit.role === 'ranger' && Math.random() < dt * 3) {
        sparks.push({ x: unit.x, y: unit.y, endX: target.x, endY: target.y, team: unit.team, life: .15 });
      }
      continue;
    }
    let dx = Math.cos(unit.heading);
    let dy = Math.sin(unit.heading);
    for (const neighbor of teams[unit.team]) {
      if (neighbor === unit) continue;
      const x = unit.x - neighbor.x;
      const y = unit.y - neighbor.y;
      const distance = x * x + y * y;
      if (distance > .01 && distance < 64) {
        dx += x / 18;
        dy += y / 18;
      }
    }
    const scale = unit.speed * dt / Math.max(1, Math.hypot(dx, dy));
    unit.x = Math.max(4, Math.min(width - 4, unit.x + dx * scale));
    unit.y = Math.max(4, Math.min(height - 4, unit.y + dy * scale));
  }
  let changed = false;
  for (let i = units.length - 1; i >= 0; i--) {
    if (units[i].health > 0) continue;
    sparks.push({ ...units[i], life: .35 });
    units.splice(i, 1);
    changed = true;
  }
  if (changed) updateControls();
}

function draw(dt) {
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const palettes = {
    open: ['#253f34', '#0c1718', '#7fa998'],
    pass: ['#684034', '#231820', '#dca47b'],
    ring: ['#304f5d', '#101b2a', '#80acc1'],
    cross: ['#4f4376', '#18172a', '#aea0cf']
  };
  if (!width || !height) return;
  const [center, edge, lines] = palettes[terrain];
  const gradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * .65);
  gradient.addColorStop(0, center);
  gradient.addColorStop(1, edge);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = lines;
  ctx.fillStyle = lines;
  ctx.globalAlpha = .19;
  for (let band = 0; band < 12; band++) {
    ctx.beginPath();
    for (let x = 0; x <= width + 12; x += 12) {
      const phase = x / width * 7;
      const y = height * ((band + 1) / 13 + .04 * Math.sin(phase + band * .49) + .025 * Math.cos(phase * 1.85 - band));
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let y = 14; y < height; y += 24) {
    for (let x = 14; x < width; x += 24) ctx.fillRect(x, y, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    spark.life -= dt;
    if (spark.life <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = spark.life / .35;
    ctx.strokeStyle = colors[spark.team];
    ctx.beginPath();
    if (spark.endX !== undefined) {
      ctx.moveTo(spark.x, spark.y);
      ctx.lineTo(spark.endX, spark.endY);
    } else {
      ctx.arc(spark.x, spark.y, 4 + (.35 - spark.life) * 22, 0, Math.PI * 2);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const unit of units) {
    ctx.save();
    ctx.translate(unit.x, unit.y);
    const moving = running ? Math.sin(previous * .017 + unit.x * .12) : 0;
    ctx.translate(0, moving);
    ctx.scale(Math.cos(unit.heading) < 0 ? -1 : 1, 1);
    ctx.fillStyle = '#0b1214';
    ctx.beginPath();
    ctx.ellipse(0, 5, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors[unit.team];
    ctx.strokeStyle = '#0b1417';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    if (unit.role === 'guard') {
      ctx.roundRect(-7, -7, 14, 12, 3);
    } else if (unit.role === 'ranger') {
      ctx.moveTo(-7, 4);
      ctx.lineTo(-4, -4);
      ctx.lineTo(0, -9);
      ctx.lineTo(6, -3);
      ctx.lineTo(7, 4);
      ctx.closePath();
    } else {
      ctx.ellipse(0, -1, 6, 6, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#132124';
    ctx.fillRect(0, -3, 5, unit.role === 'guard' ? 2 : 3);
    ctx.fillStyle = '#fff0c4';
    ctx.fillRect(3, -3, 1.25, 1.25);
    ctx.restore();
  }
  if (hover) {
    ctx.strokeStyle = colors[pointer?.tool ?? tool] || '#e5d991';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(hover.x, hover.y, Number(size.value), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, .04);
  previous = now;
  if (running) advance(dt);
  draw(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
