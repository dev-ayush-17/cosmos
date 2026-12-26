export const NEBULA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Lightweight 2-triangle cosmic nebula shader:
 * - Zero raymarching, zero particle buffers — buttery 60-120fps on laptops & phones.
 * - Restrained true-black editorial palette (#000000, #7DD3D8, #D4A574, muted violet dust).
 * - Responds subtly to cursor drift and gently illuminates the cloud around the active/hovered star.
 */
export const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform vec2 uFocusUv;
  uniform float uFocusStrength;
  uniform vec3 uFocusColor;
  uniform float uReducedMotion;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Compact 4-octave FBM (fast even on mobile/integrated GPUs)
  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = m * p * 2.02 + vec2(1.7, 5.2);
      a *= 0.5;
    }
    return v;
  }

  float starField(vec2 uv, float scale, float threshold, float time, float twinkleAmp) {
    vec2 scaled = uv * scale;
    vec2 id = floor(scaled);
    vec2 f = fract(scaled) - 0.5;
    float h = hash21(id);
    if (h <= threshold) return 0.0;

    vec2 jitter = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.66;
    float d = length(f - jitter);
    float radius = 0.055 + 0.055 * smoothstep(threshold, 1.0, h);
    float core = 1.0 - smoothstep(0.0, radius, d);
    float seed = hash21(id + 13.3);
    float twinkle = 1.0 - twinkleAmp * (0.5 + 0.5 * sin(time * (0.5 + seed * 0.9) + seed * 6.2831));
    return core * smoothstep(threshold, 1.0, h) * twinkle;
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float motion = 1.0 - uReducedMotion;
    float t = uTime * 0.022 * motion;

    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    // Gentle cursor parallax (kept subtle so stars stay anchored to their cloud pockets)
    p += uMouse * 0.035 * motion;

    // Two-stage domain warp creating organic ionization dust filaments
    vec2 q = vec2(
      fbm4(p * 1.45 + vec2(t, -t * 0.6)),
      fbm4(p * 1.45 + vec2(4.2 - t * 0.5, 1.9 + t * 0.4))
    );
    float w1 = fbm4(p * 1.85 + q * 1.65 + vec2(1.4, 2.8));
    float w2 = fbm4(p * 2.95 - q * 1.25 + vec2(-2.1, t * 0.5));

    // Elongated soft diagonal envelope framing the constellation zone
    vec2 envP = vec2(p.x * 0.72 + p.y * 0.28, -p.x * 0.28 + p.y * 0.98);
    float env = exp(-dot(envP * vec2(0.88, 1.38), envP * vec2(0.88, 1.38)) * 1.55);

    // Restrained nebula density layers
    float dustBase = smoothstep(0.28, 0.84, w1) * env;
    float filaments = smoothstep(0.46, 0.86, w2) * env;

    // True black base tinted softly with midnight navy, aurora teal, warm ochre & muted violet
    vec3 col = vec3(0.0);
    vec3 deepSlate = vec3(0.03, 0.05, 0.09);
    vec3 aurora = vec3(0.49, 0.83, 0.85);
    vec3 ochre = vec3(0.83, 0.65, 0.45);
    vec3 violetDust = vec3(0.48, 0.42, 0.64);

    // Organic spatial color distribution matching the constellation star hues
    float warmMask = smoothstep(0.25, 0.78, w1 * 0.7 + (0.5 - p.y * 0.35) * 0.3);
    float violetMask = smoothstep(0.35, 0.85, noise2(p * 1.2 + vec2(3.1, -1.7)));

    vec3 gasColor = mix(deepSlate, aurora * 0.56, dustBase * 0.92);
    gasColor = mix(gasColor, ochre * 0.48, filaments * warmMask * 0.80);
    gasColor = mix(gasColor, violetDust * 0.44, filaments * violetMask * 0.58);

    col += gasColor * (0.56 + 0.58 * env);

    // Luminous nebula pocket warming gently around the hovered/selected project star
    vec2 fp = (uv - uFocusUv) * vec2(aspect, 1.0);
    float focusGlow = exp(-dot(fp, fp) * 12.0) * (0.40 + 0.60 * w1);
    col += uFocusColor * focusGlow * uFocusStrength * 0.58;

    // Crisp dual-scale background pinpoint starfield
    float s1 = starField(uv + uMouse * 0.008 * motion, 62.0, 0.968, uTime * motion, 0.25);
    float s2 = starField(uv + vec2(0.37, 0.19) + uMouse * 0.014 * motion, 118.0, 0.980, uTime * motion, 0.18);
    col += vec3(0.92, 0.94, 0.96) * s1 * 0.52;
    col += vec3(0.76, 0.88, 0.94) * s2 * 0.36;

    // Clean vertical edge dissolves seamlessly into pure #000000
    float topFade = smoothstep(0.0, 0.16, uv.y);
    float bottomFade = smoothstep(0.0, 0.16, 1.0 - uv.y);
    col *= topFade * bottomFade;

    // Subtle film dither to eliminate 8-bit gradient banding in dark gas clouds
    float dither = (hash21(gl_FragCoord.xy) - 0.5) * 0.006;
    col = max(col + dither, 0.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;
