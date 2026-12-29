import { useEffect, useRef } from 'react';

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
  color: string;
  age: number;
  lifetime: number;
};

const COLORS = ['#111111', '#343434', '#626262', '#858585'];
const PARTICLES_PER_BURST = 32;
const BURST_SPREAD_SCALE = 2 * Math.SQRT2 * 0.3 * Math.sqrt(3) * 1.8;
const PARTICLE_GRAVITY = 0.012;

export default function HeroParticleBurst() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const hero = document.getElementById('home');
    const context = canvas?.getContext('2d');
    if (!canvas || !hero || !context) return;

    const particles: Particle[] = [];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frameId = 0;
    let previousFrameTime = 0;
    let viewWidth = 0;
    let viewHeight = 0;

    const resizeCanvas = () => {
      const bounds = hero.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) {
        viewWidth = 0;
        viewHeight = 0;
        return;
      }
      viewWidth = bounds.width;
      viewHeight = bounds.height;
      const compact = viewWidth <= 768 || (window.matchMedia?.('(pointer: coarse)').matches ?? false);
      const maxDpr = compact ? 1.5 : 2;
      const pixelBudget = compact ? 1.2e6 : 2.6e6;
      const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        maxDpr,
        Math.sqrt(pixelBudget / (viewWidth * viewHeight))
      );
      canvas.width = Math.max(1, Math.round(viewWidth * pixelRatio));
      canvas.height = Math.max(1, Math.round(viewHeight * pixelRatio));
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const drawFrame = (now: number) => {
      frameId = 0;
      if (document.hidden || viewWidth <= 0 || viewHeight <= 0) {
        previousFrameTime = 0;
        return;
      }
      const delta = previousFrameTime ? Math.min((now - previousFrameTime) / 16.67, 2) : 1;
      previousFrameTime = now;
      context.clearRect(0, 0, viewWidth, viewHeight);

      for (let index = particles.length - 1; index >= 0; index -= 1) {
        const particle = particles[index];
        particle.age += delta * 16.67;
        const progress = Math.min(particle.age / particle.lifetime, 1);
        const opacity = particle.opacity * (1 - progress) ** 1.6;

        context.globalAlpha = opacity;
        context.fillStyle = particle.color;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fill();

        particle.x += particle.vx * delta;
        particle.y += particle.vy * delta;
        particle.vx *= 0.985 ** delta;
        particle.vy = particle.vy * (0.985 ** delta) + PARTICLE_GRAVITY * delta;

        if (progress >= 1) particles.splice(index, 1);
      }

      context.globalAlpha = 1;
      if (particles.length) frameId = requestAnimationFrame(drawFrame);
      else previousFrameTime = 0;
    };

    const onPointerDown = (event: PointerEvent) => {
      const bounds = hero.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      const originX = event.clientX - bounds.left;
      const originY = event.clientY - bounds.top;
      if (originX < 0 || originY < 0 || originX > bounds.width || originY > bounds.height) return;

      const angleOffset = Math.random() * Math.PI * 2;
      const motionScale = reducedMotion.matches ? 0.15 : 1;
      const spreadScale = Math.min(1, Math.max(0.7, bounds.width / 480));
      const count = reducedMotion.matches ? 8 : PARTICLES_PER_BURST;

      if (particles.length > 240 - count) {
        particles.splice(0, particles.length - (240 - count));
      }

      for (let index = 0; index < count; index += 1) {
        const angle = angleOffset + (index / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const speed = (0.65 + Math.random() * 1.8) * BURST_SPREAD_SCALE * spreadScale * motionScale;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 1.5 + Math.random() * 1.5,
          opacity: 0.6 + Math.random() * 0.4,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          age: 0,
          lifetime: reducedMotion.matches ? 260 : 520 + Math.random() * 300
        });
      }

      if (!frameId && !document.hidden) frameId = requestAnimationFrame(drawFrame);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (frameId) {
          cancelAnimationFrame(frameId);
          frameId = 0;
        }
        previousFrameTime = 0;
      } else if (particles.length && !frameId) {
        frameId = requestAnimationFrame(drawFrame);
      }
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(hero);
    hero.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      hero.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      if (frameId) cancelAnimationFrame(frameId);
      particles.length = 0;
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-particle-canvas" aria-hidden="true" />;
}
