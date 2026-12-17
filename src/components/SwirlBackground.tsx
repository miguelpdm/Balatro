import { useEffect, useRef } from 'react';

export type SwirlTheme = 'classic' | 'shop' | 'boss' | 'endless';

export interface SwirlBackgroundProps {
  /** Color palette preset matching current game phase */
  theme?: SwirlTheme;
  /** Multiplier for vortex rotation & fluid motion speed (default: 1.0) */
  spinSpeed?: number;
  /** Paint-band sharpness & swirl intensity (default: 1.0) */
  contrast?: number;
  /** Enable subtle CRT barrel curvature & edge vignette inside shader (default: true) */
  crtCurvature?: boolean;
  /** Retro pixel-shader quantization size in CSS pixels (default: 2.0, set 1 for ultra-smooth) */
  pixelSize?: number;
  /** Optional extra CSS class on the canvas element */
  className?: string;
}

type RGB = [number, number, number];

interface ThemePalette {
  col1: RGB; // Primary vivid paint swirl
  col2: RGB; // Secondary complementary paint swirl
  col3: RGB; // Deep felt/void base tone
  spinBoost: number;
  contrastBoost: number;
}

const PALETTES: Record<SwirlTheme, ThemePalette> = {
  // Classic Balatro table: rich crimson, deep navy, and poker-felt teal
  classic: {
    col1: [0.81, 0.19, 0.18], // #cf302e Crimson
    col2: [0.09, 0.38, 0.42], // #17616b Teal
    col3: [0.06, 0.11, 0.18], // #0f1c2e Deep Navy
    spinBoost: 1.0,
    contrastBoost: 1.0,
  },
  // Shop phase: lush emerald felt, warm gold, and dark jade teal
  shop: {
    col1: [0.13, 0.51, 0.31], // #21824f Emerald
    col2: [0.76, 0.56, 0.14], // #c28f24 Gold
    col3: [0.04, 0.16, 0.18], // #0a292e Dark Teal
    spinBoost: 0.82,
    contrastBoost: 0.95,
  },
  // Boss Blind: ominous deep royal purple, fierce crimson, and obsidian shadow
  boss: {
    col1: [0.74, 0.11, 0.20], // #bd1c33 Fierce Crimson
    col2: [0.35, 0.09, 0.52], // #591785 Deep Purple
    col3: [0.04, 0.03, 0.07], // #0a0812 Obsidian
    spinBoost: 1.45,
    contrastBoost: 1.18,
  },
  // Endless Mode (Ante 9+): electric violet, luminous cyan, and astral gold
  endless: {
    col1: [0.46, 0.15, 0.80], // #7526cc Electric Violet
    col2: [0.08, 0.64, 0.69], // #14a3b0 Luminous Cyan
    col3: [0.84, 0.60, 0.15], // #d69926 Gold accent mixed over dark base
    spinBoost: 1.3,
    contrastBoost: 1.12,
  },
};

const VERTEX_SHADER_SRC = `
attribute vec2 a_position;
varying vec2 v_uv;

void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// Authentic Balatro-inspired iterative polar vortex + fluid paint domain-warp shader
const FRAGMENT_SHADER_SRC = `
precision highp float;

varying vec2 v_uv;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_col1;
uniform vec3 u_col2;
uniform vec3 u_col3;
uniform float u_contrast;
uniform float u_crt;
uniform float u_pixelSize;
uniform float u_isEndless;

vec2 applyCrtCurvature(vec2 uv, float amount) {
  vec2 centered = uv * 2.0 - 1.0;
  vec2 offset = centered.yx * centered.yx;
  centered += centered * offset * amount;
  return centered * 0.5 + 0.5;
}

void main() {
  vec2 rawUv = v_uv;
  vec2 curvedUv = u_crt > 0.5 ? applyCrtCurvature(rawUv, 0.035) : rawUv;

  // Outside subtle CRT bezel boundary -> soft dark edge
  if (curvedUv.x < 0.0 || curvedUv.x > 1.0 || curvedUv.y < 0.0 || curvedUv.y > 1.0) {
    gl_FragColor = vec4(0.02, 0.02, 0.04, 1.0);
    return;
  }

  // Subtle retro pixel-grid quantization characteristic of Balatro's shader
  vec2 fragCoord = curvedUv * u_resolution;
  float px = max(1.0, u_pixelSize);
  vec2 quantCoord = floor(fragCoord / px) * px + px * 0.5;

  float minDim = max(1.0, min(u_resolution.x, u_resolution.y));
  vec2 uv = (quantCoord - 0.5 * u_resolution) / minDim;

  // Polar vortex twist around center
  float radius = length(uv);
  float angle = atan(uv.y, uv.x);
  float vortexTwist = u_time * 0.22 - 1.65 / (radius + 0.58) + radius * 1.15;
  angle += vortexTwist;

  vec2 p = vec2(cos(angle), sin(angle)) * radius * 2.45;

  // 5-iteration sinusoidal liquid-paint domain warping
  float t = u_time * 0.55;
  float scale = 1.15;
  for (int i = 0; i < 5; i++) {
    scale *= 1.38;
    p += (0.58 / scale) * vec2(
      cos(p.y * scale + t + float(i) * 1.17),
      sin(p.x * scale - t * 0.88 + float(i) * 0.83)
    );
  }

  // Crisp 3-band acrylic paint separation
  float paintWave = sin(p.x * 1.65 + p.y * 1.35) * 0.5 + 0.5;
  float secondaryWave = cos(p.x * 1.25 - p.y * 1.85 + t * 0.35) * 0.5 + 0.5;

  float sharpness = 2.4 * u_contrast;
  float band1 = smoothstep(0.46 - 0.22 / sharpness, 0.46 + 0.22 / sharpness, paintWave);
  float band2 = smoothstep(0.52 - 0.24 / sharpness, 0.52 + 0.24 / sharpness, secondaryWave);
  float ridge = smoothstep(0.84, 0.98, sin((p.x - p.y) * 2.3) * 0.5 + 0.5);

  vec3 baseDark = u_isEndless > 0.5 ? vec3(0.05, 0.04, 0.11) : u_col3;
  vec3 color = mix(baseDark, u_col2, band2 * 0.88);
  color = mix(color, u_col1, band1 * 0.84);

  if (u_isEndless > 0.5) {
    // Gleaming gold ribbons in Endless mode
    color = mix(color, u_col3, ridge * 0.55);
  } else {
    // Subtle bright paint-edge highlight
    color += (u_col1 * 0.14 + u_col2 * 0.12) * ridge;
  }

  // Ambient center Table Glow & CRT edge vignette so foreground UI cards pop cleanly
  float distFromCenter = length((curvedUv - 0.5) * vec2(1.15, 1.05));
  float vignette = smoothstep(0.95, 0.22, distFromCenter);
  color *= mix(0.38, 0.92, vignette);

  // Subtle horizontal phosphor scanline modulation
  if (u_crt > 0.5) {
    float scan = sin(fragCoord.y * 3.14159265 * 0.65) * 0.035;
    color -= scan;
  }

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGLRenderingContext,
  vsSource: string,
  fsSource: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(out: RGB, target: RGB, t: number): void {
  out[0] = lerp(out[0], target[0], t);
  out[1] = lerp(out[1], target[1], t);
  out[2] = lerp(out[2], target[2], t);
}

function rgbToCss(c: RGB, alpha = 1): string {
  const r = Math.round(Math.max(0, Math.min(1, c[0])) * 255);
  const g = Math.round(Math.max(0, Math.min(1, c[1])) * 255);
  const b = Math.round(Math.max(0, Math.min(1, c[2])) * 255);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function SwirlBackground({
  theme = 'classic',
  spinSpeed = 1.0,
  contrast = 1.0,
  crtCurvature = true,
  pixelSize = 2.0,
  className = '',
}: SwirlBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Store live reactive props in a ref so the WebGL loop smoothly interpolates without re-creating the GL context
  const livePropsRef = useRef({
    theme,
    spinSpeed,
    contrast,
    crtCurvature,
    pixelSize,
  });
  const snapPaletteRef = useRef(false);
  const prevThemeRef = useRef(theme);

  useEffect(() => {
    if (prevThemeRef.current !== theme) {
      snapPaletteRef.current = true;
      prevThemeRef.current = theme;
    }
    livePropsRef.current = {
      theme,
      spinSpeed,
      contrast,
      crtCurvature,
      pixelSize,
    };
  }, [theme, spinSpeed, contrast, crtCurvature, pixelSize]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initialPalette = PALETTES[livePropsRef.current.theme];
    const currentCol1: RGB = [...initialPalette.col1];
    const currentCol2: RGB = [...initialPalette.col2];
    const currentCol3: RGB = [...initialPalette.col3];
    let currentContrast = initialPalette.contrastBoost * livePropsRef.current.contrast;
    let currentEndlessMix = livePropsRef.current.theme === 'endless' ? 1 : 0;

    // Attempt WebGL initialization first
    let gl: WebGLRenderingContext | null = null;
    try {
      gl =
        (canvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          preserveDrawingBuffer: false,
        }) as WebGLRenderingContext | null) ||
        (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    } catch {
      gl = null;
    }

    let program: WebGLProgram | null = null;
    let quadBuffer: WebGLBuffer | null = null;

    if (gl) {
      program = createProgram(gl, VERTEX_SHADER_SRC, FRAGMENT_SHADER_SRC);
      if (program) {
        quadBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );
      } else {
        gl = null;
      }
    }

    // Automatic 2D Canvas fallback if WebGL is unavailable (e.g. headless/software environments)
    const ctx2d = !gl ? canvas.getContext('2d') : null;

    let width = 1;
    let height = 1;
    let dpr = 1;

    const updateSize = () => {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rectWidth = canvas.clientWidth || window.innerWidth || 1280;
      const rectHeight = canvas.clientHeight || window.innerHeight || 800;
      // Render at clean internal resolution for silky 60fps even on 4K Retina screens
      const targetW = Math.max(1, Math.floor(rectWidth * Math.min(dpr, 1.5)));
      const targetH = Math.max(1, Math.floor(rectHeight * Math.min(dpr, 1.5)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        width = targetW;
        height = targetH;
        if (gl) {
          gl.viewport(0, 0, width, height);
        }
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);

    // Cache WebGL uniform/attribute locations
    const posLoc = gl && program ? gl.getAttribLocation(program, 'a_position') : -1;
    const uRes = gl && program ? gl.getUniformLocation(program, 'u_resolution') : null;
    const uTime = gl && program ? gl.getUniformLocation(program, 'u_time') : null;
    const uCol1 = gl && program ? gl.getUniformLocation(program, 'u_col1') : null;
    const uCol2 = gl && program ? gl.getUniformLocation(program, 'u_col2') : null;
    const uCol3 = gl && program ? gl.getUniformLocation(program, 'u_col3') : null;
    const uContrast = gl && program ? gl.getUniformLocation(program, 'u_contrast') : null;
    const uCrt = gl && program ? gl.getUniformLocation(program, 'u_crt') : null;
    const uPixelSize = gl && program ? gl.getUniformLocation(program, 'u_pixelSize') : null;
    const uIsEndless = gl && program ? gl.getUniformLocation(program, 'u_isEndless') : null;

    let rafId = 0;
    let simTime = 12.0; // Non-zero initial phase for rich immediate vortex shape
    let lastTimestamp = performance.now();

    const renderFrame = (now: number) => {
      const rawDt = Math.max(0, (now - lastTimestamp) / 1000);
      const dt = Math.min(0.08, rawDt);
      lastTimestamp = now;

      const props = livePropsRef.current;
      const targetPalette = PALETTES[props.theme];

      if (snapPaletteRef.current) {
        currentCol1[0] = targetPalette.col1[0];
        currentCol1[1] = targetPalette.col1[1];
        currentCol1[2] = targetPalette.col1[2];
        currentCol2[0] = targetPalette.col2[0];
        currentCol2[1] = targetPalette.col2[1];
        currentCol2[2] = targetPalette.col2[2];
        currentCol3[0] = targetPalette.col3[0];
        currentCol3[1] = targetPalette.col3[1];
        currentCol3[2] = targetPalette.col3[2];
        currentContrast = targetPalette.contrastBoost * props.contrast;
        currentEndlessMix = props.theme === 'endless' ? 1 : 0;
        snapPaletteRef.current = false;
      } else {
        // Smooth exponential color & parameter interpolation across theme changes
        const blendFactor = 1 - Math.exp(-dt * 3.2);
        lerpRgb(currentCol1, targetPalette.col1, blendFactor);
        lerpRgb(currentCol2, targetPalette.col2, blendFactor);
        lerpRgb(currentCol3, targetPalette.col3, blendFactor);
        currentContrast = lerp(
          currentContrast,
          targetPalette.contrastBoost * props.contrast,
          blendFactor
        );
        currentEndlessMix = lerp(
          currentEndlessMix,
          props.theme === 'endless' ? 1 : 0,
          blendFactor
        );
      }

      simTime += dt * props.spinSpeed * targetPalette.spinBoost;

      if (gl && program && quadBuffer) {
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
        if (posLoc >= 0) {
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
        }

        gl.uniform2f(uRes, width, height);
        gl.uniform1f(uTime, simTime);
        gl.uniform3f(uCol1, currentCol1[0], currentCol1[1], currentCol1[2]);
        gl.uniform3f(uCol2, currentCol2[0], currentCol2[1], currentCol2[2]);
        gl.uniform3f(uCol3, currentCol3[0], currentCol3[1], currentCol3[2]);
        gl.uniform1f(uContrast, currentContrast);
        gl.uniform1f(uCrt, props.crtCurvature ? 1.0 : 0.0);
        gl.uniform1f(uPixelSize, Math.max(1.0, props.pixelSize * Math.min(dpr, 1.5)));
        gl.uniform1f(uIsEndless, currentEndlessMix);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else if (ctx2d) {
        // Smooth 2D Canvas layered psychedelic vortex fallback
        draw2dSwirlFallback(
          ctx2d,
          width,
          height,
          simTime,
          currentCol1,
          currentCol2,
          currentCol3,
          currentEndlessMix
        );
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateSize);
      if (gl) {
        if (quadBuffer) gl.deleteBuffer(quadBuffer);
        if (program) gl.deleteProgram(program);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`balatro-swirl-canvas ${className}`.trim()}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
        pointerEvents: 'none',
        display: 'block',
      }}
    />
  );
}

function draw2dSwirlFallback(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  col1: RGB,
  col2: RGB,
  col3: RGB,
  endlessMix: number
): void {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxR = Math.hypot(cx, cy) * 1.15;

  const baseBg: RGB =
    endlessMix > 0.5
      ? [
          lerp(col3[0], 0.05, endlessMix),
          lerp(col3[1], 0.04, endlessMix),
          lerp(col3[2], 0.11, endlessMix),
        ]
      : col3;

  ctx.fillStyle = rgbToCss(baseBg, 1);
  ctx.fillRect(0, 0, w, h);

  // Rotating multi-arm swirling paint ribbons
  const arms = 6;
  for (let arm = 0; arm < arms; arm++) {
    const isPrimary = arm % 2 === 0;
    const baseAngle = (arm / arms) * Math.PI * 2 + t * 0.24;
    ctx.beginPath();
    const steps = 26;
    for (let s = 0; s <= steps; s++) {
      const frac = s / steps;
      const r = frac * maxR;
      const twist =
        baseAngle +
        frac * 3.4 +
        Math.sin(frac * 6.0 - t * 0.8 + arm) * 0.35;
      const x = cx + Math.cos(twist) * r;
      const y = cy + Math.sin(twist) * r;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgbToCss(isPrimary ? col1 : col2, 0.52);
    ctx.lineWidth = Math.max(28, maxR * 0.16);
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Soft radial CRT vignette
  const vignette = ctx.createRadialGradient(cx, cy, maxR * 0.18, cx, cy, maxR);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(0.7, 'rgba(0, 0, 0, 0.22)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.65)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

export default SwirlBackground;
