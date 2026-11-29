const canvas = document.querySelector('#field');
const ctx = canvas.getContext('2d');
const run = document.querySelector('#run');
const size = document.querySelector('#size');
const status = document.querySelector('#status');
const counters = [document.querySelector('#ember'), document.querySelector('#tide')];
const colors = ['#ff9671', '#7edac5'];
const units = [];
const sparks = [];
const limit = 650;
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
    units.push({
      x: Math.max(4, Math.min(width - 4, x + Math.cos(angle) * distance)),
      y: Math.max(4, Math.min(height - 4, y + Math.sin(angle) * distance)),
      team: activeTool,
      health: 1,
      speed: 36 + Math.random() * 26,
      heading: activeTool === 0 ? 0 : Math.PI
    });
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
    if (nearest <= 105) {
      target.health -= dt * unit.speed / 42;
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
  ctx.fillStyle = '#343e31';
  for (let y = 14; y < height; y += 24) {
    for (let x = 14; x < width; x += 24) ctx.fillRect(x, y, 1.5, 1.5);
  }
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
    ctx.arc(spark.x, spark.y, 4 + (.35 - spark.life) * 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const unit of units) {
    ctx.save();
    ctx.translate(unit.x, unit.y);
    ctx.rotate(unit.heading);
    ctx.fillStyle = colors[unit.team];
    ctx.beginPath();
    if (unit.team === 0) {
      ctx.moveTo(5, 0);
      ctx.lineTo(-3, 3.5);
      ctx.lineTo(-3, -3.5);
    } else {
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    }
    ctx.fill();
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
