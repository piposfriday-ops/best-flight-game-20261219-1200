// Chase-view renderer: sky, sea, islands, rings, runway, aircraft, lit instruments, HUD.
import { compassLabel } from "./world.js";

function project(camera, point, width, height) {
  const dz = point.z - camera.z;
  if (dz < 30) return null;
  const scale = 760 / dz;
  return {
    x: width / 2 + (point.x - camera.x) * scale - camera.bank * 90,
    y: height * 0.58 - (point.y - camera.y) * scale + camera.pitch * 120,
    scale,
    dz,
  };
}

function drawSky(ctx, width, height, palette, storm) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, palette[0]);
  gradient.addColorStop(0.55, palette[1]);
  gradient.addColorStop(1, palette[2]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  const sunX = width * 0.78;
  const sunY = height * 0.18;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, storm ? "rgba(255,240,200,0.55)" : "rgba(255,246,190,0.95)");
  glow.addColorStop(1, "rgba(255,246,190,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = "#fff3b0";
  ctx.beginPath();
  ctx.arc(sunX, sunY, storm ? 26 : 38, 0, Math.PI * 2);
  ctx.fill();
}

function drawCloud(ctx, x, y, scale, storm) {
  ctx.fillStyle = storm ? "rgba(210,225,235,0.82)" : "rgba(255,255,255,0.92)";
  for (const [dx, dy, r] of [[0, 0, 46], [-44, 10, 34], [46, 12, 36], [-16, -20, 34], [22, -16, 30]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * scale, y + dy * scale, r * scale, r * 0.58 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = storm ? "rgba(120,145,165,0.55)" : "rgba(190,220,245,0.65)";
  ctx.beginPath();
  ctx.ellipse(x, y + 24 * scale, 62 * scale, 16 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawIsland(ctx, camera, island, palette, width, height) {
  const base = project(camera, { x: island.x, y: 0, z: island.z }, width, height);
  if (!base || base.dz > 7600) return;
  const w = island.width * base.scale;
  const peakY = base.y - island.peak * base.scale;
  if (base.x + w < -80 || base.x - w > width + 80) return;
  ctx.fillStyle = palette.sand;
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, w, Math.max(7, w * 0.16), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.grass;
  ctx.beginPath();
  ctx.moveTo(base.x - w * 0.88, base.y);
  ctx.quadraticCurveTo(base.x - w * 0.34, peakY + (base.y - peakY) * 0.25, base.x, peakY);
  ctx.quadraticCurveTo(base.x + w * 0.38, peakY + (base.y - peakY) * 0.3, base.x + w * 0.88, base.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = palette.rock;
  ctx.beginPath();
  ctx.moveTo(base.x - w * 0.22, base.y - (base.y - peakY) * 0.42);
  ctx.lineTo(base.x, peakY);
  ctx.lineTo(base.x + w * 0.24, base.y - (base.y - peakY) * 0.4);
  ctx.quadraticCurveTo(base.x, base.y - (base.y - peakY) * 0.28, base.x - w * 0.22, base.y - (base.y - peakY) * 0.42);
  ctx.fill();
  if (island.peak > 330) {
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.09, peakY + (base.y - peakY) * 0.18);
    ctx.lineTo(base.x, peakY);
    ctx.lineTo(base.x + w * 0.1, peakY + (base.y - peakY) * 0.18);
    ctx.quadraticCurveTo(base.x, peakY + (base.y - peakY) * 0.1, base.x - w * 0.09, peakY + (base.y - peakY) * 0.18);
    ctx.fill();
  }
  for (let i = 0; i < island.palms; i++) {
    const px = base.x + Math.sin(i * 2.7 + island.z) * w * 0.62;
    const py = base.y - Math.abs(Math.cos(i * 1.9)) * (base.y - peakY) * 0.22;
    const trunk = Math.max(5, 34 * base.scale);
    ctx.strokeStyle = "#7a5230";
    ctx.lineWidth = Math.max(1, 4 * base.scale);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + trunk * 0.22, py - trunk * 0.6, px + trunk * 0.42, py - trunk);
    ctx.stroke();
    ctx.strokeStyle = "#1e8a4c";
    for (let frond = 0; frond < 5; frond++) {
      const angle = -2.7 + frond * 0.62;
      ctx.beginPath();
      ctx.moveTo(px + trunk * 0.42, py - trunk);
      ctx.quadraticCurveTo(
        px + trunk * 0.42 + Math.cos(angle) * trunk * 0.7,
        py - trunk + Math.sin(angle) * trunk * 0.55,
        px + trunk * 0.42 + Math.cos(angle) * trunk * 1.05,
        py - trunk + Math.sin(angle) * trunk * 0.55 + trunk * 0.32,
      );
      ctx.stroke();
    }
  }
  if (island.village && base.dz < 4200) {
    for (let i = 0; i < 5; i++) {
      const hx = base.x + (i - 2) * w * 0.17;
      const hy = base.y - 4 - Math.abs(i - 2) * 3 * base.scale;
      const hw = Math.max(4, 44 * base.scale);
      ctx.fillStyle = ["#fff4e0", "#ffd9a0", "#ffb3a0", "#cdeffd", "#fff4e0"][i];
      ctx.fillRect(hx - hw / 2, hy - hw * 0.62, hw, hw * 0.62);
      ctx.fillStyle = "#c2452d";
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.62, hy - hw * 0.62);
      ctx.lineTo(hx, hy - hw * 1.08);
      ctx.lineTo(hx + hw * 0.62, hy - hw * 0.62);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawSea(ctx, camera, palette, width, height, time) {
  const horizon = height * 0.58 + camera.pitch * 120 + Math.max(0, camera.y - 420) * 0.045;
  const gradient = ctx.createLinearGradient(0, horizon, 0, height);
  gradient.addColorStop(0, "#39b6c9");
  gradient.addColorStop(0.35, palette.sea);
  gradient.addColorStop(1, "#07304d");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, horizon, width, height - horizon);
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = horizon + 14 + i * i * 0.72;
    if (y > height) break;
    const drift = Math.sin(time * 0.8 + i * 1.7) * 26;
    ctx.beginPath();
    for (let x = -40; x < width + 40; x += 92) {
      ctx.moveTo(x + drift + (i % 3) * 24, y);
      ctx.lineTo(x + drift + 42 + (i % 3) * 24, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,238,170,0.35)";
  ctx.beginPath();
  ctx.moveTo(width * 0.72, horizon);
  ctx.lineTo(width * 0.84, horizon);
  ctx.lineTo(width * 0.94, height);
  ctx.lineTo(width * 0.6, height);
  ctx.closePath();
  ctx.fill();
}

function drawRing(ctx, camera, ring, isNext, width, height, time) {
  const center = project(camera, ring, width, height);
  if (!center || center.dz > 6800) return;
  const radius = Math.max(9, ring.radius * center.scale);
  const pulse = isNext ? 1 + Math.sin(time * 5) * 0.045 : 1;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.scale(pulse, pulse);
  ctx.lineWidth = Math.max(4, radius * 0.14);
  ctx.strokeStyle = ring.passed ? "#39e07a" : ring.missed ? "rgba(255,90,90,0.75)" : isNext ? "#ffd23f" : "rgba(255,150,60,0.9)";
  ctx.shadowColor = isNext ? "#ffd23f" : "transparent";
  ctx.shadowBlur = isNext ? 26 : 0;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + time * (isNext ? 0.7 : 0.12);
    ctx.fillStyle = i % 2 ? "#ffffff" : "#ff5964";
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, Math.max(2.5, radius * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
  if (isNext) {
    ctx.fillStyle = "#10243e";
    ctx.font = `900 ${Math.max(13, radius * 0.34)}px system-ui`;
    ctx.textAlign = "center";
    ctx.fillText(String(ring.id), 0, radius * 0.13);
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath();
    ctx.moveTo(0, -radius - 24);
    ctx.lineTo(-13, -radius - 46);
    ctx.lineTo(13, -radius - 46);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawRunway(ctx, camera, runway, width, height) {
  const near = project(camera, { x: runway.x, y: 8, z: runway.z }, width, height);
  const far = project(camera, { x: runway.x, y: 8, z: runway.z + runway.length }, width, height);
  if (!near || !far) return;
  const nearHalf = runway.width * near.scale;
  const farHalf = runway.width * far.scale;
  ctx.fillStyle = "#f2d492";
  ctx.beginPath();
  ctx.moveTo(near.x - nearHalf * 1.9, near.y + 18);
  ctx.lineTo(far.x - farHalf * 2.4, far.y);
  ctx.lineTo(far.x + farHalf * 2.4, far.y);
  ctx.lineTo(near.x + nearHalf * 1.9, near.y + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#33414f";
  ctx.beginPath();
  ctx.moveTo(near.x - nearHalf, near.y + 12);
  ctx.lineTo(far.x - farHalf, far.y);
  ctx.lineTo(far.x + farHalf, far.y);
  ctx.lineTo(near.x + nearHalf, near.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 9; i++) {
    const t = i / 9;
    const y = near.y + (far.y - near.y) * t;
    const x = near.x + (far.x - near.x) * t;
    const w = Math.max(2, nearHalf * 0.09 * (1 - t * 0.82));
    ctx.fillRect(x - w / 2, y - 3 - t * 2, w, Math.max(3, 16 * (1 - t)));
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const y = near.y + (far.y - near.y) * t;
      const half = nearHalf + (farHalf - nearHalf) * t;
      const x = near.x + (far.x - near.x) * t + side * half * 1.08;
      ctx.fillStyle = i % 2 ? "#ffd23f" : "#39e07a";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2, 7 * (1 - t * 0.7)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.max(12, nearHalf * 0.34)}px system-ui`;
  ctx.textAlign = "center";
  if (near.dz < 2600) ctx.fillText("09", near.x, near.y - 8);
}

function drawDropZone(ctx, camera, zone, delivered, width, height, time) {
  const center = project(camera, { x: zone.x, y: 4, z: zone.z }, width, height);
  if (!center || center.dz > 5200) return;
  const rx = zone.radius * center.scale;
  ctx.strokeStyle = delivered ? "#39e07a" : "#ff5964";
  ctx.lineWidth = Math.max(3, rx * 0.045);
  ctx.setLineDash([16, 11]);
  ctx.lineDashOffset = -time * 42;
  ctx.beginPath();
  ctx.ellipse(center.x, center.y, rx, rx * 0.3, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = delivered ? "#39e07a" : "#ff5964";
  ctx.font = `900 ${Math.max(12, rx * 0.17)}px system-ui`;
  ctx.textAlign = "center";
  ctx.fillText(delivered ? "MAIL DELIVERED ✓" : "✉ DROP MAIL HERE", center.x, center.y - rx * 0.42);
}

function drawAircraft(ctx, width, height, plane, time) {
  const x = width / 2;
  const y = height * 0.72 + Math.sin(time * 2.1) * 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(plane.bank * 0.55);
  const wing = Math.min(width * 0.34, 430);
  ctx.fillStyle = "rgba(4,24,42,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 88, wing * 0.72, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  const wingGradient = ctx.createLinearGradient(-wing, 0, wing, 0);
  wingGradient.addColorStop(0, "#e63946");
  wingGradient.addColorStop(0.48, "#ff8c42");
  wingGradient.addColorStop(0.52, "#ff8c42");
  wingGradient.addColorStop(1, "#e63946");
  ctx.fillStyle = wingGradient;
  ctx.beginPath();
  ctx.moveTo(-wing, 34);
  ctx.quadraticCurveTo(-wing * 0.45, -6, -58, 2);
  ctx.lineTo(58, 2);
  ctx.quadraticCurveTo(wing * 0.45, -6, wing, 34);
  ctx.quadraticCurveTo(wing * 0.45, 48, 54, 34);
  ctx.lineTo(-54, 34);
  ctx.quadraticCurveTo(-wing * 0.45, 48, -wing, 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * wing * 0.72, 24, wing * 0.15, 10, side * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = side < 0 ? "#ff2e4d" : "#2ee66b";
    ctx.beginPath();
    ctx.arc(side * wing * 0.985, 33, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
  }
  const body = ctx.createLinearGradient(-58, 0, 58, 0);
  body.addColorStop(0, "#f4f7fa");
  body.addColorStop(0.5, "#ffffff");
  body.addColorStop(1, "#cfdce8");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 18, 58, 82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e63946";
  ctx.beginPath();
  ctx.ellipse(0, -38, 34, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#123a5c";
  ctx.beginPath();
  ctx.ellipse(0, 4, 39, 47, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(140,220,255,0.9)";
  ctx.beginPath();
  ctx.ellipse(-13, -12, 17, 27, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd23f";
  ctx.fillRect(-58, 48, 116, 13);
  ctx.fillStyle = "#10243e";
  ctx.font = "900 17px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("✉ SKYMAIL", 0, 59);
  ctx.fillStyle = "#e63946";
  ctx.beginPath();
  ctx.moveTo(0, 72);
  ctx.lineTo(-92, 112);
  ctx.lineTo(-78, 124);
  ctx.lineTo(0, 96);
  ctx.lineTo(78, 124);
  ctx.lineTo(92, 112);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath();
  ctx.moveTo(0, 58);
  ctx.lineTo(17, 112);
  ctx.lineTo(-17, 112);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(240,248,255,0.75)";
  ctx.lineWidth = 5;
  const propAngle = time * 34;
  ctx.beginPath();
  ctx.moveTo(Math.cos(propAngle) * 76, -66 + Math.sin(propAngle) * 13);
  ctx.lineTo(-Math.cos(propAngle) * 76, -66 - Math.sin(propAngle) * 13);
  ctx.stroke();
  ctx.fillStyle = "#10243e";
  ctx.beginPath();
  ctx.arc(0, -66, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function gauge(ctx, x, y, radius, label, value, min, max, unit, color) {
  ctx.fillStyle = "rgba(7,22,38,0.88)";
  ctx.strokeStyle = "rgba(160,220,255,0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const angle = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
    ctx.strokeStyle = i > 8 ? "#ff5964" : "#cfefff";
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * radius * 0.78, y + Math.sin(angle) * radius * 0.78);
    ctx.lineTo(x + Math.cos(angle) * radius * 0.92, y + Math.sin(angle) * radius * 0.92);
    ctx.stroke();
  }
  const fraction = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const needle = Math.PI * 0.75 + fraction * Math.PI * 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(needle) * radius * 0.72, y + Math.sin(needle) * radius * 0.72);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.font = "800 11px system-ui";
  ctx.fillStyle = "#9fdcff";
  ctx.fillText(label, x, y + radius * 0.48);
  ctx.font = "900 16px system-ui";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${Math.round(value)}${unit}`, x, y + radius * 0.72);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(6,24,42,0.82)";
  ctx.strokeStyle = "rgba(130,210,255,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, width, height, state) {
  const { plane, world, wind, score, message } = state;
  panel(ctx, 18, 16, 342, 92);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "950 25px system-ui";
  ctx.fillText("✉ RINGRUNNER SKYMAIL", 34, 48);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 16px system-ui";
  ctx.fillText(`${world.route.name}  ·  Route ${state.routeIndex + 1}/3`, 34, 74);
  ctx.fillStyle = "#9fdcff";
  ctx.font = "700 14px system-ui";
  ctx.fillText(`Rings ${state.ringsPassed}/${world.rings.length}   Score ${score}   ${state.mailDelivered ? "Mail ✓" : "Mail aboard ✉"}`, 34, 96);

  panel(ctx, width - 318, 16, 300, 92);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 19px system-ui";
  ctx.fillText(`ALT ${Math.round(plane.y)} ft`, width - 296, 46);
  ctx.fillText(`SPD ${Math.round(plane.speed)} kt`, width - 176, 46);
  ctx.fillStyle = "#ffd23f";
  ctx.fillText(`HDG ${String(Math.round(plane.heading)).padStart(3, "0")}° ${compassLabel(plane.heading)}`, width - 296, 76);
  ctx.fillStyle = wind.gusting ? "#ff8c42" : "#9fdcff";
  ctx.font = "800 15px system-ui";
  ctx.fillText(`WIND ${wind.cross > 0 ? "→" : "←"} ${Math.abs(wind.cross)} kt${wind.gusting ? " GUST!" : ""}`, width - 296, 98);

  const tapeY = 126;
  panel(ctx, width / 2 - 210, tapeY, 420, 42);
  ctx.textAlign = "center";
  for (let offset = -60; offset <= 60; offset += 15) {
    const heading = Math.round((plane.heading + offset + 360) % 360);
    const x = width / 2 + offset * 3.1;
    ctx.fillStyle = offset === 0 ? "#ffd23f" : "#cfefff";
    ctx.font = offset % 45 === 0 ? "900 15px system-ui" : "700 12px system-ui";
    ctx.fillText(offset % 45 === 0 ? compassLabel(heading) : String(heading), x, tapeY + 27);
  }
  ctx.fillStyle = "#ff5964";
  ctx.beginPath();
  ctx.moveTo(width / 2, tapeY + 38);
  ctx.lineTo(width / 2 - 8, tapeY + 26);
  ctx.lineTo(width / 2 + 8, tapeY + 26);
  ctx.closePath();
  ctx.fill();

  gauge(ctx, 76, height - 82, 58, "SPEED", plane.speed, 0, 220, " kt", "#ffd23f");
  gauge(ctx, 202, height - 82, 58, "ALTITUDE", plane.y, 0, 1600, " ft", "#39e07a");
  gauge(ctx, width - 202, height - 82, 58, "THROTTLE", plane.throttle * 100, 0, 100, "%", "#ff8c42");
  gauge(ctx, width - 76, height - 82, 58, "VERT SPEED", plane.verticalSpeed * 18, -900, 900, "", "#6ee7ff");

  panel(ctx, width / 2 - 258, height - 58, 516, 42);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 15px system-ui";
  ctx.fillText("Mouse / ←→↑↓ steer · W/S throttle · SPACE drop mail · C camera · P pause", width / 2, height - 31);

  if (message) {
    ctx.font = "950 34px system-ui";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(5,25,45,0.9)";
    ctx.strokeText(message, width / 2, height * 0.24);
    ctx.fillStyle = "#ffd23f";
    ctx.fillText(message, width / 2, height * 0.24);
  }
  const next = world.rings.find((ring) => !ring.passed && !ring.missed);
  if (next && state.mode === "play") {
    const distance = Math.max(0, Math.round(next.z - plane.z));
    panel(ctx, width / 2 - 150, 178, 300, 38);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 17px system-ui";
    ctx.fillText(`◎ NEXT RING ${next.id} · ${distance} m`, width / 2, 203);
  }
}

function drawMinimap(ctx, width, state) {
  const x = width - 196;
  const y = 196;
  panel(ctx, x, y, 178, 178);
  ctx.fillStyle = "#0b4a63";
  ctx.fillRect(x + 10, y + 28, 158, 138);
  ctx.fillStyle = "#9fdcff";
  ctx.font = "900 13px system-ui";
  ctx.textAlign = "left";
  ctx.fillText("ROUTE MAP", x + 14, y + 20);
  const mapX = (worldX) => x + 89 + worldX * 0.055;
  const mapY = (worldZ) => y + 158 - worldZ / state.world.finishZ * 122;
  for (const island of state.world.islands) {
    ctx.fillStyle = "#3fae5a";
    ctx.beginPath();
    ctx.ellipse(mapX(island.x), mapY(island.z), Math.max(3, island.width * 0.018), 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,210,63,0.85)";
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(mapX(0), mapY(0));
  for (const ring of state.world.rings) ctx.lineTo(mapX(ring.x), mapY(ring.z));
  ctx.lineTo(mapX(state.world.runway.x), mapY(state.world.runway.z));
  ctx.stroke();
  ctx.setLineDash([]);
  for (const ring of state.world.rings) {
    ctx.strokeStyle = ring.passed ? "#39e07a" : "#ffd23f";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(mapX(ring.x), mapY(ring.z), 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(mapX(state.world.runway.x) - 3, mapY(state.world.runway.z) - 12, 6, 24);
  ctx.save();
  ctx.translate(mapX(state.plane.x), mapY(state.plane.z));
  ctx.rotate(state.plane.bank * 0.7);
  ctx.fillStyle = "#ff5964";
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTitle(ctx, width, height, state) {
  ctx.fillStyle = "rgba(4,20,38,0.42)";
  ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 390, height * 0.13, 780, 330);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd23f";
  ctx.font = "950 58px system-ui";
  ctx.fillText("RINGRUNNER SKYMAIL", width / 2, height * 0.13 + 78);
  ctx.fillStyle = "#ffffff";
  ctx.font = "850 24px system-ui";
  ctx.fillText("Thread 18 rings · drop the mail · land runway 09", width / 2, height * 0.13 + 122);
  ctx.font = "700 19px system-ui";
  ctx.fillStyle = "#cfefff";
  ctx.fillText("3 island routes: Dawn Atoll → Volcano Post → Storm Reef", width / 2, height * 0.13 + 164);
  ctx.fillText("Fight crosswind gusts that shove you off the ring line.", width / 2, height * 0.13 + 196);
  ctx.fillText("Mouse or arrows steer · W/S throttle · SPACE drops the mailbag", width / 2, height * 0.13 + 228);
  ctx.fillStyle = "#39e07a";
  ctx.beginPath();
  ctx.roundRect(width / 2 - 170, height * 0.13 + 252, 340, 56, 16);
  ctx.fill();
  ctx.fillStyle = "#062b18";
  ctx.font = "950 25px system-ui";
  ctx.fillText(state.mode === "title" ? "▶  CLICK / ENTER TO FLY" : "▶  FLY AGAIN", width / 2, height * 0.13 + 289);
  if (state.mode === "done") {
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 23px system-ui";
    ctx.fillText(`Final score ${state.score} · Rings ${state.totalRingsPassed}/18 · Landings ${state.landings}/3`, width / 2, height * 0.13 + 348);
  }
}

export function renderGame(ctx, width, height, state) {
  const { plane, world, time } = state;
  const storm = state.routeIndex === 2;
  const camera = { x: plane.x * 0.72, y: plane.y + 86, z: plane.z - 330, bank: plane.bank, pitch: plane.pitch };
  drawSky(ctx, width, height, world.route.sky, storm);
  const clouds = [...world.clouds].sort((a, b) => b.z - a.z);
  for (const cloud of clouds) {
    const point = project(camera, cloud, width, height);
    if (point && point.dz < 7200) drawCloud(ctx, point.x, point.y, Math.max(0.24, cloud.scale * point.scale * 1.35), storm);
  }
  drawSea(ctx, camera, world.route, width, height, time);
  const islands = [...world.islands].sort((a, b) => b.z - a.z);
  for (const island of islands) drawIsland(ctx, camera, island, world.route, width, height);
  drawDropZone(ctx, camera, world.dropZone, state.mailDelivered, width, height, time);
  drawRunway(ctx, camera, world.runway, width, height);
  const next = world.rings.find((ring) => !ring.passed && !ring.missed);
  const rings = [...world.rings].sort((a, b) => b.z - a.z);
  for (const ring of rings) drawRing(ctx, camera, ring, ring === next, width, height, time);
  if (state.mailbag) {
    const bag = project(camera, state.mailbag, width, height);
    if (bag) {
      ctx.fillStyle = "#8a5a2b";
      ctx.beginPath();
      ctx.roundRect(bag.x - 17, bag.y - 13, 34, 27, 7);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 17px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("✉", bag.x, bag.y + 6);
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(bag.x - 24, bag.y - 30);
      ctx.quadraticCurveTo(bag.x, bag.y - 52, bag.x + 24, bag.y - 30);
      ctx.stroke();
    }
  }
  drawAircraft(ctx, width, height, plane, time);
  drawHud(ctx, width, height, state);
  drawMinimap(ctx, width, state);
  if (state.mode === "title" || state.mode === "done") drawTitle(ctx, width, height, state);
  if (state.mode === "paused") {
    ctx.fillStyle = "rgba(4,20,38,0.55)";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#ffffff";
    ctx.font = "950 52px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("⏸ PAUSED — press P", width / 2, height / 2);
  }
}
