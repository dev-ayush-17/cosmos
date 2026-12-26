export const PLANET_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vPositionLocal;
  varying vec3 vWorldPos;

  void main() {
    vPositionLocal = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const PLANET_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uCoreColor;
  uniform vec3 uAccentColor;
  uniform vec3 uRimColor;
  uniform vec3 uLightDir;
  uniform vec3 uCoreDir;
  uniform float uTime;
  uniform float uVariant;
  uniform float uHover;
  uniform float uDim;

  varying vec3 vNormalWorld;
  varying vec3 vPositionLocal;
  varying vec3 vWorldPos;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fbm5(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p = p * 2.12 + vec3(1.7, -2.3, 1.1);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 p = vPositionLocal;

    float drift = uTime * 0.025;
    float pattern = 0.5;
    float highlight = 0.0;

    if (uVariant < 0.5) {
      // AgentDesk: serene glacial Europa-like world with delicate frost ridges (not camo blobs)
      float warp = fbm5(p * 2.2 + vec3(drift * 0.15, 0.0, 0.0));
      float lat = 0.5 + 0.5 * sin(p.y * 11.0 + warp * 2.6);
      float icePlains = fbm5(p * 4.2 + warp * 0.8);
      float cracks = abs(fbm5(p * 6.8 + vec3(warp * 0.6)) - 0.5);
      pattern = mix(smoothstep(0.28, 0.76, icePlains), lat, 0.34) * 0.82;
      highlight = (1.0 - smoothstep(0.012, 0.068, cracks)) * 0.58;
    } else if (uVariant < 1.5) {
      // ChainSight: volcanic amber basalt strata & thin incandescent fault lines
      float base = fbm5(p * 3.8 + vec3(0.0, 0.0, drift * 0.15));
      float ridge = abs(fbm5(p * 6.2 + base * 0.9) - 0.5);
      pattern = smoothstep(0.22, 0.82, base);
      highlight = (1.0 - smoothstep(0.014, 0.065, ridge)) * 0.62;
    } else if (uVariant < 2.5) {
      // TalentMatch: calm Cassini-style violet atmospheric zonal bands
      float swirl = fbm5(p * 2.8 + vec3(drift * 0.35, 0.0, -drift * 0.2));
      float band = 0.5 + 0.5 * sin(p.y * 15.0 + swirl * 3.1);
      float fine = 0.5 + 0.5 * sin(p.y * 30.0 - swirl * 1.9);
      pattern = mix(band, swirl, 0.32) * 0.85 + fine * 0.15;
      highlight = smoothstep(0.78, 0.98, band) * 0.42;
    } else if (uVariant < 3.5) {
      // SonoScribe: deep pelagic teal ocean & luminous harmonic swells
      float wave = fbm5(p * 3.4 + vec3(drift * 0.25, -drift * 0.18, 0.0));
      float ripple = 0.5 + 0.5 * sin(p.y * 12.0 + wave * 4.0 - uTime * 0.22);
      pattern = mix(wave, ripple, 0.42);
      highlight = smoothstep(0.80, 0.98, ripple) * 0.54;
    } else {
      // MechUpp: weathered rust-terracotta mesas & matte dust plains
      float plains = fbm5(p * 4.4);
      float grit = noise3(p * 14.0);
      float crater = abs(fbm5(p * 8.5) - 0.46);
      pattern = smoothstep(0.24, 0.82, plains * 0.82 + grit * 0.18);
      highlight = (1.0 - smoothstep(0.02, 0.08, crater)) * 0.35;
    }

    vec3 albedo = mix(uCoreColor * 0.72, uAccentColor, pattern);
    albedo = mix(albedo, uRimColor, highlight * 0.56);

    // Crisp astronomical three-quarter crescent lighting (true space terminator!)
    float keyRaw = dot(n, normalize(uLightDir));
    float diffuse = smoothstep(-0.08, 0.82, keyRaw);
    float coreBounce = max(dot(n, normalize(uCoreDir)), 0.0) * 0.18;

    float ndv = max(dot(n, viewDir), 0.0);
    float fresnel = 1.0 - ndv;
    float fresnelRim = fresnel * fresnel * fresnel * fresnel;
    float litRim = smoothstep(-0.28, 0.65, keyRaw);

    vec3 halfVec = normalize(normalize(uLightDir) + viewDir);
    float ndh = max(dot(n, halfVec), 0.0);
    float specBase = ndh * ndh;
    float spec = specBase * specBase * specBase * specBase * diffuse * 0.14;

    vec3 ambient = albedo * 0.055;
    vec3 lit = albedo * (diffuse * 1.12 + coreBounce) + ambient;
    lit += uRimColor * fresnelRim * (0.34 + 0.52 * litRim + uHover * 0.24);
    lit += vec3(0.96, 0.94, 0.90) * spec;

    // Subtle warm scattering right along the crescent terminator
    float terminator = exp(-((keyRaw - 0.02) * (keyRaw - 0.02)) * 34.0);
    lit += mix(uAccentColor, vec3(0.96, 0.82, 0.62), 0.45) * terminator * 0.12;

    lit *= mix(1.0, 0.28, uDim);
    lit *= 1.0 + uHover * 0.12;

    lit = lit / (vec3(1.0) + lit * 0.20);
    gl_FragColor = vec4(lit, 1.0);
  }
`;

export const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform vec3 uRimColor;
  uniform float uHover;
  uniform float uDim;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 n = normalize(vNormalWorld);
    float rim = max(0.0, 0.64 - dot(-n, viewDir));
    float glow = rim * rim * rim * (0.68 + uHover * 0.34);
    float alpha = clamp(glow, 0.0, 0.66) * mix(1.0, 0.26, uDim);
    gl_FragColor = vec4(uRimColor * alpha, alpha);
  }
`;

export const RING_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const RING_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform vec3 uColor;
  uniform float uInner;
  uniform float uOuter;
  uniform float uOpacity;
  uniform float uDim;
  uniform float uSeed;

  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r < uInner || r > uOuter) discard;

    float t = (r - uInner) / max(uOuter - uInner, 0.001);
    float fadeIn = smoothstep(0.0, 0.16, t);
    float fadeOut = 1.0 - smoothstep(0.76, 1.0, t);
    float bands = 0.62 + 0.38 * sin(t * 28.0 + uSeed * 6.2831);
    float grain = 0.78 + 0.22 * sin(t * 64.0 - uSeed * 11.4);

    float alpha = fadeIn * fadeOut * bands * grain * uOpacity * mix(1.0, 0.26, uDim);
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`;

export const WAVE_RING_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform vec3 uColor;
  uniform float uRadius;
  uniform float uThickness;
  uniform float uOpacity;
  uniform float uDim;

  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    float d = abs(r - uRadius);
    if (d > uThickness) discard;

    float band = 1.0 - smoothstep(0.0, uThickness, d);
    float alpha = band * band * uOpacity * mix(1.0, 0.26, uDim);
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`;
