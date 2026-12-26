export const BLACK_HOLE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const BLACK_HOLE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform float uScroll;
  uniform float uCenterOffset;
  uniform float uReducedMotion;

  const float RS = 1.05;          // Schwarzschild event horizon radius
  const float DISK_INNER = 1.88;  // Innermost stable circular orbit (ISCO)
  const float DISK_OUTER = 6.10;  // Outer fading dust radius
  const float BOUND_R = 8.40;     // Analytic bounding sphere to skip empty space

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

  // 4-octave rotated FBM for smooth filamentous plasma without high ALU cost
  float fbm4(vec2 p) {
    float value = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      value += amp * noise2(p);
      p = rot * p * 2.03 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return value;
  }

  // 3-octave FBM for fine secondary turbulence
  float fbm3(vec2 p) {
    float value = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      value += amp * noise2(p);
      p = rot * p * 2.07 + vec2(3.1, 5.7);
      amp *= 0.5;
    }
    return value;
  }

  mat2 rot2(float a) {
    float s = sin(a);
    float c = cos(a);
    return mat2(c, -s, s, c);
  }

  // Safe vector normalize preventing NaN on near-zero inputs
  vec3 safeNormalize(vec3 v, vec3 fallback) {
    float len2 = dot(v, v);
    return len2 > 1e-10 ? v * inversesqrt(len2) : fallback;
  }

  // Smooth equirectangular 2D starfield (eliminates 3D voxel popping)
  vec3 starLayer(vec2 uv, float scale, float threshold, float maxAlpha, float deflection) {
    vec2 scaled = uv * scale;
    vec2 id = floor(scaled);
    vec2 f = fract(scaled) - 0.5;
    float h = hash21(id);
    if (h <= threshold) return vec3(0.0);

    vec2 offset = (vec2(hash21(id + 1.3), hash21(id + 2.7)) - 0.5) * 0.58;
    float d = length(f - offset);
    float radius = 0.08 + 0.06 * hash21(id + 5.1);
    float brightness = smoothstep(radius, 0.0, d) * smoothstep(threshold, 0.9999, h);
    float temp = hash21(id + 9.2);
    vec3 tint = mix(vec3(0.76, 0.90, 0.94), vec3(0.95, 0.86, 0.74), temp);
    return tint * brightness * maxAlpha * (0.85 + 0.30 * deflection);
  }

  vec3 starfield(vec3 dir, float deflection) {
    // Spherical coordinates projected seamlessly for calm deep-field stars
    vec2 sph = vec2(atan(dir.z, dir.x) * 0.15915494 + 0.5, asin(clamp(dir.y, -1.0, 1.0)) * 0.31830989 + 0.5);
    // Keep star density natural near poles by scaling azimuth by cos(latitude)
    float poleFade = smoothstep(0.04, 0.20, abs(sph.y - 0.5));
    vec2 starUv = vec2(sph.x * 2.0, sph.y);

    vec3 col = vec3(0.0);
    col += starLayer(starUv, 130.0, 0.991, 1.05, deflection) * (1.0 - poleFade * 0.35);
    col += starLayer(starUv + vec2(0.37, 0.61), 220.0, 0.994, 0.42, deflection) * (1.0 - poleFade * 0.55);

    // Whisper of deep-indigo galactic dust band (NaN-safe squaring, no pow(neg))
    float bandArg = dir.y * 3.6 + dir.x * 1.1;
    float band = exp(-bandArg * bandArg);
    float dust = fbm3(dir.xz * 3.8 + vec2(dir.y * 1.8, 0.4));
    col += vec3(0.011, 0.017, 0.030) * band * dust * 0.65;

    return col;
  }

  // Evaluate volumetric emission of the tilted accretion disk at world position p
  vec4 sampleDisk(vec3 p, vec3 rd, float r, float time) {
    float rNorm = (r - DISK_INNER) / (DISK_OUTER - DISK_INNER);
    if (rNorm <= 0.0 || rNorm >= 1.0) return vec4(0.0);

    // Smooth taper at ISCO and outer dust edge
    float radialFade = smoothstep(0.0, 0.085, rNorm) * pow(max(1.0 - rNorm, 0.0), 1.65);

    // Thin incandescent core flaring gently outward (NaN-safe squaring)
    float halfHeight = mix(0.048, 0.165, rNorm);
    float vy = p.y / halfHeight;
    float vertical = exp(-vy * vy);

    // Early exit before expensive FBM evaluation on faint samples
    float baseMask = radialFade * vertical;
    if (baseMask < 0.015) return vec4(0.0);

    // Smooth rotated Cartesian swirl (zero atan() seam and zero sin() pinch)
    float omega = 1.55 / pow(max(r, 0.5), 1.35);
    float twist = time * omega * 0.24 + log(max(r, 0.1)) * 3.85;
    vec2 rotXz = rot2(twist) * p.xz;

    float n1 = fbm4(rotXz * 0.58 + vec2(time * 0.012, -time * 0.008));
    float n2 = fbm3(rotXz * 1.42 - vec2(n1 * 1.35, -time * 0.025));
    float rings = 0.64 + 0.36 * sin(r * 12.8 - n1 * 4.8);
    float filaments = mix(0.28, 1.18, n2) * mix(0.50, 1.30, n1) * rings;

    // Relativistic Doppler beaming (approaching side brighter & warmer-ivory)
    vec3 tangent = safeNormalize(vec3(-p.z, 0.0, p.x), vec3(1.0, 0.0, 0.0));
    float cosTheta = dot(tangent, -rd);
    float doppler = clamp(1.0 + 0.56 * cosTheta * (1.0 - rNorm * 0.40), 0.34, 1.78);

    // Calm, authentic cosmic palette on void black
    vec3 hotCore   = vec3(0.98, 0.94, 0.87); // Starlight ivory
    vec3 warmGold  = vec3(0.84, 0.65, 0.45); // Solar ochre (#D4A574)
    vec3 deepEmber = vec3(0.32, 0.16, 0.09); // Cooled outer dust
    vec3 iceTint   = vec3(0.49, 0.83, 0.85); // Faint aurora cyan (#7DD3D8) scatter

    vec3 diskColor = mix(hotCore, warmGold, smoothstep(0.02, 0.34, rNorm));
    diskColor = mix(diskColor, deepEmber, smoothstep(0.30, 0.92, rNorm));
    float blueShift = smoothstep(0.28, 0.95, cosTheta) * (1.0 - smoothstep(0.0, 0.28, rNorm));
    diskColor = mix(diskColor, iceTint * 1.12, blueShift * 0.24);

    float density = baseMask * filaments;
    vec3 emission = diskColor * density * doppler * (1.88 - rNorm * 0.62);

    return vec4(emission, density * 0.45);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 uv = (vUv - 0.5) * aspect;

    // Shift focal center gently right on desktop so left-aligned headline sits on pure black
    uv.x -= uCenterOffset * aspect.x;

    float motionScale = mix(1.0, 0.0, uReducedMotion);
    float time = uTime * motionScale;

    // Adapt camera distance for narrow portrait mobile screens so disk never clips
    float portraitPullback = max(1.0, 1.28 / max(aspect.x, 0.48));
    float camDist = (13.6 + uScroll * 2.6) * portraitPullback;
    float yaw = -0.22 + uMouse.x * 0.22 * motionScale + time * 0.014;
    float pitch = 0.15 + uMouse.y * 0.10 * motionScale + uScroll * 0.08;

    vec3 ro = vec3(
      sin(yaw) * cos(pitch) * camDist,
      sin(pitch) * camDist,
      cos(yaw) * cos(pitch) * camDist
    );

    // Subtle Gargantua-style diagonal roll
    vec3 forward = safeNormalize(-ro, vec3(0.0, 0.0, -1.0));
    vec3 worldUp = normalize(vec3(0.145, 1.0, 0.0));
    vec3 right = safeNormalize(cross(forward, worldUp), vec3(1.0, 0.0, 0.0));
    vec3 up = cross(right, forward);

    vec3 rd = safeNormalize(forward * 1.52 + right * uv.x + up * uv.y, forward);

    // Analytic advance to the bounding sphere to save steps in empty space
    vec3 p = ro;
    vec3 dir = rd;
    vec3 initialDir = rd;
    float b = dot(ro, rd);
    float c = dot(ro, ro) - BOUND_R * BOUND_R;
    float disc = b * b - c;

    if (disc > 0.0) {
      float tEnter = max(0.0, -b - sqrt(disc));
      p = ro + rd * tEnter;
    }

    vec3 accum = vec3(0.0);
    float transmittance = 1.0;
    float minR = 100.0;
    bool hitHorizon = false;

    // Conserved initial angular momentum squared for Schwarzschild deflection
    vec3 hVec = cross(ro, rd);
    float h2 = dot(hVec, hVec);

    // Geodesic march with RK2 midpoint deflection and tighter disk steps
    for (int i = 0; i < 64; i++) {
      float r = length(p);
      minR = min(minR, r);

      if (r < RS) {
        hitHorizon = true;
        break;
      }

      float distToDisk = abs(p.y);
      float stepSize = clamp(r * 0.095, 0.036, 0.34);
      if (r < DISK_OUTER + 0.8) {
        stepSize = min(stepSize, max(0.028, distToDisk * 0.32 + 0.022));
      }

      // RK2 midpoint direction update for smoother gravitational curvature
      float r2 = r * r;
      float r5 = max(r2 * r2 * r, 0.08);
      vec3 accel1 = -1.50 * RS * h2 * p / r5;
      vec3 dirMid = safeNormalize(dir + accel1 * (stepSize * 0.5), dir);
      vec3 pMid = p + dirMid * (stepSize * 0.5);

      float rMid = length(pMid);
      minR = min(minR, rMid);

      if (rMid >= DISK_INNER && rMid <= DISK_OUTER && abs(pMid.y) < 0.45) {
        vec4 disk = sampleDisk(pMid, dirMid, rMid, time);
        if (disk.a > 0.001) {
          accum += disk.rgb * transmittance * stepSize * 2.25;
          transmittance *= exp(-disk.a * stepSize * 1.50);
          if (transmittance < 0.015) break;
        }
      }

      float rMid2 = rMid * rMid;
      float rMid5 = max(rMid2 * rMid2 * rMid, 0.08);
      vec3 accelMid = -1.50 * RS * h2 * pMid / rMid5;
      dir = safeNormalize(dir + accelMid * stepSize, dir);
      p += dirMid * stepSize;

      if (r > BOUND_R + 1.5 && dot(p, dir) > 0.0) break;
    }

    float deflection = length(dir - initialDir);

    // Background gravitationally bent starfield (only if ray escaped)
    if (!hitHorizon) {
      accum += starfield(dir, deflection) * transmittance;
    }

    // Crisp hairline photon ring hugging the true photon sphere (~1.52 * RS)
    float photonRadius = RS * 1.52;
    float photonDist = abs(minR - photonRadius);
    float photonRing = exp(-photonDist * 18.0) * smoothstep(RS * 1.02, RS * 1.18, minR);
    vec3 ringColor = mix(vec3(0.95, 0.89, 0.78), vec3(0.49, 0.83, 0.85), clamp(deflection * 0.28, 0.0, 0.30));
    accum += ringColor * photonRing * (hitHorizon ? 0.05 : 0.72) * transmittance;

    // Very soft atmospheric corona around shadow, fading smoothly to pure black
    float corona = exp(-max(minR - photonRadius, 0.0) * 1.65) * 0.055;
    accum += vec3(0.68, 0.52, 0.36) * corona * (hitHorizon ? 0.0 : 1.0) * transmittance;

    // Aspect-corrected radial vignette dissolving cleanly to pure void black (#000)
    vec2 vigUv = (vUv - vec2(0.5 + uCenterOffset, 0.5)) * aspect;
    float vigDist = length(vigUv * vec2(0.72, 1.05));
    float edgeFade = 1.0 - smoothstep(0.62, 1.18, vigDist);
    accum *= edgeFade;

    // Filmic ACES curve preserving deep void blacks without neon clip
    accum = max(accum, 0.0);
    accum = (accum * (2.51 * accum + 0.03)) / (accum * (2.43 * accum + 0.59) + 0.14);
    accum = clamp(accum, 0.0, 1.0);

    // Gamma + micro-dither (uses frozen time so reduced-motion frame is static)
    accum = pow(max(accum, 0.0), vec3(1.0 / 2.2));
    float dither = (hash21(gl_FragCoord.xy + fract(time)) - 0.5) / 255.0;
    accum = max(accum + dither, 0.0);

    gl_FragColor = vec4(accum, 1.0);
  }
`;
