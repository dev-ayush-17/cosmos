/**
 * Custom GLSL shaders for the Flight Log helical trajectory, deep-space starfield,
 * and celestial atmospheric rims. No post-processing bloom required.
 */

export const HELIX_TUBE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPosition.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const HELIX_TUBE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uProgress;
  uniform float uTime;
  uniform vec3 uColorTrail;
  uniform vec3 uColorHead;
  uniform vec3 uColorAhead;
  uniform float uIsOuter;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    float s = vUv.x;
    vec3 viewDir = normalize(vViewPos);
    float facing = abs(dot(normalize(vNormalView), viewDir));
    float core = pow(facing, 0.72);
    float rim = pow(1.0 - facing, 2.0);

    // Trail behind probe: luminous cyan-silver wake with gentle plasma flow
    float behindMask = smoothstep(uProgress + 0.008, uProgress - 0.012, s);
    float distBehind = max(0.0, uProgress - s);
    float wakeBoost = exp(-distBehind * (uIsOuter > 0.5 ? 6.5 : 10.5));
    float pulse = 0.84 + 0.16 * sin(s * 110.0 - uTime * 3.4 + vUv.y * 6.2831);

    // Subtle energy chevrons travelling along the illuminated wake
    float wave = smoothstep(0.55, 0.92, sin(s * 46.0 - uTime * 4.2) * 0.5 + 0.5);

    // Faint future path ahead: crisp dashed ephemeris vector
    float dash = smoothstep(0.36, 0.52, sin(s * 220.0) * 0.5 + 0.5);
    float aheadAlpha = (uIsOuter > 0.5 ? 0.025 : (0.10 + 0.16 * dash)) * core;

    vec3 trailColor = mix(uColorTrail, uColorHead, wakeBoost * 0.82);
    trailColor *= (0.78 + 0.42 * pulse + 0.28 * wave * (1.0 - uIsOuter * 0.6));
    trailColor += uColorHead * wakeBoost * (uIsOuter > 0.5 ? 0.28 : 0.75);
    trailColor += vec3(0.95, 0.98, 1.0) * rim * wakeBoost * 0.45;

    float baseTrailAlpha = uIsOuter > 0.5 ? 0.14 : 0.44;
    float headTrailAlpha = uIsOuter > 0.5 ? 0.26 : 0.56;
    float trailAlpha = (baseTrailAlpha + headTrailAlpha * wakeBoost) * (0.5 + 0.5 * core);

    vec3 color = mix(uColorAhead, trailColor, behindMask);
    float alpha = mix(aheadAlpha, trailAlpha, behindMask);

    // Gentle fade-in at the very launch tail
    alpha *= smoothstep(0.0, 0.015, s);

    gl_FragColor = vec4(color, alpha);
  }
`;

export const ATMOSPHERE_RIM_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const ATMOSPHERE_RIM_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uPower;

  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    float fresnel = pow(max(0.0, 1.0 - abs(dot(N, V))), uPower);
    gl_FragColor = vec4(uColor, fresnel * uIntensity);
  }
`;

/** Realistic multi-spectral twinkling starfield shader (zero CPU work per frame) */
export const STARFIELD_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vTwinkle;
  varying vec3 vColor;

  void main() {
    vColor = aColor;
    // Gentle organic dual-harmonic twinkle
    float t1 = sin(uTime * aSpeed + aPhase);
    float t2 = sin(uTime * (aSpeed * 0.43) + aPhase * 2.17);
    vTwinkle = 0.62 + 0.28 * t1 + 0.14 * t2;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float sizeScale = 180.0 / max(10.0, -mvPosition.z);
    gl_PointSize = clamp(aSize * sizeScale * uPixelRatio * (0.9 + 0.15 * vTwinkle), 1.0, 14.0);
  }
`;

export const STARFIELD_FRAGMENT_SHADER = /* glsl */ `
  varying float vTwinkle;
  varying vec3 vColor;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;

    // Sharp pinpoint core with soft airy halo
    float core = exp(-d * d * 9.5);
    float halo = exp(-d * d * 2.6) * 0.34;
    float alpha = (core + halo) * vTwinkle;

    vec3 col = mix(vColor, vec3(1.0), core * 0.65);
    gl_FragColor = vec4(col, alpha);
  }
`;
