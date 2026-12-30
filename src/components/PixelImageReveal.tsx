import { useEffect } from 'react';

export type PixelRevealEffect =
  | 'assemble'
  | 'twinkle'
  | 'rain'
  | 'burst'
  | 'vortex'
  | 'wave'
  | 'glitch'
  | 'scan'
  | 'depth';

export type PixelRevealDirection =
  | 'auto'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'random'
  | 'center'
  | 'outside'
  | 'diagonal'
  | 'bright'
  | 'dark';

export type PixelRevealEasing = 'linear' | 'easeOut' | 'easeInOut';

export interface PixelImageRevealProps {
  /** CSS selector pointing to the existing container holding the target <img>. */
  targetSelector: string;
  effect?: PixelRevealEffect;
  strength?: number;
  direction?: PixelRevealDirection;
  duration?: number;
  speed?: number;
  delay?: number;
  smoothness?: number;
  scatter?: number;
  travel?: number;
  easing?: PixelRevealEasing;
  pixelSize?: number;
  columns?: number;
  spacing?: number;
  roundness?: number;
  colorFrom?: 'image' | 'custom';
  colors?: string[];
  opacity?: number;
  brightness?: number;
  imageTint?: number;
  glow?: number;
  glowSize?: number;
  idleOpacity?: number;
  fit?: 'cover' | 'contain' | 'fill';
  positionX?: number;
  positionY?: number;
  scale?: number;
  reducedMotion?: boolean;
  onStart?: () => void;
  onComplete?: () => void;
}

interface EngineConfig {
  fit: 'cover' | 'contain' | 'fill';
  scale: number;
  positionX: number;
  positionY: number;
  pixelSize: number;
  columns: number;
  spacing: number;
  roundness: number;
  colors: string[];
  opacity: number;
  brightness: number;
  imageTint: number;
  glow: number;
  glowSize: number;
  effect: PixelRevealEffect;
  strength: number;
  direction: PixelRevealDirection;
  duration: number;
  delay: number;
  smoothness: number;
  scatter: number;
  travel: number;
  easing: PixelRevealEasing;
  idleOpacity: number;
}

interface EngineEvents {
  onStart?: () => void;
  onComplete?: () => void;
}

interface Surface {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  uniforms: Record<string, WebGLUniformLocation | null>;
  texture: WebGLTexture;
  buffer: WebGLBuffer;
  program: WebGLProgram;
  instanceCount: number;
  colors: Float32Array;
}

interface GridMetrics {
  ratio: number;
  cell: number;
  columns: number;
  count: number;
  bounds: [number, number, number, number];
}

// Ported from Framer ImageRevealEffects (PixelImageReveal-Gw7Mwumrc1q2.js@MAp72qGt0SvtoJoODwLV)
const MAX_COLORS = 6;
const MAX_CELLS = 150_000;
const MAX_CANVAS_PIXELS = 6_000_000;
const HANDOFF_MS = 140;
const INSTANCE_BYTES = 12;

const DIRECTION_INDEX: Record<Exclude<PixelRevealDirection, 'auto'>, number> = {
  left: 0,
  right: 1,
  top: 2,
  bottom: 3,
  random: 4,
  center: 5,
  diagonal: 6,
  bands: 7,
  outside: 8,
  bright: 9,
  dark: 10
} as Record<Exclude<PixelRevealDirection, 'auto'>, number>;

const EFFECTS: Record<
  PixelRevealEffect,
  { index: number; direction: Exclude<PixelRevealDirection, 'auto'> | 'bands'; scatter: number; life: number }
> = {
  assemble: { index: 0, direction: 'left', scatter: 1, life: 1 },
  twinkle: { index: 1, direction: 'random', scatter: 1, life: 0.6 },
  rain: { index: 2, direction: 'bottom', scatter: 0.7, life: 1 },
  burst: { index: 3, direction: 'center', scatter: 0.5, life: 1.3 },
  vortex: { index: 4, direction: 'center', scatter: 0.3, life: 1.5 },
  wave: { index: 5, direction: 'left', scatter: 0.15, life: 1.3 },
  glitch: { index: 6, direction: 'bands', scatter: 0.1, life: 1 },
  scan: { index: 7, direction: 'top', scatter: 0.1, life: 0.4 },
  depth: { index: 8, direction: 'center', scatter: 0.6, life: 1.2 }
};

const PASS = { pixels: 0, glow: 1 } as const;
const DEFAULT_COLORS = ['#FFFFFF', '#7CF5FF', '#6A5CFF'];

const VERTEX_SHADER = `#version 300 es
precision highp float;
precision highp int;

layout(location = 0) in vec4 aSeed;
layout(location = 1) in uint aIndex;

uniform sampler2D uImage;
uniform vec2 uResolution;
uniform vec4 uBounds;
uniform float uCell;
uniform int uColumns;
uniform int uPass;
uniform int uDirection;
uniform int uEffect;
uniform float uStrength;
uniform float uProgress;
uniform float uLife;
uniform float uScatter;
uniform float uTravel;
uniform float uSpacing;
uniform float uBrightness;
uniform float uImageTint;
uniform float uGlowRadius;
uniform vec3 uColors[${MAX_COLORS}];
uniform int uColorCount;

out vec2 vUv;
out vec2 vLocal;
flat out vec4 vCenter;
flat out vec3 vColor;
flat out float vTime;

float hash(float x) { return fract(sin(x * 91.17) * 43758.5453); }
float easeOut(float x) { float i = 1.0 - x; return 1.0 - i * i * i; }

void main() {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);

    vec2 cell = vec2(float(int(aIndex) % uColumns), float(int(aIndex) / uColumns));
    vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
    vec2 center = (cell + 0.5) * uCell;
    vec2 n = clamp((center - uBounds.xy) / uBounds.zw, 0.0, 1.0);

    float order = aSeed.x;
    vec2 heading = vec2(0.0);
    if (uDirection == 0) { order = n.x; heading = vec2(1.0, 0.0); }
    else if (uDirection == 1) { order = 1.0 - n.x; heading = vec2(-1.0, 0.0); }
    else if (uDirection == 2) { order = n.y; heading = vec2(0.0, 1.0); }
    else if (uDirection == 3) { order = 1.0 - n.y; heading = vec2(0.0, -1.0); }
    else if (uDirection == 5) {
        vec2 d = n - 0.5;
        order = length(d) * 1.41421356;
        heading = d / max(length(d), 0.001);
    }
    else if (uDirection == 6) { order = (n.x + n.y) * 0.5; heading = vec2(0.7071); }
    else if (uDirection == 7) order = mix(hash(floor(n.y * 16.0) + 7.0), n.x, 0.2);
    else if (uDirection == 8) {
        vec2 d = n - 0.5;
        order = 1.0 - length(d) * 1.41421356;
        heading = -d / max(length(d), 0.001);
    }
    else if (uDirection >= 9) {
        vec4 c = textureLod(uImage, clamp(center / uResolution, 0.0, 1.0), 0.0);
        float light = dot(c.rgb / max(c.a, 0.001), vec3(0.299, 0.587, 0.114));
        order = uDirection == 9 ? 1.0 - light : light;
    }
    if (uDirection != 4) order = mix(order, aSeed.x, uScatter);

    float t = clamp((uProgress - order * (1.0 - uLife)) / uLife, 0.0, 1.0);
    if (t <= 0.0) return;
    if (uPass == 1 && t >= 1.0) return;

    vCenter = textureLod(uImage, clamp(center / uResolution, 0.0, 1.0), 0.0);
    vTime = t;
    vLocal = corner;

    int pick = min(int(aSeed.y * float(uColorCount)), uColorCount - 1);
    vec3 own = vCenter.rgb / max(vCenter.a, 0.001);
    float peak = max(own.r, max(own.g, own.b));
    vec3 vivid = min(own * max(1.0, 0.95 / max(peak, 0.22)) + 0.04, 1.0);
    vec3 color = mix(uColors[pick], vivid, uImageTint) * uBrightness;
    vec3 hot = mix(vec3(1.0), min(vivid + 0.3, 1.0), uImageTint);
    float ignition = 1.0 - smoothstep(0.0, 0.4, t);
    vColor = min(mix(color, hot, ignition * clamp(uBrightness - 1.0, 0.0, 1.0)), 1.0);

    float arrive = min(t / 0.65, 1.0);
    float away = 1.0 - easeOut(arrive);
    float glide = 1.0 - smoothstep(0.0, 0.8, t);
    float grow = easeOut(min(t / 0.35, 1.0));
    float angle = aSeed.z * 6.2831853;
    vec2 anyway = vec2(cos(angle), sin(angle));
    vec2 middle = uBounds.xy + uBounds.zw * 0.5;
    vec2 size = uBounds.zw;

    if (uEffect == 0) {
        center += (heading + anyway * 0.8) * (0.3 + 0.7 * aSeed.w) * uTravel * away;
    } else if (uEffect == 1) {
        grow *= 1.0 + 0.9 * uStrength * sin(arrive * 3.14159265);
    } else if (uEffect == 2) {
        float height = size.y * (0.3 + 0.7 * aSeed.w) * uStrength;
        center.y -= height * (1.0 - arrive * arrive);
        center.x += (aSeed.z - 0.5) * uCell * 4.0 * (1.0 - arrive);
    } else if (uEffect == 3) {
        center += ((middle - center) * (0.75 + 0.25 * aSeed.w)
            + anyway * min(size.x, size.y) * 0.1) * uStrength * glide;
    } else if (uEffect == 4) {
        float turn = glide * uStrength * (2.6 + 0.4 * aSeed.w);
        vec2 d = (center - middle) * (1.0 + 0.35 * glide * uStrength);
        center = middle + mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d;
    } else if (uEffect == 5) {
        bool vertical = uDirection == 2 || uDirection == 3;
        float along = vertical ? n.y : n.x;
        float swing = sin(along * 16.0 + t * 4.0) * 0.3 * glide * uStrength;
        center += (vertical ? vec2(swing, 0.0) : vec2(0.0, swing)) * size;
    } else if (uEffect == 6) {
        float side = hash(floor(n.y * 16.0)) < 0.5 ? -1.0 : 1.0;
        float reach = 0.25 + 0.45 * hash(floor(n.y * 48.0) + 3.0);
        float steps = floor(glide * 7.0 + aSeed.w * 0.3) / 7.0;
        center.x += side * reach * size.x * steps * uStrength;
    } else if (uEffect == 7) {
        grow = 1.0;
    } else {
        center += (center - middle) * 1.6 * glide * uStrength;
        grow *= 1.0 + 2.0 * glide * uStrength;
    }

    float halfSize;
    if (uPass == 1) {
        if (vCenter.a < 0.02) return;
        halfSize = uCell * 0.5 + uGlowRadius;
    } else {
        float gap = uSpacing * (1.0 - smoothstep(0.55, 0.95, t));
        halfSize = 0.5 * max(uCell - gap, 1.0) * grow;
    }

    vUv = ((cell + 0.5) * uCell + corner * min(halfSize, 0.5 * uCell)) / uResolution;
    vec2 position = (center + corner * halfSize) / uResolution * 2.0 - 1.0;
    gl_Position = vec4(position.x, -position.y, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;

uniform sampler2D uImage;
uniform int uPass;
uniform float uCell;
uniform float uOpacity;
uniform float uBrightness;
uniform float uRoundness;
uniform float uGlow;

in vec2 vUv;
in vec2 vLocal;
flat in vec4 vCenter;
flat in vec3 vColor;
flat in float vTime;

out vec4 outColor;

void main() {
    if (uPass == 1) {
        float falloff = max(1.0 - length(vLocal), 0.0);
        float envelope = smoothstep(0.0, 0.2, vTime) * (1.0 - smoothstep(0.3, 0.9, vTime));
        float g = min(falloff * falloff * envelope * uGlow * vCenter.a, 1.0);
        outColor = vec4(vColor * g, g);
        return;
    }

    vec4 image = mix(vCenter, texture(uImage, vUv), smoothstep(0.45, 0.95, vTime));
    float flash = 1.0 - smoothstep(0.4, 1.0, vTime);
    vec3 base = min(image.rgb * (1.0 + (uBrightness - 1.0) * flash), vec3(image.a));
    float lit = uOpacity * (1.0 - smoothstep(0.25, 0.9, vTime));
    vec4 color = vec4(mix(base, vColor * image.a, lit), image.a);

    float mask = smoothstep(0.0, 0.12, vTime);
    float roundness = uRoundness * (1.0 - smoothstep(0.55, 0.95, vTime));
    if (roundness > 0.001) {
        vec2 q = abs(vLocal) - (1.0 - roundness);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - roundness;
        float aa = 2.0 / uCell;
        mask *= 1.0 - smoothstep(-aa, aa, d);
    }
    outColor = color * mask;
}`;

const UNIFORMS = [
  'uImage', 'uResolution', 'uBounds', 'uCell', 'uColumns', 'uPass',
  'uDirection', 'uEffect', 'uStrength', 'uProgress', 'uLife', 'uScatter',
  'uTravel', 'uSpacing', 'uBrightness', 'uImageTint', 'uGlowRadius',
  'uColors', 'uColorCount', 'uOpacity', 'uRoundness', 'uGlow'
] as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const EASINGS: Record<PixelRevealEasing, (x: number) => number> = {
  linear: x => x,
  easeOut: x => 1 - (1 - x) * (1 - x),
  easeInOut: x => (1 - Math.cos(Math.PI * x)) / 2
};

function createInstances(count: number): ArrayBuffer {
  const buffer = new ArrayBuffer(count * INSTANCE_BYTES);
  const seeds = new Uint16Array(buffer);
  const indices = new Uint32Array(buffer);
  let state = 2654435769;
  const random = () => {
    state = (state + 1831565813) | 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return (x ^ (x >>> 14)) >>> 0;
  };
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 4; k++) seeds[i * 6 + k] = random() & 65535;
    const j = random() % (i + 1);
    indices[i * 3 + 2] = indices[j * 3 + 2];
    indices[j * 3 + 2] = i;
  }
  return buffer;
}

function placeImage(image: HTMLImageElement, w: number, h: number, config: EngineConfig) {
  const naturalW = image.naturalWidth || w;
  const naturalH = image.naturalHeight || h;
  let scaleX = w / naturalW;
  let scaleY = h / naturalH;
  if (config.fit !== 'fill') {
    const pick = config.fit === 'cover' ? Math.max : Math.min;
    scaleX = scaleY = pick(scaleX, scaleY);
  }
  const width = naturalW * scaleX * config.scale;
  const height = naturalH * scaleY * config.scale;
  return {
    x: (w - width) * config.positionX,
    y: (h - height) * config.positionY,
    width,
    height
  };
}

const getRatio = (width: number, height: number) =>
  Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, width * height)));

function getCell(w: number, h: number, ratio: number, config: EngineConfig): number {
  const requested = config.columns ? w / config.columns : config.pixelSize * ratio;
  const smallest = Math.ceil(Math.sqrt((w * h) / MAX_CELLS));
  return Math.max(1, smallest, Math.round(requested));
}

function resolveColors(colors: string[], probe: HTMLElement): Float32Array {
  const result = new Float32Array(MAX_COLORS * 3).fill(1);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return result;
  colors.slice(0, MAX_COLORS).forEach((color, i) => {
    probe.style.color = '';
    probe.style.color = color;
    context.fillStyle = '#ffffff';
    context.fillStyle = getComputedStyle(probe).color;
    context.clearRect(0, 0, 1, 1);
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    result.set([r / 255, g / 255, b / 255], i * 3);
  });
  probe.style.color = '';
  return result;
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram();
  if (!program) throw new Error('Could not create WebGL program');
  const sources: Array<[number, string]> = [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      throw new Error('Could not create WebGL shader');
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const details = gl.getShaderInfoLog(shader) || 'no details given';
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      throw new Error(`Shader failed to compile: ${details}`);
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const details = gl.getProgramInfoLog(program) || 'no details given';
    gl.deleteProgram(program);
    throw new Error(`WebGL program failed to link: ${details}`);
  }
  return program;
}

class PixelRevealEngine {
  private host: HTMLElement;
  private image: HTMLImageElement;
  private config: EngineConfig;
  private events: EngineEvents;
  private surface: Surface | null = null;
  private grid: GridMetrics | null = null;
  private phase: 'idle' | 'delay' | 'running' = 'idle';
  private progress = 0;
  private wait = 0;
  private onScreen = true;
  private frame = 0;
  private lastTime = 0;
  private handoff = 0;
  private stale = true;
  private failed = false;

  constructor(host: HTMLElement, image: HTMLImageElement, config: EngineConfig, events: EngineEvents) {
    this.host = host;
    this.image = image;
    this.config = config;
    this.events = events;
  }

  resize() {
    this.stale = true;
    if (this.surface && this.progress < 1 && this.phase !== 'idle') {
      this.redraw();
    }
  }

  setOnScreen(onScreen: boolean) {
    this.onScreen = onScreen;
    if (this.phase === 'idle') return;
    if (!onScreen) {
      this.release();
    } else if (!this.surface && this.progress > 0 && this.progress < 1) {
      this.redraw();
    }
  }

  play() {
    if (this.failed) return;
    this.stale = true;
    this.progress = 0;
    this.wait = this.config.delay;
    this.phase = this.wait > 0 ? 'delay' : 'running';
    this.showImage(false);
    if (this.phase === 'running') this.events.onStart?.();
    if (this.onScreen) this.redraw();
    this.start();
  }

  complete() {
    this.stop();
    this.release();
    this.progress = 1;
    this.showImage(true);
  }

  destroy() {
    this.stop();
    this.release();
    this.image.style.opacity = '';
    this.image.style.transition = '';
  }

  private start() {
    if (this.frame || this.phase === 'idle') return;
    this.lastTime = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  private stop() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.handoff);
    this.frame = 0;
    this.phase = 'idle';
  }

  private tick = (time: number) => {
    this.frame = 0;
    if (this.phase === 'idle') return;
    const delta = this.lastTime ? Math.min((time - this.lastTime) / 1000, 0.1) : 0;
    this.lastTime = time;

    if (this.phase === 'delay') {
      this.wait -= delta;
      if (this.wait <= 0) {
        this.phase = 'running';
        this.events.onStart?.();
      }
    } else {
      const step = delta / Math.max(this.config.duration, 0.05);
      this.progress = clamp(this.progress + step, 0, 1);
      if (this.onScreen) this.redraw();
      if (this.failed) return;
      if (this.progress >= 1) {
        this.events.onComplete?.();
        this.showImage(true);
        this.phase = 'idle';
        clearTimeout(this.handoff);
        this.handoff = window.setTimeout(() => this.release(), HANDOFF_MS);
        return;
      }
    }

    if (!this.frame && !this.failed) {
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  private showImage(visible: boolean) {
    this.image.style.transition = 'none';
    this.image.style.opacity = String(visible ? 1 : this.config.idleOpacity);
  }

  private redraw() {
    try {
      clearTimeout(this.handoff);
      if (!this.surface) this.surface = this.createSurface();
      if (this.stale) this.prepare(this.surface);
      this.draw(this.surface);
      this.surface.canvas.style.visibility = 'visible';
    } catch (error) {
      console.warn('PixelImageReveal: falling back to plain image.', error);
      this.failed = true;
      this.complete();
      this.events.onComplete?.();
    }
  }

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    const surface = this.surface;
    surface?.canvas.addEventListener(
      'webglcontextrestored',
      () => surface.gl.getExtension('WEBGL_lose_context')?.loseContext(),
      { once: true }
    );
    this.complete();
    this.events.onComplete?.();
  };

  private createSurface(): Surface {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.className = 'pixel-reveal-canvas';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;';
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true
    });
    if (!gl) throw new Error('WebGL2 is unavailable');
    const program = createProgram(gl);
    gl.useProgram(program);

    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    for (const name of UNIFORMS) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }

    const buffer = gl.createBuffer();
    if (!buffer) throw new Error('Could not create WebGL buffer');
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, INSTANCE_BYTES, 0);
    gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_INT, INSTANCE_BYTES, 8);
    gl.vertexAttribDivisor(1, 1);

    const texture = gl.createTexture();
    if (!texture) throw new Error('Could not create WebGL texture');
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);

    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.host.appendChild(canvas);
    this.stale = true;

    return {
      canvas,
      gl,
      uniforms,
      texture,
      buffer,
      program,
      instanceCount: 0,
      colors: new Float32Array(MAX_COLORS * 3)
    };
  }

  private release() {
    clearTimeout(this.handoff);
    const surface = this.surface;
    if (!surface) return;
    this.surface = null;
    surface.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    surface.gl.deleteTexture(surface.texture);
    surface.gl.deleteBuffer(surface.buffer);
    surface.gl.deleteProgram(surface.program);
    surface.canvas.remove();
    surface.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private prepare(surface: Surface) {
    const { config, host, image } = this;
    const { canvas, gl } = surface;
    const width = host.offsetWidth;
    const height = host.offsetHeight;
    this.stale = false;
    if (!width || !height) {
      this.grid = null;
      return;
    }

    const ratio = Math.min(getRatio(width, height), gl.getParameter(gl.MAX_TEXTURE_SIZE) / Math.max(width, height));
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    gl.viewport(0, 0, w, h);

    const { x, y, width: drawW, height: drawH } = placeImage(image, w, h, config);
    const composed = document.createElement('canvas');
    composed.width = w;
    composed.height = h;
    const context = composed.getContext('2d');
    if (!context) throw new Error('2D canvas is unavailable');
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, x, y, drawW, drawH);

    gl.bindTexture(gl.TEXTURE_2D, surface.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, composed);

    const cell = getCell(w, h, ratio, config);
    const columns = Math.ceil(w / cell);
    const count = columns * Math.ceil(h / cell);
    if (count !== surface.instanceCount) {
      gl.bindBuffer(gl.ARRAY_BUFFER, surface.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, createInstances(count), gl.STATIC_DRAW);
      surface.instanceCount = count;
    }

    const left = clamp(x, 0, w);
    const top = clamp(y, 0, h);
    this.grid = {
      ratio,
      cell,
      columns,
      count,
      bounds: [left, top, Math.max(1, clamp(x + drawW, 0, w) - left), Math.max(1, clamp(y + drawH, 0, h) - top)]
    };
    surface.colors = resolveColors(config.colors, canvas);
  }

  private draw(surface: Surface) {
    const { canvas, gl, uniforms: u, colors } = surface;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const { config, grid, progress } = this;
    if (!grid || progress <= 0) return;

    const { ratio, cell } = grid;
    const glowRadius = config.glowSize * ratio;
    const haloArea = (cell + glowRadius * 2) ** 2;
    const glowShare = Math.min(1, (3 * cell * cell) / haloArea);

    gl.uniform1i(u.uImage, 0);
    gl.uniform2f(u.uResolution, canvas.width, canvas.height);
    gl.uniform4fv(u.uBounds, grid.bounds);
    gl.uniform1f(u.uCell, cell);
    gl.uniform1i(u.uColumns, grid.columns);

    const effect = EFFECTS[config.effect] ?? EFFECTS.assemble;
    const direction = config.direction === 'auto' ? effect.direction : config.direction;
    gl.uniform1i(u.uDirection, DIRECTION_INDEX[direction as Exclude<PixelRevealDirection, 'auto'>] ?? 0);

    const eased = EASINGS[config.easing](progress);
    gl.uniform1f(u.uProgress, progress >= 1 ? 1.01 : eased);
    gl.uniform1i(u.uEffect, effect.index);
    gl.uniform1f(u.uStrength, config.strength);

    const life = (0.08 + 0.62 * config.smoothness) * effect.life;
    gl.uniform1f(u.uLife, Math.min(life, 0.9));
    gl.uniform1f(u.uScatter, config.scatter * effect.scatter);
    gl.uniform1f(u.uTravel, config.travel * ratio);
    gl.uniform1f(u.uSpacing, Math.min(config.spacing * ratio, cell * 0.8));
    gl.uniform1f(u.uBrightness, config.brightness);
    gl.uniform1f(u.uImageTint, config.imageTint);
    gl.uniform1f(u.uGlowRadius, glowRadius);
    gl.uniform3fv(u.uColors, colors);
    gl.uniform1i(u.uColorCount, clamp(config.colors.length, 1, MAX_COLORS));
    gl.uniform1f(u.uOpacity, config.opacity);
    gl.uniform1f(u.uRoundness, config.roundness);
    gl.uniform1f(u.uGlow, config.glow);

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(u.uPass, PASS.pixels);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, grid.count);

    if (progress < 1 && config.glow > 0 && config.glowSize > 0) {
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(u.uPass, PASS.glow);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(grid.count * glowShare));
    }
  }
}

export default function PixelImageReveal({
  targetSelector,
  effect = 'assemble',
  strength = 100,
  direction = 'auto',
  duration = 2.4,
  speed = 1,
  delay = 0,
  smoothness = 50,
  scatter = 45,
  travel = 24,
  easing = 'easeInOut',
  pixelSize = 5,
  columns = 0,
  spacing = 1,
  roundness = 0,
  colorFrom = 'image',
  colors = DEFAULT_COLORS,
  opacity = 100,
  brightness = 130,
  imageTint = 35,
  glow = 60,
  glowSize = 14,
  idleOpacity = 0,
  fit = 'contain',
  positionX = 50,
  positionY = 100,
  scale = 100,
  reducedMotion = true,
  onStart,
  onComplete
}: PixelImageRevealProps) {
  const colorsKey = colors.join('|');

  useEffect(() => {
    const host = document.querySelector<HTMLElement>(targetSelector);
    const image = host?.querySelector<HTMLImageElement>('img');
    if (!host || !image) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion && motionQuery.matches) {
      image.style.opacity = '1';
      onComplete?.();
      return;
    }

    const filteredColors = colors.filter(Boolean);
    const config: EngineConfig = {
      fit,
      scale: scale / 100,
      positionX: positionX / 100,
      positionY: positionY / 100,
      pixelSize,
      columns,
      spacing,
      roundness: roundness / 100,
      colors: filteredColors.length ? filteredColors : ['#FFFFFF'],
      opacity: opacity / 100,
      brightness: brightness / 100,
      imageTint: colorFrom === 'custom' ? imageTint / 100 : 1,
      glow: glow / 100,
      glowSize,
      effect,
      strength: strength / 100,
      direction,
      duration: duration / Math.max(speed, 0.05),
      delay,
      smoothness: smoothness / 100,
      scatter: scatter / 100,
      travel,
      easing,
      idleOpacity: idleOpacity / 100
    };

    const engine = new PixelRevealEngine(host, image, config, { onStart, onComplete });
    let disposed = false;
    let started = false;

    const resizeObserver = new ResizeObserver(() => engine.resize());
    resizeObserver.observe(host);

    const viewObserver = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      engine.setOnScreen(entry.isIntersecting);
    });
    viewObserver.observe(host);

    const startReveal = () => {
      if (disposed || started) return;
      started = true;
      engine.play();
    };

    const onReady = () => {
      if (disposed) return;
      image.decode().then(startReveal, startReveal);
    };

    const onMotionChange = () => {
      if (reducedMotion && motionQuery.matches) {
        engine.complete();
      }
    };
    motionQuery.addEventListener('change', onMotionChange);

    if (image.complete && image.naturalWidth > 0) {
      onReady();
    } else {
      image.addEventListener('load', onReady, { once: true });
      image.addEventListener('error', () => engine.complete(), { once: true });
    }

    return () => {
      disposed = true;
      image.removeEventListener('load', onReady);
      motionQuery.removeEventListener('change', onMotionChange);
      resizeObserver.disconnect();
      viewObserver.disconnect();
      engine.destroy();
    };
  }, [
    targetSelector,
    effect,
    strength,
    direction,
    duration,
    speed,
    delay,
    smoothness,
    scatter,
    travel,
    easing,
    pixelSize,
    columns,
    spacing,
    roundness,
    colorFrom,
    colorsKey,
    opacity,
    brightness,
    imageTint,
    glow,
    glowSize,
    idleOpacity,
    fit,
    positionX,
    positionY,
    scale,
    reducedMotion,
    onStart,
    onComplete
  ]);

  return null;
}
