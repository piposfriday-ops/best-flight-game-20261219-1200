// Ringrunner Skymail: flight model, ring threading, mail drop, runway landing, 3 routes.
import { buildRoute, terrainHeightAt, windAt, ROUTES } from "./world.js";
import { renderGame } from "./render.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const keys = new Set();
let mouseSteer = { x: 0, y: 0, active: false };

function freshPlane() {
  return { x: 0, y: 430, z: 0, speed: 118, heading: 42, bank: 0, pitch: 0, throttle: 0.68, verticalSpeed: 0 };
}

const state = {
  mode: "title",
  routeIndex: 0,
  world: buildRoute(0),
  plane: freshPlane(),
  wind: { cross: 0, gusting: false },
  score: 0,
  ringsPassed: 0,
  totalRingsPassed: 0,
  landings: 0,
  mailDelivered: false,
  mailbag: null,
  message: "",
  messageUntil: 0,
  time: 0,
  lastStamp: performance.now(),
  routeStartedAt: 0,
  crashed: 0,
};

function announce(text, seconds = 2.4) {
  state.message = text;
  state.messageUntil = state.time + seconds;
  statusLine.textContent = text;
}

function startRoute(routeIndex, keepScore) {
  state.routeIndex = routeIndex;
  state.world = buildRoute(routeIndex);
  state.plane = freshPlane();
  state.ringsPassed = 0;
  state.mailDelivered = false;
  state.mailbag = null;
  state.routeStartedAt = state.time;
  if (!keepScore) {
    state.score = 0;
    state.totalRingsPassed = 0;
    state.landings = 0;
    state.crashed = 0;
  }
  state.mode = "play";
  announce(`${ROUTES[routeIndex].name} — thread ring 1!`, 3);
}

function finishRoute(landed) {
  const elapsed = Math.max(1, state.time - state.routeStartedAt);
  const timeBonus = Math.max(0, Math.round(900 - elapsed * 6));
  if (landed) {
    state.landings += 1;
    state.score += 650 + timeBonus;
    announce(`🛬 LANDED runway 09! +${650 + timeBonus}`, 3.4);
  }
  if (state.routeIndex < ROUTES.length - 1) {
    const nextRoute = state.routeIndex + 1;
    const savedScore = state.score;
    const savedRings = state.totalRingsPassed;
    const savedLandings = state.landings;
    setTimeout(() => {
      if (shotMode) return;
      startRoute(nextRoute, true);
      state.score = savedScore;
      state.totalRingsPassed = savedRings;
      state.landings = savedLandings;
    }, 1500);
    state.mode = "between";
  } else {
    state.mode = "done";
    announce(`🏆 All mail delivered! Score ${state.score}`, 6);
  }
}

function crash(reason) {
  state.crashed += 1;
  state.score = Math.max(0, state.score - 250);
  announce(`💥 ${reason} — back to the strip (-250)`, 3);
  const route = state.routeIndex;
  const saved = { score: state.score, rings: state.totalRingsPassed, landings: state.landings };
  startRoute(route, true);
  state.score = saved.score;
  state.totalRingsPassed = saved.rings;
  state.landings = saved.landings;
}

function dropMail() {
  if (state.mode !== "play" || state.mailDelivered || state.mailbag) return;
  state.mailbag = { x: state.plane.x, y: state.plane.y - 24, z: state.plane.z + 60, vy: -8 };
  announce("✉ Mailbag away!", 1.6);
}

function updateFlight(dt) {
  const plane = state.plane;
  state.wind = windAt(state.routeIndex, state.time, plane.y);
  let steerX = mouseSteer.active ? mouseSteer.x : 0;
  let steerY = mouseSteer.active ? mouseSteer.y : 0;
  if (keys.has("arrowleft") || keys.has("a")) steerX -= 1;
  if (keys.has("arrowright") || keys.has("d")) steerX += 1;
  if (keys.has("arrowup")) steerY -= 1;
  if (keys.has("arrowdown")) steerY += 1;
  if (keys.has("w")) plane.throttle = Math.min(1, plane.throttle + dt * 0.55);
  if (keys.has("s")) plane.throttle = Math.max(0.12, plane.throttle - dt * 0.55);

  const targetBank = Math.max(-1, Math.min(1, steerX)) * 0.85;
  plane.bank += (targetBank - plane.bank) * Math.min(1, dt * 5);
  plane.pitch += ((-steerY * 0.42) - plane.pitch) * Math.min(1, dt * 4);
  const targetSpeed = 56 + plane.throttle * 146 - plane.pitch * 36; // climb bleeds speed, dive gains it
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 1.4);
  plane.heading = (42 + plane.bank * 38 + state.wind.cross * 0.35 + 360) % 360;
  plane.verticalSpeed = plane.pitch * plane.speed * 0.34;
  plane.x += (plane.bank * plane.speed * 1.55 + state.wind.cross * 2.6) * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.z += plane.speed * 2.35 * dt;
  plane.x = Math.max(-1500, Math.min(1500, plane.x));
  plane.y = Math.max(24, Math.min(1450, plane.y));

  const ground = terrainHeightAt(state.world, plane.x, plane.z);
  const overRunway = Math.abs(plane.x - state.world.runway.x) < state.world.runway.width
    && plane.z > state.world.runway.z && plane.z < state.world.runway.z + state.world.runway.length;
  if (plane.y < ground + 26 && !overRunway) {
    crash(ground > 40 ? "Clipped the island peak" : "Ditched in the sea");
    return;
  }
  if (overRunway && plane.y < 95) {
    if (plane.speed < 132 && Math.abs(plane.bank) < 0.42) {
      finishRoute(true);
    } else {
      announce("⚠ Too fast / banked to land — go around!", 2.2);
      plane.y = 150;
      plane.pitch = 0.3;
    }
    return;
  }
  if (plane.z > state.world.finishZ) {
    announce("Missed the strip — route scored as flown", 2.6);
    finishRoute(false);
    return;
  }

  for (const ring of state.world.rings) {
    if (ring.passed || ring.missed) continue;
    if (plane.z >= ring.z) {
      const dx = plane.x - ring.x;
      const dy = plane.y - ring.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= ring.radius) {
        ring.passed = true;
        state.ringsPassed += 1;
        state.totalRingsPassed += 1;
        const centered = distance < ring.radius * 0.38;
        const points = centered ? 300 : 180;
        state.score += points;
        announce(centered ? `🎯 BULLSEYE ring ${ring.id}! +${points}` : `◎ Ring ${ring.id} threaded! +${points}`, 2.2);
      } else {
        ring.missed = true;
        announce(`✗ Missed ring ${ring.id} — wind ${state.wind.cross} kt`, 2.2);
      }
    }
    break;
  }

  if (state.mailbag) {
    const bag = state.mailbag;
    bag.vy -= 55 * dt;
    bag.y += bag.vy * dt;
    bag.z += plane.speed * 0.55 * dt;
    bag.x += state.wind.cross * 1.8 * dt;
    if (bag.y <= 6) {
      const zone = state.world.dropZone;
      const landedInZone = Math.hypot(bag.x - zone.x, (bag.z - zone.z) * 0.7) <= zone.radius;
      state.mailbag = null;
      if (landedInZone) {
        state.mailDelivered = true;
        state.score += 450;
        announce("✉✓ MAIL DELIVERED in the red circle! +450", 3);
      } else {
        announce("✉ Mailbag splashed outside the circle — press SPACE to retry", 2.8);
      }
    }
  }
}

function applyShotScene() {
  if (!shotMode) return;
  if (shotMode === "cover") {
    startRoute(0, false);
    state.mode = "title";
    state.plane = { ...freshPlane(), x: -40, y: 470, z: 260, speed: 132, bank: -0.18, pitch: 0.08 };
    state.world.rings[0].passed = false;
    state.message = "";
  } else if (shotMode === "rings") {
    startRoute(0, false);
    state.plane = { ...freshPlane(), x: state.world.rings[1].x - 30, y: state.world.rings[1].y + 18, z: state.world.rings[1].z - 620, speed: 148, bank: 0.34, pitch: 0.05, throttle: 0.82 };
    state.world.rings[0].passed = true;
    state.ringsPassed = 1;
    state.totalRingsPassed = 1;
    state.score = 300;
    announce("🎯 BULLSEYE ring 1! +300", 99);
  } else if (shotMode === "storm") {
    startRoute(2, false);
    state.plane = { ...freshPlane(), x: state.world.rings[2].x + 90, y: state.world.rings[2].y - 30, z: state.world.rings[2].z - 760, speed: 166, bank: -0.48, pitch: -0.06, throttle: 0.94, heading: 18 };
    state.world.rings[0].passed = true;
    state.world.rings[1].passed = true;
    state.ringsPassed = 2;
    state.totalRingsPassed = 8;
    state.score = 1740;
    state.mailbag = { x: state.plane.x + 30, y: state.plane.y - 150, z: state.plane.z + 330, vy: -30 };
    announce("🌩 GUST 24 kt — hold the ring line!", 99);
  } else if (shotMode === "landing") {
    startRoute(1, false);
    state.plane = { ...freshPlane(), x: state.world.runway.x - 24, y: 210, z: state.world.runway.z - 820, speed: 104, bank: 0.1, pitch: -0.14, throttle: 0.42 };
    for (const ring of state.world.rings) ring.passed = true;
    state.ringsPassed = 6;
    state.totalRingsPassed = 12;
    state.mailDelivered = true;
    state.score = 2860;
    announce("🛬 Final approach — runway 09 ahead", 99);
  }
  state.wind = windAt(state.routeIndex, 7.3, state.plane.y);
  if (shotMode === "storm") state.wind = { cross: -24, gusting: true };
}

function resize() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
}

function frame(stamp) {
  const dt = Math.min(0.05, (stamp - state.lastStamp) / 1000 || 0.016);
  state.lastStamp = stamp;
  if (!shotMode) {
    state.time += dt;
    if (state.mode === "play") updateFlight(dt);
    if (state.message && state.time > state.messageUntil) state.message = "";
  } else {
    state.time = 7.3;
  }
  resize();
  renderGame(ctx, canvas.width, canvas.height, state);
  requestAnimationFrame(frame);
}

addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (key === " " || key === "spacebar") {
    event.preventDefault();
    dropMail();
  }
  if (key === "enter" && (state.mode === "title" || state.mode === "done")) startRoute(0, false);
  if (key === "p") state.mode = state.mode === "paused" ? "play" : state.mode === "play" ? "paused" : state.mode;
  if (key === "r" && state.mode === "play") startRoute(state.routeIndex, true);
});
addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener("pointermove", (event) => {
  mouseSteer = {
    x: (event.clientX / innerWidth - 0.5) * 2,
    y: (event.clientY / innerHeight - 0.5) * 2,
    active: true,
  };
});
canvas.addEventListener("pointerdown", () => {
  if (state.mode === "title" || state.mode === "done") startRoute(0, false);
});
addEventListener("resize", resize);

applyShotScene();
resize();
requestAnimationFrame(frame);
