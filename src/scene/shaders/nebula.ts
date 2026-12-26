export const NEBULA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Luminous, continuously drifting rose-crimson H-alpha emission nebula
 * closely matching the user's astrophotography reference:
 *   - Two counter-flowing billowing cloud layers (clearly visible autonomous motion, zero cursor input)
 *   - Bright vibrant rose-pink / raspberry-crimson palette (NOT dark/crushed by harsh tonemapping)
 *   - Crisp filamentary ridges + dark charcoal dust lanes for real deep-sky depth
 *   - Far-right incandescent pink knot + lower-center blue reflection pocket + dense star carpet
 */
export const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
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
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.50;
    mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = m * p * 2.08 + vec2(1.9, 4.7);
      a *= 0.49;
    }
    return v;
  }

  float ridged4(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 m = mat2(0.82, 0.57, -0.57, 0.82);
    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(noise2(p) * 2.0 - 1.0);
      v += a * (n * n);
      p = m * p * 2.16 + vec2(3.1, -2.3);
      a *= 0.48;
    }
    return v;
  }

  vec3 starLayer(vec2 uv, float scale, float threshold, float maxLum) {
    vec2 scaled = uv * scale;
    vec2 id = floor(scaled);
    vec2 f = fract(scaled) - 0.5;
    float h = hash21(id);
    if (h <= threshold) return vec3(0.0);

    vec2 jitter = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.74;
    float d = length(f - jitter);
    float mag = smoothstep(threshold, 1.0, h);
    float core = 1.0 - smoothstep(0.0, 0.044 + 0.058 * mag, d);
    float halo = exp(-d * 18.0) * 0.34 * mag;

    float temp = hash21(id + 19.4);
    vec3 blue  = vec3(0.60, 0.82, 1.00);
    vec3 white = vec3(1.00, 0.98, 1.00);
    vec3 warm  = vec3(1.00, 0.86, 0.72);
    vec3 tint = temp < 0.48
      ? mix(blue, white, temp / 0.48)
      : mix(white, warm, (temp - 0.48) / 0.52);

    return tint * (core + halo) * (0.42 + 0.58 * mag) * maxLum;
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float motion = 1.0 - uReducedMotion;

    // Clearly visible, serene autonomous cosmic drift (no cursor interaction)
    float t = uTime * 0.16 * motion;
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

    // Layer 1: billowing luminous background gas drifting smoothly right & slightly up
    vec2 flowA = vec2(-t * 0.55, t * 0.16);
    vec2 warp = vec2(
      fbm4(p * 1.45 + flowA),
      fbm4(p * 1.45 + vec2(4.1, 2.2) - flowA * 0.75)
    );
    float macro = fbm4(p * 1.75 + warp * 1.45 + flowA * 0.55);

    // Layer 2: counter-drifting razor-crisp filamentary ridges (creates unmistakable 3D cloud flow!)
    vec2 flowB = vec2(t * 0.42, -t * 0.22);
    float filaments = ridged4(p * 2.95 + warp * 1.15 + flowB);
    float micro = noise2(p * 11.0 + warp * 1.8 - flowA * 0.35);

    // Sweeping rose-magenta arch matching the reference wallpaper:
    // rises lower-left -> crests brightly across center -> curls down to far-right pink pearl
    float archY = -0.22
      + 0.48 * exp(-((p.x - 0.14) * (p.x - 0.14)) * 1.9)
      + 0.06 * sin(p.x * 2.3 + 0.5);
    float dArch = abs(p.y - archY + (macro - 0.5) * 0.34);
    float archRibbon = exp(-(dArch * dArch) * 3.8);
    float archOuter  = exp(-(dArch * dArch) * 1.45) * 0.58;

    // Bright right-edge ionized rose-peach pocket
    float knotD = length((p - vec2(0.74, -0.05)) * vec2(1.25, 1.55));
    float knot = exp(-(knotD * knotD) * 30.0) * (0.72 + 0.28 * filaments);

    // Combine dense, vibrant emission with crisp wispy filament structure
    float breathing = 0.94 + 0.06 * sin(uTime * 0.45 * motion);
    float density = (archRibbon * 0.95 + archOuter * 0.52)
                  * smoothstep(0.16, 0.80, macro * 0.56 + filaments * 0.44)
                  * breathing;
    density += knot * 0.82;
    density *= (0.86 + 0.22 * micro);

    // Realistic dark charcoal-plum absorption veins slicing across the pink clouds
    float dust = smoothstep(0.46, 0.82, fbm4(p * 2.85 + warp * 1.1 + flowB * 0.85))
               * smoothstep(0.16, 0.58, archRibbon + archOuter * 0.6)
               * 0.68;

    // Direct vibrant astrophotography colors matched to the user's wallpaper (sRGB-tuned, uncrushed!)
    vec3 skyIndigo  = vec3(0.035, 0.040, 0.072);  // Rich dark twilight space (not dead black)
    vec3 plumWisp   = vec3(0.24, 0.09, 0.18);     // Soft burgundy outer dust
    vec3 roseDeep   = vec3(0.56, 0.11, 0.26);     // Deep raspberry H-alpha
    vec3 roseMid    = vec3(0.84, 0.25, 0.46);     // Iconic vibrant rose-magenta cloud
    vec3 roseBright = vec3(0.95, 0.48, 0.64);     // Luminous pink crests
    vec3 roseHot    = vec3(1.00, 0.80, 0.86);     // Incandescent core knots & right pearl
    vec3 reflBlue   = vec3(0.26, 0.50, 0.88);     // Glowing blue reflection dust at bottom-center

    vec3 col = mix(skyIndigo, plumWisp, smoothstep(0.28, 0.82, macro) * 0.72);

    vec3 neb = mix(roseDeep, roseMid, smoothstep(0.18, 0.48, density));
    neb = mix(neb, roseBright, smoothstep(0.44, 0.78, density));
    neb = mix(neb, roseHot, smoothstep(0.76, 1.18, density + knot * 0.28));

    col = mix(col, neb, clamp(density * 1.08, 0.0, 1.0));
    col *= (1.0 - dust);

    // Bright steel-blue reflection nebula glowing softly behind the lower-center star
    vec2 blueP = (p - vec2(0.02, -0.30)) * vec2(0.95, 1.18);
    float blueCloud = exp(-dot(blueP, blueP) * 9.5) * (0.55 + 0.45 * macro);
    col += reflBlue * blueCloud * 0.58;

    // Dense glittering multi-scale pinpoint stars (matches wallpaper's sparkling Milky Way)
    float starAtten = 1.0 - dust * 0.42;
    col += starLayer(uv, 195.0, 0.875, 0.52) * starAtten;
    col += starLayer(uv + vec2(0.33, 0.19), 118.0, 0.932, 0.86) * starAtten;
    col += starLayer(uv + vec2(0.67, 0.51), 62.0,  0.970, 1.24) * starAtten;

    // Clean vertical fade into pure #000000 at top & bottom section boundaries
    float topFade = smoothstep(0.0, 0.14, uv.y);
    float bottomFade = smoothstep(0.0, 0.14, 1.0 - uv.y);
    float sideVig = 1.0 - smoothstep(0.68, 1.38, abs(p.x));
    col *= (0.68 + 0.32 * sideVig) * topFade * bottomFade;

    // Soft shoulder preventing harsh clipping while preserving vibrant pinks
    col = clamp(col, 0.0, 1.0);
    gl_FragColor = vec4(col, 1.0);
  }
`;
