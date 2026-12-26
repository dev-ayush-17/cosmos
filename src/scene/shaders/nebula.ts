export const NEBULA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * NASA / JWST Carina & Pillars-inspired narrowband procedural nebula:
 *   - Real dark molecular dust absorption lanes & sculpted pillar silhouettes
 *   - Analytic directional-derivative rim lighting (bright sunlit ionization fronts)
 *   - Narrowband emission palette: O-III ice cyan cavern, H-alpha amber-rust cliffs,
 *     faint ionized plum wisps, velvet #000000 cavities
 *   - Physically coupled local illumination around all 5 project star coordinates
 *   - Dual-scale temperature-graded pinpoint starfield + ACES filmic tonemapping + dither
 * Still runs as a SINGLE 2-triangle quad — silky smooth 60-120fps on everyday hardware.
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
      p = m * p * 2.04 + vec2(1.9, 5.3);
      a *= 0.49;
    }
    return v;
  }

  float ridgedFbm4(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(noise2(p) * 2.0 - 1.0);
      v += a * (n * n);
      p = m * p * 2.10 + vec2(3.1, -2.7);
      a *= 0.48;
    }
    return v;
  }

  // Dust density heightfield defining Carina-style swept ridges & dark pillars
  float dustHeight(vec2 p, float t) {
    vec2 q = vec2(
      fbm5(p * 1.15 + vec2(t * 0.35, -t * 0.22)),
      fbm5(p * 1.15 + vec2(4.7 - t * 0.25, 2.3 + t * 0.18))
    );
    vec2 wp = p * 1.55 + q * 1.42;
    float broad = fbm5(wp + vec2(1.2, 2.4));
    float cliffs = ridgedFbm4(wp * 1.28 - vec2(0.8, 1.5));

    // Sweeping Carina-style carved diagonal ridge (dark dusty base at lower corners,
    // glowing eroded canyon open through the upper-center constellation zone)
    float ridgeCurve = -0.34 + 0.18 * sin(p.x * 1.9 + 0.4) + 0.09 * p.x;
    float lowerWall = smoothstep(ridgeCurve + 0.28, ridgeCurve - 0.14, p.y);
    float upperArch = smoothstep(0.66, 0.18, length((p - vec2(0.18, 0.46)) * vec2(0.95, 1.4)));

    float d = broad * 0.58 + cliffs * 0.44 + lowerWall * 0.46 + upperArch * 0.22 - 0.36;
    return clamp(d, 0.0, 1.0);
  }

  // Temperature-graded pinpoint deep-field starfield (zero banding, zero poles)
  vec3 starLayer(vec2 uv, float scale, float threshold, float maxLum, float time, float twinkleAmp) {
    vec2 scaled = uv * scale;
    vec2 id = floor(scaled);
    vec2 f = fract(scaled) - 0.5;
    float h = hash21(id);
    if (h <= threshold) return vec3(0.0);

    vec2 jitter = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.68;
    float d = length(f - jitter);
    float radius = 0.048 + 0.056 * smoothstep(threshold, 1.0, h);
    float core = 1.0 - smoothstep(0.0, radius, d);
    float halo = exp(-d * 24.0) * 0.24 * smoothstep(threshold + (1.0 - threshold) * 0.62, 1.0, h);

    float temp = hash21(id + 19.4);
    vec3 oType = vec3(0.66, 0.85, 1.00);
    vec3 ivory = vec3(0.98, 0.96, 0.92);
    vec3 kType = vec3(1.00, 0.78, 0.54);
    vec3 tint = temp < 0.34
      ? mix(oType, ivory, temp / 0.34)
      : mix(ivory, kType, (temp - 0.34) / 0.66);

    float seed = hash21(id + 13.7);
    float twinkle = 1.0 - twinkleAmp * (0.5 + 0.5 * sin(time * (0.55 + seed * 1.1) + seed * 6.2831));
    return tint * (core + halo) * smoothstep(threshold, 1.0, h) * maxLum * twinkle;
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
    float t = uTime * 0.025 * motion;

    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    p += uMouse * 0.026 * motion;

    // Sample sculpted dust density + directional derivative for razor-crisp ionization rims
    float h = dustHeight(p, t);
    vec2 sunDir = normalize(vec2(-0.24, 0.97));
    float eps = 0.018;
    float hUp = dustHeight(p + sunDir * eps, t);
    float hSide = dustHeight(p + vec2(0.014, 0.008), t);
    float slopeSun = clamp((h - hUp) * 6.2, 0.0, 1.0);
    float rimDetail = clamp(abs(h - hSide) * 5.0, 0.0, 1.0);

    // Secondary billowing ionized background emission (visible inside carved cavern openings)
    vec2 bgWarp = vec2(
      fbm5(p * 0.95 + vec2(2.1 - t * 0.18, -1.4)),
      fbm5(p * 0.95 + vec2(-1.6, 3.3 + t * 0.16))
    );
    float bgGas = fbm5(p * 1.45 + bgWarp * 1.35);
    float bgFilaments = ridgedFbm4(p * 2.1 - bgWarp * 0.95);

    // Narrowband JWST/Hubble palette — deep obsidian space contrast matching blackHole.ts
    vec3 oiiiDeep  = vec3(0.008, 0.025, 0.042);  // Deep velvet night-sky cavity
    vec3 oiiiCyan  = vec3(0.14, 0.44, 0.52);     // Ionized oxygen cyan gas wisps
    vec3 hAlpha    = vec3(0.56, 0.21, 0.11);     // Rich rusty copper H-alpha dust
    vec3 sulfur    = vec3(0.84, 0.54, 0.27);     // Sunlit amber-gold cliff ridges
    vec3 ionPlum   = vec3(0.28, 0.16, 0.40);     // Subtle deep plum background veil
    vec3 rimWhite  = vec3(1.00, 0.90, 0.74);     // Incandescent photo-evaporation rim

    // Background emission cavity carved by sharp dark absorption pockets
    float cavityMask = 1.0 - smoothstep(0.22, 0.70, h);
    float gasContrast = smoothstep(0.38, 0.86, bgGas);
    float plumBand = gasContrast * smoothstep(-0.08, 0.56, p.y + 0.14 * p.x);
    vec3 emission = mix(oiiiDeep, oiiiCyan * 0.46, gasContrast * 0.88);
    emission += oiiiCyan * (bgFilaments * bgFilaments) * 0.28;
    emission = mix(emission, ionPlum * 0.62, plumBand * 0.48);

    // True black void outside the bright gas cavity
    vec3 col = emission * (0.12 + 0.95 * cavityMask);

    // Sculpted molecular dust cliffs (deep dark Bok silhouettes + fiery amber sunlit ridges)
    float darkCore = smoothstep(0.52, 0.90, h);
    vec3 cliffColor = mix(hAlpha * 0.34, sulfur * 0.62, smoothstep(0.28, 0.82, bgFilaments));
    cliffColor *= (1.0 - darkCore * 0.92); // Deep true-black dust pillars!

    // Razor-sharp JWST photo-evaporation rims along steepest ridge gradients
    float ionRim = slopeSun * smoothstep(0.28, 0.66, h) * (1.0 - smoothstep(0.74, 0.95, h));
    float fineEdge = rimDetail * smoothstep(0.34, 0.68, h) * (1.0 - darkCore * 0.45);
    vec3 rimLight = mix(hAlpha, mix(sulfur, rimWhite, ionRim * 0.72), smoothstep(0.05, 0.6, ionRim))
                  * (ionRim * 1.65 + fineEdge * 0.42);

    // Composite dark sculpted cliffs cleanly over glowing cavern
    float dustOpacity = smoothstep(0.34, 0.76, h);
    col = mix(col, cliffColor, dustOpacity * 0.96);
    col += rimLight;

    // Physically scatter intense glowing ionization bubbles around all 5 REAL project stars
    for (int i = 0; i < 5; i++) {
      vec2 sp = (uv - uStarUvs[i]) * vec2(aspect, 1.0);
      float d2 = dot(sp, sp);
      float isFocused = 1.0 - clamp(abs(float(i) - uFocusIndex), 0.0, 1.0);
      float boost = 1.0 + isFocused * uFocusStrength * 1.25;

      // Subtle local Strömgren glow so the CSS JWST diffraction spikes stay razor-crisp
      float scatter = exp(-d2 * 22.0) * (0.42 + 0.58 * (1.0 - darkCore * 0.55));
      float coreHalo = exp(-d2 * 185.0);
      col += uStarColors[i] * (scatter * 0.24 + coreHalo * 0.34) * boost;
      col += mix(uStarColors[i], rimWhite, 0.48) * scatter * rimDetail * 0.42 * boost;
    }

    // Crisp background deep-field stars attenuated naturally behind dense dust pillars!
    float starTransmission = 1.0 - smoothstep(0.50, 0.86, h) * 0.94;
    vec3 stars = starLayer(uv + uMouse * 0.005 * motion, 54.0, 0.962, 1.15, uTime * motion, 0.28)
               + starLayer(uv + vec2(0.31, 0.17) + uMouse * 0.009 * motion, 108.0, 0.974, 0.82, uTime * motion, 0.20)
               + starLayer(uv + vec2(0.73, 0.41) + uMouse * 0.012 * motion, 172.0, 0.984, 0.50, uTime * motion, 0.14);
    col += stars * starTransmission;

    // Stronger outer deep-space vignette & seamless top/bottom #000000 dissolves into page
    float vig = 1.0 - smoothstep(0.42, 1.16, length(p * vec2(0.76, 1.06)));
    float topFade = smoothstep(0.0, 0.18, uv.y);
    float bottomFade = smoothstep(0.0, 0.18, 1.0 - uv.y);
    col *= (0.18 + 0.82 * vig) * topFade * bottomFade;

    col = aces(col * 1.18);

    // Subtle film dither eliminating 8-bit dark-gradient banding
    float dither = (hash21(gl_FragCoord.xy) - 0.5) * 0.006;
    col = max(col + dither, 0.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;
