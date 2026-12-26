/**
 * Custom GLSL shaders for the Flight Log helical trajectory and celestial beacons.
 * Designed for crisp, high-craft atmospheric lighting without post-processing bloom.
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

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    float s = vUv.x;
    vec3 viewDir = normalize(vViewPos);
    float facing = abs(dot(normalize(vNormalView), viewDir));
    float core = pow(facing, 0.72);
    float rim = pow(1.0 - facing, 2.2);

    // Trail behind probe: luminous cyan-silver wake with gentle plasma flow
    float behindMask = smoothstep(uProgress + 0.008, uProgress - 0.012, s);
    float distBehind = max(0.0, uProgress - s);
    float wakeBoost = exp(-distBehind * 9.5);
    float shimmer = 0.86 + 0.14 * sin(s * 95.0 - uTime * 3.8 + vUv.y * 6.2831);

    // Faint future path ahead: subtle dashed ephemeris vector
    float dash = smoothstep(0.32, 0.52, sin(s * 210.0) * 0.5 + 0.5);
    float aheadAlpha = (0.09 + 0.13 * dash) * core;

    vec3 trailColor = mix(uColorTrail, uColorHead, wakeBoost * 0.85) * (0.72 + 0.58 * shimmer);
    trailColor += uColorHead * wakeBoost * 0.65;
    trailColor += vec3(0.95, 0.98, 1.0) * rim * wakeBoost * 0.45;

    float trailAlpha = (0.34 + 0.62 * wakeBoost) * (0.55 + 0.45 * core);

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
