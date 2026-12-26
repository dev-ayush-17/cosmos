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

  const float RS = 1.12;          // Schwarzschild event horizon radius
  const float DISK_INNER = 1.78;  // Innermost stable circular orbit (ISCO)
  const float DISK_OUTER = 6.60;  // Outer fading dust disk
  const float BOUND_R = 8.90;     // Analytic entry sphere to skip empty space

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

  float fbm3(vec2 p) {
    float value = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      value += amp * noise2(p);
      p = rot * p * 2.05 + vec2(2.7, 6.1);
      amp *= 0.5;
    }
    return value;
  }

  mat2 rot2(float a) {
    float s = sin(a);
    float c = cos(a);
    return mat2(c, -s, s, c);
  }

  vec3 safeNormalize(vec3 v, vec3 fallback) {
    float len2 = dot(v, v);
    return len2 > 1e-10 ? v * inversesqrt(len2) : fallback;
  }

  // Seam-free cubemap UV projection (no atan seam, no pole pinch, no voxel popping)
  vec3 cubeProject(vec3 d) {
    vec3 ad = abs(d);
    if (ad.x >= ad.y && ad.x >= ad.z) {
      return vec3(d.zy / ad.x, sign(d.x) > 0.0 ? 0.0 : 1.0);
    } else if (ad.y >= ad.x && ad.y >= ad.z) {
      return vec3(d.xz / ad.y, sign(d.y) > 0.0 ? 2.0 : 3.0);
    } else {
      return vec3(d.xy / ad.z, sign(d.z) > 0.0 ? 4.0 : 5.0);
    }
  }

  vec3 starLayer(vec2 uv, float face, float scale, float threshold, float maxLum, float deflection, float time, float twinkleStrength) {
    vec2 scaled = uv * scale;
    vec2 id = floor(scaled);
    vec2 f = fract(scaled) - 0.5;
    float h = hash21(id + face * 37.17);
    if (h <= threshold) return vec3(0.0);

    vec2 jitter = (vec2(hash21(id + face * 11.3 + 1.7), hash21(id + face * 19.7 + 4.3)) - 0.5) * 0.62;
    float d = length(f - jitter);

    // Subtle crisp core + micro halo (NaN-safe ascending smoothstep edges)
    float size = 0.08 + 0.09 * smoothstep(threshold, 1.0, h);
    float core = 1.0 - smoothstep(0.0, size, d);
    float halo = exp(-d * 18.0) * 0.25 * smoothstep(threshold + (1.0 - threshold) * 0.65, 1.0, h);

    // Subtle spectral star temperatures: cool white-cyan, pure ivory, warm ochre-gold
    float temp = hash21(id + face * 29.4 + 9.2);
    vec3 coolTint = vec3(0.70, 0.88, 0.96);
    vec3 warmTint = vec3(0.98, 0.84, 0.66);
    vec3 ivory    = vec3(0.95, 0.94, 0.91);
    vec3 tint = temp < 0.35
      ? mix(coolTint, ivory, temp / 0.35)
      : mix(ivory, warmTint, (temp - 0.35) / 0.65);

    float intensity = smoothstep(threshold, 0.9999, h);
    // Per-star twinkle keyed to the star's own cell id (no split-star flicker)
    float twinkleSeed = hash21(id + face * 13.7 + 5.3);
    float twinkle = 1.0 - twinkleStrength * (0.5 + 0.5 * sin(time * (0.75 + twinkleSeed * 1.35) + twinkleSeed * 6.283));
    // Gravitational magnification amplifies star brightness near the Einstein ring
    float lensBoost = 1.0 + clamp(deflection * 0.85, 0.0, 1.35);
    return tint * (core + halo) * intensity * maxLum * lensBoost * twinkle;
  }

  // Rich 3-tier deep-field starfield warped organically by curved spacetime rays
  vec3 starfield(vec3 dir, float deflection, float time) {
    vec3 proj = cubeProject(dir);
    vec2 uv = proj.xy;
    float face = proj.z;

    // Fade gently near cube-face 45° edges to prevent clipped half-stars across faces
    float seamDist = max(abs(uv.x), abs(uv.y));
    float seamFade = 1.0 - smoothstep(0.90, 0.99, seamDist);

    vec3 col = vec3(0.0);

    // Tier 1: bright landmark stars with gentle slow scintillation
    col += starLayer(uv, face, 26.0, 0.962, 1.45, deflection, time, 0.14);
    // Tier 2: crisp mid-field star density
    col += starLayer(uv + vec2(0.19, 0.43), face, 56.0, 0.945, 0.88, deflection, time, 0.0);
    // Tier 3: dense pinpoint deep-space stars
    col += starLayer(uv + vec2(0.71, 0.23), face, 108.0, 0.935, 0.46, deflection, time, 0.0);
    col *= seamFade;

    // Whisper of calm galactic dust lane (guarded so FBM skips empty void sky)
    float bandArg = dir.y * 2.8 + dir.x * 1.15 - dir.z * 0.35;
    float band = exp(-bandArg * bandArg);
    if (band > 0.01) {
      float dust = fbm3(dir.xz * 3.4 + vec2(dir.y * 1.6, 0.3));
      float dustDark = smoothstep(0.32, 0.72, fbm3(dir.xz * 6.2 - vec2(1.4, dir.y * 2.2)));
      vec3 milky = mix(vec3(0.012, 0.019, 0.036), vec3(0.028, 0.022, 0.020), dust);
      col += milky * band * dust * (1.0 - dustDark * 0.55) * 0.85;
    }

    return col;
  }

  // Evaluate luminous Gargantua accretion disk with fine concentric plasma striations
  vec4 sampleDisk(vec3 p, vec3 rd, float r, float time) {
    float rNorm = (r - DISK_INNER) / (DISK_OUTER - DISK_INNER);
    if (rNorm <= 0.0 || rNorm >= 1.0) return vec4(0.0);

    // Crisp bright inner edge (ISCO), long graceful outer dust tail
    float radialFade = smoothstep(0.0, 0.055, rNorm) * pow(max(1.0 - rNorm, 0.0), 1.48);

    // Razor-thin hot inner core flaring gently outward (NaN-safe squaring)
    float halfHeight = mix(0.042, 0.19, rNorm);
    float vy = p.y / halfHeight;
    float vertical = exp(-vy * vy);

    float baseMask = radialFade * vertical;
    if (baseMask < 0.012) return vec4(0.0);

    // Differential Keplerian orbital shear
    float omega = 2.05 / pow(max(r, 0.5), 1.38);
    float twist = time * omega * 0.24 + log(max(r, 0.1)) * 4.4;
    vec2 rotXz = rot2(twist) * p.xz;

    // Smooth turbulence + crisp concentric Interstellar plasma rings
    float n1 = fbm3(rotXz * 0.62 + vec2(time * 0.015, -time * 0.01));
    float n2 = fbm3(rotXz * 1.85 - vec2(n1 * 1.5, -time * 0.032));
    float ringFine = 0.58 + 0.42 * sin(r * 22.0 - n1 * 6.2);
    float ringBroad = 0.68 + 0.32 * sin(r * 7.8 + n2 * 3.4);
    float streak = mix(0.26, 1.25, n2) * mix(0.45, 1.35, n1) * ringFine * ringBroad;

    // Strong relativistic Doppler beaming (approaching left side shines luminous ivory)
    vec3 tangent = safeNormalize(vec3(-p.z, 0.0, p.x), vec3(1.0, 0.0, 0.0));
    float cosTheta = dot(tangent, -rd);
    float doppler = clamp(1.0 + 0.68 * cosTheta * (1.0 - rNorm * 0.32), 0.26, 2.05);

    // Authentic composed cosmic ramp (Interstellar ivory/gold + whisper of aurora blueshift)
    vec3 incand    = vec3(1.05, 0.99, 0.91); // Luminous starlight core
    vec3 champGold = vec3(0.92, 0.75, 0.52); // Warm champagne gold
    vec3 solarOch  = vec3(0.76, 0.49, 0.28); // Solar ochre (#D4A574 family)
    vec3 deepEmber = vec3(0.24, 0.11, 0.06); // Smoked outer dust
    vec3 iceTint   = vec3(0.55, 0.86, 0.90); // Faint relativistic blueshift

    vec3 diskColor = mix(incand, champGold, smoothstep(0.0, 0.22, rNorm));
    diskColor = mix(diskColor, solarOch, smoothstep(0.18, 0.56, rNorm));
    diskColor = mix(diskColor, deepEmber, smoothstep(0.50, 0.95, rNorm));

    float blueShift = smoothstep(0.32, 0.96, cosTheta) * (1.0 - smoothstep(0.0, 0.30, rNorm));
    diskColor = mix(diskColor, iceTint * 1.18, blueShift * 0.26);

    // Inner incandescent edge boost
    float iscoBoost = 1.0 + exp(-rNorm * 9.5) * 1.45;

    float density = baseMask * streak;
    vec3 emission = diskColor * density * doppler * iscoBoost * (1.72 - rNorm * 0.48);

    return vec4(emission, density * 0.48);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 uv = (vUv - 0.5) * aspect;

    // Shift focal center right on desktop so headline sits over clean dark starfield
    uv.x -= uCenterOffset * aspect.x;

    float motionScale = mix(1.0, 0.0, uReducedMotion);
    float time = uTime * motionScale;

    // Closer near-equatorial framing produces dramatic towering upper & lower Gargantua arches
    float portraitPullback = max(1.0, 1.32 / max(aspect.x, 0.48));
    float camDist = (11.6 + uScroll * 2.8) * portraitPullback;
    float yaw = -0.18 + uMouse.x * 0.28 * motionScale + time * 0.014;
    float pitch = 0.095 + uMouse.y * 0.14 * motionScale + uScroll * 0.085;

    vec3 ro = vec3(
      sin(yaw) * cos(pitch) * camDist,
      sin(pitch) * camDist,
      cos(yaw) * cos(pitch) * camDist
    );

    // Iconic gentle diagonal Gargantua roll
    vec3 forward = safeNormalize(-ro, vec3(0.0, 0.0, -1.0));
    vec3 worldUp = normalize(vec3(0.16, 1.0, 0.0));
    vec3 right = safeNormalize(cross(forward, worldUp), vec3(1.0, 0.0, 0.0));
    vec3 up = cross(right, forward);

    vec3 rd = safeNormalize(forward * 1.48 + right * uv.x + up * uv.y, forward);

    // Analytic advance to bounding sphere so steps concentrate near the shadow & arches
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

    vec3 hVec = cross(ro, rd);
    float h2 = dot(hVec, hVec);

    // Geodesic raymarch with RK2 midpoint curvature & tighter disk crossing step
    for (int i = 0; i < 68; i++) {
      float r = length(p);
      minR = min(minR, r);

      if (r < RS) {
        hitHorizon = true;
        break;
      }

      float distToDisk = abs(p.y);
      float stepSize = clamp(r * 0.088, 0.032, 0.34);
      if (r < DISK_OUTER + 0.8) {
        stepSize = min(stepSize, max(0.025, distToDisk * 0.28 + 0.020));
      }

      float r2 = r * r;
      float r5 = max(r2 * r2 * r, 0.075);
      // Slightly stronger null-geodesic bend for unmistakable Gargantua arches
      vec3 accel1 = -1.62 * RS * h2 * p / r5;
      vec3 dirMid = safeNormalize(dir + accel1 * (stepSize * 0.5), dir);
      vec3 pMid = p + dirMid * (stepSize * 0.5);

      float rMid = length(pMid);
      minR = min(minR, rMid);

      if (rMid >= DISK_INNER && rMid <= DISK_OUTER && abs(pMid.y) < 0.52) {
        vec4 disk = sampleDisk(pMid, dirMid, rMid, time);
        if (disk.a > 0.001) {
          accum += disk.rgb * transmittance * stepSize * 2.45;
          transmittance *= exp(-disk.a * stepSize * 1.48);
          if (transmittance < 0.012) break;
        }
      }

      float rMid2 = rMid * rMid;
      float rMid5 = max(rMid2 * rMid2 * rMid, 0.075);
      vec3 accelMid = -1.62 * RS * h2 * pMid / rMid5;
      dir = safeNormalize(dir + accelMid * stepSize, dir);
      p += dirMid * stepSize;

      if (r > BOUND_R + 1.5 && dot(p, dir) > 0.0) break;
    }

    float deflection = length(dir - initialDir);

    // Rich warped deep-field starfield (only on rays that escape the event horizon)
    if (!hitHorizon) {
      accum += starfield(dir, deflection, time) * transmittance;
    }

    // Double relativistic photon ring aligned to the 1.62 * RS lensing peak
    float photonR1 = RS * 1.62;
    float photonR2 = RS * 1.82;
    float ring1 = exp(-abs(minR - photonR1) * 24.0) * smoothstep(RS * 1.02, RS * 1.15, minR);
    float ring2 = exp(-abs(minR - photonR2) * 14.0) * smoothstep(RS * 1.05, RS * 1.25, minR) * 0.34;
    vec3 ringColor = mix(vec3(0.99, 0.93, 0.83), vec3(0.56, 0.87, 0.91), clamp(deflection * 0.25, 0.0, 0.32));
    accum += ringColor * (ring1 * 1.05 + ring2) * (hitHorizon ? 0.06 : 1.0) * transmittance;

    // Subtle Einstein ring brightening from background starlight wrapping around mass
    float einsteinHalo = exp(-max(minR - photonR1, 0.0) * 2.15) * 0.085;
    accum += vec3(0.78, 0.62, 0.44) * einsteinHalo * (hitHorizon ? 0.0 : 1.0) * transmittance;

    // Keep outer edges cleanly dark without killing the rich starfield on desktop
    vec2 vigUv = (vUv - vec2(0.5 + uCenterOffset * 0.6, 0.5)) * aspect;
    float vigDist = length(vigUv * vec2(0.58, 0.92));
    float edgeFade = 1.0 - smoothstep(0.78, 1.48, vigDist);
    accum *= mix(0.32, 1.0, edgeFade);

    // ACES filmic curve preserving crisp velvet-black horizon & glowing ivory core
    accum = max(accum, 0.0);
    accum = (accum * (2.51 * accum + 0.03)) / (accum * (2.43 * accum + 0.59) + 0.14);
    accum = clamp(accum, 0.0, 1.0);

    // Gamma + micro-dither (uses frozen time under reduced motion)
    accum = pow(max(accum, 0.0), vec3(1.0 / 2.2));
    float dither = (hash21(gl_FragCoord.xy + fract(time)) - 0.5) / 255.0;
    accum = max(accum + dither, 0.0);

    gl_FragColor = vec4(accum, 1.0);
  }
`;
