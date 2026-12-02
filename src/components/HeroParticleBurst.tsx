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

    const resizeCanvas = () => {
      const bounds = hero.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(bounds.width * pixelRatio));
      canvas.height = Math.max(1, Math.round(bounds.height * pixelRatio));
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const drawFrame = (now: number) => {
      frameId = 0;
      const bounds = hero.getBoundingClientRect();
      const delta = previousFrameTime ? Math.min((now - previousFrameTime) / 16.67, 2) : 1;
      previousFrameTime = now;
      context.clearRect(0, 0, bounds.width, bounds.height);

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
      const angleOffset = Math.random() * Math.PI * 2;
      const motionScale = reducedMotion.matches ? 0.15 : 1;
      const count = reducedMotion.matches ? 8 : PARTICLES_PER_BURST;

      if (particles.length > 240 - count) {
        particles.splice(0, particles.length - (240 - count));
      }

      for (let index = 0; index < count; index += 1) {
        const angle = angleOffset + (index / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const speed = (0.65 + Math.random() * 1.8) * BURST_SPREAD_SCALE * motionScale;
        particles.push({
          x: event.clientX - bounds.left,
          y: event.clientY - bounds.top,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 1.5 + Math.random() * 1.5,
          opacity: 0.6 + Math.random() * 0.4,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          age: 0,
          lifetime: reducedMotion.matches ? 260 : 520 + Math.random() * 300
        });
      }

      if (!frameId) frameId = requestAnimationFrame(drawFrame);
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(hero);
    hero.addEventListener('pointerdown', onPointerDown, { passive: true });

    return () => {
      hero.removeEventListener('pointerdown', onPointerDown);
      resizeObserver.disconnect();
      if (frameId) cancelAnimationFrame(frameId);
      particles.length = 0;
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-particle-canvas" aria-hidden="true" />;
}
