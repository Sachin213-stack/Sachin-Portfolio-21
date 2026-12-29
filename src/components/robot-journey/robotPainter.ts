import { type ArmPose, type HandoffRipple, type LegPose, type RobotPose, type SproutPose } from './kinematics';
import { type PathwayGeometry } from './pathway';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function createPaperGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const g = tile.getContext('2d');
  if (!g) return null;

  const img = g.createImageData(tile.width, tile.height);
  const data = img.data;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const v = 236 + Math.floor(rand() * 19);
    data[i] = v;
    data[i + 1] = v - 1;
    data[i + 2] = v - 4;
    data[i + 3] = 28;
  }
  g.putImageData(img, 0, 0);
  return ctx.createPattern(tile, 'repeat');
}

function strokeClosedPoints(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>
): void {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  ctx.stroke();
}

export function drawPathway(
  ctx: CanvasRenderingContext2D,
  geometry: PathwayGeometry,
  ripples: HandoffRipple[],
  paperPattern: CanvasPattern | null
): void {
  const { width, height, samples, innerOffsets, outerOffsets, dashGuidePoints, markers } =
    geometry;

  // Warm paper-ivory base
  ctx.fillStyle = '#FAFAF8';
  ctx.fillRect(0, 0, width, height);

  // Subtle studio radial atmosphere (bright warm ivory center-right, calm behind headline)
  const glow = ctx.createRadialGradient(
    width * 0.68,
    height * 0.48,
    20,
    width * 0.62,
    height * 0.52,
    Math.max(width, height) * 0.65
  );
  glow.addColorStop(0, 'rgba(185, 241, 47, 0.045)');
  glow.addColorStop(0.45, 'rgba(242, 240, 233, 0.25)');
  glow.addColorStop(1, 'rgba(250, 250, 248, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  if (paperPattern) {
    ctx.fillStyle = paperPattern;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Primary thin pathway track under robots
  ctx.strokeStyle = 'rgba(92, 108, 96, 0.28)';
  ctx.lineWidth = Math.max(1, 1.2 * geometry.baseScale);
  strokeClosedPoints(ctx, samples);

  // Companion outer thin contour
  ctx.strokeStyle = 'rgba(116, 130, 118, 0.20)';
  ctx.lineWidth = Math.max(0.85, 1.0 * geometry.baseScale);
  strokeClosedPoints(ctx, outerOffsets);

  // Inner subtle dashed trajectory line
  ctx.setLineDash([4 * geometry.baseScale, 5.5 * geometry.baseScale]);
  ctx.strokeStyle = 'rgba(104, 124, 102, 0.30)';
  ctx.lineWidth = Math.max(0.9, 1.05 * geometry.baseScale);
  strokeClosedPoints(ctx, innerOffsets);

  // Delicate outer lime-sage dashed flow accent
  ctx.setLineDash([3 * geometry.baseScale, 8.5 * geometry.baseScale]);
  ctx.strokeStyle = 'rgba(136, 198, 42, 0.34)';
  ctx.lineWidth = Math.max(0.9, 1.0 * geometry.baseScale);
  strokeClosedPoints(ctx, dashGuidePoints);

  ctx.setLineDash([]);

  // Small pathway markers
  for (const m of markers) {
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
    if (m.accent) {
      ctx.fillStyle = 'rgba(185, 241, 47, 0.55)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(72, 98, 60, 0.45)';
      ctx.lineWidth = 0.85;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#FAFAF8';
      ctx.fill();
      ctx.strokeStyle = 'rgba(92, 108, 96, 0.36)';
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }

  // Subtle handoff resonance ripples on the ground
  for (const r of ripples) {
    const rad = (7 + r.age * 16) * r.scale;
    const alpha = (1 - r.age) * 0.26;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, rad, rad * 0.42, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(148, 214, 34, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.4 * r.scale;
    ctx.stroke();
  }

  ctx.restore();
}

function drawLeg(ctx: CanvasRenderingContext2D, leg: LegPose, dimFactor: number): void {
  const { hip, knee, ankle, footTilt } = leg;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Upper & lower metallic leg rod
  const shade = dimFactor < 1 ? '#5E6770' : '#79838E';
  const hi = dimFactor < 1 ? '#87919A' : '#ACB6BF';

  ctx.strokeStyle = '#3E464E';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(knee.x, knee.y);
  ctx.lineTo(ankle.x, ankle.y);
  ctx.stroke();

  ctx.strokeStyle = shade;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(knee.x, knee.y);
  ctx.lineTo(ankle.x, ankle.y);
  ctx.stroke();

  ctx.strokeStyle = hi;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(hip.x - 0.5, hip.y);
  ctx.lineTo(knee.x - 0.5, knee.y);
  ctx.lineTo(ankle.x - 0.5, ankle.y);
  ctx.stroke();

  // Bronze knee rivet joint
  ctx.beginPath();
  ctx.arc(knee.x, knee.y, 1.85, 0, Math.PI * 2);
  ctx.fillStyle = dimFactor < 1 ? '#7B6048' : '#9C7B5C';
  ctx.fill();
  ctx.strokeStyle = '#3A322B';
  ctx.lineWidth = 0.6;
  ctx.stroke();

  // Tiny brown mechanical boot-foot
  ctx.save();
  ctx.translate(ankle.x, ankle.y);
  ctx.rotate(footTilt);

  // Sole plate
  ctx.fillStyle = '#4A2C1C';
  drawRoundedRect(ctx, -3.5, 1.5, 7.6, 2.1, 0.9);
  ctx.fill();

  // Brown metallic boot dome
  const bootGrad = ctx.createLinearGradient(-3.2, -1.5, 4.0, 2.2);
  bootGrad.addColorStop(0, dimFactor < 1 ? '#875437' : '#A96B48');
  bootGrad.addColorStop(0.55, dimFactor < 1 ? '#6E4229' : '#8B5436');
  bootGrad.addColorStop(1, '#4C2D1C');
  ctx.fillStyle = bootGrad;
  ctx.beginPath();
  ctx.moveTo(-3.1, 1.8);
  ctx.lineTo(-3.1, -0.3);
  ctx.quadraticCurveTo(-2.6, -2.0, 0.2, -2.0);
  ctx.quadraticCurveTo(3.8, -2.0, 4.1, 0.6);
  ctx.lineTo(4.1, 1.8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(42, 24, 14, 0.65)';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // Warm toe highlight
  ctx.beginPath();
  ctx.arc(1.2, -0.7, 0.9, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(235, 198, 170, 0.38)';
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawArmSegment(
  ctx: CanvasRenderingContext2D,
  arm: ArmPose,
  dimFactor: number,
  drawClaw: boolean
): void {
  const { shoulder, elbow, hand, clawOpen } = arm;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const baseSteel = dimFactor < 1 ? '#6A747E' : '#8A95A0';
  const hiSteel = dimFactor < 1 ? '#949EA8' : '#C3CDD6';

  // Dark outline stroke for crispness at all scales
  ctx.strokeStyle = '#3E464F';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();

  // Main brushed steel arm rod
  ctx.strokeStyle = baseSteel;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();

  // Specular edge
  ctx.strokeStyle = hiSteel;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y - 0.5);
  ctx.lineTo(elbow.x, elbow.y - 0.5);
  ctx.lineTo(hand.x, hand.y - 0.5);
  ctx.stroke();

  // Shoulder & elbow rivets
  for (const pt of [shoulder, elbow]) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt === shoulder ? 2.2 : 1.75, 0, Math.PI * 2);
    ctx.fillStyle = dimFactor < 1 ? '#7B858F' : '#A4AFB9';
    ctx.fill();
    ctx.strokeStyle = '#3B434C';
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }

  // Mechanical twin-prong claw hand
  if (drawClaw) {
    const dirAngle = Math.atan2(hand.y - elbow.y, hand.x - elbow.x);
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(dirAngle);

    // Wrist cuff
    ctx.beginPath();
    ctx.arc(0, 0, 1.9, 0, Math.PI * 2);
    ctx.fillStyle = '#755B45';
    ctx.fill();
    ctx.strokeStyle = '#382C21';
    ctx.lineWidth = 0.65;
    ctx.stroke();

    const spread = 0.25 + clawOpen * 0.45;
    ctx.strokeStyle = '#4B555F';
    ctx.lineWidth = 1.35;

    // Upper prong
    ctx.beginPath();
    ctx.moveTo(0.8, -0.7);
    ctx.quadraticCurveTo(3.4, -2.5 - spread * 2.1, 5.2, -0.7 - spread * 1.4);
    ctx.stroke();

    // Lower prong
    ctx.beginPath();
    ctx.moveTo(0.8, 0.7);
    ctx.quadraticCurveTo(3.4, 2.5 + spread * 2.1, 5.2, 0.7 + spread * 1.4);
    ctx.stroke();

    ctx.restore();
  }

  ctx.restore();
}

export function drawSproutPot(ctx: CanvasRenderingContext2D, sprout: SproutPose): void {
  ctx.save();
  ctx.translate(sprout.worldX, sprout.worldY);
  ctx.scale(sprout.scale, sprout.scale);
  ctx.rotate(sprout.tilt);

  // Pot sits cradled inside/above hand coordinate (0, 0)
  // Soft shadow directly under pot base
  ctx.beginPath();
  ctx.ellipse(0, 4.2, 4.2, 1.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 26, 30, 0.14)';
  ctx.fill();

  // Terracotta tapered pot body
  const potGrad = ctx.createLinearGradient(-5.5, -5, 5.5, 4);
  potGrad.addColorStop(0, '#C86A45');
  potGrad.addColorStop(0.35, '#DF835B');
  potGrad.addColorStop(0.75, '#B05232');
  potGrad.addColorStop(1, '#823820');

  ctx.fillStyle = potGrad;
  ctx.beginPath();
  ctx.moveTo(-4.8, -4.4);
  ctx.lineTo(4.8, -4.4);
  ctx.lineTo(3.4, 3.8);
  ctx.lineTo(-3.4, 3.8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(84, 34, 18, 0.55)';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // Terracotta flared rim
  const rimGrad = ctx.createLinearGradient(-5.8, -7, 5.8, -4);
  rimGrad.addColorStop(0, '#CC6E48');
  rimGrad.addColorStop(0.35, '#E78B63');
  rimGrad.addColorStop(0.8, '#B65736');
  rimGrad.addColorStop(1, '#8B3E24');
  ctx.fillStyle = rimGrad;
  drawRoundedRect(ctx, -5.6, -6.9, 11.2, 2.7, 1.0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(84, 34, 18, 0.55)';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // Dark organic soil rim peek
  ctx.beginPath();
  ctx.ellipse(0, -6.9, 4.3, 1.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3E2B20';
  ctx.fill();

  // Botanical green stem & leaves with spring sway
  ctx.save();
  ctx.translate(0, -7.1);
  ctx.rotate(sprout.leafSway * 0.45);

  const curve = sprout.variant.stemCurve;
  const stemTopX = curve * 4 + sprout.leafSway * 2.8;
  const stemTopY = -11.5;

  // Stem
  ctx.strokeStyle = '#4B8E20';
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(stemTopX * 0.35, -5.8, stemTopX, stemTopY);
  ctx.stroke();

  // Highlight along stem
  ctx.strokeStyle = '#8FE32B';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-0.25, -0.5);
  ctx.quadraticCurveTo(stemTopX * 0.35 - 0.25, -5.8, stemTopX - 0.2, stemTopY + 0.5);
  ctx.stroke();

  const drawLeaf = (
    ox: number,
    oy: number,
    angle: number,
    len: number,
    wid: number,
    bright: boolean
  ) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(angle);
    const leafGrad = ctx.createLinearGradient(0, 0, len, 0);
    if (bright) {
      leafGrad.addColorStop(0, '#6BC224');
      leafGrad.addColorStop(0.6, '#9CEB2D');
      leafGrad.addColorStop(1, '#BCEF46');
    } else {
      leafGrad.addColorStop(0, '#58AA1D');
      leafGrad.addColorStop(0.65, '#86DA28');
      leafGrad.addColorStop(1, '#A6E836');
    }
    ctx.fillStyle = leafGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.3, -wid, len * 0.78, -wid * 0.8, len, 0);
    ctx.bezierCurveTo(len * 0.78, wid * 0.8, len * 0.3, wid, 0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(49, 98, 18, 0.45)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Central vein
    ctx.strokeStyle = 'rgba(235, 255, 185, 0.55)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(0.8, 0);
    ctx.lineTo(len * 0.78, 0);
    ctx.stroke();

    ctx.restore();
  };

  const ratio = sprout.variant.leafRatio;
  const flutter = sprout.leafSway * 0.35 + sprout.leafBounce * 0.45;

  // Left leaf
  drawLeaf(
    stemTopX * 0.86,
    stemTopY + 2.0,
    -2.55 - flutter,
    7.8 * ratio,
    3.1 * ratio,
    false
  );
  // Right leaf
  drawLeaf(
    stemTopX,
    stemTopY + 0.6,
    -0.58 + flutter,
    8.6 * ratio,
    3.4 * ratio,
    true
  );
  // Optional tiny emerging center bud leaf
  if (sprout.variant.hasThirdBud) {
    drawLeaf(stemTopX, stemTopY, -1.52 + flutter * 0.5, 5.2, 2.0, true);
  }

  ctx.restore();
  ctx.restore();
}

function drawTorsoAndHead(ctx: CanvasRenderingContext2D, robot: RobotPose): void {
  const {
    id,
    bodyBobY,
    bodyTilt,
    torsoYaw,
    headYaw,
    headTilt,
    headBobY,
    antennaTilt,
    antennaGlow,
    eyeLookX,
    eyeLookY,
    blinkAmount,
    gaugeNeedle,
    hoverInterest
  } = robot;

  ctx.save();
  ctx.translate(0, -18.5 + bodyBobY);
  ctx.rotate(bodyTilt);

  // --- Vintage Cylindrical Metallic Torso ---
  const torsoW = 24.4;
  const torsoH = 25.0;
  const tx = -torsoW * 0.5;
  const ty = -torsoH;

  // Cylindrical highlight shifts subtly with torsoYaw
  const hlStop = clamp(0.36 - torsoYaw * 0.14, 0.18, 0.58);
  const torsoGrad = ctx.createLinearGradient(tx, 0, tx + torsoW, 0);
  torsoGrad.addColorStop(0, '#6E7882');
  torsoGrad.addColorStop(Math.max(0.08, hlStop - 0.15), '#A9B3BD');
  torsoGrad.addColorStop(hlStop, '#DCE3E9');
  torsoGrad.addColorStop(Math.min(0.92, hlStop + 0.25), '#95A0AA');
  torsoGrad.addColorStop(1, '#5D6771');

  ctx.fillStyle = torsoGrad;
  drawRoundedRect(ctx, tx, ty, torsoW, torsoH, 5.4);
  ctx.fill();

  // Subtle rim stroke
  ctx.strokeStyle = '#404952';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Subtle weathered patina & brushed steel horizontal lines
  ctx.save();
  drawRoundedRect(ctx, tx, ty, torsoW, torsoH, 5.4);
  ctx.clip();

  // Warm bronze-weathered bottom seam shadow
  const patinaGrad = ctx.createLinearGradient(0, ty + torsoH - 5, 0, ty + torsoH);
  patinaGrad.addColorStop(0, 'rgba(116, 78, 52, 0)');
  patinaGrad.addColorStop(1, 'rgba(116, 78, 52, 0.24)');
  ctx.fillStyle = patinaGrad;
  ctx.fillRect(tx, ty + torsoH - 5, torsoW, 5);

  // Top shoulder specular edge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.fillRect(tx + 2, ty + 0.8, torsoW - 4, 1.5);

  // Deterministic micro-scuff specks per robot
  const seedShift = ((id * 37) % 11) - 5;
  ctx.fillStyle = 'rgba(72, 54, 42, 0.16)';
  ctx.fillRect(tx + 4 + seedShift * 0.4, ty + 18, 2.2, 0.9);
  ctx.fillRect(tx + 16 - seedShift * 0.3, ty + 7, 1.6, 0.8);

  // Recessed chest plate shifting with torsoYaw
  const chestShiftX = torsoYaw * 4.0;
  const plateW = 14.4 * (1 - Math.abs(torsoYaw) * 0.18);
  const plateX = chestShiftX - plateW * 0.5;
  const plateY = ty + 5.2;
  const plateH = 14.6;

  ctx.fillStyle = 'rgba(54, 64, 74, 0.18)';
  drawRoundedRect(ctx, plateX, plateY, plateW, plateH, 2.4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(54, 64, 74, 0.42)';
  ctx.lineWidth = 0.7;
  ctx.stroke();

  // Tiny vintage brass dial / gauge inside chest plate
  const gaugeY = plateY + 5.1;
  ctx.beginPath();
  ctx.ellipse(chestShiftX, gaugeY, 3.0 * (1 - Math.abs(torsoYaw) * 0.22), 3.0, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#EFECE2';
  ctx.fill();
  ctx.strokeStyle = '#86694E';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Moving dial needle
  ctx.beginPath();
  ctx.moveTo(chestShiftX, gaugeY + 0.4);
  ctx.lineTo(
    chestShiftX + Math.sin(gaugeNeedle) * 1.9,
    gaugeY - Math.cos(gaugeNeedle) * 1.9
  );
  ctx.strokeStyle = '#2B3742';
  ctx.lineWidth = 0.75;
  ctx.stroke();

  // Two subtle vent slits below gauge
  ctx.strokeStyle = 'rgba(42, 52, 62, 0.45)';
  ctx.lineWidth = 0.75;
  for (let v = 0; v < 2; v++) {
    const vy = plateY + 10.4 + v * 2.2;
    ctx.beginPath();
    ctx.moveTo(chestShiftX - plateW * 0.28, vy);
    ctx.lineTo(chestShiftX + plateW * 0.28, vy);
    ctx.stroke();
  }

  // Four corner rivets on chest
  ctx.fillStyle = '#535D67';
  const rOffX = torsoW * 0.36;
  for (const [rx, ry] of [
    [-rOffX, ty + 2.8],
    [rOffX, ty + 2.8],
    [-rOffX, ty + torsoH - 2.8],
    [rOffX, ty + torsoH - 2.8]
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // --- Ribbed Bronze Neck Collar ---
  const neckY = ty - 3.2;
  const neckGrad = ctx.createLinearGradient(-5, neckY, 5, neckY);
  neckGrad.addColorStop(0, '#624A38');
  neckGrad.addColorStop(0.45, '#A78467');
  neckGrad.addColorStop(1, '#584130');
  ctx.fillStyle = neckGrad;
  drawRoundedRect(ctx, -4.8, neckY, 9.6, 3.6, 1.1);
  ctx.fill();
  ctx.strokeStyle = '#3C2D22';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // --- Dome Head, Antenna & Expressive Circular Goggle Eyes ---
  ctx.save();
  ctx.translate(0, neckY + (headBobY - bodyBobY) * 0.4);
  ctx.rotate(headTilt);

  // Antenna (spring-lagged)
  ctx.save();
  ctx.translate(headYaw * 1.6, -19.2);
  ctx.rotate(antennaTilt);

  ctx.strokeStyle = '#58626B';
  ctx.lineWidth = 1.35;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -8.8);
  ctx.stroke();

  // Antenna tip ball (warm brass/steel, subtle lime aura during handoff or hover)
  const tipGlow = Math.max(antennaGlow, hoverInterest * 0.65);
  if (tipGlow > 0.04) {
    ctx.beginPath();
    ctx.arc(0, -9.6, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(185, 241, 47, ${(tipGlow * 0.34).toFixed(3)})`;
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(0, -9.6, 2.0, 0, Math.PI * 2);
  ctx.fillStyle = tipGlow > 0.15 ? '#AEEB2C' : '#B98758';
  ctx.fill();
  ctx.strokeStyle = '#3E3328';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // Specular pin on antenna ball
  ctx.beginPath();
  ctx.arc(-0.6, -10.2, 0.55, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fill();
  ctx.restore();

  // Head dome body
  const headW = 24.8;
  const headH = 19.6;
  const hx = -headW * 0.5;
  const hy = -headH;

  const headHl = clamp(0.35 - headYaw * 0.15, 0.18, 0.58);
  const headGrad = ctx.createLinearGradient(hx, 0, hx + headW, 0);
  headGrad.addColorStop(0, '#727C86');
  headGrad.addColorStop(Math.max(0.08, headHl - 0.15), '#AEB8C2');
  headGrad.addColorStop(headHl, '#E3E9EE');
  headGrad.addColorStop(Math.min(0.92, headHl + 0.25), '#98A2AC');
  headGrad.addColorStop(1, '#5F6973');

  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(hx + 2.5, 0);
  ctx.lineTo(hx + headW - 2.5, 0);
  ctx.quadraticCurveTo(hx + headW, 0, hx + headW, -3.5);
  ctx.lineTo(hx + headW, hy + 8.5);
  ctx.quadraticCurveTo(hx + headW, hy, 0, hy);
  ctx.quadraticCurveTo(hx, hy, hx, hy + 8.5);
  ctx.lineTo(hx, -3.5);
  ctx.quadraticCurveTo(hx, 0, hx + 2.5, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#404952';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Subtle metallic brow band seam
  ctx.strokeStyle = 'rgba(64, 73, 82, 0.35)';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(hx + 1.0, hy + 5.8);
  ctx.quadraticCurveTo(0, hy + 6.9, hx + headW - 1.0, hy + 5.8);
  ctx.stroke();

  // Side bronze ear caps
  for (const side of [-1, 1]) {
    const visible = side * headYaw < 0.75;
    if (!visible) continue;
    const ex = side * (headW * 0.5 + 0.4);
    ctx.beginPath();
    ctx.ellipse(ex, -8.5, 1.3, 3.0, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#8F7156';
    ctx.fill();
    ctx.strokeStyle = '#3E3024';
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }

  // --- Expressive Circular Goggle Eyes ---
  const eyeCenterY = -9.2;
  const eyeSpan = 5.4;
  const eyeShift = headYaw * 4.2;

  const drawGoggleEye = (side: -1 | 1) => {
    // 3/4 depth foreshortening
    const ex = eyeShift + side * eyeSpan * (1 - Math.abs(headYaw) * 0.16);
    const depth = side * headYaw; // + when eye is on near side, - on far side
    const rx = 5.1 * clamp(1 - Math.max(0, -depth) * 0.28, 0.64, 1.04);
    const ry = 5.1;

    // Outer metallic goggle housing
    const bezelGrad = ctx.createLinearGradient(ex - rx, eyeCenterY - ry, ex + rx, eyeCenterY + ry);
    bezelGrad.addColorStop(0, '#CBD3DA');
    bezelGrad.addColorStop(0.5, '#78828C');
    bezelGrad.addColorStop(1, '#4C555E');

    ctx.beginPath();
    ctx.ellipse(ex, eyeCenterY, rx + 0.9, ry + 0.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = bezelGrad;
    ctx.fill();
    ctx.strokeStyle = '#323A42';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Inner dark glass lens
    const lensRx = rx - 0.5;
    const lensRy = ry - 0.5;
    const lensGrad = ctx.createRadialGradient(
      ex - lensRx * 0.25,
      eyeCenterY - lensRy * 0.25,
      0.5,
      ex,
      eyeCenterY,
      lensRy
    );
    lensGrad.addColorStop(0, '#273441');
    lensGrad.addColorStop(0.55, '#131B24');
    lensGrad.addColorStop(1, '#0A0F14');

    ctx.beginPath();
    ctx.ellipse(ex, eyeCenterY, lensRx, lensRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = lensGrad;
    ctx.fill();

    // Clip iris, pupil tracking, and blink shutter inside lens
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, eyeCenterY, lensRx, lensRy, 0, 0, Math.PI * 2);
    ctx.clip();

    // Subtle iris glow tracking look target
    const lookPx = clamp(eyeLookX, -1, 1) * 1.45;
    const lookPy = clamp(eyeLookY, -1, 1) * 1.15;

    ctx.beginPath();
    ctx.arc(ex + lookPx, eyeCenterY + lookPy, 2.0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(130, 175, 195, 0.30)';
    ctx.fill();

    // Crisp white specular eye catchlights (gives warmth & life!)
    ctx.beginPath();
    ctx.arc(ex + lookPx - 1.15, eyeCenterY + lookPy - 1.25, 1.05, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ex + lookPx + 1.0, eyeCenterY + lookPy + 1.0, 0.45, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(205, 240, 255, 0.65)';
    ctx.fill();

    // Natural mechanical eyelid blink
    if (blinkAmount > 0.02) {
      const lidH = lensRy * 2.1 * blinkAmount;
      ctx.fillStyle = '#757F89';
      ctx.fillRect(ex - lensRx - 1, eyeCenterY - lensRy - 1, lensRx * 2 + 2, lidH);
      ctx.strokeStyle = '#394149';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ex - lensRx - 1, eyeCenterY - lensRy - 1 + lidH);
      ctx.lineTo(ex + lensRx + 1, eyeCenterY - lensRy - 1 + lidH);
      ctx.stroke();
    }

    ctx.restore();
  };

  // Draw far eye first, near eye second
  if (headYaw >= 0) {
    drawGoggleEye(-1);
    drawGoggleEye(1);
  } else {
    drawGoggleEye(1);
    drawGoggleEye(-1);
  }

  ctx.restore(); // end head
  ctx.restore(); // end torso
}

export function drawRobot(ctx: CanvasRenderingContext2D, robot: RobotPose): void {
  ctx.save();
  ctx.translate(robot.worldX, robot.worldY);
  ctx.scale(robot.scale, robot.scale);

  // Soft ambient elliptical ground shadow
  const shadowScale = 1 - Math.abs(robot.bodyBobY) * 0.03;
  const shadowGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 17 * shadowScale);
  shadowGrad.addColorStop(0, 'rgba(28, 36, 42, 0.22)');
  shadowGrad.addColorStop(0.55, 'rgba(28, 36, 42, 0.10)');
  shadowGrad.addColorStop(1, 'rgba(28, 36, 42, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 17 * shadowScale, 5.2 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Back legs first
  if (!robot.leftLeg.isFront) drawLeg(ctx, robot.leftLeg, 0.85);
  if (!robot.rightLeg.isFront) drawLeg(ctx, robot.rightLeg, 0.85);

  // 2. Back-side arms (behind torso)
  if (robot.leftArm.shoulderZ < -0.5) drawArmSegment(ctx, robot.leftArm, 0.86, true);
  if (robot.rightArm.shoulderZ < -0.5) drawArmSegment(ctx, robot.rightArm, 0.9, true);

  // 3. Front legs
  if (robot.leftLeg.isFront) drawLeg(ctx, robot.leftLeg, 1);
  if (robot.rightLeg.isFront) drawLeg(ctx, robot.rightLeg, 1);

  // 4. Vintage metallic torso + dome head + goggles
  drawTorsoAndHead(ctx, robot);

  // 5. Front-side arms (in front of torso)
  if (robot.leftArm.shoulderZ >= -0.5) drawArmSegment(ctx, robot.leftArm, 1, true);
  if (robot.rightArm.shoulderZ >= -0.5) drawArmSegment(ctx, robot.rightArm, 1, true);

  ctx.restore();
}
