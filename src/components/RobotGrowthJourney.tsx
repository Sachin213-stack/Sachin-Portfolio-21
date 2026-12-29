import { useEffect, useRef, useState } from 'react';
import { createEcosystemController } from './robot-journey/kinematics';
import { buildPathwayGeometry, type CopySafeBox, type PathwayGeometry } from './robot-journey/pathway';
import { createPaperGrainPattern, drawPathway, drawRobot, drawSproutPot } from './robot-journey/robotPainter';

export interface RobotGrowthJourneyProps {
  heroSelector?: string;
  copySelector?: string;
}

export default function RobotGrowthJourney({
  heroSelector = '#home',
  copySelector = '.hero-copy'
}: RobotGrowthJourneyProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [userPaused, setUserPaused] = useState(false);

  const isPlaying = !reducedMotion && !userPaused;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const syncPlaybackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => {
      setReducedMotion(motionQuery.matches);
    };
    syncMotion();
    motionQuery.addEventListener('change', syncMotion);
    return () => motionQuery.removeEventListener('change', syncMotion);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const heroEl = document.querySelector<HTMLElement>(heroSelector) ?? canvas.parentElement;
    if (!heroEl) return;

    const controller = createEcosystemController();
    const paperPattern = createPaperGrainPattern(ctx);
    let geometry: PathwayGeometry | null = null;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let animTime = 0;
    let lastTimestamp = 0;
    let rafId = 0;
    let inView = true;

    const pointerTarget = { x: 0, y: 0, active: false };
    const pointerSmooth = { x: 0, y: 0, active: false };

    const measureCopyBox = (): CopySafeBox | undefined => {
      const copyEl = heroEl.querySelector<HTMLElement>(copySelector);
      if (!copyEl) return undefined;
      const heroRect = heroEl.getBoundingClientRect();
      const copyRect = copyEl.getBoundingClientRect();
      return {
        right: Math.max(0, copyRect.right - heroRect.left),
        bottom: Math.max(0, copyRect.bottom - heroRect.top)
      };
    };

    const syncSizeAndGeometry = () => {
      const rect = heroEl.getBoundingClientRect();
      const nextW = Math.max(320, Math.round(rect.width));
      const nextH = Math.max(320, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      const pixelW = Math.round(nextW * dpr);
      const pixelH = Math.round(nextH * dpr);
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW;
        canvas.height = pixelH;
      }

      geometry = buildPathwayGeometry(nextW, nextH, measureCopyBox());
    };

    const renderScene = () => {
      if (!geometry) syncSizeAndGeometry();
      if (!geometry) return;

      if (pointerTarget.active) {
        pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.14;
        pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.14;
        pointerSmooth.active = true;
      } else {
        pointerSmooth.active = false;
      }

      const frame = controller.step(animTime, geometry, pointerSmooth);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      drawPathway(ctx, geometry, frame.ripples, paperPattern);

      type DrawItem =
        | { kind: 'robot'; depthY: number; idx: number }
        | { kind: 'sprout'; depthY: number; idx: number };

      const queue: DrawItem[] = [];
      for (let i = 0; i < frame.robots.length; i++) {
        queue.push({ kind: 'robot', depthY: frame.robots[i].worldY, idx: i });
      }
      for (let i = 0; i < frame.sprouts.length; i++) {
        queue.push({ kind: 'sprout', depthY: frame.sprouts[i].depthY, idx: i });
      }
      queue.sort((a, b) => a.depthY - b.depthY);

      for (const item of queue) {
        if (item.kind === 'robot') {
          drawRobot(ctx, frame.robots[item.idx]);
        } else {
          drawSproutPot(ctx, frame.sprouts[item.idx]);
        }
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!lastTimestamp) lastTimestamp = now;
      const elapsedSec = Math.min((now - lastTimestamp) * 0.001, 0.05);
      lastTimestamp = now;

      if (isPlayingRef.current && inView && !document.hidden) {
        animTime += elapsedSec;
      }

      renderScene();

      if (isPlayingRef.current && inView && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      } else {
        lastTimestamp = 0;
      }
    };

    const startLoop = () => {
      if (!rafId && isPlayingRef.current && inView && !document.hidden) {
        lastTimestamp = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTimestamp = 0;
    };

    syncPlaybackRef.current = () => {
      renderScene();
      if (isPlayingRef.current) {
        startLoop();
      } else {
        stopLoop();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isPlayingRef.current) return;
      const rect = heroEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (!pointerTarget.active) {
        pointerSmooth.x = px;
        pointerSmooth.y = py;
      }
      pointerTarget.x = px;
      pointerTarget.y = py;
      pointerTarget.active = true;
    };

    const onPointerLeave = () => {
      pointerTarget.active = false;
    };

    heroEl.addEventListener('pointermove', onPointerMove, { passive: true });
    heroEl.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      syncSizeAndGeometry();
      renderScene();
    });
    resizeObserver.observe(heroEl);
    const copyEl = heroEl.querySelector<HTMLElement>(copySelector);
    if (copyEl) resizeObserver.observe(copyEl);

    let intersectionObserver: IntersectionObserver | null = null;
    if ('IntersectionObserver' in window) {
      intersectionObserver = new IntersectionObserver(
        ([entry]) => {
          inView = entry.isIntersecting;
          if (inView) {
            renderScene();
            startLoop();
          } else {
            stopLoop();
          }
        },
        { rootMargin: '120px' }
      );
      intersectionObserver.observe(heroEl);
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (inView) {
        renderScene();
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    syncSizeAndGeometry();
    renderScene();
    startLoop();

    return () => {
      stopLoop();
      syncPlaybackRef.current = null;
      heroEl.removeEventListener('pointermove', onPointerMove);
      heroEl.removeEventListener('pointerleave', onPointerLeave);
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [heroSelector, copySelector]);

  useEffect(() => {
    syncPlaybackRef.current?.();
  }, [isPlaying]);

  const handleTogglePlay = () => {
    if (reducedMotion) {
      setReducedMotion(false);
      setUserPaused(false);
      return;
    }
    setUserPaused((prev) => !prev);
  };

  return (
    <>
      <div className="art hero-journey-root">
        <canvas
          ref={canvasRef}
          className="hero-journey-canvas"
          role="img"
          aria-label="Animated illustration of vintage metallic robots walking along a curved ascending pathway and passing a small green plant sprout in a terracotta pot from one robot to the next in a continuous relay."
        />
        <p className="visually-hidden">
          Eleven small vintage metallic robots walk along a curved ascending loop, carrying terracotta
          pots with green sprouts and smoothly passing them forward from robot to robot to express
          collaborative growth and shared intelligence.
        </p>
      </div>
      <button
        type="button"
        className="hero-journey-toggle"
        onClick={handleTogglePlay}
        aria-label={isPlaying ? 'Pause robot journey animation' : 'Play robot journey animation'}
      >
        {isPlaying ? (
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <rect x="3.5" y="3" width="3" height="10" rx="1" />
            <rect x="9.5" y="3" width="3" height="10" rx="1" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M4.5 3.1a.6.6 0 0 1 .9-.52l7.6 4.9a.6.6 0 0 1 0 1.02l-7.6 4.9a.6.6 0 0 1-.9-.51V3.1Z" />
          </svg>
        )}
        <span>{isPlaying ? 'Pause' : 'Play'}</span>
      </button>
    </>
  );
}
