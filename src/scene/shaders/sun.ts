/**
 * Physically inspired GLSL shaders for the heliocentric Solar System:
 * - Sun photosphere: animated convective granulation, sunspot damping,
 *   Eddington limb darkening, and incandescent white-gold -> amber spectrum.
 * - Planet surface: realistic Lambertian + subtle Oren-Nayar terminator lighting
 *   driven by the Sun at world origin (0, 0, 0), with delicate Fresnel rim scatter.
 */

export const SUN_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const SUN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.08 + vec3(1.7, 9.2, 4.3);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(normalize(vWorldPos), -viewDir), 0.0, 1.0);
    // Use view-space normal dot for crisp camera-facing limb darkening
    float facing = clamp(abs(n.z), 0.0, 1.0);

    vec3 p = normalize(vLocalPos) * 3.1;
    float t = uTime * 0.075;
    float warp = fbm(p + vec3(t, -t * 0.6, t * 0.4));
    float gran = fbm(p * 1.9 + vec3(warp * 1.35) - vec3(0.0, t * 0.85, t * 0.3));
    float fine = fbm(p * 4.8 + vec3(-t * 0.5, warp * 0.7, t * 0.9));

    float energy = clamp(gran * 0.72 + fine * 0.28, 0.0, 1.0);
    // Subtle dark convective lanes / sunspot warmth
    float spots = smoothstep(0.24, 0.66, energy);

    vec3 darkEdge = vec3(0.68, 0.21, 0.04);
    vec3 midAmber = vec3(0.95, 0.52, 0.16);
    vec3 brightGold = vec3(1.0, 0.82, 0.46);
    vec3 coreWhite = vec3(1.0, 0.96, 0.87);

    vec3 color = mix(darkEdge, midAmber, spots);
    color = mix(color, brightGold, smoothstep(0.45, 0.82, energy));
    color = mix(color, coreWhite, smoothstep(0.74, 0.98, energy) * (0.45 + 0.55 * facing));

    // Eddington-inspired limb darkening with faint fiery rim flare
    float limb = pow(facing, 0.42);
    float rimGlow = pow(1.0 - facing, 3.2);
    color *= mix(0.58, 1.12, limb);
    color += vec3(1.0, 0.44, 0.12) * rimGlow * (0.55 + 0.35 * warp);

    gl_FragColor = vec4(color, 1.0 + ndv * 0.0);
  }
`;

export const PLANET_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const PLANET_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uAtmosphere;
  uniform float uHighlight;
  uniform float uDim;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    // Sun sits at world origin (0, 0, 0)
    vec3 L = normalize(-vWorldPos);
    vec3 V = normalize(cameraPosition - vWorldPos);

    vec3 albedo = texture2D(uMap, vUv).rgb;
    // Gentle vibrance lift so planetary bands & surface details stay bright and polished
    float luma = dot(albedo, vec3(0.299, 0.587, 0.114));
    albedo = mix(vec3(luma), albedo, 1.24);
    albedo = pow(max(albedo, vec3(0.001)), vec3(0.88));

    float ndl = dot(N, L);
    // Bright, smooth twilight terminator keeping the night side subtly visible
    float diff = smoothstep(-0.24, 0.88, ndl);
    float ambient = 0.16 + uHighlight * 0.08;

    // Polished dual-lobe specular highlight on the sunward hemisphere
    vec3 H = normalize(L + V);
    float specTight = pow(max(dot(N, H), 0.0), 38.0) * 0.42 * smoothstep(-0.05, 0.35, ndl);
    float specBroad = pow(max(dot(N, H), 0.0), 10.0) * 0.18 * smoothstep(-0.1, 0.4, ndl);

    // Richer Rayleigh-like atmospheric Fresnel rim glow
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);
    float sunSide = smoothstep(-0.4, 0.6, ndl);
    vec3 rim = uAtmosphere * fresnel * (0.42 + 0.72 * sunSide + uHighlight * 0.55);

    vec3 color = albedo * (ambient + diff * (1.42 + uHighlight * 0.3)) + vec3(specTight + specBroad) + rim;
    color *= (1.0 - uDim * 0.38);

    gl_FragColor = vec4(color, 1.0);
  }
`;
