export const GALAXY_POINTS_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReducedMotion;
  uniform float uFocusDim;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vAlpha;

  void main() {
    float motion = 1.0 - uReducedMotion;
    float dist = length(position.xz);
    float omega = (0.015 / (1.0 + dist * 0.18)) * motion;
    float angle = uTime * omega;
    float c = cos(angle);
    float s = sin(angle);
    vec3 pos = vec3(
      position.x * c - position.z * s,
      position.y,
      position.x * s + position.z * c
    );

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depth = max(-mvPosition.z, 1.0);
    // Crisp pinpoint Hubble-style dust/stars (no oversized soft yellow blobs)
    float sizePx = aSize * uPixelRatio * (115.0 / depth);
    gl_PointSize = clamp(sizePx, 1.0, 6.8);

    float twinkle = 1.0 - 0.18 * motion * (0.5 + 0.5 * sin(uTime * (0.75 + aPhase * 1.2) + aPhase * 6.2831));
    vTwinkle = twinkle;
    vColor = aColor;
    vAlpha = mix(1.0, 0.28, uFocusDim);
  }
`;

export const GALAXY_POINTS_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vAlpha;

  void main() {
    vec2 centered = (gl_PointCoord - 0.5) * 2.0;
    float r2 = dot(centered, centered);
    if (r2 > 1.0) discard;

    float r = sqrt(r2);
    float core = exp(-r2 * 10.5);
    float halo = exp(-r2 * 3.0) * 0.22;
    float edge = 1.0 - smoothstep(0.55, 1.0, r);
    float intensity = (core + halo) * edge * vTwinkle * vAlpha;

    gl_FragColor = vec4(vColor * intensity, intensity);
  }
`;

export const GALAXY_CORE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const GALAXY_CORE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform float uFocusDim;
  varying vec2 vUv;

  void main() {
    vec2 c = (vUv - 0.5) * 2.0;
    float r2 = dot(c, c);
    if (r2 > 1.0) discard;
    float r = sqrt(r2);

    // Restrained luminous galactic bulge — never overpowers foreground typography
    float core = exp(-r2 * 16.0) * 0.34;
    float bulge = exp(-r2 * 4.5) * 0.20;
    float veil = exp(-r2 * 1.65) * 0.10;
    float fade = 1.0 - smoothstep(0.45, 1.0, r);

    vec3 col = mix(vec3(0.49, 0.83, 0.85), vec3(0.83, 0.65, 0.45), smoothstep(0.0, 0.6, 1.0 - r));
    col = mix(col, vec3(0.95, 0.92, 0.86), core);

    float alpha = (core + bulge + veil) * fade * mix(1.0, 0.22, uFocusDim);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

export const SPINE_VERTEX_SHADER = /* glsl */ `
  attribute float aProgress;
  varying float vProgress;

  void main() {
    vProgress = aProgress;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const SPINE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform float uFocusDim;
  uniform float uActiveProgress;
  varying float vProgress;

  void main() {
    float endFade = smoothstep(0.0, 0.08, vProgress) * (1.0 - smoothstep(0.92, 1.0, vProgress));
    float dist = abs(vProgress - uActiveProgress);
    float highlight = exp(-dist * dist * 48.0);
    vec3 col = mix(vec3(0.49, 0.83, 0.85), vec3(0.94, 0.93, 0.91), highlight * 0.65);
    float alpha = (0.14 + highlight * 0.26) * endFade * mix(1.0, 0.20, uFocusDim);
    gl_FragColor = vec4(col, alpha);
  }
`;
