export const NEBULA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Procedural deep-sky H-alpha emission nebula traced directly from the user's
 * astrophotography wallpaper:
 *   - Giant sweeping rose-crimson arc: lower-left -> upper center-right -> far right knot
 *   - Dark velvety molecular dust lanes slicing organically through the pink ribbon
 *   - Deep blue reflection pocket & faint indigo-charcoal outer dust
 *   - Dense 4-layer glittering Milky Way pinpoint starfield (cool blue-white, ivory, amber)
 *   - Subtle optical glow halos around all 5 real project stars + ACES filmic tonemap
 * Runs as a SINGLE 2-triangle quad — silky smooth 60-120fps on everyday hardware.
 */
export const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform vec2 uStarUvs[5];
  uniform vec3 uStarColors[5];
  uniform float uFocusIndex;
  uniform float uFocusStrength;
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

  float fbm5(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += a * noise2(p);
      p = m * p * 2.05 + vec2(1.7, 4.9);
      a *= 0.5;
    }
    return v;
  }

  float fbmDetail(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.82, 0.57, -0.57, 0.82);
    for (int i = 0; i < 4; i++) {
      float n = noise2(p);
      v += a * (1.0 - abs(n * 2.0 - 1.0));
      p = m * p * 2.18 + vec2(3.3, -2.1);
      a *= 0.48;
    }
    return v;
  }

  // Dense glittering astrophotography star carpet with authentic color temperatures
  vec3 starLayer(vec2 uv, float scale, float threshold, float maxLum, float time, float twinkleAmp, bool haloOnBright) {
    vec2 scaled = uv * scale;
    vec2 id = floor(scaled);
    vec2 f = fract(scaled) - 0.5;
    float h = hash21(id);
    if (h <= threshold) return vec3(0.0);

    vec2 jitter = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.72;
    float d = length(f - jitter);
    float mag = smoothstep(threshold, 1.0, h);
    float radius = 0.042 + 0.058 * mag;
    float core = 1.0 - smoothstep(0.0, radius, d);
    float halo = haloOnBright
      ? exp(-d * 14.0) * 0.42 * mag * mag
      : exp(-d * 28.0) * 0.16 * mag;

    float temp = hash21(id + 19.4);
    vec3 blueStar  = vec3(0.62, 0.82, 1.00);
    vec3 whiteStar = vec3(0.98, 0.97, 1.00);
    vec3 warmStar  = vec3(1.00, 0.84, 0.68);
    vec3 tint = temp < 0.45
      ? mix(blueStar, whiteStar, temp / 0.45)
      : mix(whiteStar, warmStar, (temp - 0.45) / 0.55);

    float seed = hash21(id + 13.7);
    float twinkle = 1.0 - twinkleAmp * (0.5 + 0.5 * sin(time * (0.55 + seed * 1.15) + seed * 6.2831));
    return tint * (core + halo) * (0.35 + 0.65 * mag) * maxLum * twinkle;
  }

  // ACES filmic tonemap matching blackHole.ts
  vec3 aces(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float motion = 1.0 - uReducedMotion;
    float t = uTime * 0.018 * motion;

    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    p += uMouse * 0.022 * motion;

    // Two-stage domain warp matching fine filamentary H-alpha clouds in reference wallpaper
    vec2 q = vec2(
      fbm5(p * 1.65 + vec2(t * 0.4, -t * 0.2)),
      fbm5(p * 1.65 + vec2(3.8 - t * 0.2, 1.6 + t * 0.25))
    );
    float cloudMacro = fbm5(p * 1.85 + q * 1.55 + vec2(1.2, 0.8));
    float cloudFine = fbmDetail(p * 4.2 + q * 1.35 - vec2(0.7, 1.9));
    float cloudMicro = noise2(p * 14.0 + q * 2.2);

    // Sweeping arch centerline matching wallpaper:
    // rises from lower-left (-0.85, -0.34) -> crest center-right (0.28, 0.24) -> curls down far right (0.86, -0.05)
    float archY = -0.34
      + 0.58 * exp(-((p.x - 0.24) * (p.x - 0.24)) * 2.25)
      - 0.14 * exp(-((p.x + 0.10) * (p.x + 0.10)) * 6.5)
      + 0.08 * sin(p.x * 2.4 + 0.6);
    float distToArch = abs(p.y - archY + (cloudMacro - 0.5) * 0.28);

    // Broad outer envelope + intense core ribbon
    float archBand = exp(-(distToArch * distToArch) * (9.0 + 3.0 * cloudFine));
    float archWide = exp(-(distToArch * distToArch) * 2.6);

    // Secondary trailing lower-left & central wispy fork seen in wallpaper
    float forkY = -0.08 + 0.22 * p.x + (cloudMacro - 0.5) * 0.22;
    float forkBand = exp(-((p.y - forkY) * (p.y - forkY)) * 16.0) * smoothstep(-0.95, 0.15, p.x) * (1.0 - smoothstep(0.10, 0.55, p.x));

    // Tight rose-peach nebula knot on the far right matching wallpaper's right pocket
    float rightKnotDist = length((p - vec2(0.76, -0.06)) * vec2(1.35, 1.65));
    float rightKnot = exp(-(rightKnotDist * rightKnotDist) * 58.0) * (0.62 + 0.38 * cloudFine);

    // Combine raw emission density with crisp granular texture (never blown-out white)
    float emissionRaw = (archBand * 0.78 + archWide * 0.26 + forkBand * 0.36)
                      * smoothstep(0.24, 0.86, cloudMacro * 0.62 + cloudFine * 0.38);
    emissionRaw += rightKnot * 0.58;
    emissionRaw *= (0.80 + 0.24 * cloudMicro);

    // Deep velvety molecular dust lanes slicing crisply through the crimson cloud
    float dustField = fbm5(p * 3.1 + q * 1.15 + vec2(5.2, -1.4));
    float dustLanes = smoothstep(0.36, 0.68, dustField) * smoothstep(0.10, 0.48, archBand + forkBand * 0.5);
    float darkCavity = smoothstep(0.28, 0.68, fbmDetail(p * 2.8 + vec2(-2.1, 3.4))) * archWide * 0.56;

    // Authentic deep-sky H-alpha astrophotography palette from the wallpaper
    vec3 voidIndigo = vec3(0.014, 0.018, 0.036); // Rich dark space base
    vec3 deepDust   = vec3(0.09, 0.04, 0.08);    // Dark charcoal-plum outer wisps
    vec3 haDark     = vec3(0.38, 0.09, 0.19);    // Outer crimson-burgundy gas
    vec3 haMid      = vec3(0.76, 0.19, 0.37);    // Iconic vibrant rose-magenta H-alpha
    vec3 haBright   = vec3(0.95, 0.44, 0.58);    // Glowing pink ionized crests
    vec3 haHot      = vec3(1.00, 0.84, 0.88);    // Incandescent right-knot & core ridges
    vec3 reflBlue   = vec3(0.18, 0.38, 0.74);    // Deep blue reflection dust pocket

    vec3 col = mix(vec3(0.0), voidIndigo, 0.65 + 0.35 * cloudMacro);
    // Faint dusty galactic haze across background so stars sit in deep space
    col += deepDust * smoothstep(0.30, 0.85, cloudMacro) * 0.45;

    // Layer rose-crimson H-alpha emission
    vec3 nebCol = mix(haDark, haMid, smoothstep(0.14, 0.52, emissionRaw));
    nebCol = mix(nebCol, haBright, smoothstep(0.44, 0.82, emissionRaw));
    nebCol = mix(nebCol, haHot, smoothstep(0.72, 1.15, emissionRaw + rightKnot * 0.42));

    float nebAlpha = clamp(emissionRaw * 1.18, 0.0, 1.0);
    col = mix(col, nebCol, nebAlpha);

    // Carve sharp dark molecular absorption lanes directly through the pink nebula
    col *= (1.0 - dustLanes * 0.86);
    col *= (1.0 - darkCavity * 0.52);

    // Subtle deep blue reflection nebula glow at bottom-center (mirrors the wallpaper's blue star!)
    vec2 bluePocket = (p - vec2(0.02, -0.34)) * vec2(1.0, 1.15);
    float blueGlow = exp(-dot(bluePocket, bluePocket) * 14.0) * (0.55 + 0.45 * cloudMacro);
    col += reflBlue * blueGlow * 0.68;

    // Additional soft blue reflection veil behind upper-center-left bright stars
    vec2 bluePocket2 = (p - vec2(0.14, 0.14)) * vec2(1.2, 1.4);
    col += reflBlue * exp(-dot(bluePocket2, bluePocket2) * 18.0) * 0.24 * cloudFine;

    // Subtle luminous reflection glow tied to each of the 5 interactive project stars
    for (int i = 0; i < 5; i++) {
      vec2 sp = (uv - uStarUvs[i]) * vec2(aspect, 1.0);
      float d2 = dot(sp, sp);
      float isFocused = 1.0 - clamp(abs(float(i) - uFocusIndex), 0.0, 1.0);
      float boost = 1.0 + isFocused * uFocusStrength * 1.15;

      float scatter = exp(-d2 * 24.0) * (0.45 + 0.55 * cloudMacro);
      float coreHalo = exp(-d2 * 180.0);
      col += mix(uStarColors[i], vec3(0.78, 0.88, 1.00), 0.35) * (scatter * 0.24 + coreHalo * 0.34) * boost;
    }

    // DENSE glittering 4-layer deep-sky starfield matching the wallpaper's richness!
    float starAtten = 1.0 - dustLanes * 0.42;
    vec3 stars = vec3(0.0);
    stars += starLayer(uv + uMouse * 0.004 * motion, 225.0, 0.880, 0.46, uTime * motion, 0.16, false);
    stars += starLayer(uv + vec2(0.17, 0.43) + uMouse * 0.006 * motion, 152.0, 0.918, 0.68, uTime * motion, 0.20, false);
    stars += starLayer(uv + vec2(0.51, 0.29) + uMouse * 0.008 * motion, 96.0,  0.952, 1.05, uTime * motion, 0.24, true);
    stars += starLayer(uv + vec2(0.73, 0.61) + uMouse * 0.010 * motion, 56.0,  0.976, 1.48, uTime * motion, 0.28, true);
    col += stars * starAtten;

    // Gentle vignette & seamless top/bottom #000000 edge dissolves into the page
    float vig = 1.0 - smoothstep(0.52, 1.24, length(p * vec2(0.76, 1.05)));
    float topFade = smoothstep(0.0, 0.16, uv.y);
    float bottomFade = smoothstep(0.0, 0.16, 1.0 - uv.y);
    col *= (0.34 + 0.66 * vig) * topFade * bottomFade;

    col = aces(col * 1.15);

    // Subtle film dither eliminating 8-bit dark gradient banding
    float dither = (hash21(gl_FragCoord.xy) - 0.5) * 0.006;
    col = max(col + dither, 0.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;
