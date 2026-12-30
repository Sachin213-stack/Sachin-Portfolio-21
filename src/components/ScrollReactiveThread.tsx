import { useEffect, useRef, useState } from 'react';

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

// Flowing C2 ribbon waypoints after the dynamically anchored Hero "Explore Projects" button.
// Wide, generous arcs replace tight hairpins for smooth, effortless curvature.
const DOWNSTREAM_WAYPOINTS: WaypointSpec[] = [
  // Projects (#projects): broad right margin sweep gliding gently left into a soft lower arc
  { section: 'projects', yFrac: 0.08, xFrac: 0.87, mobileXFrac: 0.91 },
  { section: 'projects', yFrac: 0.24, xFrac: 0.93, mobileXFrac: 0.94 },
  { section: 'projects', yFrac: 0.41, xFrac: 0.78, mobileXFrac: 0.86 },
  { section: 'projects', yFrac: 0.56, xFrac: 0.22, mobileXFrac: 0.14 },
  { section: 'projects', yFrac: 0.72, xFrac: 0.08, mobileXFrac: 0.07 },
  { section: 'projects', yFrac: 0.88, xFrac: 0.24, mobileXFrac: 0.16 },

  // Stack (#stack): open sweeping S-arc along the right margin drifting gently leftward
  { section: 'stack', yFrac: 0.12, xFrac: 0.76, mobileXFrac: 0.86, compactXFrac: 0.85 },
  { section: 'stack', yFrac: 0.30, xFrac: 0.92, mobileXFrac: 0.94, compactXFrac: 0.93 },
  { section: 'stack', yFrac: 0.52, xFrac: 0.84, mobileXFrac: 0.88, compactXFrac: 0.88 },
  { section: 'stack', yFrac: 0.74, xFrac: 0.32, mobileXFrac: 0.20, compactXFrac: 0.22 },
  { section: 'stack', yFrac: 0.90, xFrac: 0.14, mobileXFrac: 0.10, compactXFrac: 0.11 },

  // About (#about): single fluid S-curve weaving through the center breathing space
  { section: 'about', yFrac: 0.24, xFrac: 0.14, mobileXFrac: 0.10, compactXFrac: 0.11 },
  { section: 'about', yFrac: 0.52, xFrac: 0.50, mobileXFrac: 0.80, compactXFrac: 0.82 },
  { section: 'about', yFrac: 0.79, xFrac: 0.84, mobileXFrac: 0.89, compactXFrac: 0.90 },

  // Contact (#contact) & Footer: wide languid closing wave
  { section: 'contact', yFrac: 0.20, xFrac: 0.86, mobileXFrac: 0.91, compactXFrac: 0.90 },
  { section: 'contact', yFrac: 0.44, xFrac: 0.46, mobileXFrac: 0.16, compactXFrac: 0.15 },
  { section: 'contact', yFrac: 0.68, xFrac: 0.36, mobileXFrac: 0.12, compactXFrac: 0.11 },
  { section: 'contact', yFrac: 0.88, xFrac: 0.62, mobileXFrac: 0.76, compactXFrac: 0.78 },
  { section: 'footer', yFrac: 0.46, xFrac: 0.76, mobileXFrac: 0.84, compactXFrac: 0.84 }
];

const HERO_REST_SPAN_INDEX = 4; // Resting arrowhead end inside Hero on initial load
const REST_SETTLE_EPSILON = 0.04;
const TIP_SETTLE_EPSILON = 0.00015;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Converts a polyline of knots into exact C2-continuous clamped uniform cubic
 * B-spline Bezier segments. Repeating the first and last knots guarantees exact
 * attachment to the "Explore Projects" button and smooth curvature everywhere.
 */
function buildBSplineSegments(pts: Point2D[]): CubicSegment[] {
  const n = pts.length;
  if (n < 2) return [];
  const padded: Point2D[] = [pts[0], pts[0], ...pts, pts[n - 1], pts[n - 1]];
  const segments: CubicSegment[] = [];
  for (let i = 0; i < padded.length - 3; i++) {
    const p0 = padded[i];
    const p1 = padded[i + 1];
    const p2 = padded[i + 2];
    const p3 = padded[i + 3];
    segments.push({
      p0: {
        x: (p0.x + 4 * p1.x + p2.x) / 6,
        y: (p0.y + 4 * p1.y + p2.y) / 6
      },
      c1: {
        x: (4 * p1.x + 2 * p2.x) / 6,
        y: (4 * p1.y + 2 * p2.y) / 6
      },
      c2: {
        x: (2 * p1.x + 4 * p2.x) / 6,
        y: (2 * p1.y + 4 * p2.y) / 6
      },
      p1: {
        x: (p1.x + 4 * p2.x + p3.x) / 6,
        y: (p1.y + 4 * p2.y + p3.y) / 6
      }
    });
  }
  return segments;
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

function measureDocumentHeight(svg: SVGSVGElement, minHeight: number): number {
  const bodyRect = document.body.getBoundingClientRect();
  const footer = document.querySelector<HTMLElement>('footer');
  if (footer) {
    const footerBottom = Math.ceil(footer.getBoundingClientRect().bottom - bodyRect.top);
    if (footerBottom > 0) return Math.max(minHeight, footerBottom);
  }
  const prevH = svg.style.height;
  svg.style.height = '0px';
  const measured = Math.ceil(
    Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)
  );
  svg.style.height = prevH;
  return Math.max(minHeight, measured);
}

function readSectionMap(
  docH: number,
  bodyRectTop: number
): Record<WaypointSpec['section'], SectionBounds> {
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
      top: rect.top - bodyRectTop,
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
  color = '#A4F042',
  className = ''
}: ScrollReactiveThreadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const glowPathRef = useRef<SVGPathElement | null>(null);
  const glowCorePathRef = useRef<SVGPathElement | null>(null);
  const shadowPathRef = useRef<SVGPathElement | null>(null);
  const mainPathRef = useRef<SVGPathElement | null>(null);
  const texturePathRef = useRef<SVGPathElement | null>(null);
  const arrowGroupRef = useRef<SVGGElement | null>(null);
  const [useBlurGlow, setUseBlurGlow] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(hover: hover) and (pointer: fine)').matches
      : true
  );

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const syncGlow = () => setUseBlurGlow(finePointer.matches);
    syncGlow();
    finePointer.addEventListener('change', syncGlow);
    return () => finePointer.removeEventListener('change', syncGlow);
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    const glowPath = glowPathRef.current;
    const glowCorePath = glowCorePathRef.current;
    const shadowPath = shadowPathRef.current;
    const mainPath = mainPathRef.current;
    const texturePath = texturePathRef.current;
    const arrowGroup = arrowGroupRef.current;
    if (!svg || !glowPath || !shadowPath || !mainPath || !texturePath || !arrowGroup) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const touchQuery = window.matchMedia('(hover: none) and (pointer: coarse)');
    let reducedMotion = motionQuery.matches;

    let stableViewH = Math.max(1, window.innerHeight || document.documentElement.clientHeight);
    let lastLayoutW = 0;
    let lastDocH = 0;
    let lastBtnLeft = 0;
    let lastBtnBottom = 0;
    let lastBtnWidth = 0;
    let metrics: LayoutMetrics = {
      viewW: Math.max(1, svg.getBoundingClientRect().width || document.documentElement.clientWidth || window.innerWidth),
      viewH: stableViewH,
      isPhone: false,
      isCompactWidth: false,
      isShortViewport: false,
      arrowScale: 1,
      minDisplacedX: 14,
      maxDisplacedX: 1200,
      maxDeformX: 36,
      maxDeformY: 68
    };
    let docH = measureDocumentHeight(svg, stableViewH);
    let knots: MasterKnot[] = [];
    let segCumU: number[] = [];
    let segMonoY: number[] = [];
    let restSpanIndex = HERO_REST_SPAN_INDEX;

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
    let pendingForceResize = false;
    let lastFrameTime = 0;
    let initialized = false;
    let disposed = false;

    const computeTargetU = (scrollY: number): number => {
      if (segCumU.length < 2 || segMonoY.length < 2) return 0.14;
      const safeRestIdx = clamp(restSpanIndex, 0, segCumU.length - 2);
      const restMonoY = segMonoY[safeRestIdx] ?? 0;
      const lastMonoY = segMonoY[segMonoY.length - 1] ?? restMonoY;
      const { viewH, isShortViewport } = metrics;
      const maxScroll = Math.max(1, docH - viewH);
      const scrollFrac = clamp(scrollY / maxScroll, 0, 1);

      const minRatio = isShortViewport ? 0.34 : 0.42;
      const maxRatio = isShortViewport ? 0.78 : 0.84;
      const bottomMargin = isShortViewport ? Math.max(28, Math.round(viewH * 0.1)) : 62;
      const minStartY = viewH * minRatio;
      const maxStartY = Math.max(minStartY, Math.min(viewH * maxRatio, viewH - bottomMargin - 16));
      const startViewY = clamp(restMonoY, minStartY, maxStartY);
      const endViewY = Math.max(startViewY, viewH - bottomMargin);
      const desiredDocY = clamp(
        scrollY + startViewY + (endViewY - startViewY) * scrollFrac,
        restMonoY,
        lastMonoY
      );

      for (let i = safeRestIdx; i < segMonoY.length - 1; i++) {
        const y0 = segMonoY[i];
        const y1 = segMonoY[i + 1];
        if (desiredDocY <= y1) {
          const span = Math.max(1, y1 - y0);
          const local = clamp((desiredDocY - y0) / span, 0, 1);
          return segCumU[i] + (segCumU[i + 1] - segCumU[i]) * local;
        }
      }
      return 1;
    };

    const rebuildPathLayout = () => {
      const isTouch = touchQuery.matches;
      const viewW = Math.max(
        1,
        svg.getBoundingClientRect().width || document.documentElement.clientWidth || window.innerWidth
      );
      const liveViewH = Math.max(1, window.innerHeight || document.documentElement.clientHeight);
      if (!initialized || !isTouch || Math.abs(viewW - lastLayoutW) > 1) {
        stableViewH = liveViewH;
      }
      const viewH = stableViewH;
      docH = measureDocumentHeight(svg, viewH);
      lastLayoutW = viewW;
      lastDocH = docH;

      svg.style.height = `${docH}px`;
      svg.setAttribute('viewBox', `0 0 ${viewW} ${docH}`);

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

      const touchScale = isTouch ? 0.35 : 1;
      metrics = {
        viewW,
        viewH,
        isPhone,
        isCompactWidth,
        isShortViewport,
        arrowScale: viewW <= 420 ? 0.78 : isMobile ? 0.84 : isCompactWidth ? 0.92 : 1,
        minDisplacedX,
        maxDisplacedX,
        maxDeformX: (viewW <= 420 ? 10 : isPhone ? 14 : isCompactWidth ? 20 : 26) * touchScale,
        maxDeformY: (isPhone
          ? Math.min(26, Math.round(viewH * 0.08))
          : isCompactWidth || isShortViewport
            ? Math.min(34, Math.round(viewH * 0.1))
            : 46) * touchScale
      };

      const bodyRect = document.body.getBoundingClientRect();
      const sections = readSectionMap(docH, bodyRect.top);
      const home = sections.home;
      const stackSingleCol = isSingleColumnGrid('#stack > .stack-split', 900, viewW);
      const aboutSingleCol = isSingleColumnGrid('#about .about-grid', 960, viewW);
      const contactSingleCol = isSingleColumnGrid('#contact .contact', 820, viewW);

      // Anchor origin solidly inside the Hero "Explore Projects" button in pure document coords
      const exploreBtn = document.querySelector<HTMLElement>('.hero .btn-lime');
      let heroPts: Point2D[];
      if (exploreBtn) {
        const br = exploreBtn.getBoundingClientRect();
        const btnLeft = br.left - bodyRect.left;
        const btnRight = br.right - bodyRect.left;
        const btnBottom = br.bottom - bodyRect.top;
        lastBtnLeft = btnLeft;
        lastBtnBottom = btnBottom;
        lastBtnWidth = br.width;

        const anchorX = isCompactWidth && !isShortViewport
          ? clamp(btnLeft + br.width * 0.82, minBaseX, maxBaseX)
          : clamp(btnRight - 18, minBaseX, maxBaseX);
        const anchorY = btnBottom - 9;

        if (isCompactWidth && !isShortViewport) {
          // Stacked tablet/phone: arc cleanly off Explore Projects to the open right margin
          heroPts = [
            { x: anchorX, y: anchorY },
            { x: clamp(btnRight + 10, minBaseX, maxBaseX), y: anchorY + 38 },
            { x: clamp(canvasLeft + canvasW * 0.88, minBaseX, maxBaseX), y: anchorY + 86 },
            { x: clamp(canvasLeft + canvasW * 0.90, minBaseX, maxBaseX), y: Math.max(anchorY + 170, home.top + home.height * 0.60) },
            { x: clamp(canvasLeft + canvasW * 0.82, minBaseX, maxBaseX), y: home.top + home.height * 0.80 },
            { x: clamp(canvasLeft + canvasW * 0.88, minBaseX, maxBaseX), y: home.top + home.height * 0.94 }
          ];
        } else if (isShortViewport && isCompactWidth) {
          // Landscape phone: gentle low ribbon underneath CTAs toward the portrait
          heroPts = [
            { x: anchorX, y: anchorY },
            { x: clamp(btnRight + 18, minBaseX, maxBaseX), y: anchorY + 26 },
            { x: clamp(canvasLeft + canvasW * 0.36, minBaseX, maxBaseX), y: Math.min(home.top + home.height * 0.88, anchorY + 62) },
            { x: clamp(canvasLeft + canvasW * 0.52, minBaseX, maxBaseX), y: home.top + home.height * 0.78 },
            { x: clamp(canvasLeft + canvasW * 0.62, minBaseX, maxBaseX), y: home.top + home.height * 0.86 },
            { x: clamp(canvasLeft + canvasW * 0.74, minBaseX, maxBaseX), y: home.top + home.height * 0.95 }
          ];
        } else {
          // Desktop / laptop / wide / tablet landscape: sweeping C2 S-curve into the open center canyon
          const openMidX = clamp(canvasLeft + canvasW * 0.35, minBaseX, maxBaseX);
          const openArchX = clamp(canvasLeft + canvasW * 0.45, minBaseX, maxBaseX);
          const restX = clamp(canvasLeft + canvasW * 0.56, minBaseX, maxBaseX);
          const exitX = clamp(canvasLeft + canvasW * 0.70, minBaseX, maxBaseX);
          heroPts = [
            { x: anchorX, y: anchorY },
            { x: clamp(btnRight + 22, minBaseX, maxBaseX), y: anchorY + 38 },
            { x: Math.max(btnRight + 70, openMidX), y: Math.min(home.top + home.height * 0.88, anchorY + 118) },
            { x: openArchX, y: home.top + home.height * 0.72 },
            { x: restX, y: home.top + home.height * 0.79 },
            { x: exitX, y: home.top + home.height * 0.94 }
          ];
        }
      } else {
        heroPts = [
          { x: clamp(canvasLeft + canvasW * 0.14, minBaseX, maxBaseX), y: home.top + home.height * 0.70 },
          { x: clamp(canvasLeft + canvasW * 0.28, minBaseX, maxBaseX), y: home.top + home.height * 0.82 },
          { x: clamp(canvasLeft + canvasW * 0.44, minBaseX, maxBaseX), y: home.top + home.height * 0.72 },
          { x: clamp(canvasLeft + canvasW * 0.56, minBaseX, maxBaseX), y: home.top + home.height * 0.79 },
          { x: clamp(canvasLeft + canvasW * 0.70, minBaseX, maxBaseX), y: home.top + home.height * 0.94 }
        ];
      }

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

      const rawPts: Point2D[] = [
        ...heroPts,
        ...DOWNSTREAM_WAYPOINTS.map((wp) => {
          const bounds = sections[wp.section];
          const xFrac = resolveXFrac(wp);
          return {
            x: clamp(canvasLeft + xFrac * canvasW, minBaseX, maxBaseX),
            y: bounds.top + wp.yFrac * bounds.height
          };
        })
      ];

      const prevKnots = knots;
      const nextKnots: MasterKnot[] = rawPts.map((pt, index) => {
        const old = prevKnots[index];
        const locked = index === 0 || (isTouch && index <= 1);
        return {
          baseX: pt.x,
          baseY: pt.y,
          // Keep the button anchor (and initial exit tangent on touch) welded at (0, 0)
          dx: locked ? 0 : (old ? old.dx : 0),
          dy: locked ? 0 : (old ? old.dy : 0),
          vx: locked ? 0 : (old ? old.vx : 0),
          vy: locked ? 0 : (old ? old.vy : 0),
          bendSign: Math.sin(index * 0.72 + 0.4),
          omega: 6.8 + (index % 4) * 0.75,
          u: 0,
          monoY: pt.y
        };
      });

      // Compute C2 B-spline arc-length parameterization & monotonic document-Y envelope
      const baseSegs = buildBSplineSegments(nextKnots.map((k) => ({ x: k.baseX, y: k.baseY })));
      const segLengths = baseSegs.map(estimateSegmentLength);
      const totalLen = Math.max(1, segLengths.reduce((sum, l) => sum + l, 0));

      const cumU: number[] = [0];
      let acc = 0;
      for (let i = 0; i < segLengths.length; i++) {
        acc += segLengths[i];
        cumU.push(acc / totalLen);
      }

      const nextMonoY: number[] = [baseSegs[0]?.p0.y ?? 0];
      let runningMonoY = nextMonoY[0];
      for (let i = 0; i < baseSegs.length; i++) {
        runningMonoY = Math.max(runningMonoY + 4, baseSegs[i].p1.y);
        nextMonoY.push(runningMonoY);
      }

      // Store per-knot approximate u for smooth spring envelope weighting
      for (let i = 0; i < nextKnots.length; i++) {
        nextKnots[i].u = cumU[Math.min(i + 1, cumU.length - 1)] ?? 1;
        nextKnots[i].monoY = nextMonoY[Math.min(i + 1, nextMonoY.length - 1)] ?? nextKnots[i].baseY;
      }

      knots = nextKnots;
      segCumU = cumU;
      segMonoY = nextMonoY;
      restSpanIndex = clamp(heroPts.length - 1, 1, Math.max(1, baseSegs.length - 2));

      const strokeW = viewW <= 480 ? '1.5' : isMobile ? '1.6' : isCompactWidth ? '1.85' : '2.1';
      const glowW = viewW <= 480 ? '7.2' : isMobile ? '8.0' : isCompactWidth ? '8.4' : '9.2';
      const glowCoreW = viewW <= 480 ? '4.4' : isMobile ? '4.8' : isCompactWidth ? '5.2' : '5.6';
      const shadowW = viewW <= 480 ? '2.6' : isMobile ? '2.8' : isCompactWidth ? '3.1' : '3.5';
      const textureW = viewW <= 480 ? '0.65' : isMobile ? '0.7' : isCompactWidth ? '0.8' : '0.9';
      mainPath.setAttribute('stroke-width', strokeW);
      glowPath.setAttribute('stroke-width', glowW);
      if (glowCorePath) glowCorePath.setAttribute('stroke-width', glowCoreW);
      shadowPath.setAttribute('stroke-width', shadowW);
      texturePath.setAttribute('stroke-width', textureW);

      const arrowStrokes = arrowGroup.querySelectorAll('path');
      arrowStrokes.forEach((node) => {
        const role = node.dataset.role;
        node.setAttribute(
          'stroke-width',
          role === 'glow' ? glowW : role === 'glow-core' ? glowCoreW : role === 'shadow' ? shadowW : strokeW
        );
      });

      if (!initialized) {
        tipU = computeTargetU(window.scrollY);
        lastScrollY = window.scrollY;
        initialized = true;
      }
    };

    const renderGeometry = () => {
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

      const isTouch = touchQuery.matches;
      const { minDisplacedX, maxDisplacedX, arrowScale, isCompactWidth, isShortViewport } = metrics;
      const displaced: Point2D[] = knots.map((k, index) => {
        const locked = index === 0 || (isTouch && index <= 1);
        return {
          x: locked ? k.baseX : clamp(k.baseX + k.dx, minDisplacedX, maxDisplacedX),
          y: locked ? k.baseY : k.baseY + k.dy
        };
      });

      // On desktop, follow live 3D scroll-depth transforms on .hero .btn-lime so the knot never detaches
      if (!isTouch && knots.length >= 2 && window.scrollY < Math.max(metrics.viewH * 1.4, knots[0].baseY + 240)) {
        const exploreBtn = document.querySelector<HTMLElement>('.hero .btn-lime');
        if (exploreBtn) {
          const bodyRect = document.body.getBoundingClientRect();
          const br = exploreBtn.getBoundingClientRect();
          if (br.width > 0 && br.height > 0) {
            const liveInsetY = clamp(br.height * 0.22, 6, 10);
            const liveX = isCompactWidth && !isShortViewport
              ? clamp(br.left - bodyRect.left + br.width * 0.82, minDisplacedX, maxDisplacedX)
              : clamp(br.right - bodyRect.left - Math.min(18, br.width * 0.14), minDisplacedX, maxDisplacedX);
            const liveY = br.bottom - bodyRect.top - liveInsetY;
            const dx0 = liveX - knots[0].baseX;
            const dy0 = liveY - knots[0].baseY;
            displaced[0] = { x: liveX, y: liveY };
            if (Math.abs(dx0) > 0.1 || Math.abs(dy0) > 0.1) {
              displaced[1] = {
                x: clamp(displaced[1].x + dx0 * 0.5, minDisplacedX, maxDisplacedX),
                y: displaced[1].y + dy0 * 0.5
              };
            }
          }
        }
      }

      const segs = buildBSplineSegments(displaced);
      if (!segs.length) return;
      const safeSegIdx = clamp(segIdx, 0, segs.length - 1);

      const parts: string[] = [`M ${segs[0].p0.x.toFixed(1)} ${segs[0].p0.y.toFixed(1)}`];
      let tipPoint: Point2D = segs[0].p0;
      let tipAngleDeg = 90;

      for (let i = 0; i <= safeSegIdx; i++) {
        const seg = segs[i];
        if (i < safeSegIdx) {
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
      if (glowCorePath) glowCorePath.setAttribute('d', d);
      shadowPath.setAttribute('d', d);
      mainPath.setAttribute('d', d);
      texturePath.setAttribute('d', d);

      // Smooth unwrap of angle across -180 / +180 boundary for subtle recoil lag
      if (prevAngleDeg === null) prevAngleDeg = tipAngleDeg;
      let deltaAngle = tipAngleDeg - prevAngleDeg;
      while (deltaAngle > 180) deltaAngle -= 360;
      while (deltaAngle < -180) deltaAngle += 360;
      prevAngleDeg += deltaAngle;

      const stretchX = isTouch ? arrowScale : arrowScale * clamp(arrowScaleLag, 0.9, 1.12);
      const stretchY = isTouch ? arrowScale : arrowScale * clamp(2 - arrowScaleLag, 0.92, 1.08);
      const displayAngle = isTouch
        ? tipAngleDeg
        : tipAngleDeg + clamp(arrowAngleVel * 0.015, -6, 6);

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
        renderGeometry();
        lastFrameTime = 0;
        return;
      }

      const isTouch = touchQuery.matches;

      // Measure scroll velocity in px/sec and smooth fast trackpad/wheel jitter
      const rawVel = (scrollY - lastScrollY) / dt;
      lastScrollY = scrollY;
      const velFilter = 1 - Math.exp(-dt * 16);
      smoothedScrollVel += (rawVel - smoothedScrollVel) * velFilter;

      // Normalized scroll impulse in (-1, 1); faster scrolling yields stronger elastic bow
      const impulse = Math.tanh(smoothedScrollVel / 1450);

      // 1. Damped elastic spring on endpoint progression (produces natural lag & recoil on reversal)
      const targetU = computeTargetU(scrollY);
      const omegaTip = isTouch ? 11.5 : 9.0;
      const zetaTip = isTouch ? 0.92 : 0.72;
      const tipAcc = omegaTip * omegaTip * (targetU - tipU) - 2 * zetaTip * omegaTip * tipVel;
      tipVel += tipAcc * dt;
      tipU = clamp(tipU + tipVel * dt, 0.002, 1);

      // Subtle arrowhead stretch/recoil response on desktop; constant size on touch/mobile
      if (isTouch) {
        arrowScaleLag = 1;
        arrowAngleVel = 0;
      } else {
        const targetScaleLag = 1 + Math.abs(impulse) * 0.08 - (impulse < 0 ? 0.03 : 0);
        arrowScaleLag += (targetScaleLag - arrowScaleLag) * (1 - Math.exp(-dt * 12));
        arrowAngleVel += (smoothedScrollVel - arrowAngleVel) * (1 - Math.exp(-dt * 10));
      }

      // 2. Per-knot spring physics: keep Hero exit knots pinned tight on touch/mobile
      const { maxDeformX, maxDeformY } = metrics;
      let maxEnergy = Math.abs(tipU - targetU) + Math.abs(tipVel) * 0.05;
      const startIdx = isTouch ? 2 : 1;
      for (let i = 0; i < startIdx && i < knots.length; i++) {
        knots[i].dx = 0;
        knots[i].dy = 0;
        knots[i].vx = 0;
        knots[i].vy = 0;
      }

      for (let i = startIdx; i < knots.length; i++) {
        const k = knots[i];
        // Taper elastic whip gently near the pinned button anchor
        const anchorEase = isTouch
          ? clamp((i - 1.5) / 2.5, 0.2, 1)
          : clamp((i - 0.5) / 2.2, 0.25, 1);
        const distFromTip = Math.abs(k.u - tipU);
        const envelope = Math.exp(-distFromTip * 4.2) * anchorEase;
        const waveBias = 0.72 + 0.28 * Math.cos(i * 0.75);

        // Downward scroll stretches curves trailing upward; upward reversal rebounds downward
        const targetDy =
          -impulse * (maxDeformY * envelope + 8 * anchorEase) * waveBias +
          Math.abs(impulse) * 8 * Math.sin(i * 0.9) * envelope;
        const targetDx = impulse * k.bendSign * (maxDeformX * envelope + 5 * anchorEase);

        const stiffness = k.omega * k.omega;
        const damping = 2 * 0.64 * k.omega;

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

      renderGeometry();

      // Keep scrolling wake active on desktop if button's 3D perspective settles with scroll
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
        renderGeometry();
        lastFrameTime = 0;
      }
    };

    const wake = () => {
      if (disposed) return;
      if (reducedMotion) {
        tipU = computeTargetU(window.scrollY);
        renderGeometry();
        return;
      }
      if (!rafId && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const shouldSkipResize = (force: boolean): boolean => {
      if (force || !initialized || !touchQuery.matches) return false;
      const curW = Math.max(
        1,
        svg.getBoundingClientRect().width || document.documentElement.clientWidth || window.innerWidth
      );
      const curDocH = measureDocumentHeight(svg, stableViewH);
      if (Math.abs(curW - lastLayoutW) > 1 || Math.abs(curDocH - lastDocH) > 40) {
        return false;
      }
      const exploreBtn = document.querySelector<HTMLElement>('.hero .btn-lime');
      if (exploreBtn) {
        const bodyRect = document.body.getBoundingClientRect();
        const br = exploreBtn.getBoundingClientRect();
        if (
          Math.abs(br.left - bodyRect.left - lastBtnLeft) > 2 ||
          Math.abs(br.bottom - bodyRect.top - lastBtnBottom) > 2 ||
          Math.abs(br.width - lastBtnWidth) > 2
        ) {
          return false;
        }
      }
      return true;
    };

    const applyResize = (force: boolean) => {
      if (disposed || shouldSkipResize(force)) return;
      rebuildPathLayout();
      lastScrollY = window.scrollY;
      if (reducedMotion) {
        tipU = computeTargetU(lastScrollY);
      }
      renderGeometry();
      wake();
    };

    const scheduleResize = (force = false) => {
      if (disposed) return;
      pendingForceResize = pendingForceResize || force;
      if (resizeRafId) return;
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        const shouldForce = pendingForceResize;
        pendingForceResize = false;
        applyResize(shouldForce);
      });
    };

    const onResize = () => scheduleResize(false);
    const onForceResize = () => scheduleResize(true);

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
    renderGeometry();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (resizeObserver) {
      resizeObserver.observe(document.documentElement);
      for (const selector of ['.hero .btn-lime', '#home', '#projects', '#stack', '#about', '#contact', 'footer']) {
        const el = document.querySelector<HTMLElement>(selector);
        if (el) resizeObserver.observe(el);
      }
    }

    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onForceResize, { passive: true });
    window.visualViewport?.addEventListener('resize', onResize, { passive: true });
    touchQuery.addEventListener('change', onForceResize);
    motionQuery.addEventListener('change', onMotionChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.fonts?.ready.then(() => {
      if (!disposed) onForceResize();
    });

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onForceResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      touchQuery.removeEventListener('change', onForceResize);
      motionQuery.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      className={`scroll-reactive-thread ${className}`.trim()}
      preserveAspectRatio="xMinYMin meet"
      aria-hidden="true"
      focusable="false"
    >
      {/* Soft feathered light-green ambient glow (zero-blur multi-stroke on touch/Android for 60fps+) */}
      <path
        ref={glowPathRef}
        fill="none"
        stroke="#C2FA58"
        strokeOpacity={useBlurGlow ? '0.62' : '0.18'}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={useBlurGlow ? { filter: 'blur(4.5px)' } : undefined}
      />
      <path
        ref={glowCorePathRef}
        fill="none"
        stroke="#C2FA58"
        strokeOpacity={useBlurGlow ? '0' : '0.28'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Delicate sage-green edge halo so lighter green stays crisp on ivory/pearl */}
      <path
        ref={shadowPathRef}
        fill="none"
        stroke="#5D9E1E"
        strokeOpacity="0.24"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Primary smooth light-green thread */}
      <path
        ref={mainPathRef}
        fill="none"
        stroke={color}
        strokeOpacity="0.96"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Continuous pale-lime inner sheen for a silky glowing core */}
      <path
        ref={texturePathRef}
        fill="none"
        stroke="#F0FFC4"
        strokeOpacity="0.58"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Custom two-stroke irregular hand-drawn arrowhead anchored at endpoint (0, 0) */}
      <g ref={arrowGroupRef}>
        <g style={useBlurGlow ? { filter: 'blur(3.5px)' } : undefined}>
          <path
            data-role="glow"
            d="M -11.2 -6.3 Q -5.3 -2.5 0.35 -0.1"
            fill="none"
            stroke="#C2FA58"
            strokeOpacity={useBlurGlow ? '0.62' : '0.18'}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            data-role="glow"
            d="M -9.8 6.8 Q -4.6 3.1 0.2 0.2"
            fill="none"
            stroke="#C2FA58"
            strokeOpacity={useBlurGlow ? '0.62' : '0.18'}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <path
          data-role="glow-core"
          d="M -11.2 -6.3 Q -5.3 -2.5 0.35 -0.1"
          fill="none"
          stroke="#C2FA58"
          strokeOpacity={useBlurGlow ? '0' : '0.28'}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          data-role="glow-core"
          d="M -9.8 6.8 Q -4.6 3.1 0.2 0.2"
          fill="none"
          stroke="#C2FA58"
          strokeOpacity={useBlurGlow ? '0' : '0.28'}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          data-role="shadow"
          d="M -11.2 -6.3 Q -5.3 -2.5 0.35 -0.1"
          fill="none"
          stroke="#5D9E1E"
          strokeOpacity="0.24"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          data-role="shadow"
          d="M -9.8 6.8 Q -4.6 3.1 0.2 0.2"
          fill="none"
          stroke="#5D9E1E"
          strokeOpacity="0.24"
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
