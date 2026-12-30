import { useEffect, useRef } from 'react';

const PHILOSOPHY_ITEMS = [
  'Curiosity',
  'Ideas',
  'Research',
  'First Principles',
  'Problem Solving',
  'Architecture',
  'System Thinking',
  'Engineering',
  'Experimentation',
  'Prototyping',
  'Testing',
  'Validation',
  'Evaluation',
  'Benchmarking',
  'Optimization',
  'Iteration',
  'Improvement',
  'Reliability',
  'Innovation',
  'Impact'
] as const;

interface GlyphSlot {
  char: string;
  isSep: boolean;
  el: SVGTextElement;
  basePos: number;
  width: number;
}

interface TrackGeometry {
  x0: number;
  y0: number;
  w: number;
  h: number;
  r: number;
  straightW: number;
  straightH: number;
  arcLen: number;
  perimeter: number;
}

function makeRoundedRectGeometry(x0: number, y0: number, w: number, h: number, r: number): TrackGeometry {
  const safeR = Math.max(2, Math.min(r, w / 2 - 1, h / 2 - 1));
  const straightW = Math.max(0, w - 2 * safeR);
  const straightH = Math.max(0, h - 2 * safeR);
  const arcLen = (Math.PI / 2) * safeR;
  const perimeter = 2 * straightW + 2 * straightH + 4 * arcLen;
  return { x0, y0, w, h, r: safeR, straightW, straightH, arcLen, perimeter };
}

function buildRoundedRectPath(g: TrackGeometry): string {
  const { x0, y0, w, h, r } = g;
  const x1 = x0 + w;
  const y1 = y0 + h;
  const f = (n: number) => n.toFixed(2);
  return [
    `M ${f(x0 + r)} ${f(y0)}`,
    `L ${f(x1 - r)} ${f(y0)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(x1)} ${f(y0 + r)}`,
    `L ${f(x1)} ${f(y1 - r)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(x1 - r)} ${f(y1)}`,
    `L ${f(x0 + r)} ${f(y1)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(x0)} ${f(y1 - r)}`,
    `L ${f(x0)} ${f(y0 + r)}`,
    `A ${f(r)} ${f(r)} 0 0 1 ${f(x0 + r)} ${f(y0)}`,
    'Z'
  ].join(' ');
}

/**
 * Exact analytical clockwise rounded-rectangle sampler (SVG Y-down).
 * Returns point (x, y) and forward tangent angle in degrees for arc-length s in [0, perimeter).
 */
function sampleClockwise(g: TrackGeometry, rawS: number): { x: number; y: number; angle: number } {
  const { x0, y0, w, h, r, straightW, straightH, arcLen, perimeter } = g;
  const x1 = x0 + w;
  const y1 = y0 + h;
  let s = rawS % perimeter;
  if (s < 0) s += perimeter;

  // 1. Top straight: left -> right (angle 0)
  if (s < straightW) {
    return { x: x0 + r + s, y: y0, angle: 0 };
  }
  s -= straightW;

  // 2. Top-right arc: -90deg -> 0deg (tangent 0 -> 90)
  if (s < arcLen) {
    const a = -Math.PI / 2 + s / r;
    return {
      x: x1 - r + Math.cos(a) * r,
      y: y0 + r + Math.sin(a) * r,
      angle: ((a + Math.PI / 2) * 180) / Math.PI
    };
  }
  s -= arcLen;

  // 3. Right straight: top -> bottom (angle 90)
  if (s < straightH) {
    return { x: x1, y: y0 + r + s, angle: 90 };
  }
  s -= straightH;

  // 4. Bottom-right arc: 0deg -> 90deg (tangent 90 -> 180)
  if (s < arcLen) {
    const a = s / r;
    return {
      x: x1 - r + Math.cos(a) * r,
      y: y1 - r + Math.sin(a) * r,
      angle: ((a + Math.PI / 2) * 180) / Math.PI
    };
  }
  s -= arcLen;

  // 5. Bottom straight: right -> left (angle 180)
  if (s < straightW) {
    return { x: x1 - r - s, y: y1, angle: 180 };
  }
  s -= straightW;

  // 6. Bottom-left arc: 90deg -> 180deg (tangent 180 -> 270)
  if (s < arcLen) {
    const a = Math.PI / 2 + s / r;
    return {
      x: x0 + r + Math.cos(a) * r,
      y: y1 - r + Math.sin(a) * r,
      angle: ((a + Math.PI / 2) * 180) / Math.PI
    };
  }
  s -= arcLen;

  // 7. Left straight: bottom -> top (angle 270 / -90)
  if (s < straightH) {
    return { x: x0, y: y1 - r - s, angle: -90 };
  }
  s -= straightH;

  // 8. Top-left arc: 180deg -> 270deg (tangent -90 -> 0)
  const a = Math.PI + s / r;
  return {
    x: x0 + r + Math.cos(a) * r,
    y: y0 + r + Math.sin(a) * r,
    angle: ((a + Math.PI / 2) * 180) / Math.PI
  };
}

export default function PhilosophyLoopRail() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const outerTrackRef = useRef<SVGPathElement | null>(null);
  const innerTrackRef = useRef<SVGPathElement | null>(null);
  const sheenTrackRef = useRef<SVGPathElement | null>(null);
  const glyphLayerRef = useRef<SVGGElement | null>(null);
  const labelRef = useRef<SVGTextElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const outerTrack = outerTrackRef.current;
    const innerTrack = innerTrackRef.current;
    const sheenTrack = sheenTrackRef.current;
    const glyphLayer = glyphLayerRef.current;
    const label = labelRef.current;
    if (!svg || !outerTrack || !innerTrack || !sheenTrack || !glyphLayer || !label) {
      return;
    }

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const measureCanvas = document.createElement('canvas');
    const measureCtx = measureCanvas.getContext('2d');

    let reducedMotion = motionQuery.matches;
    let pausedByHover = false;
    let inViewport = true;
    let disposed = false;
    let rafId = 0;
    let resizeRafId = 0;
    let lastTime = 0;
    let offset = 0;
    let totalLoopLen = 1;
    let lastWidth = 0;
    let currentGeom: TrackGeometry = makeRoundedRectGeometry(40, 20, 1000, 112, 44);
    let innerPerimeter = 1;
    let sheenOffset = 0;
    let speedPxPerSec = 52;
    let glyphs: GlyphSlot[] = [];

    const clearGlyphs = () => {
      glyphLayer.replaceChildren();
      glyphs = [];
    };

    const measureCharWidth = (ch: string, fontSize: number, isSep: boolean): number => {
      if (!measureCtx) return isSep ? fontSize * 1.15 : fontSize * 0.62;
      measureCtx.font = isSep
        ? `700 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`
        : `600 ${fontSize}px "Manrope", system-ui, sans-serif`;
      return measureCtx.measureText(ch).width;
    };

    const renderFrame = () => {
      const P = currentGeom.perimeter;
      const isClosedExact = totalLoopLen <= P + 0.5;
      // On narrow phones where all 20 items exceed P, keep a clean seam gap centered at s=0
      // so exiting glyphs fully dissolve before entering glyphs appear (zero overlap).
      const seamPad = isClosedExact ? 0 : 22;
      const fadeZone = isClosedExact ? 0 : 28;

      for (let i = 0; i < glyphs.length; i++) {
        const g = glyphs[i];
        let s = (g.basePos + offset) % totalLoopLen;
        if (s < 0) s += totalLoopLen;

        if (!isClosedExact && (s < seamPad || s > P - seamPad)) {
          g.el.setAttribute('visibility', 'hidden');
          continue;
        }

        const pt = sampleClockwise(currentGeom, s);
        g.el.setAttribute('visibility', 'visible');
        g.el.setAttribute('transform', `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)}) rotate(${pt.angle.toFixed(2)})`);

        if (fadeZone > 0) {
          let op = 1;
          if (s < seamPad + fadeZone) op = (s - seamPad) / fadeZone;
          else if (s > P - seamPad - fadeZone) op = (P - seamPad - s) / fadeZone;
          g.el.setAttribute('opacity', Math.max(0, Math.min(1, op)).toFixed(2));
        } else if (g.el.hasAttribute('opacity')) {
          g.el.removeAttribute('opacity');
        }
      }

      // Subtle clockwise lime pulse hugging the inner hairline track
      sheenTrack.setAttribute('stroke-dashoffset', (-sheenOffset).toFixed(2));
    };

    const buildLayout = (force = false) => {
      const host = svg.parentElement;
      const viewW = Math.max(240, Math.round((host?.getBoundingClientRect().width || document.documentElement.clientWidth || window.innerWidth)));
      if (!force && lastWidth > 0 && Math.abs(viewW - lastWidth) < 1) return;
      lastWidth = viewW;

      const isPhone = viewW <= 600;
      const isTablet = viewW > 600 && viewW <= 960;

      // Elongated rounded-rectangle corridor dimensions
      const padX = isPhone ? 16 : isTablet ? 24 : Math.max(82, Math.min(96, Math.round(viewW * 0.062)));
      const padY = isPhone ? 18 : 22;
      const channelHalf = isPhone ? 13 : isTablet ? 14 : 17;
      const outerH = isPhone ? 126 : isTablet ? 148 : 150;
      const outerW = Math.max(180, viewW - padX * 2);
      const outerR = isPhone ? 48 : isTablet ? 52 : 58;
      const svgH = outerH + padY * 2;

      const outerGeom = makeRoundedRectGeometry(padX, padY, outerW, outerH, outerR);
      const textGeom = makeRoundedRectGeometry(
        padX + channelHalf,
        padY + channelHalf,
        outerW - channelHalf * 2,
        outerH - channelHalf * 2,
        outerR - channelHalf
      );
      const innerGeom = makeRoundedRectGeometry(
        padX + channelHalf * 2,
        padY + channelHalf * 2,
        outerW - channelHalf * 4,
        outerH - channelHalf * 4,
        outerR - channelHalf * 2
      );

      currentGeom = textGeom;
      innerPerimeter = innerGeom.perimeter;

      svg.style.height = `${svgH}px`;
      svg.setAttribute('viewBox', `0 0 ${viewW} ${svgH}`);

      const innerD = buildRoundedRectPath(innerGeom);
      outerTrack.setAttribute('d', buildRoundedRectPath(outerGeom));
      innerTrack.setAttribute('d', innerD);
      sheenTrack.setAttribute('d', innerD);

      const dashLen = Math.round(innerPerimeter * 0.14);
      sheenTrack.setAttribute('stroke-dasharray', `${dashLen} ${Math.max(1, innerPerimeter - dashLen).toFixed(2)}`);

      // Center minimal label inside the open interior negative space
      const cx = viewW / 2;
      const cy = svgH / 2;
      const labelFontSize = isPhone ? 8.8 : isTablet ? 9.8 : 10.5;
      label.setAttribute('x', cx.toFixed(1));
      label.setAttribute('y', cy.toFixed(1));
      label.setAttribute('font-size', `${labelFontSize}`);

      // Compute exact glyph widths for uniform arc-length placement
      const fontSize = isPhone ? 10.2 : isTablet ? 9.6 : viewW <= 1180 ? 11.2 : 12.6;
      const tracking = isPhone ? 0.2 : isTablet ? 0.05 : 0.45;
      const baseGap = isPhone ? 8 : isTablet ? 6 : 14;
      speedPxPerSec = isPhone ? 36 : isTablet ? 44 : 52;

      type TokenMeasure = { chars: Array<{ char: string; width: number }>; isSep: boolean; width: number };
      const tokens: TokenMeasure[] = [];
      let rawTokensWidth = 0;

      for (let i = 0; i < PHILOSOPHY_ITEMS.length; i++) {
        const word = PHILOSOPHY_ITEMS[i];
        const wordChars = Array.from(word).map((ch) => {
          const w = measureCharWidth(ch, fontSize, false) + tracking;
          return { char: ch, width: w };
        });
        const wordW = wordChars.reduce((sum, c) => sum + c.width, 0);
        tokens.push({ chars: wordChars, isSep: false, width: wordW });
        rawTokensWidth += wordW;

        const sepW = measureCharWidth('→', fontSize * 0.92, true);
        tokens.push({ chars: [{ char: '→', width: sepW }], isSep: true, width: sepW });
        rawTokensWidth += sepW;
      }

      const gapCount = tokens.length; // 1 gap after every word & every separator
      const minSeqLen = rawTokensWidth + gapCount * baseGap;
      const P = textGeom.perimeter;

      let copies = 1;
      let gapSize = baseGap;
      if (P >= minSeqLen) {
        // Fit multiple exact copies only on ultra-wide screens where 1 copy feels sparse
        if (P >= minSeqLen * 2.1) {
          copies = 2;
        }
        gapSize = (P - rawTokensWidth * copies) / (gapCount * copies);
        totalLoopLen = P;
      } else {
        // Mobile/narrow: keep full 20-item sequence circulating smoothly with zero overlap
        copies = 1;
        gapSize = baseGap;
        totalLoopLen = minSeqLen;
      }

      // Preserve visual phase seamlessly across resizes
      offset = ((offset % totalLoopLen) + totalLoopLen) % totalLoopLen;

      clearGlyphs();
      const frag = document.createDocumentFragment();
      let cursor = 0;

      for (let c = 0; c < copies; c++) {
        for (let t = 0; t < tokens.length; t++) {
          const token = tokens[t];
          for (let k = 0; k < token.chars.length; k++) {
            const ch = token.chars[k];
            const el = document.createElementNS(SVG_NS, 'text');
            el.setAttribute('text-anchor', 'middle');
            el.setAttribute('dominant-baseline', 'central');
            el.setAttribute('class', token.isSep ? 'philosophy-glyph-sep' : 'philosophy-glyph');
            el.setAttribute('font-size', token.isSep ? `${(fontSize * 0.92).toFixed(2)}` : `${fontSize.toFixed(2)}`);
            el.textContent = ch.char;
            frag.appendChild(el);
            glyphs.push({
              char: ch.char,
              isSep: token.isSep,
              el,
              basePos: cursor + ch.width / 2,
              width: ch.width
            });
            cursor += ch.width;
          }
          cursor += gapSize;
        }
      }

      glyphLayer.appendChild(frag);
      renderFrame();
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed || reducedMotion || pausedByHover || !inViewport || document.hidden) {
        lastTime = 0;
        return;
      }
      const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 1 / 60;
      lastTime = now;

      offset = (offset + speedPxPerSec * dt) % totalLoopLen;
      sheenOffset = (sheenOffset + speedPxPerSec * 1.35 * dt) % innerPerimeter;
      renderFrame();
      rafId = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (disposed || reducedMotion || pausedByHover || !inViewport || document.hidden) return;
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTime = 0;
    };

    const scheduleRebuild = (force = false) => {
      if (disposed || resizeRafId) return;
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        buildLayout(force);
      });
    };

    const onPointerEnter = () => {
      if (!hoverQuery.matches) return;
      pausedByHover = true;
      stop();
    };

    const onPointerLeave = () => {
      pausedByHover = false;
      wake();
    };

    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
      if (reducedMotion) {
        stop();
        offset = 0;
        sheenOffset = 0;
        renderFrame();
      } else {
        wake();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) stop();
      else wake();
    };

    const host = svg.parentElement;
    const io =
      typeof IntersectionObserver !== 'undefined' && host
        ? new IntersectionObserver(
            (entries) => {
              inViewport = entries.some((e) => e.isIntersecting);
              if (inViewport) wake();
              else stop();
            },
            { rootMargin: '180px 0px' }
          )
        : null;
    if (io && host) io.observe(host);

    const ro =
      typeof ResizeObserver !== 'undefined' && host
        ? new ResizeObserver(() => scheduleRebuild(false))
        : null;
    if (ro && host) ro.observe(host);

    const onWindowResize = () => scheduleRebuild(false);

    host?.addEventListener('pointerenter', onPointerEnter);
    host?.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('resize', onWindowResize, { passive: true });
    motionQuery.addEventListener('change', onMotionChange);
    document.addEventListener('visibilitychange', onVisibilityChange);

    buildLayout(true);
    document.fonts?.ready.then(() => {
      if (!disposed) buildLayout(true);
    });
    wake();

    return () => {
      disposed = true;
      stop();
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      io?.disconnect();
      ro?.disconnect();
      host?.removeEventListener('pointerenter', onPointerEnter);
      host?.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onWindowResize);
      motionQuery.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      className="philosophy-loop-svg"
      role="img"
      aria-label={`Engineering philosophy: ${PHILOSOPHY_ITEMS.join(' → ')}`}
      focusable="false"
    >
      {/* Subtle double-rail elongated stadium corridor */}
      <path
        ref={outerTrackRef}
        fill="none"
        stroke="rgba(11, 48, 72, 0.09)"
        strokeWidth="1"
      />
      <path
        ref={innerTrackRef}
        fill="none"
        stroke="rgba(11, 48, 72, 0.09)"
        strokeWidth="1"
      />
      {/* Cinematic clockwise lime-green sheen tracing the inner rail */}
      <path
        ref={sheenTrackRef}
        fill="none"
        stroke="#8EE014"
        strokeOpacity="0.62"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Quiet centered label inside the open interior */}
      <text
        ref={labelRef}
        className="philosophy-loop-label"
        textAnchor="middle"
        dominantBaseline="central"
      >
        ENGINEERING PHILOSOPHY
      </text>
      {/* Circulating perimeter glyphs */}
      <g ref={glyphLayerRef} aria-hidden="true" />
    </svg>
  );
}
