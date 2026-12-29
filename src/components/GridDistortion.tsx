import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';

const VERTEX_SHADER = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform sampler2D uField;
uniform vec2 uGrid;
uniform vec2 uCover;
uniform float uSoftness;
uniform float uChroma;
uniform float uReveal;
in vec2 vUv;
out vec4 outColor;

vec2 fieldAt(ivec2 cell) {
  return texelFetch(uField, clamp(cell, ivec2(0), ivec2(uGrid) - 1), 0).rg;
}

vec3 sampleImage(vec2 uv) {
  return texture(uImage, (uv - 0.5) * uCover + 0.5).rgb;
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 g = uv * uGrid;
  vec2 blocky = fieldAt(ivec2(floor(g)));
  vec2 p = g - 0.5;
  ivec2 base = ivec2(floor(p));
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 soft = mix(
    mix(fieldAt(base), fieldAt(base + ivec2(1, 0)), f.x),
    mix(fieldAt(base + ivec2(0, 1)), fieldAt(base + ivec2(1, 1)), f.x),
    f.y
  );
  vec2 shift = mix(blocky, soft, uSoftness);
  float spread = uChroma * 0.35;
  vec3 color = vec3(
    sampleImage(uv - shift * (1.0 + spread)).r,
    sampleImage(uv - shift).g,
    sampleImage(uv - shift * (1.0 - spread)).b
  );
  outColor = vec4(color * uReveal, uReveal);
}`;

export type GridDistortionMode = 'drag' | 'push' | 'swirl';

type GridDistortionProps = {
  imageSrc: string;
  grid?: number;
  radius?: number;
  strength?: number;
  relaxation?: number;
  mode?: GridDistortionMode;
  softness?: number;
  chroma?: number;
  idle?: number;
  clickRipple?: boolean;
  intro?: boolean;
  className?: string;
  style?: CSSProperties;
};

type Ripple = { x: number; y: number; start: number };
type Control = { load: (src: string) => void; wake: () => void };

type DistortionSettings = Required<Omit<GridDistortionProps, 'imageSrc' | 'className' | 'style'>>;

const GAIN = 18;
const RIPPLE_LIFE = 1.6;
const MODES: GridDistortionMode[] = ['drag', 'push', 'swirl'];
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function hash(x: number, y: number, z: number) {
  let value = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x2c1b3c6d);
  value = Math.imul(value ^ (value >>> 15), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
  return ((value ^ (value >>> 16)) >>> 0) / 2147483648 - 1;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  console.error('Grid distortion shader compilation failed:', gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
}

function normalizeSettings(props: GridDistortionProps): DistortionSettings {
  return {
    grid: clamp(Math.round(props.grid ?? 15), 2, 120),
    radius: clamp(props.radius ?? 0.18, 0.01, 1),
    strength: Math.max(0, props.strength ?? 0.15),
    relaxation: clamp(props.relaxation ?? 0.96, 0, 0.995),
    mode: MODES.includes(props.mode ?? 'drag') ? props.mode ?? 'drag' : 'drag',
    softness: clamp(props.softness ?? 0, 0, 1),
    chroma: clamp(props.chroma ?? 0, 0, 2),
    idle: clamp(props.idle ?? 0.3, 0, 1),
    clickRipple: props.clickRipple ?? true,
    intro: props.intro ?? true
  };
}

export default function GridDistortion({
  imageSrc,
  grid,
  radius,
  strength,
  relaxation,
  mode,
  softness,
  chroma,
  idle,
  clickRipple,
  intro,
  className = '',
  style
}: GridDistortionProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlRef = useRef<Control | null>(null);
  const settings = normalizeSettings({
    imageSrc,
    grid,
    radius,
    strength,
    relaxation,
    mode,
    softness,
    chroma,
    idle,
    clickRipple,
    intro
  });
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false
    });
    if (!gl) {
      console.warn('WebGL 2 is unavailable; showing the static contact background.');
      return;
    }

    const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vertex || !fragment) {
      if (vertex) gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      console.error('Unable to create the grid distortion shader program.');
      return;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Grid distortion shader linking failed:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      console.error('Unable to create the grid distortion vertex buffer.');
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uniformNames = ['uImage', 'uField', 'uGrid', 'uCover', 'uSoftness', 'uChroma', 'uReveal'];
    const uniforms = Object.fromEntries(
      uniformNames.map((name) => [name, gl.getUniformLocation(program, name)])
    );
    gl.uniform1i(uniforms.uImage, 0);
    gl.uniform1i(uniforms.uField, 1);

    const imageTexture = gl.createTexture();
    const fieldTexture = gl.createTexture();
    if (!imageTexture || !fieldTexture) {
      if (imageTexture) gl.deleteTexture(imageTexture);
      if (fieldTexture) gl.deleteTexture(fieldTexture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      console.error('Unable to create the grid distortion textures.');
      return;
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, imageTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduceMotion = motionPreference.matches;
    const pointer = { x: 0, y: 0, px: 0, py: 0, inside: false };
    const state = {
      width: 1,
      height: 1,
      cols: 0,
      rows: 0,
      sim: new Float32Array(0),
      out: new Float32Array(0),
      ripples: [] as Ripple[],
      time: 0,
      reveal: reduceMotion ? 1 : 0,
      loaded: false,
      imageAspect: 1,
      request: 0,
      lastMove: -10,
      phantom: 1
    };
    let raf = 0;
    let last = 0;
    let visible = true;
    let alive = true;
    let hasSize = false;

    const layout = () => {
      if (!hasSize || gl.isContextLost()) return;
      const targetGrid = settingsRef.current.grid;
      const cols =
        state.width < 600
          ? clamp(Math.round(targetGrid * clamp(state.width / 560, 0.5, 1)), 6, targetGrid)
          : targetGrid;
      const maxRows = state.width < 600 ? 72 : 120;
      const rows = clamp(Math.round((cols * state.height) / Math.max(1, state.width)), 2, maxRows);
      if (cols === state.cols && rows === state.rows) return;
      state.cols = cols;
      state.rows = rows;
      state.sim = new Float32Array(cols * rows * 2);
      state.out = new Float32Array(cols * rows * 2);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, cols, rows, 0, gl.RG, gl.FLOAT, state.out);
    };

    const scramble = () => {
      const { sim, cols, rows, width, height } = state;
      const reach = Math.min(width, height) * 0.12;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const index = (row * cols + col) * 2;
          sim[index] = (hash(col + 1, row + 1, 11) * reach) / width;
          sim[index + 1] = (hash(col + 1, row + 1, 23) * reach) / height;
        }
      }
    };

    const brush = (
      currentSettings: DistortionSettings,
      x: number,
      y: number,
      dx: number,
      dy: number,
      weight: number
    ) => {
      const { sim, cols, rows, width, height } = state;
      if (cols <= 0 || rows <= 0 || width <= 0 || height <= 0) return;
      const refWidth = Math.max(width, Math.min(height, 560));
      const reach = Math.max(1, currentSettings.radius * refWidth);
      const cellWidth = width / cols;
      const cellHeight = height / rows;
      const speed = Math.hypot(dx, dy);
      const limit = (0.25 + currentSettings.strength) * 0.4 * refWidth;
      const fromCol = Math.max(0, Math.floor((x - reach) / cellWidth));
      const toCol = Math.min(cols - 1, Math.floor((x + reach) / cellWidth));
      const fromRow = Math.max(0, Math.floor((y - reach) / cellHeight));
      const toRow = Math.min(rows - 1, Math.floor((y + reach) / cellHeight));
      for (let row = fromRow; row <= toRow; row += 1) {
        for (let col = fromCol; col <= toCol; col += 1) {
          const offsetX = (col + 0.5) * cellWidth - x;
          const offsetY = (row + 0.5) * cellHeight - y;
          const distance = Math.hypot(offsetX, offsetY);
          if (distance >= reach) continue;
          const falloff = 1 - (distance / reach) ** 2;
          const influence = currentSettings.strength * GAIN * weight * falloff * falloff;
          let velocityX = dx;
          let velocityY = dy;
          if (currentSettings.mode !== 'drag') {
            const normalX = distance > 0 ? offsetX / distance : 0;
            const normalY = distance > 0 ? offsetY / distance : 0;
            velocityX = currentSettings.mode === 'push' ? normalX * speed : -normalY * speed;
            velocityY = currentSettings.mode === 'push' ? normalY * speed : normalX * speed;
          }
          const index = (row * cols + col) * 2;
          const pixelX = sim[index] * width + velocityX * influence;
          const pixelY = sim[index + 1] * height + velocityY * influence;
          const length = Math.hypot(pixelX, pixelY);
          const scale = length > 0 ? (limit * Math.tanh(length / limit)) / length : 0;
          sim[index] = (pixelX * scale) / width;
          sim[index + 1] = (pixelY * scale) / height;
        }
      }
    };

    const wander = (time: number) => [
      state.width * (0.5 + 0.34 * Math.sin(time * 0.43) + 0.08 * Math.sin(time * 1.21 + 1.7)),
      state.height * (0.5 + 0.3 * Math.sin(time * 0.61 + 0.9) + 0.08 * Math.cos(time * 1.03 + 0.4))
    ];

    const simulate = (currentSettings: DistortionSettings, dt: number) => {
      const { sim } = state;
      const decay = Math.pow(currentSettings.relaxation, dt * 60);
      let peak = 0;
      for (let index = 0; index < sim.length; index += 1) {
        sim[index] *= decay;
        if (Math.abs(sim[index]) < 1e-5) sim[index] = 0;
        else peak = Math.max(peak, Math.abs(sim[index]));
      }
      if (currentSettings.strength <= 0 || reduceMotion) return peak;

      const dx = pointer.x - pointer.px;
      const dy = pointer.y - pointer.py;
      pointer.px = pointer.x;
      pointer.py = pointer.y;
      if (pointer.inside && (dx || dy)) {
        state.lastMove = state.time;
        brush(currentSettings, pointer.x, pointer.y, dx, dy, 1);
        peak = Math.max(peak, 1e-3);
      }

      const resting = state.time - state.lastMove > 2.5;
      state.phantom = clamp(state.phantom + (resting ? dt : -dt * 3), 0, 1);
      if (currentSettings.idle > 0 && state.phantom > 0) {
        const [x, y] = wander(state.time);
        const [previousX, previousY] = wander(state.time - dt);
        brush(
          currentSettings,
          x,
          y,
          x - previousX,
          y - previousY,
          currentSettings.idle * 0.6 * state.phantom * state.phantom
        );
      }
      return peak;
    };

    const compose = (currentSettings: DistortionSettings) => {
      const { sim, out, cols, rows, width, height, time } = state;
      if (!out.length) return;
      out.set(sim);
      if (!state.ripples.length || reduceMotion) return;
      const cellWidth = width / cols;
      const cellHeight = height / rows;
      const refWidth = Math.max(width, Math.min(height, 560));
      const span = Math.hypot(width, height);
      const band = Math.max(cellWidth, cellHeight) * 1.2 + span * 0.03;
      const amount = refWidth * (0.03 + currentSettings.strength * 0.3);
      state.ripples = state.ripples.filter((ripple) => time - ripple.start < RIPPLE_LIFE);
      for (const ripple of state.ripples) {
        const age = (time - ripple.start) / RIPPLE_LIFE;
        const front = age * span * 0.75;
        const fade = (1 - age) ** 2;
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < cols; col += 1) {
            const offsetX = (col + 0.5) * cellWidth - ripple.x;
            const offsetY = (row + 0.5) * cellHeight - ripple.y;
            const distance = Math.hypot(offsetX, offsetY);
            const wave = Math.exp(-(((distance - front) / band) ** 2)) * fade;
            if (wave < 0.002 || distance === 0) continue;
            const index = (row * cols + col) * 2;
            out[index] += (offsetX / distance) * ((wave * amount) / width);
            out[index + 1] += (offsetY / distance) * ((wave * amount) / height);
          }
        }
      }
    };

    const render = () => {
      if (!hasSize || state.cols <= 0 || state.rows <= 0 || gl.isContextLost()) return;
      const { width, height } = state;
      const aspect = clamp(width / Math.max(1, height), 0.2, 5);
      const imageAspect = Math.max(0.1, state.imageAspect);
      const cover = aspect > imageAspect
        ? [1, imageAspect / aspect]
        : [aspect / imageAspect, 1];
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, state.cols, state.rows, gl.RG, gl.FLOAT, state.out);
      const currentSettings = settingsRef.current;
      gl.uniform2f(uniforms.uGrid, state.cols, state.rows);
      gl.uniform2f(uniforms.uCover, cover[0], cover[1]);
      gl.uniform1f(uniforms.uSoftness, currentSettings.softness);
      gl.uniform1f(uniforms.uChroma, currentSettings.chroma);
      gl.uniform1f(uniforms.uReveal, state.reveal);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !visible || !hasSize || document.hidden || gl.isContextLost()) return;
      const currentSettings = settingsRef.current;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      state.time += dt;
      layout();
      if (state.loaded) state.reveal = reduceMotion ? 1 : Math.min(1, state.reveal + dt / 0.6);
      const peak = simulate(currentSettings, dt);
      compose(currentSettings);
      render();
      const busy = peak > 0
        || state.ripples.length > 0
        || (currentSettings.idle > 0 && !reduceMotion)
        || state.reveal < 1;
      if (busy) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const wake = () => {
      if (raf || !alive || !visible || !hasSize || document.hidden || gl.isContextLost()) return;
      raf = requestAnimationFrame(frame);
    };

    const load = (src: string) => {
      const request = ++state.request;
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.decoding = 'async';
      image.onload = () => {
        if (!alive || request !== state.request || gl.isContextLost()) return;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, imageTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        state.imageAspect = image.naturalWidth / Math.max(1, image.naturalHeight);
        state.loaded = true;
        if (hasSize) {
          layout();
          if (settingsRef.current.intro && !reduceMotion) scramble();
          wake();
        }
      };
      image.onerror = () => console.error(`Unable to load grid distortion background: ${src}`);
      image.src = src;
    };

    const onPointerMove = (event: PointerEvent) => {
      const bounds = root.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) {
        pointer.inside = false;
        return;
      }
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      const inside = x >= 0 && y >= 0 && x <= bounds.width && y <= bounds.height;
      if (inside && !pointer.inside) {
        pointer.px = x;
        pointer.py = y;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.inside = inside;
      if (inside && !reduceMotion) wake();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!settingsRef.current.clickRipple || reduceMotion) return;
      const bounds = root.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      if (x < 0 || y < 0 || x > bounds.width || y > bounds.height) return;
      state.ripples.push({ x, y, start: state.time });
      if (state.ripples.length > 4) state.ripples.shift();
      wake();
    };

    const onTouchEnd = (event: PointerEvent) => {
      if (event.pointerType === 'touch') pointer.inside = false;
    };

    const onPointerLeave = () => {
      pointer.inside = false;
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      } else {
        last = 0;
        wake();
      }
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const resize = () => {
      if (gl.isContextLost()) return;
      const rawWidth = root.clientWidth;
      const rawHeight = root.clientHeight;
      if (rawWidth <= 0 || rawHeight <= 0) {
        hasSize = false;
        return;
      }
      const hadSize = hasSize;
      hasSize = true;
      const compact = rawWidth <= 768 || (window.matchMedia?.('(pointer: coarse)').matches ?? false);
      const maxDpr = compact ? 1.25 : 1.5;
      const pixelBudget = compact ? 1.0e6 : 2.2e6;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(pixelBudget / (rawWidth * rawHeight)));
      state.width = rawWidth;
      state.height = rawHeight;
      canvas.width = Math.max(1, Math.round(state.width * dpr));
      canvas.height = Math.max(1, Math.round(state.height * dpr));
      layout();
      if (!hadSize && state.loaded && settingsRef.current.intro && !reduceMotion) scramble();
      compose(settingsRef.current);
      render();
      wake();
    };

    const onMotionPreferenceChange = () => {
      reduceMotion = motionPreference.matches;
      if (reduceMotion) {
        state.reveal = 1;
        state.ripples = [];
        state.sim.fill(0);
      }
      wake();
    };

    controlRef.current = { load, wake };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(root);
    const visibilityObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          visible = entries.some((entry) => entry.isIntersecting);
          if (visible) {
            last = 0;
            wake();
          } else if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
          }
        })
      : undefined;
    visibilityObserver?.observe(root);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onTouchEnd, { passive: true });
    window.addEventListener('pointercancel', onTouchEnd, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    canvas.addEventListener('webglcontextlost', onContextLost);
    motionPreference.addEventListener('change', onMotionPreferenceChange);
    resize();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      controlRef.current = null;
      resizeObserver.disconnect();
      visibilityObserver?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onTouchEnd);
      window.removeEventListener('pointercancel', onTouchEnd);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      motionPreference.removeEventListener('change', onMotionPreferenceChange);
      gl.deleteTexture(imageTexture);
      gl.deleteTexture(fieldTexture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!canvas.isConnected && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  useEffect(() => {
    controlRef.current?.load(imageSrc);
  }, [imageSrc]);

  useEffect(() => {
    controlRef.current?.wake();
  });

  return (
    <div
      ref={rootRef}
      className={`grid-distortion-root${className ? ` ${className}` : ''}`}
      style={style}
    >
      <canvas ref={canvasRef} className="grid-distortion-canvas" aria-hidden="true" />
    </div>
  );
}
