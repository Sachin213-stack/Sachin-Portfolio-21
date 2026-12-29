export interface PathwayPoint {
  x: number;
  y: number;
  tx: number; // unit tangent x (walking direction)
  ty: number; // unit tangent y
  nx: number; // unit normal x (outward/right of tangent)
  ny: number; // unit normal y
  depthScale: number; // subtle perspective scale (smaller near top-right, larger near bottom-left)
  u: number; // normalized arc-length parameter [0, 1)
}

export interface CopySafeBox {
  right: number;
  bottom: number;
}

export interface PathwayGeometry {
  width: number;
  height: number;
  baseScale: number;
  totalLength: number;
  samples: PathwayPoint[];
  markers: Array<{
    x: number;
    y: number;
    radius: number;
    accent: boolean;
    depthScale: number;
  }>;
  innerOffsets: Array<{ x: number; y: number }>;
  outerOffsets: Array<{ x: number; y: number }>;
  dashGuidePoints: Array<{ x: number; y: number }>;
}

interface Vec2 {
  x: number;
  y: number;
}

const SAMPLE_COUNT = 512;

function catmullRomClosed(points: Vec2[], t: number): Vec2 {
  const n = points.length;
  const scaled = (((t % 1) + 1) % 1) * n;
  const idx = Math.floor(scaled);
  const f = scaled - idx;

  const p0 = points[(idx - 1 + n) % n];
  const p1 = points[idx % n];
  const p2 = points[(idx + 1) % n];
  const p3 = points[(idx + 2) % n];

  const f2 = f * f;
  const f3 = f2 * f;

  // Centripetal-like uniform tension (0.5) Catmull-Rom spline
  const x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * f +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * f2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * f3);
  const y =
    0.5 *
    (2 * p1.y +
      (-p0.y + p2.y) * f +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * f2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * f3);

  return { x, y };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function computeControlPoints(
  width: number,
  height: number,
  copySafe?: CopySafeBox
): { points: Vec2[]; baseScale: number } {
  const isMobile = width <= 600;
  const isTablet = width > 600 && width <= 900;

  if (isMobile) {
    const baseScale = clamp(width / 560, 0.58, 0.76);
    const minTop = copySafe ? copySafe.bottom + 66 * baseScale : height * 0.56;
    const stageTop = clamp(minTop, height * 0.52, height - 165);
    const stageBottom = Math.max(stageTop + 92, height - 74);
    const leftX = width * 0.1;
    const rightX = width * 0.9;
    const spanX = rightX - leftX;
    const spanY = stageBottom - stageTop;

    const points: Vec2[] = [
      { x: leftX, y: stageTop + spanY * 0.78 },
      { x: leftX + spanX * 0.14, y: stageTop + spanY * 0.48 },
      { x: leftX + spanX * 0.42, y: stageTop + spanY * 0.24 },
      { x: leftX + spanX * 0.72, y: stageTop + spanY * 0.08 },
      { x: rightX, y: stageTop + spanY * 0.12 },
      { x: rightX - spanX * 0.02, y: stageTop + spanY * 0.42 },
      { x: leftX + spanX * 0.74, y: stageTop + spanY * 0.68 },
      { x: leftX + spanX * 0.44, y: stageTop + spanY * 0.88 },
      { x: leftX + spanX * 0.16, y: stageTop + spanY * 0.98 }
    ];
    return { points, baseScale };
  }

  if (isTablet) {
    const baseScale = clamp(Math.min(width / 980, height / 880), 0.72, 0.9);
    const safeBottom = copySafe ? copySafe.bottom + 82 * baseScale : height * 0.62;
    const bottomY = Math.min(height * 0.91, height - 66);
    const topY = clamp(safeBottom - 165 * baseScale, height * 0.34, bottomY - 260);
    const leftX = width * 0.12;
    const rightX = Math.min(width - 44, width * 0.91);
    const spanX = rightX - leftX;
    const spanY = bottomY - topY;

    const points: Vec2[] = [
      { x: leftX, y: bottomY - spanY * 0.14 },
      { x: leftX + spanX * 0.18, y: Math.max(safeBottom + 16, bottomY - spanY * 0.34) },
      { x: Math.max(copySafe ? copySafe.right + 28 * baseScale : width * 0.62, leftX + spanX * 0.56), y: topY + spanY * 0.32 },
      { x: leftX + spanX * 0.78, y: topY + spanY * 0.1 },
      { x: rightX - 18, y: topY },
      { x: rightX, y: topY + spanY * 0.14 },
      { x: leftX + spanX * 0.84, y: topY + spanY * 0.42 },
      { x: leftX + spanX * 0.58, y: topY + spanY * 0.72 },
      { x: leftX + spanX * 0.26, y: bottomY + 2 }
    ];
    return { points, baseScale };
  }

  // Desktop layout matching the reference composition: sweeping diagonal ascending loop
  const baseScale = clamp(Math.min(width / 1380, height / 880), 0.78, 1.12);
  const safeRight = copySafe ? copySafe.right + 34 * baseScale : width * 0.45;
  const safeBottom = copySafe ? copySafe.bottom + 88 * baseScale : height * 0.68;

  const rightApexX = Math.min(width - 82, width * 0.912);
  const topApexY = clamp(height * 0.148, 82, 148);
  const bottomY = clamp(height * 0.902, safeBottom + 44 * baseScale, height - 56);

  // Keep bottom-left hairpin below CTAs when height allows, shifting gracefully right on short screens
  const hasClearVerticalRoom = safeBottom + 62 * baseScale <= bottomY;
  const leftApexX = hasClearVerticalRoom
    ? width * 0.132
    : clamp(safeRight * 0.86, width * 0.24, width * 0.45);

  const midUpperX = Math.max(safeRight + 42 * baseScale, width * 0.535);
  const lowUpperX = hasClearVerticalRoom
    ? Math.max(safeRight + 22 * baseScale, width * 0.465)
    : Math.max(safeRight + 28 * baseScale, width * 0.495);
  const lowUpperY = hasClearVerticalRoom
    ? Math.max(safeBottom - 8, height * 0.665)
    : Math.min(height * 0.625, bottomY - 95 * baseScale);

  const points: Vec2[] = [
    { x: leftApexX, y: bottomY - 14 }, // Bottom-left hairpin turn
    { x: leftApexX + width * 0.085, y: Math.min(bottomY - 38 * baseScale, bottomY - height * 0.075) }, // Ascending foreground start
    { x: lowUpperX, y: lowUpperY }, // Climbing clear of bottom-right CTA corner
    { x: midUpperX, y: height * 0.465 }, // Mid ascending upper track
    { x: Math.max(midUpperX + width * 0.14, width * 0.705), y: height * 0.285 }, // Upper ascending climb
    { x: rightApexX - width * 0.055, y: topApexY + 10 }, // Approaching top-right summit
    { x: rightApexX, y: topApexY + 12 }, // Top-right hairpin apex (wider graceful curve)
    { x: rightApexX - 10, y: topApexY + height * 0.115 }, // Rounding onto outer return lane
    { x: width * 0.805, y: height * 0.435 }, // Outer lane upper
    { x: width * 0.655, y: height * 0.655 }, // Outer lane middle
    { x: Math.max(leftApexX + width * 0.24, width * 0.48), y: Math.min(height - 48, height * 0.845) }, // Outer lane lower
    { x: leftApexX + width * 0.12, y: Math.min(height - 30, bottomY + 34) }, // Foreground return
    { x: leftApexX + width * 0.02, y: Math.min(height - 28, bottomY + 22) } // Closing into hairpin
  ];

  return { points, baseScale };
}

export function buildPathwayGeometry(
  width: number,
  height: number,
  copySafe?: CopySafeBox
): PathwayGeometry {
  const safeW = Math.max(320, width);
  const safeH = Math.max(320, height);
  const { points, baseScale } = computeControlPoints(safeW, safeH, copySafe);

  // Step 1: dense raw sampling to compute cumulative arc length
  const rawCount = 1024;
  const rawPts: Vec2[] = [];
  const cumLen: number[] = [0];
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < rawCount; i++) {
    const pt = catmullRomClosed(points, i / rawCount);
    rawPts.push(pt);
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
    if (i > 0) {
      const dx = pt.x - rawPts[i - 1].x;
      const dy = pt.y - rawPts[i - 1].y;
      cumLen.push(cumLen[i - 1] + Math.hypot(dx, dy));
    }
  }
  // Close loop length
  const closeDx = rawPts[0].x - rawPts[rawCount - 1].x;
  const closeDy = rawPts[0].y - rawPts[rawCount - 1].y;
  const totalLength = cumLen[rawCount - 1] + Math.hypot(closeDx, closeDy);
  cumLen.push(totalLength);

  // Step 2: uniform arc-length resampling
  const samples: PathwayPoint[] = [];
  let rawIdx = 0;

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    const targetDist = u * totalLength;
    while (rawIdx < rawCount - 1 && cumLen[rawIdx + 1] < targetDist) {
      rawIdx++;
    }
    const segLen = Math.max(1e-5, cumLen[rawIdx + 1] - cumLen[rawIdx]);
    const alpha = clamp((targetDist - cumLen[rawIdx]) / segLen, 0, 1);
    const pA = rawPts[rawIdx];
    const pB = rawPts[(rawIdx + 1) % rawCount];
    const x = pA.x + (pB.x - pA.x) * alpha;
    const y = pA.y + (pB.y - pA.y) * alpha;

    const yNorm = clamp((y - minY) / Math.max(1, maxY - minY), 0, 1);
    const depthScale = 0.76 + yNorm * 0.34; // subtle perspective: 0.76 top-right -> 1.10 bottom-left

    samples.push({
      x,
      y,
      tx: 1,
      ty: 0,
      nx: 0,
      ny: 1,
      depthScale,
      u
    });
  }

  // Step 3: compute smooth tangents & normals across resampled loop
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const next = samples[(i + 2) % SAMPLE_COUNT];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.max(1e-5, Math.hypot(dx, dy));
    const tx = dx / len;
    const ty = dy / len;
    samples[i].tx = tx;
    samples[i].ty = ty;
    samples[i].nx = -ty;
    samples[i].ny = tx;
  }

  // Step 4: companion aesthetic tracks & markers matching reference illustration
  const innerOffsets: Array<{ x: number; y: number }> = [];
  const outerOffsets: Array<{ x: number; y: number }> = [];
  const dashGuidePoints: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const s = samples[i];
    const ds = s.depthScale * baseScale;
    innerOffsets.push({
      x: s.x + s.nx * 10 * ds,
      y: s.y + s.ny * 10 * ds
    });
    outerOffsets.push({
      x: s.x - s.nx * 11 * ds,
      y: s.y - s.ny * 11 * ds
    });
    dashGuidePoints.push({
      x: s.x + s.nx * 20 * ds,
      y: s.y + s.ny * 20 * ds
    });
  }

  const markers: PathwayGeometry['markers'] = [];
  const markerStep = Math.floor(SAMPLE_COUNT / 22);
  for (let i = 4; i < SAMPLE_COUNT; i += markerStep) {
    const s = samples[i];
    const accent = i % (markerStep * 3) === 4;
    markers.push({
      x: s.x + s.nx * (accent ? 10 : -11) * s.depthScale * baseScale,
      y: s.y + s.ny * (accent ? 10 : -11) * s.depthScale * baseScale,
      radius: (accent ? 2.8 : 2.1) * s.depthScale * baseScale,
      accent,
      depthScale: s.depthScale
    });
  }

  return {
    width: safeW,
    height: safeH,
    baseScale,
    totalLength,
    samples,
    markers,
    innerOffsets,
    outerOffsets,
    dashGuidePoints
  };
}

export function samplePathway(geometry: PathwayGeometry, uRaw: number): PathwayPoint {
  const u = ((uRaw % 1) + 1) % 1;
  const scaled = u * SAMPLE_COUNT;
  const i0 = Math.floor(scaled) % SAMPLE_COUNT;
  const i1 = (i0 + 1) % SAMPLE_COUNT;
  const f = scaled - Math.floor(scaled);

  const a = geometry.samples[i0];
  const b = geometry.samples[i1];

  const tx = a.tx + (b.tx - a.tx) * f;
  const ty = a.ty + (b.ty - a.ty) * f;
  const tLen = Math.max(1e-5, Math.hypot(tx, ty));
  const utx = tx / tLen;
  const uty = ty / tLen;

  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    tx: utx,
    ty: uty,
    nx: -uty,
    ny: utx,
    depthScale: a.depthScale + (b.depthScale - a.depthScale) * f,
    u
  };
}
