import { useEffect, useRef } from 'react';

export interface ScrollReactiveThreadProps {
  color?: string;
  className?: string;
}

interface Point2D {
  x: number;
  y: number;
}

interface CubicSegment {
  p0: Point2D;
  c1: Point2D;
  c2: Point2D;
  p1: Point2D;
}

interface MasterKnot {
  baseX: number;
  baseY: number;
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  bendSign: number;
  omega: number;
  u: number;
  monoY: number;
}

interface SectionBounds {
  top: number;
  height: number;
}

interface WaypointSpec {
  section: 'home' | 'projects' | 'stack' | 'about' | 'contact' | 'footer';
  yFrac: number;
  xFrac: number;
  mobileXFrac?: number;
  compactXFrac?: number;
}

interface LayoutMetrics {
  viewW: number;
  viewH: number;
  isPhone: boolean;
  isCompactWidth: boolean;
  isShortViewport: boolean;
  arrowScale: number;
  minDisplacedX: number;
  maxDisplacedX: number;
  maxDeformX: number;
  maxDeformY: number;
}

// Organic path spanning the full portfolio: asymmetric loops, varied curvatures,
// resting in calm margins and weaving naturally between foreground blocks.
const WAYPOINTS: WaypointSpec[] = [
  // Hero (#home): airy entry and an asymmetric loop on the open right canvas
  { section: 'home', yFrac: 0.07, xFrac: 0.85, mobileXFrac: 0.88, compactXFrac: 0.87 },
  { section: 'home', yFrac: 0.21, xFrac: 0.77, mobileXFrac: 0.81, compactXFrac: 0.80 },
  { section: 'home', yFrac: 0.34, xFrac: 0.65, mobileXFrac: 0.72, compactXFrac: 0.72 },
  { section: 'home', yFrac: 0.47, xFrac: 0.76, mobileXFrac: 0.84, compactXFrac: 0.83 },
  { section: 'home', yFrac: 0.37, xFrac: 0.90, mobileXFrac: 0.92, compactXFrac: 0.92 },
  { section: 'home', yFrac: 0.22, xFrac: 0.86, mobileXFrac: 0.89, compactXFrac: 0.88 },
  { section: 'home', yFrac: 0.30, xFrac: 0.69, mobileXFrac: 0.74, compactXFrac: 0.75 },
  { section: 'home', yFrac: 0.56, xFrac: 0.60, mobileXFrac: 0.68, compactXFrac: 0.70 },
  { section: 'home', yFrac: 0.84, xFrac: 0.74, mobileXFrac: 0.84, compactXFrac: 0.83 },

  // Projects (#projects): wide arc by heading, right fold loop, sweeping diagonal to left loop
  { section: 'projects', yFrac: 0.07, xFrac: 0.89, mobileXFrac: 0.92 },
  { section: 'projects', yFrac: 0.20, xFrac: 0.79, mobileXFrac: 0.85 },
  { section: 'projects', yFrac: 0.34, xFrac: 0.92, mobileXFrac: 0.93 },
  { section: 'projects', yFrac: 0.47, xFrac: 0.83, mobileXFrac: 0.87 },
  { section: 'projects', yFrac: 0.58, xFrac: 0.14, mobileXFrac: 0.10 },
  { section: 'projects', yFrac: 0.69, xFrac: 0.07, mobileXFrac: 0.06 },
  { section: 'projects', yFrac: 0.77, xFrac: 0.18, mobileXFrac: 0.15 },
  { section: 'projects', yFrac: 0.66, xFrac: 0.22, mobileXFrac: 0.20 },
  { section: 'projects', yFrac: 0.62, xFrac: 0.11, mobileXFrac: 0.08 },
  { section: 'projects', yFrac: 0.89, xFrac: 0.26, mobileXFrac: 0.18 },

  // Stack (#stack): open right header loop, drifting down past stack cards into skill fall
  { section: 'stack', yFrac: 0.10, xFrac: 0.77, mobileXFrac: 0.84, compactXFrac: 0.84 },
  { section: 'stack', yFrac: 0.19, xFrac: 0.91, mobileXFrac: 0.93, compactXFrac: 0.93 },
  { section: 'stack', yFrac: 0.31, xFrac: 0.82, mobileXFrac: 0.86, compactXFrac: 0.86 },
  { section: 'stack', yFrac: 0.22, xFrac: 0.66, mobileXFrac: 0.71, compactXFrac: 0.77 },
  { section: 'stack', yFrac: 0.14, xFrac: 0.79, mobileXFrac: 0.83, compactXFrac: 0.84 },
  { section: 'stack', yFrac: 0.48, xFrac: 0.89, mobileXFrac: 0.92, compactXFrac: 0.92 },
  { section: 'stack', yFrac: 0.82, xFrac: 0.21, mobileXFrac: 0.14, compactXFrac: 0.14 },

  // About (#about): asymmetric S-curve weaving between the story and spec table
  { section: 'about', yFrac: 0.22, xFrac: 0.12, mobileXFrac: 0.08, compactXFrac: 0.09 },
  { section: 'about', yFrac: 0.50, xFrac: 0.49, mobileXFrac: 0.82, compactXFrac: 0.84 },
  { section: 'about', yFrac: 0.76, xFrac: 0.86, mobileXFrac: 0.89, compactXFrac: 0.90 },

  // Contact (#contact) & Footer: closing loop between intro/form and resting tail
  { section: 'contact', yFrac: 0.18, xFrac: 0.90, mobileXFrac: 0.92, compactXFrac: 0.92 },
  { section: 'contact', yFrac: 0.37, xFrac: 0.47, mobileXFrac: 0.18, compactXFrac: 0.15 },
  { section: 'contact', yFrac: 0.57, xFrac: 0.36, mobileXFrac: 0.11, compactXFrac: 0.09 },
  { section: 'contact', yFrac: 0.66, xFrac: 0.52, mobileXFrac: 0.24, compactXFrac: 0.20 },
  { section: 'contact', yFrac: 0.48, xFrac: 0.44, mobileXFrac: 0.16, compactXFrac: 0.13 },
  { section: 'contact', yFrac: 0.86, xFrac: 0.65, mobileXFrac: 0.78, compactXFrac: 0.80 },
  { section: 'footer', yFrac: 0.42, xFrac: 0.76, mobileXFrac: 0.84, compactXFrac: 0.84 }
];

const INITIAL_REST_KNOT_INDEX = 7; // Resting endpoint in Hero on initial page load
const CATMULL_ALPHA = 0.5; // Centripetal parameterization prevents cusps on tight loops
const REST_SETTLE_EPSILON = 0.04;
const TIP_SETTLE_EPSILON = 0.00015;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Converts a centripetal Catmull-Rom span (p0 -> p1 -> p2 -> p3) into an exact
 * SVG cubic Bezier segment from p1 to p2 with C1-continuous control handles.
 */
function catmullSpanToBezier(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D): CubicSegment {
  const t01 = Math.max(1e-3, Math.pow(dist(p0, p1), CATMULL_ALPHA));
  const t12 = Math.max(1e-3, Math.pow(dist(p1, p2), CATMULL_ALPHA));
  const t23 = Math.max(1e-3, Math.pow(dist(p2, p3), CATMULL_ALPHA));

  const m1x =
    p2.x - p1.x + t12 * ((p1.x - p0.x) / t01 - (p2.x - p0.x) / (t01 + t12));
  const m1y =
    p2.y - p1.y + t12 * ((p1.y - p0.y) / t01 - (p2.y - p0.y) / (t01 + t12));

  const m2x =
    p2.x - p1.x + t12 * ((p3.x - p2.x) / t23 - (p3.x - p1.x) / (t12 + t23));
  const m2y =
    p2.y - p1.y + t12 * ((p3.y - p2.y) / t23 - (p3.y - p1.y) / (t12 + t23));

  return {
    p0: p1,
    c1: { x: p1.x + m1x / 3, y: p1.y + m1y / 3 },
    c2: { x: p2.x - m2x / 3, y: p2.y - m2y / 3 },
    p1: p2
  };
}

function evalCubic(seg: CubicSegment, t: number): Point2D {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  const a = mt2 * mt;
  const b = 3 * mt2 * t;
  const c = 3 * mt * t2;
  const d = t2 * t;
  return {
    x: a * seg.p0.x + b * seg.c1.x + c * seg.c2.x + d * seg.p1.x,
    y: a * seg.p0.y + b * seg.c1.y + c * seg.c2.y + d * seg.p1.y
  };
}

/**
 * Splits a cubic Bezier at t in (0, 1] using De Casteljau's algorithm and returns
 * the left sub-curve ending at Tip plus the exact forward tangent angle in degrees.
 */
function sliceCubicAt(
  seg: CubicSegment,
  t: number
): { sub: CubicSegment; tip: Point2D; angleDeg: number } {
  const lerpPt = (a: Point2D, b: Point2D): Point2D => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t
  });

  const a = lerpPt(seg.p0, seg.c1);
  const b = lerpPt(seg.c1, seg.c2);
  const c = lerpPt(seg.c2, seg.p1);
  const d = lerpPt(a, b);
  const e = lerpPt(b, c);
  const tip = lerpPt(d, e);

  let tx = e.x - d.x;
  let ty = e.y - d.y;
  if (Math.hypot(tx, ty) < 1e-4) {
    tx = c.x - b.x;
    ty = c.y - b.y;
  }
  if (Math.hypot(tx, ty) < 1e-4) {
    tx = seg.p1.x - seg.p0.x;
    ty = seg.p1.y - seg.p0.y;
  }

  return {
    sub: { p0: seg.p0, c1: a, c2: d, p1: tip },
    tip,
    angleDeg: (Math.atan2(ty, tx) * 180) / Math.PI
  };
}

function estimateSegmentLength(seg: CubicSegment): number {
  const steps = 10;
  let length = 0;
  let prev = seg.p0;
  for (let i = 1; i <= steps; i++) {
    const curr = evalCubic(seg, i / steps);
    length += dist(prev, curr);
    prev = curr;
  }
  return Math.max(1, length);
}

function readSectionMap(viewH: number): Record<WaypointSpec['section'], SectionBounds> {
  const docH = Math.max(document.documentElement.scrollHeight, viewH);
  const scrollY = window.scrollY;
  const fallback: Record<WaypointSpec['section'], SectionBounds> = {
    home: { top: 0, height: docH * 0.2 },
    projects: { top: docH * 0.2, height: docH * 0.34 },
    stack: { top: docH * 0.54, height: docH * 0.2 },
    about: { top: docH * 0.74, height: docH * 0.12 },
    contact: { top: docH * 0.86, height: docH * 0.12 },
    footer: { top: docH * 0.98, height: docH * 0.02 }
  };

  const mapIds: Array<[WaypointSpec['section'], string]> = [
    ['home', '#home'],
    ['projects', '#projects'],
    ['stack', '#stack'],
    ['about', '#about'],
    ['contact', '#contact'],
    ['footer', 'footer']
  ];

  for (const [key, selector] of mapIds) {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    fallback[key] = {
      top: rect.top + scrollY,
      height: Math.max(40, rect.height)
    };
  }
  return fallback;
}

function isSingleColumnGrid(selector: string, maxWidthFallback: number, viewW: number): boolean {
  const el = document.querySelector<HTMLElement>(selector);
  if (el) {
    const cols = getComputedStyle(el).gridTemplateColumns.trim();
    if (cols && cols !== 'none') {
      return cols.split(/\s+/).length < 2;
    }
  }
  return viewW <= maxWidthFallback;
}

function measureDotsRightReserve(viewW: number): number {
  const dotsEl = document.querySelector<HTMLElement>('.dots');
  if (!dotsEl) return 0;
  const style = getComputedStyle(dotsEl);
  if (style.display === 'none' || style.visibility === 'hidden') return 0;
  const rect = dotsEl.getBoundingClientRect();
  if (rect.width <= 0) return 0;
  return Math.max(0, viewW - rect.left) + 18;
}

export default function ScrollReactiveThread({
  color = '#EDEAE2',
  className = ''
}: ScrollReactiveThreadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const glowPathRef = useRef<SVGPathElement | null>(null);
  const shadowPathRef = useRef<SVGPathElement | null>(null);
  const mainPathRef = useRef<SVGPathElement | null>(null);
  const texturePathRef = useRef<SVGPathElement | null>(null);
  const arrowGroupRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const glowPath = glowPathRef.current;
    const shadowPath = shadowPathRef.current;
    const mainPath = mainPathRef.current;
    const texturePath = texturePathRef.current;
    const arrowGroup = arrowGroupRef.current;
    if (!svg || !glowPath || !shadowPath || !mainPath || !texturePath || !arrowGroup) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    let metrics: LayoutMetrics = {
      viewW: svg.clientWidth || document.documentElement.clientWidth || window.innerWidth,
      viewH: svg.clientHeight || document.documentElement.clientHeight || window.innerHeight,
      isPhone: false,
      isCompactWidth: false,
      isShortViewport: false,
      arrowScale: 1,
      minDisplacedX: 14,
      maxDisplacedX: 1200,
      maxDeformX: 36,
      maxDeformY: 68
    };
    let docH = Math.max(document.documentElement.scrollHeight, metrics.viewH);
    let knots: MasterKnot[] = [];
    let segCumU: number[] = [];

    // Scroll & spring state (never triggers React re-renders)
    let lastScrollY = window.scrollY;
    let smoothedScrollVel = 0;
    let tipU = 0;
    let tipVel = 0;
    let arrowScaleLag = 1;
    let arrowAngleVel = 0;
    let prevAngleDeg: number | null = null;
    let rafId = 0;
    let resizeRafId = 0;
    let lastFrameTime = 0;
    let initialized = false;
    let disposed = false;

    const computeTargetU = (scrollY: number): number => {
      if (knots.length < 2) return 0.16;
      const restKnot = knots[INITIAL_REST_KNOT_INDEX] ?? knots[0];
      const lastKnot = knots[knots.length - 1];
      const { viewH, isShortViewport } = metrics;
      const maxScroll = Math.max(1, docH - viewH);
      const scrollFrac = clamp(scrollY / maxScroll, 0, 1);

      const minRatio = isShortViewport ? 0.28 : 0.35;
      const maxRatio = isShortViewport ? 0.62 : 0.68;
      const bottomMargin = isShortViewport ? Math.max(28, Math.round(viewH * 0.1)) : 58;
      const minStartY = viewH * minRatio;
      const maxStartY = Math.max(minStartY, Math.min(viewH * maxRatio, viewH - bottomMargin - 16));
      const startViewY = clamp(restKnot.baseY, minStartY, maxStartY);
      const endViewY = Math.max(startViewY, viewH - bottomMargin);
      const desiredDocY = clamp(
        scrollY + startViewY + (endViewY - startViewY) * scrollFrac,
        restKnot.monoY,
        lastKnot.monoY
      );

      for (let i = INITIAL_REST_KNOT_INDEX; i < knots.length - 1; i++) {
        const a = knots[i];
        const b = knots[i + 1];
        if (desiredDocY <= b.monoY) {
          const span = Math.max(1, b.monoY - a.monoY);
          const local = clamp((desiredDocY - a.monoY) / span, 0, 1);
          return a.u + (b.u - a.u) * local;
        }
      }
      return 1;
    };

    const rebuildPathLayout = () => {
      const viewW = Math.max(1, svg.clientWidth || document.documentElement.clientWidth || window.innerWidth);
      const viewH = Math.max(1, svg.clientHeight || document.documentElement.clientHeight || window.innerHeight);
      docH = Math.max(document.documentElement.scrollHeight, viewH);

      const isPhone = viewW <= 600;
      const isMobile = viewW <= 680;
      const isCompactWidth = viewW <= 900;
      const isShortViewport = viewH <= 640;
      const dotsRightReserve = measureDotsRightReserve(viewW);

      // Keep ultrawide (1920px+) paths anchored near the centered portfolio stage
      const canvasW =
        viewW > 1520 ? Math.min(viewW - 120, 1520 + (viewW - 1520) * 0.25) : viewW;
      const canvasLeft = (viewW - canvasW) / 2;

      const edgePad = viewW <= 375 ? 14 : isMobile ? 18 : isCompactWidth ? 24 : 32;
      const baseRightPad =
        dotsRightReserve > 0
          ? Math.max(48, dotsRightReserve)
          : viewW <= 375
            ? 16
            : isMobile
              ? 22
              : 28;
      const minBaseX = Math.max(edgePad, canvasLeft + edgePad);
      const maxBaseX = Math.max(
        minBaseX + 24,
        Math.min(viewW - baseRightPad, canvasLeft + canvasW - edgePad)
      );

      const minDisplacedX = viewW <= 420 ? 8 : isCompactWidth ? 12 : 16;
      const maxDisplacedX = Math.max(
        minDisplacedX + 24,
        viewW - (dotsRightReserve > 0 ? Math.max(24, dotsRightReserve - 4) : minDisplacedX)
      );

      metrics = {
        viewW,
        viewH,
        isPhone,
        isCompactWidth,
        isShortViewport,
        arrowScale: viewW <= 420 ? 0.78 : isMobile ? 0.84 : isCompactWidth ? 0.92 : 1,
        minDisplacedX,
        maxDisplacedX,
        maxDeformX: viewW <= 420 ? 14 : isPhone ? 20 : isCompactWidth ? 28 : 36,
        maxDeformY: isPhone
          ? Math.min(36, Math.round(viewH * 0.1))
          : isCompactWidth || isShortViewport
            ? Math.min(48, Math.round(viewH * 0.12))
            : 68
      };

      const sections = readSectionMap(viewH);
      const stackSingleCol = isSingleColumnGrid('#stack > .stack-split', 900, viewW);
      const aboutSingleCol = isSingleColumnGrid('#about .about-grid', 960, viewW);
      const contactSingleCol = isSingleColumnGrid('#contact .contact', 820, viewW);

      const resolveXFrac = (wp: WaypointSpec): number => {
        if (isMobile && wp.mobileXFrac !== undefined) return wp.mobileXFrac;
        switch (wp.section) {
          case 'stack':
            return stackSingleCol ? (wp.compactXFrac ?? wp.mobileXFrac ?? wp.xFrac) : wp.xFrac;
          case 'about':
            return aboutSingleCol ? (wp.compactXFrac ?? wp.mobileXFrac ?? wp.xFrac) : wp.xFrac;
          case 'contact':
            return contactSingleCol ? (wp.compactXFrac ?? wp.mobileXFrac ?? wp.xFrac) : wp.xFrac;
          case 'home':
          case 'projects':
          case 'footer':
            return isCompactWidth ? (wp.compactXFrac ?? wp.mobileXFrac ?? wp.xFrac) : wp.xFrac;
        }
      };

      const prevKnots = knots;
      const nextKnots: MasterKnot[] = WAYPOINTS.map((wp, index) => {
        const bounds = sections[wp.section];
        const xFrac = resolveXFrac(wp);
        const baseX = clamp(canvasLeft + xFrac * canvasW, minBaseX, maxBaseX);
        const baseY = bounds.top + wp.yFrac * bounds.height;
        const old = prevKnots[index];
        return {
          baseX,
          baseY,
          dx: old ? old.dx : 0,
          dy: old ? old.dy : 0,
          vx: old ? old.vx : 0,
          vy: old ? old.vy : 0,
          // Asymmetric alternating lateral bow profile per knot
          bendSign: Math.sin(index * 1.47 + 0.55),
          omega: 7.4 + (index % 5) * 0.9,
          u: 0,
          monoY: baseY
        };
      });

      // Compute arc-length parameterization & monotonic document-Y envelope on resting geometry
      const segLengths: number[] = [];
      let totalLen = 0;
      for (let i = 0; i < nextKnots.length - 1; i++) {
        const p0 = nextKnots[Math.max(0, i - 1)];
        const p1 = nextKnots[i];
        const p2 = nextKnots[i + 1];
        const p3 = nextKnots[Math.min(nextKnots.length - 1, i + 2)];
        const seg = catmullSpanToBezier(
          { x: p0.baseX, y: p0.baseY },
          { x: p1.baseX, y: p1.baseY },
          { x: p2.baseX, y: p2.baseY },
          { x: p3.baseX, y: p3.baseY }
        );
        const len = estimateSegmentLength(seg);
        segLengths.push(len);
        totalLen += len;
      }

      const cumU: number[] = [0];
      let acc = 0;
      for (let i = 0; i < segLengths.length; i++) {
        acc += segLengths[i];
        cumU.push(acc / Math.max(1, totalLen));
      }

      let runningMonoY = nextKnots[0]?.baseY ?? 0;
      for (let i = 0; i < nextKnots.length; i++) {
        nextKnots[i].u = cumU[i];
        if (i > 0) {
          runningMonoY = Math.max(runningMonoY + 4, nextKnots[i].baseY);
        }
        nextKnots[i].monoY = runningMonoY;
      }

      knots = nextKnots;
      segCumU = cumU;

      const strokeW = viewW <= 480 ? '1.35' : isMobile ? '1.45' : isCompactWidth ? '1.65' : '1.85';
      const glowW = viewW <= 480 ? '4.8' : isMobile ? '5.4' : isCompactWidth ? '6.0' : '6.6';
      const shadowW = viewW <= 480 ? '2.8' : isMobile ? '3.1' : isCompactWidth ? '3.4' : '3.8';
      const textureW = viewW <= 480 ? '0.6' : isMobile ? '0.65' : isCompactWidth ? '0.72' : '0.8';
      mainPath.setAttribute('stroke-width', strokeW);
      glowPath.setAttribute('stroke-width', glowW);
      shadowPath.setAttribute('stroke-width', shadowW);
      texturePath.setAttribute('stroke-width', textureW);

      const arrowStrokes = arrowGroup.querySelectorAll('path');
      arrowStrokes.forEach((node) => {
        const role = node.dataset.role;
        node.setAttribute(
          'stroke-width',
          role === 'glow' ? glowW : role === 'shadow' ? shadowW : strokeW
        );
      });

      if (!initialized) {
        tipU = computeTargetU(window.scrollY);
        lastScrollY = window.scrollY;
        initialized = true;
      }
    };

    const renderGeometry = (scrollY: number) => {
      if (knots.length < 2) return;

      const clampedU = clamp(tipU, 0.002, 1);
      let segIdx = segCumU.length - 2;
      for (let i = 0; i < segCumU.length - 1; i++) {
        if (clampedU <= segCumU[i + 1]) {
          segIdx = i;
          break;
        }
      }

      const u0 = segCumU[segIdx];
      const u1 = segCumU[segIdx + 1];
      const localT = clamp((clampedU - u0) / Math.max(1e-5, u1 - u0), 0.001, 1);

      const { minDisplacedX, maxDisplacedX, arrowScale } = metrics;
      const displaced: Point2D[] = knots.map((k) => ({
        x: clamp(k.baseX + k.dx, minDisplacedX, maxDisplacedX),
        y: k.baseY + k.dy - scrollY
      }));

      const parts: string[] = [`M ${displaced[0].x.toFixed(1)} ${displaced[0].y.toFixed(1)}`];
      let tipPoint: Point2D = displaced[0];
      let tipAngleDeg = 90;

      for (let i = 0; i <= segIdx; i++) {
        const p0 = displaced[Math.max(0, i - 1)];
        const p1 = displaced[i];
        const p2 = displaced[i + 1];
        const p3 = displaced[Math.min(displaced.length - 1, i + 2)];
        const seg = catmullSpanToBezier(p0, p1, p2, p3);

        if (i < segIdx) {
          parts.push(
            `C ${seg.c1.x.toFixed(1)} ${seg.c1.y.toFixed(1)}, ${seg.c2.x.toFixed(1)} ${seg.c2.y.toFixed(1)}, ${seg.p1.x.toFixed(1)} ${seg.p1.y.toFixed(1)}`
          );
        } else {
          const sliced = sliceCubicAt(seg, localT);
          const s = sliced.sub;
          parts.push(
            `C ${s.c1.x.toFixed(1)} ${s.c1.y.toFixed(1)}, ${s.c2.x.toFixed(1)} ${s.c2.y.toFixed(1)}, ${s.p1.x.toFixed(1)} ${s.p1.y.toFixed(1)}`
          );
          tipPoint = sliced.tip;
          tipAngleDeg = sliced.angleDeg;
        }
      }

      const d = parts.join(' ');
      glowPath.setAttribute('d', d);
      shadowPath.setAttribute('d', d);
      mainPath.setAttribute('d', d);
      texturePath.setAttribute('d', d);

      // Smooth unwrap of angle across -180 / +180 boundary for subtle recoil lag
      if (prevAngleDeg === null) prevAngleDeg = tipAngleDeg;
      let deltaAngle = tipAngleDeg - prevAngleDeg;
      while (deltaAngle > 180) deltaAngle -= 360;
      while (deltaAngle < -180) deltaAngle += 360;
      prevAngleDeg += deltaAngle;

      const stretchX = arrowScale * clamp(arrowScaleLag, 0.9, 1.12);
      const stretchY = arrowScale * clamp(2 - arrowScaleLag, 0.92, 1.08);
      const displayAngle = tipAngleDeg + clamp(arrowAngleVel * 0.015, -6, 6);

      arrowGroup.setAttribute(
        'transform',
        `translate(${tipPoint.x.toFixed(2)}, ${tipPoint.y.toFixed(2)}) rotate(${displayAngle.toFixed(2)}) scale(${stretchX.toFixed(3)}, ${stretchY.toFixed(3)})`
      );
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed) return;
      const dt = lastFrameTime ? clamp((now - lastFrameTime) / 1000, 0.001, 0.033) : 1 / 60;
      lastFrameTime = now;

      const scrollY = window.scrollY;

      if (reducedMotion) {
        tipU = computeTargetU(scrollY);
        tipVel = 0;
        arrowScaleLag = 1;
        arrowAngleVel = 0;
        for (const k of knots) {
          k.dx = 0;
          k.dy = 0;
          k.vx = 0;
          k.vy = 0;
        }
        renderGeometry(scrollY);
        lastFrameTime = 0;
        return;
      }

      // Measure scroll velocity in px/sec and smooth fast trackpad/wheel jitter
      const rawVel = (scrollY - lastScrollY) / dt;
      lastScrollY = scrollY;
      const velFilter = 1 - Math.exp(-dt * 16);
      smoothedScrollVel += (rawVel - smoothedScrollVel) * velFilter;

      // Normalized scroll impulse in (-1, 1); faster scrolling yields stronger elastic bow
      const impulse = Math.tanh(smoothedScrollVel / 1450);

      // 1. Damped elastic spring on endpoint progression (produces natural lag & recoil on reversal)
      const targetU = computeTargetU(scrollY);
      const omegaTip = 9.0;
      const zetaTip = 0.72;
      const tipAcc = omegaTip * omegaTip * (targetU - tipU) - 2 * zetaTip * omegaTip * tipVel;
      tipVel += tipAcc * dt;
      tipU = clamp(tipU + tipVel * dt, 0.002, 1);

      // Subtle arrowhead stretch/recoil response tied to tip speed
      const targetScaleLag = 1 + Math.abs(impulse) * 0.08 - (impulse < 0 ? 0.03 : 0);
      arrowScaleLag += (targetScaleLag - arrowScaleLag) * (1 - Math.exp(-dt * 12));
      arrowAngleVel += (smoothedScrollVel - arrowAngleVel) * (1 - Math.exp(-dt * 10));

      // 2. Per-knot spring physics: curves retain momentum on reversal before bending back
      const { maxDeformX, maxDeformY } = metrics;
      let maxEnergy = Math.abs(tipU - targetU) + Math.abs(tipVel) * 0.05;

      for (let i = 0; i < knots.length; i++) {
        const k = knots[i];
        // Concentrate elastic whip around the active moving endpoint & visible band
        const distFromTip = Math.abs(k.u - tipU);
        const envelope = Math.exp(-distFromTip * 4.8);
        const waveBias = 0.65 + 0.35 * Math.cos(i * 1.15);

        // Downward scroll stretches curves trailing upward; upward reversal rebounds downward
        const targetDy =
          -impulse * (maxDeformY * envelope + 12) * waveBias +
          Math.abs(impulse) * 12 * Math.sin(i * 1.8) * envelope;
        const targetDx = impulse * k.bendSign * (maxDeformX * envelope + 8);

        const stiffness = k.omega * k.omega;
        const damping = 2 * 0.56 * k.omega;

        const ax = stiffness * (targetDx - k.dx) - damping * k.vx;
        const ay = stiffness * (targetDy - k.dy) - damping * k.vy;

        k.vx += ax * dt;
        k.vy += ay * dt;
        k.dx += k.vx * dt;
        k.dy += k.vy * dt;

        maxEnergy = Math.max(
          maxEnergy,
          Math.abs(k.dx),
          Math.abs(k.dy),
          Math.abs(k.vx) * 0.04,
          Math.abs(k.vy) * 0.04
        );
      }

      renderGeometry(scrollY);

      const stillScrolling = Math.abs(smoothedScrollVel) > 2.5 || Math.abs(tipU - targetU) > TIP_SETTLE_EPSILON;
      const stillSprings = maxEnergy > REST_SETTLE_EPSILON;

      if (stillScrolling || stillSprings) {
        rafId = requestAnimationFrame(tick);
      } else {
        // Snap sub-pixel noise cleanly to exact resting state and sleep rAF
        for (const k of knots) {
          k.dx = 0;
          k.dy = 0;
          k.vx = 0;
          k.vy = 0;
        }
        tipU = targetU;
        tipVel = 0;
        smoothedScrollVel = 0;
        arrowScaleLag = 1;
        arrowAngleVel = 0;
        renderGeometry(scrollY);
        lastFrameTime = 0;
      }
    };

    const wake = () => {
      if (disposed) return;
      if (reducedMotion) {
        tipU = computeTargetU(window.scrollY);
        renderGeometry(window.scrollY);
        return;
      }
      if (!rafId && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const applyResize = () => {
      if (disposed) return;
      rebuildPathLayout();
      lastScrollY = window.scrollY;
      if (reducedMotion) {
        tipU = computeTargetU(lastScrollY);
      }
      renderGeometry(lastScrollY);
      wake();
    };

    const scheduleResize = () => {
      if (disposed || resizeRafId) return;
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        applyResize();
      });
    };

    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastFrameTime = 0;
      wake();
    };

    const onVisibilityChange = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
        lastFrameTime = 0;
      } else if (!document.hidden) {
        lastScrollY = window.scrollY;
        wake();
      }
    };

    rebuildPathLayout();
    renderGeometry(window.scrollY);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleResize) : null;
    if (resizeObserver) {
      resizeObserver.observe(document.documentElement);
      resizeObserver.observe(document.body);
      for (const selector of ['#home', '#projects', '#stack', '#about', '#contact', 'footer']) {
        const el = document.querySelector<HTMLElement>(selector);
        if (el) resizeObserver.observe(el);
      }
    }

    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', scheduleResize, { passive: true });
    window.addEventListener('orientationchange', scheduleResize, { passive: true });
    window.visualViewport?.addEventListener('resize', scheduleResize, { passive: true });
    motionQuery.addEventListener('change', onMotionChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.fonts?.ready.then(() => {
      if (!disposed) scheduleResize();
    });

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', scheduleResize);
      window.removeEventListener('orientationchange', scheduleResize);
      window.visualViewport?.removeEventListener('resize', scheduleResize);
      motionQuery.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      className={`scroll-reactive-thread ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    >
      {/* Subtle luminous off-white ambient glow */}
      <path
        ref={glowPathRef}
        fill="none"
        stroke={color}
        strokeOpacity="0.22"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Delicate slate-teal relief halo so #EDEAE2 stays crisp on light pearl/ivory sections */}
      <path
        ref={shadowPathRef}
        fill="none"
        stroke="#0B3048"
        strokeOpacity="0.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Primary organic off-white thread */}
      <path
        ref={mainPathRef}
        fill="none"
        stroke={color}
        strokeOpacity="0.96"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Restrained hand-drawn fiber texture */}
      <path
        ref={texturePathRef}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.34"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="19 8 5 12 28 9"
      />
      {/* Custom two-stroke irregular hand-drawn arrowhead anchored at endpoint (0, 0) */}
      <g ref={arrowGroupRef}>
        <path
          data-role="glow"
          d="M -11.2 -6.3 Q -5.3 -2.5 0.35 -0.1"
          fill="none"
          stroke={color}
          strokeOpacity="0.22"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          data-role="glow"
          d="M -9.8 6.8 Q -4.6 3.1 0.2 0.2"
          fill="none"
          stroke={color}
          strokeOpacity="0.22"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          data-role="shadow"
          d="M -11.2 -6.3 Q -5.3 -2.5 0.35 -0.1"
          fill="none"
          stroke="#0B3048"
          strokeOpacity="0.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          data-role="shadow"
          d="M -9.8 6.8 Q -4.6 3.1 0.2 0.2"
          fill="none"
          stroke="#0B3048"
          strokeOpacity="0.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          data-role="main"
          d="M -11.2 -6.3 Q -5.3 -2.5 0.35 -0.1"
          fill="none"
          stroke={color}
          strokeOpacity="0.98"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          data-role="main"
          d="M -9.8 6.8 Q -4.6 3.1 0.2 0.2"
          fill="none"
          stroke={color}
          strokeOpacity="0.98"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
