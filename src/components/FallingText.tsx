import { Fragment, useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import Matter from 'matter-js';

type Trigger = 'auto' | 'hover' | 'pointer' | 'click' | 'scroll';

interface FallingTextProps {
  text: string;
  items?: string[];
  renderItem?: (item: string, index: number) => ReactNode;
  highlightWords?: string[];
  trigger?: Trigger;
  restoreDelay?: number;
  fontSize?: string;
  accentColor?: string;
  className?: string;
}

interface Piece {
  element: HTMLSpanElement;
  body: Matter.Body;
  x: number;
  y: number;
  width: number;
  height: number;
  releaseAt: number;
  released: boolean;
}

const WALL = 500;
const STEP = 1000 / 60;
const SCROLL_THRESHOLDS = [0, 0.02, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export default function FallingText({
  text,
  items,
  renderItem,
  highlightWords = [],
  trigger = 'hover',
  restoreDelay = 2,
  fontSize = '1.1rem',
  accentColor = '#B9F12F',
  className = ''
}: FallingTextProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const highlightKey = highlightWords.join('\u0000');
  const groups = useMemo(() => {
    const highlights = highlightKey.split('\u0000').filter(Boolean);
    return (items ?? text.split(/\s+/).filter(Boolean)).map(word => ({
      word,
      highlighted: highlights.some(highlight => word.startsWith(highlight))
    }));
  }, [items, text, highlightKey]);

  useEffect(() => {
    const container = containerRef.current;
    const block = textRef.current;
    if (!container || !block) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let engine: Matter.Engine | null = null;
    let pieces: Piece[] = [];
    let walls: Matter.Body[] = [];
    let animationFrame = 0;
    let accumulator = 0;
    let elapsed = 0;
    let lastFrame = 0;
    let quietSince = 0;
    let settleFrames = 0;
    let fallWidth = 0;
    let fallHeight = 0;
    let resizeTimer = 0;
    let inside = false;
    let visible = true;
    let armed = true;
    let cancelled = false;
    let lastLogoTap: HTMLSpanElement | null = null;
    let lastLogoTapAt = 0;

    const isScrollTriggerReached = (entry: IntersectionObserverEntry) => {
      const targetHeight = Math.max(1, entry.boundingClientRect.height);
      const viewportHeight = Math.max(1, entry.rootBounds?.height ?? window.innerHeight);
      const visibleHeight = entry.intersectionRect.height;
      return (
        entry.intersectionRatio >= 0.3 ||
        (targetHeight > viewportHeight && visibleHeight >= Math.min(targetHeight * 0.3, viewportHeight * 0.35))
      );
    };

    const isContainerInScrollRange = () => {
      const rect = container.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      if (rect.width <= 0 || rect.height <= 0 || vh <= 0) return false;
      const visibleH = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
      if (visibleH <= 0) return false;
      if (rect.height > vh) {
        return visibleH >= Math.min(rect.height * 0.3, vh * 0.35);
      }
      return visibleH / rect.height >= 0.3;
    };

    const placeWalls = () => {
      if (!engine) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width <= 0 || height <= 0) return;
      const [floor, left, right, ceiling] = walls;
      Matter.Body.setPosition(floor, { x: width / 2, y: height + WALL / 2 });
      Matter.Body.setPosition(left, { x: -WALL / 2, y: height / 2 });
      Matter.Body.setPosition(right, { x: width + WALL / 2, y: height / 2 });
      Matter.Body.setPosition(ceiling, { x: width / 2, y: -WALL / 2 });
      pieces.forEach(piece => {
        const halfW = Math.max(1, piece.width / 2);
        const halfH = Math.max(1, piece.height / 2);
        const clampedX = clamp(piece.body.position.x, halfW, Math.max(halfW, width - halfW));
        const clampedY = clamp(piece.body.position.y, halfH, Math.max(halfH, height - halfH));
        if (clampedX !== piece.body.position.x || clampedY !== piece.body.position.y) {
          Matter.Body.setPosition(piece.body, { x: clampedX, y: clampedY });
        }
        Matter.Sleeping.set(piece.body, false);
      });
      settleFrames = 0;
      quietSince = 0;
    };

    const reset = () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      if (engine) {
        Matter.Composite.clear(engine.world, false);
        Matter.Engine.clear(engine);
      }
      engine = null;
      pieces.forEach(({ element }) => {
        element.getAnimations().forEach(animation => animation.cancel());
        element.style.position = '';
        element.style.left = '';
        element.style.top = '';
        element.style.width = '';
        element.style.height = '';
        element.style.margin = '';
        element.style.transform = '';
      });
      pieces = [];
      walls = [];
      fallWidth = 0;
      fallHeight = 0;
      settleFrames = 0;
      quietSince = 0;
      block.style.minHeight = '';
      delete container.dataset.phase;
    };

    const restore = () => {
      if (!engine) return;
      container.dataset.phase = 'restoring';
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      const ordered = [...pieces].sort((a, b) => b.body.position.y - a.body.position.y);
      const animations = ordered.map(({ element, x, y }, index) => {
        const from = element.style.transform;
        const to = `translate3d(${x}px, ${y}px, 0) rotate(0rad)`;
        element.style.transform = to;
        return element.animate([{ transform: from }, { transform: to }], {
          duration: 760,
          delay: Math.min(index * 14, 360),
          easing: 'cubic-bezier(.34, 1.4, .64, 1)',
          fill: 'backwards'
        });
      });
      void Promise.all(animations.map(animation => animation.finished.catch(() => null))).then(() => {
        if (container.dataset.phase === 'restoring') reset();
      });
    };

    const frame = (now: number) => {
      animationFrame = 0;
      if (!engine || !visible) return;
      const delta = Math.min(50, lastFrame ? now - lastFrame : 1000 / 60);
      lastFrame = now;
      elapsed += delta / 1000;

      pieces.forEach(piece => {
        if (piece.released || elapsed < piece.releaseAt) return;
        piece.released = true;
        Matter.Body.setStatic(piece.body, false);
        Matter.Sleeping.set(piece.body, false);
        Matter.Body.setVelocity(piece.body, {
          x: (Math.random() - 0.5) * 5,
          y: -Math.random() * 2
        });
        Matter.Body.setAngularVelocity(piece.body, (Math.random() - 0.5) * 0.12);
      });

      accumulator += delta;
      while (accumulator >= STEP) {
        Matter.Engine.update(engine, STEP);
        accumulator -= STEP;
      }
      pieces.forEach(({ element, body, width, height }) => {
        element.style.transform = `translate3d(${(body.position.x - width / 2).toFixed(2)}px, ${(body.position.y - height / 2).toFixed(2)}px, 0) rotate(${body.angle.toFixed(4)}rad)`;
      });

      const allCalm = pieces.every(piece => piece.released && (piece.body.isSleeping || piece.body.speed < 0.05));
      if (allCalm) {
        settleFrames += 1;
      } else {
        settleFrames = 0;
      }
      const settled = allCalm && settleFrames >= 6;
      if (restoreDelay > 0 && settled && !inside) {
        quietSince ||= now;
        if (now - quietSince > restoreDelay * 1000) {
          restore();
          return;
        }
      } else if (restoreDelay <= 0 && settled && !inside) {
        lastFrame = 0;
        return;
      } else {
        quietSince = 0;
      }
      animationFrame = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!animationFrame && engine && visible) {
        lastFrame = 0;
        animationFrame = requestAnimationFrame(frame);
      }
    };

    const fall = () => {
      if (reducedMotion || engine) return;
      const elements = Array.from(block.querySelectorAll<HTMLSpanElement>('[data-piece]'));
      if (!elements.length) return;
      const containerWidth = container.clientWidth;
      const containerHeight = container.clientHeight;
      if (containerWidth <= 0 || containerHeight <= 0) return;

      const bounds = container.getBoundingClientRect();
      fallWidth = containerWidth;
      fallHeight = containerHeight;
      block.style.minHeight = `${block.offsetHeight}px`;
      const rects = elements.map(element => {
        const rect = element.getBoundingClientRect();
        return {
          x: rect.left - bounds.left - container.clientLeft,
          y: rect.top - bounds.top - container.clientTop,
          width: rect.width,
          height: rect.height
        };
      });
      const order = rects.map((_, index) => index).sort(() => Math.random() - 0.5);
      const world = Matter.Engine.create({ enableSleeping: true, positionIterations: 8, velocityIterations: 6 });
      world.gravity.y = 1.4;
      walls = [
        Matter.Bodies.rectangle(0, 0, 10000, WALL, { isStatic: true, friction: 0.8 }),
        Matter.Bodies.rectangle(0, 0, WALL, 10000, { isStatic: true, friction: 0.3 }),
        Matter.Bodies.rectangle(0, 0, WALL, 10000, { isStatic: true, friction: 0.3 }),
        Matter.Bodies.rectangle(0, 0, 10000, WALL, { isStatic: true, friction: 0.3 })
      ];
      pieces = elements.map((element, index) => {
        const rect = rects[index];
        const halfW = Math.max(1, rect.width / 2);
        const halfH = Math.max(1, rect.height / 2);
        const bodyX = clamp(rect.x + halfW, halfW, Math.max(halfW, containerWidth - halfW));
        const bodyY = clamp(rect.y + halfH, halfH, Math.max(halfH, containerHeight - halfH));
        const body = Matter.Bodies.rectangle(
          bodyX,
          bodyY,
          Math.max(2, rect.width - 1),
          Math.max(2, rect.height - 1),
          { restitution: 0.2, friction: 0.5, frictionAir: 0.015, density: 0.0015 }
        );
        Matter.Body.setStatic(body, true);
        element.style.position = 'absolute';
        element.style.left = '0';
        element.style.top = '0';
        element.style.width = `${rect.width}px`;
        element.style.height = `${rect.height}px`;
        element.style.margin = '0';
        element.style.transform = `translate3d(${bodyX - halfW}px, ${bodyY - halfH}px, 0)`;
        return {
          element,
          body,
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          releaseAt: order.indexOf(index) * 0.035,
          released: false
        };
      });
      Matter.Composite.add(world.world, [...walls, ...pieces.map(piece => piece.body)]);
      engine = world;
      settleFrames = 0;
      placeWalls();
      container.dataset.phase = 'falling';
      elapsed = 0;
      accumulator = 0;
      quietSince = 0;
      wake();
    };

    const scheduleRefall = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = 0;
        if (cancelled || engine || container.clientWidth <= 0 || container.clientHeight <= 0) return;
        if (trigger === 'scroll') {
          if (!visible || !isContainerInScrollRange()) {
            armed = true;
            return;
          }
          armed = false;
        }
        fall();
      }, 180);
    };

    const onResize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width <= 0 || height <= 0) {
        window.clearTimeout(resizeTimer);
        resizeTimer = 0;
        if (engine) {
          reset();
          if (trigger === 'scroll') armed = true;
        }
        return;
      }

      if (!engine) {
        if (resizeTimer) scheduleRefall();
        return;
      }

      const widthDelta = Math.abs(width - fallWidth);
      const heightDelta = Math.abs(height - fallHeight);
      const meaningfulWidthShift =
        widthDelta >= 24 || (fallWidth > 0 && widthDelta / fallWidth >= 0.08);
      const largeHeightDrop =
        fallHeight > 0 && (heightDelta >= 120 || height < fallHeight * 0.72);

      if (meaningfulWidthShift || largeHeightDrop) {
        reset();
        if (trigger === 'scroll') {
          armed = true;
          if (visible && isContainerInScrollRange()) {
            scheduleRefall();
          }
        } else if (trigger === 'auto') {
          scheduleRefall();
        }
        return;
      }

      fallWidth = width;
      fallHeight = height;
      placeWalls();
      wake();
    };

    const onEnter = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') inside = true;
      if (trigger === 'hover') fall();
    };
    const onLeave = () => {
      inside = false;
    };
    const onPointerCancel = () => {
      inside = false;
      lastLogoTap = null;
      lastLogoTapAt = 0;
    };
    const onMove = (event: PointerEvent) => {
      if (
        trigger !== 'pointer' ||
        event.pointerType === 'touch' ||
        (event.movementX === 0 && event.movementY === 0)
      ) {
        return;
      }
      inside = true;
      fall();
    };
    const onClick = () => {
      if (trigger === 'click') fall();
    };
    const onLogoPointerDown = (event: PointerEvent) => {
      if (!items?.length || reducedMotion || !(event.target instanceof Element)) return;
      if (container.dataset.phase === 'restoring') return;
      const logo = event.target.closest<HTMLSpanElement>('.is-skill-logo');
      if (!logo || !block.contains(logo)) return;

      const tappedAt = event.timeStamp;
      if (logo !== lastLogoTap || tappedAt - lastLogoTapAt > 400) {
        lastLogoTap = logo;
        lastLogoTapAt = tappedAt;
        return;
      }

      lastLogoTap = null;
      lastLogoTapAt = 0;
      fall();
      if (!engine || container.dataset.phase === 'restoring') return;

      pieces.forEach(piece => {
        piece.released = true;
        Matter.Body.setStatic(piece.body, false);
        Matter.Sleeping.set(piece.body, false);
        const angle = Math.random() * Math.PI * 2;
        const speed = 16 + Math.random() * 8;
        Matter.Body.setVelocity(piece.body, {
          x: Math.cos(angle) * speed,
          y: Math.sin(angle) * speed
        });
        Matter.Body.setAngularVelocity(piece.body, (Math.random() - 0.5) * 0.6);
      });
      settleFrames = 0;
      quietSince = 0;
      wake();
    };

    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onResize);
    resizeObserver?.observe(container);
    const intersectionObserver =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            entries => {
              const entry = entries[entries.length - 1];
              visible = entry.isIntersecting;
              if (visible) wake();
              if (trigger !== 'scroll') return;
              if (entry.isIntersecting && isScrollTriggerReached(entry)) {
                if (armed) {
                  armed = false;
                  fall();
                }
              } else if (!engine) {
                armed = true;
              }
            },
            { threshold: SCROLL_THRESHOLDS }
          );
    intersectionObserver?.observe(container);

    container.addEventListener('pointerenter', onEnter, { passive: true });
    container.addEventListener('pointerleave', onLeave, { passive: true });
    container.addEventListener('pointercancel', onPointerCancel, { passive: true });
    container.addEventListener('pointermove', onMove, { passive: true });
    container.addEventListener('click', onClick);
    container.addEventListener('pointerdown', onLogoPointerDown, { passive: true });

    if (trigger === 'auto') {
      const ready = document.fonts?.ready ?? Promise.resolve();
      void ready.then(() => {
        if (!cancelled) requestAnimationFrame(() => !cancelled && fall());
      });
    }

    return () => {
      cancelled = true;
      window.clearTimeout(resizeTimer);
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
      container.removeEventListener('pointerenter', onEnter);
      container.removeEventListener('pointerleave', onLeave);
      container.removeEventListener('pointercancel', onPointerCancel);
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('click', onClick);
      container.removeEventListener('pointerdown', onLogoPointerDown);
      reset();
    };
  }, [groups, restoreDelay, trigger]);

  return (
    <div
      ref={containerRef}
      className={`falling-text-root ${className}`.trim()}
      data-trigger={trigger}
      style={{ fontSize, touchAction: 'pan-y', '--falling-text-accent': accentColor } as CSSProperties}
    >
      <div ref={textRef} className="falling-text-copy">
        {groups.map((group, index) => (
          <Fragment key={`${group.word}-${index}`}>
            {!items && index > 0 && ' '}
            <span
              className={`falling-text-piece${items ? ' is-skill-logo' : ''}${group.highlighted ? ' is-highlighted' : ''}`}
              data-piece=""
              aria-label={renderItem ? group.word : undefined}
              role={renderItem ? 'img' : undefined}
              title={renderItem ? group.word : undefined}
              style={group.highlighted ? { color: accentColor } : undefined}
            >
              {renderItem ? renderItem(group.word, index) : group.word}
            </span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
