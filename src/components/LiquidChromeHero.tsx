import { useEffect, useRef } from 'react';

export interface LiquidChromeHeroProps {
  className?: string;
  contrastBoost?: boolean;
}

const VERTEX_SHADER = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uPointer;
uniform float uPointerActive;
uniform float uSphereX;
uniform float uSphereY;
uniform float uSphereSize;
uniform float uContrastBoost;

in vec2 vUv;
out vec4 outColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Physical concentric liquid ripple heightfield with trochoidal crest sharpening
float rippleHeight(vec2 xz, vec2 rippleOrigin, float t, vec2 ptrWorld, float ptrAmt) {
  vec2 d = xz - rippleOrigin;
  float r = length(d * vec2(0.92, 1.06));

  // Primary concentric ripples with slight natural dispersion
  float phase1 = r * (11.2 - 1.1 * smoothstep(0.0, 3.6, r)) - t * 1.1;
  float env1 = exp(-r * 0.42) * smoothstep(0.0, 0.16, r + 0.06);
  float w1 = (cos(phase1) + 0.18 * cos(phase1 * 2.0)) * 0.038 * env1;

  // Broader outer liquid swell (sweeping outer arcs)
  float phase2 = r * 3.1 - t * 0.55 + 0.4;
  float env2 = exp(-r * 0.16);
  float w2 = cos(phase2) * 0.048 * env2;

  // Inner tight ripples right beneath the floating sphere
  float w3 = cos(r * 22.0 - t * 1.55) * 0.010 * exp(-r * 1.7);

  // Subtle interactive pointer ripple
  float dp = length(xz - ptrWorld);
  float ptrWave = sin(dp * 11.0 - t * 2.2) * exp(-dp * 1.4) * 0.014 * ptrAmt;

  // Attenuate on left behind text for crisp typography contrast
  float textCalm = smoothstep(-2.4, -0.25, xz.x);
  return (w1 + w2 + w3) * mix(0.28, 1.0, textCalm) + ptrWave;
}

vec3 rippleNormal(vec2 xz, vec2 rippleOrigin, float t, vec2 ptrWorld, float ptrAmt) {
  float e = 0.013;
  float hC = rippleHeight(xz, rippleOrigin, t, ptrWorld, ptrAmt);
  float hX = rippleHeight(xz + vec2(e, 0.0), rippleOrigin, t, ptrWorld, ptrAmt);
  float hZ = rippleHeight(xz + vec2(0.0, e), rippleOrigin, t, ptrWorld, ptrAmt);
  return normalize(vec3(hC - hX, e, hC - hZ));
}

// Cool steel-blue & liquid-silver studio environment for water reflections
vec3 sampleWaterSky(vec3 dir) {
  float y = clamp(dir.y, -0.1, 1.0);
  vec3 horizon = vec3(0.83, 0.88, 0.95);
  vec3 midSky  = vec3(0.38, 0.49, 0.65);
  vec3 zenith  = vec3(0.25, 0.35, 0.50);

  vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.34, y));
  col = mix(col, zenith, smoothstep(0.30, 0.86, y));

  // Broad studio softbox overhead (gives creamy bright silver crests)
  vec3 softboxDir = normalize(vec3(-0.18, 0.72, 0.67));
  float sb = max(dot(dir, softboxDir), 0.0);
  col += vec3(0.42, 0.45, 0.50) * pow(sb, 5.0);
  col += vec3(0.40, 0.42, 0.45) * pow(sb, 18.0);

  // Secondary back-right silver rim bounce
  vec3 rimDir = normalize(vec3(0.36, 0.55, -0.75));
  float rm = max(dot(dir, rimDir), 0.0);
  col += vec3(0.26, 0.29, 0.34) * pow(rm, 6.0);

  return col;
}

// High-contrast liquid-chrome sphere environment matching reference orb
vec3 sampleChromeEnv(vec3 dir, vec3 N, float t, bool forWaterRefl) {
  float ny = N.y;
  float nx = N.x;
  float az = atan(dir.z, dir.x);

  // Smooth curved U-shaped fisheye skyline horizon across lower third of sphere
  float skyline =
    0.014 * sin(az * 6.0 + 0.8) +
    0.008 * cos(az * 13.0 - 1.4) +
    0.004 * sin(az * 24.0 + 2.1);
  float horizonCurve = -0.22 + 0.36 * (nx * nx) + skyline;

  if (forWaterRefl) {
    // Rich dark metallic core with silver edges for undulating reflection on water
    float darkMask = exp(-pow(length(vec2(nx * 1.1, (ny - 0.02) * 1.15)) * 1.45, 2.0));
    return mix(vec3(0.68, 0.76, 0.86), vec3(0.05, 0.10, 0.19), darkMask * 0.92);
  }

  // Deep obsidian-navy central orb core (prominent dark metallic interior)
  float coreDist = length(vec2(nx * 1.05, (ny - 0.18) * 1.22));
  float coreDarkness = exp(-pow(coreDist * 1.62, 2.2));
  vec3 steelEdge = vec3(0.66, 0.75, 0.86);
  vec3 darkCore = vec3(0.02, 0.048, 0.095);
  vec3 upperCol = mix(steelEdge, darkCore, coreDarkness * 0.96);

  // Crisp luminous white studio softbox arc near the top dome
  float topArc = exp(-pow(length(vec2(nx * 0.92, (ny - 0.74) * 2.15)) * 1.72, 2.0));
  upperCol = mix(upperCol, vec3(0.97, 0.99, 1.0), topArc * 0.98);

  // Subtle dark metallic bezel ring just inside the outer upper-side rim
  float r2d = length(vec2(nx, ny));
  float bezel = exp(-pow((r2d - 0.91) * 14.0, 2.0)) * smoothstep(-0.2, 0.65, ny);
  upperCol = mix(upperCol, vec3(0.07, 0.12, 0.21), bezel * 0.54);

  // Lower third reflection: silky icy-silver & slate-blue water sheen
  float gentleWave = 0.5 + 0.5 * sin(ny * 16.0 + nx * 2.0 - t * 0.75);
  vec3 lowerSilver = mix(vec3(0.38, 0.48, 0.61), vec3(0.86, 0.91, 0.97), 0.48 + 0.40 * gentleWave);
  float shelf = smoothstep(horizonCurve - 0.18, horizonCurve, ny);
  lowerSilver = mix(lowerSilver, vec3(0.92, 0.95, 0.99), shelf * 0.60);

  float aboveHorizon = smoothstep(horizonCurve - 0.028, horizonCurve + 0.028, ny);
  return mix(lowerSilver, upperCol, aboveHorizon);
}

vec2 intersectSphere(vec3 ro, vec3 rd, vec3 center, float radius) {
  vec3 oc = ro - center;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - radius * radius;
  float disc = b * b - c;
  if (disc < 0.0) return vec2(-1.0);
  float s = sqrt(disc);
  return vec2(-b - s, -b + s);
}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution.xy) / uResolution.y;

  vec3 ro = vec3(0.0, 2.05, 3.45);
  vec3 target = vec3(0.0, 0.14, -0.35);
  vec3 fwd = normalize(target - ro);
  vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, fwd);
  float focal = 1.68;

  vec3 rd = normalize(p.x * right + p.y * up + focal * fwd);

  vec2 targetScreenP = vec2((uSphereX - 0.5) * aspect, 0.5 - uSphereY);
  vec3 sphereDir = normalize(targetScreenP.x * right + targetScreenP.y * up + focal * fwd);
  float sphereDist = 3.72;
  vec3 sphereCenter = ro + sphereDir * sphereDist;
  float sphereRadius = sphereDist * (uSphereSize / focal);

  vec2 rippleOrigin = sphereCenter.xz;

  vec2 ptrP = vec2((uPointer.x - 0.5) * aspect, 0.5 - uPointer.y);
  vec3 ptrRd = normalize(ptrP.x * right + ptrP.y * up + focal * fwd);
  float ptrT = -ro.y / min(ptrRd.y, -0.05);
  vec2 ptrWorld = ro.xz + ptrRd.xz * clamp(ptrT, 0.5, 10.0);

  // Atmospheric steel-blue backdrop + prominent creamy silver upper-left sweeping arc
  vec3 skyCol = mix(
    vec3(0.42, 0.52, 0.67),
    vec3(0.32, 0.42, 0.58),
    smoothstep(0.45, 1.0, vUv.y)
  );
  float arcCoord = vUv.y - (0.96 - 0.58 * pow(max(0.56 - vUv.x, 0.0), 1.06));
  float diagSweep = exp(-pow(arcCoord * 4.4, 2.0)) * smoothstep(0.68, 0.12, vUv.x);
  skyCol = mix(skyCol, vec3(0.89, 0.93, 0.98), diagSweep * 0.82);

  // Deeper slate-blue mood in far upper-left corner for clean navbar/headline contrast
  float topLeftMood = smoothstep(0.42, 0.0, vUv.x) * smoothstep(0.58, 1.0, vUv.y);
  skyCol = mix(skyCol, vec3(0.28, 0.38, 0.54), topLeftMood * 0.46);

  vec3 color = skyCol;

  // Water plane (y = 0)
  if (rd.y < -0.002) {
    float tPlane = -ro.y / rd.y;
    vec3 hitPos = ro + rd * tPlane;

    vec3 Nw = rippleNormal(hitPos.xz, rippleOrigin, uTime, ptrWorld, uPointerActive);
    vec3 Rw = reflect(rd, Nw);
    Rw.y = abs(Rw.y);

    vec3 waterCol = sampleWaterSky(Rw);

    // Silvery liquid-metal specular highlights along ripple crests
    vec3 L1 = normalize(vec3(-0.22, 0.85, 0.48));
    vec3 L2 = normalize(vec3(0.30, 0.78, -0.55));
    vec3 H1 = normalize(L1 - rd);
    vec3 H2 = normalize(L2 - rd);

    float spec1 = pow(max(dot(Nw, H1), 0.0), 34.0);
    float spec2 = pow(max(dot(Nw, H2), 0.0), 48.0);
    float fresnel = pow(1.0 - max(dot(Nw, -rd), 0.0), 3.0);

    waterCol = mix(vec3(0.32, 0.42, 0.58), waterCol, 0.76 + 0.24 * fresnel);
    waterCol += vec3(0.38, 0.41, 0.45) * spec1;
    waterCol += vec3(0.26, 0.29, 0.33) * spec2;

    // Prominent rippled reflection column directly beneath the floating sphere
    vec2 reflAnchor = vec2(sphereCenter.x, sphereCenter.z + 0.42);
    vec2 reflDelta = (hitPos.xz - reflAnchor) * vec2(1.15, 0.72);
    float reflWindow = exp(-pow(length(reflDelta) / (sphereRadius * 1.25), 2.2));
    vec3 RwRaw = reflect(rd, Nw);
    vec2 reflHit = intersectSphere(hitPos + Nw * 0.004, RwRaw, sphereCenter, sphereRadius * 1.12);
    if (reflHit.x > 0.0 && reflWindow > 0.01) {
      vec3 spPos = hitPos + RwRaw * reflHit.x;
      vec3 spN = normalize(spPos - sphereCenter);
      vec3 spR = reflect(RwRaw, spN);
      vec3 spCol = sampleChromeEnv(spR, spN, uTime, true);
      float reflMask = smoothstep(0.0, 0.34, dot(-RwRaw, spN)) * reflWindow;
      waterCol = mix(waterCol, spCol, 0.84 * reflMask);
    }

    // Soft ambient shadow beneath the sphere
    float shadow = exp(-pow(length(hitPos.xz - reflAnchor) / (sphereRadius * 1.45), 2.0));
    waterCol *= (1.0 - 0.28 * shadow);

    // Smooth atmospheric haze toward far horizon & top
    float distFade = smoothstep(2.8, 9.2, length(hitPos.xz - ro.xz));
    float topFade = smoothstep(0.50, 0.90, vUv.y);
    float fog = clamp(max(distFade * 0.76, topFade * 0.90), 0.0, 1.0);
    color = mix(waterCol, skyCol, fog);
  }

  // Anti-aliased analytic chrome sphere
  vec3 oc = ro - sphereCenter;
  float b = dot(oc, rd);
  float perpSq = dot(oc, oc) - b * b;
  float distToEdge = sqrt(max(perpSq, 0.0)) - sphereRadius;
  float aa = max(fwidth(distToEdge), 0.0012);
  float sphereAlpha = (b < 0.0) ? (1.0 - smoothstep(-aa, aa, distToEdge)) : 0.0;

  if (sphereAlpha > 0.001) {
    float insideSq = max(sphereRadius * sphereRadius - perpSq, 0.0);
    float tHit = -b - sqrt(insideSq);
    vec3 hit = ro + rd * tHit;
    vec3 N = normalize(hit - sphereCenter);
    vec3 R = reflect(rd, N);

    vec3 envCol = sampleChromeEnv(R, N, uTime, false);

    // Crisp outer silver Fresnel rim
    float ndotv = max(dot(N, -rd), 0.0);
    float rim = pow(1.0 - ndotv, 4.2);
    vec3 sphereCol = mix(envCol, vec3(0.95, 0.98, 1.0), rim * 0.78);

    // Crisp upper-left studio glint
    vec3 glintDir = normalize(vec3(-0.22, 0.82, 0.52));
    float glint = pow(max(dot(R, glintDir), 0.0), 56.0);
    sphereCol += vec3(0.28, 0.30, 0.34) * glint;

    color = mix(color, sphereCol, sphereAlpha);
  }

  // Subtle soft glow behind the sphere
  float haloDist = length(p - targetScreenP) / max(uSphereSize, 0.001);
  float halo = exp(-pow(max(haloDist - 0.93, 0.0) * 2.5, 2.0)) * 0.12;
  color += vec3(0.82, 0.89, 0.98) * halo;

  // Gentle left-side calm contrast behind headline & description
  float leftCalm = smoothstep(0.46, 0.0, vUv.x) * smoothstep(0.06, 0.38, vUv.y) * smoothstep(0.88, 0.52, vUv.y);
  color = mix(color, vec3(0.32, 0.42, 0.57), leftCalm * (0.24 + 0.18 * uContrastBoost));

  // Cool silver-platinum desaturation polish matching reference tonal range
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(vec3(luma), color, 0.78);
  color = clamp(color, 0.0, 1.0);
  color = mix(color, smoothstep(0.0, 1.0, color), 0.16);

  outColor = vec4(color, 1.0);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  console.error('LiquidChromeHero shader compile error:', gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
}

export default function LiquidChromeHero({ className = '', contrastBoost = false }: LiquidChromeHeroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contrastRef = useRef(contrastBoost);
  contrastRef.current = contrastBoost;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance'
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('LiquidChromeHero program link error:', gl.getProgramInfoLog(program));
      return;
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uniforms = {
      uResolution: gl.getUniformLocation(program, 'uResolution'),
      uTime: gl.getUniformLocation(program, 'uTime'),
      uPointer: gl.getUniformLocation(program, 'uPointer'),
      uPointerActive: gl.getUniformLocation(program, 'uPointerActive'),
      uSphereX: gl.getUniformLocation(program, 'uSphereX'),
      uSphereY: gl.getUniformLocation(program, 'uSphereY'),
      uSphereSize: gl.getUniformLocation(program, 'uSphereSize'),
      uContrastBoost: gl.getUniformLocation(program, 'uContrastBoost')
    };

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let pointerX = 0.7;
    let pointerY = 0.45;
    let pointerTargetX = 0.7;
    let pointerTargetY = 0.45;
    let pointerActive = 0;
    let pointerTargetActive = 0;
    let rafId = 0;
    let startTime = performance.now();
    let inView = true;

    const getResponsiveSphere = (width: number, height: number) => {
      const aspect = width / Math.max(height, 1);
      if (width <= 600) {
        return { x: 0.5, y: 0.74, size: Math.min(0.108, 0.145 * aspect) };
      }
      if (width <= 900) {
        return { x: 0.66, y: 0.68, size: Math.min(0.122, 0.145 * aspect) };
      }
      return { x: 0.703, y: 0.398, size: 0.140 };
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(parent.clientWidth * dpr));
      const h = Math.max(1, Math.floor(parent.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      resize();
      const w = canvas.width;
      const h = canvas.height;
      gl.viewport(0, 0, w, h);
      gl.useProgram(program);
      gl.bindVertexArray(vao);

      pointerX += (pointerTargetX - pointerX) * 0.08;
      pointerY += (pointerTargetY - pointerY) * 0.08;
      pointerActive += (pointerTargetActive - pointerActive) * 0.06;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = w / dpr;
      const cssH = h / dpr;
      const sphere = getResponsiveSphere(cssW, cssH);
      const t = motionQuery.matches ? 0 : (now - startTime) * 0.001;

      gl.uniform2f(uniforms.uResolution, w, h);
      gl.uniform1f(uniforms.uTime, t);
      gl.uniform2f(uniforms.uPointer, pointerX, pointerY);
      gl.uniform1f(uniforms.uPointerActive, pointerActive);
      gl.uniform1f(uniforms.uSphereX, sphere.x);
      gl.uniform1f(uniforms.uSphereY, sphere.y);
      gl.uniform1f(uniforms.uSphereSize, sphere.size);
      gl.uniform1f(uniforms.uContrastBoost, contrastRef.current ? 1.0 : 0.0);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!motionQuery.matches && inView && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const startLoop = () => {
      if (!rafId && !motionQuery.matches && inView && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const heroEl = document.getElementById('home');
    const onPointerMove = (e: PointerEvent) => {
      if (motionQuery.matches || !heroEl) return;
      const rect = heroEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerTargetX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      pointerTargetY = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      pointerTargetActive = 1;
    };
    const onPointerLeave = () => {
      pointerTargetActive = 0;
    };

    heroEl?.addEventListener('pointermove', onPointerMove, { passive: true });
    heroEl?.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (motionQuery.matches) renderFrame(startTime);
    });
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

    let intersectionObserver: IntersectionObserver | null = null;
    if (heroEl && 'IntersectionObserver' in window) {
      intersectionObserver = new IntersectionObserver(
        ([entry]) => {
          inView = entry.isIntersecting;
          if (inView) startLoop();
        },
        { rootMargin: '120px' }
      );
      intersectionObserver.observe(heroEl);
    }

    const onVisibility = () => {
      if (!document.hidden && inView) startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onMotionChange = () => {
      if (motionQuery.matches) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
        renderFrame(startTime);
      } else {
        startTime = performance.now();
        startLoop();
      }
    };
    motionQuery.addEventListener('change', onMotionChange);

    renderFrame(startTime);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      heroEl?.removeEventListener('pointermove', onPointerMove);
      heroEl?.removeEventListener('pointerleave', onPointerLeave);
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      motionQuery.removeEventListener('change', onMotionChange);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        pointerEvents: 'none'
      }}
    />
  );
}
