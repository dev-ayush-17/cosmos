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
  const float DISK_INNER = 1.76;  // Innermost stable circular orbit (ISCO)
  const float DISK_OUTER = 6.75;  // Outer fading dust disk
  const float BOUND_R = 9.20;     // Analytic entry sphere to skip empty space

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

  // Cubemap face projection (used with dual-rotated bases so seams disappear completely)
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

  // Fixed orthonormal tilt rotating basis B away from basis A's cube-face edges
  vec3 tiltBasis(vec3 d) {
    vec3 a = vec3(
      0.8660254 * d.x + 0.5 * d.z,
      d.y,
      -0.5 * d.x + 0.8660254 * d.z
    );
    return vec3(
      a.x,
      0.8191520 * a.y - 0.5735764 * a.z,
      0.5735764 * a.y + 0.8191520 * a.z
    );
  }

  vec3 starLayer(vec2 uv, float face, float scale, float threshold, float maxLum, float deflection, float time, float twinkleStrength) {
    vec2 scaled = uv * scale;
    vec2 id = floor(scaled);
    vec2 f = fract(scaled) - 0.5;
    float h = hash21(id + face * 37.17);
    if (h <= threshold) return vec3(0.0);

    vec2 jitter = (vec2(hash21(id + face * 11.3 + 1.7), hash21(id + face * 19.7 + 4.3)) - 0.5) * 0.62;
    float d = length(f - jitter);

    // Subtle crisp core + airy micro-halo (NaN-safe ascending smoothstep edges)
    float size = 0.072 + 0.088 * smoothstep(threshold, 1.0, h);
    float core = 1.0 - smoothstep(0.0, size, d);
    float halo = exp(-d * 19.0) * 0.28 * smoothstep(threshold + (1.0 - threshold) * 0.60, 1.0, h);

    // Authentic stellar spectral classes: O/B blue-white, G ivory, K/M gold-amber
    float temp = hash21(id + face * 29.4 + 9.2);
    vec3 coolTint = vec3(0.68, 0.87, 0.98);
    vec3 warmTint = vec3(0.99, 0.82, 0.62);
    vec3 ivory    = vec3(0.95, 0.94, 0.91);
    vec3 tint = temp < 0.36
      ? mix(coolTint, ivory, temp / 0.36)
      : mix(ivory, warmTint, (temp - 0.36) / 0.64);

    float intensity = smoothstep(threshold, 0.9999, h);
    float twinkleSeed = hash21(id + face * 13.7 + 5.3);
    float twinkle = 1.0 - twinkleStrength * (0.5 + 0.5 * sin(time * (0.72 + twinkleSeed * 1.25) + twinkleSeed * 6.283));

    // Einstein ring lensing magnification gently amplifies stars grazing the shadow
    float lensBoost = 1.0 + clamp(deflection * 0.90, 0.0, 1.45);
    return tint * (core + halo) * intensity * maxLum * lensBoost * twinkle;
  }

  // Dual-basis seam-free deep-field starfield (eliminates dark X-corridors across cube edges)
  vec3 starfield(vec3 dir, float deflection, float time) {
    vec3 pA = cubeProject(dir);
    vec3 pB = cubeProject(tiltBasis(dir));

    vec3 col = vec3(0.0);

    // Basis A: landmark stars + crisp mid field
    col += starLayer(pA.xy, pA.z, 26.0, 0.964, 1.50, deflection, time, 0.12);
    col += starLayer(pA.xy + vec2(0.19, 0.43), pA.z, 58.0, 0.948, 0.86, deflection, time, 0.0);
    // Basis B (rotated 30°/35°): fills any cube-face boundary seamlessly with pinpoint dust stars
    col += starLayer(pB.xy, pB.z + 6.0, 38.0, 0.960, 0.92, deflection, time, 0.10);
    col += starLayer(pB.xy + vec2(0.67, 0.29), pB.z + 6.0, 112.0, 0.936, 0.48, deflection, time, 0.0);

    // Whisper of calm Milky Way dust lane (guarded so empty sky skips FBM ALU)
    float bandArg = dir.y * 2.7 + dir.x * 1.15 - dir.z * 0.35;
    float band = exp(-bandArg * bandArg);
    if (band > 0.01) {
      float dust = fbm3(dir.xz * 3.4 + vec2(dir.y * 1.6, 0.3));
      float dustDark = smoothstep(0.30, 0.72, fbm3(dir.xz * 6.4 - vec2(1.4, dir.y * 2.2)));
      vec3 milky = mix(vec3(0.012, 0.020, 0.038), vec3(0.032, 0.023, 0.018), dust);
      col += milky * band * dust * (1.0 - dustDark * 0.58) * 0.92;
    }

    return col;
  }

  // Evaluate luminous Gargantua accretion disk with fine concentric plasma striations
  vec4 sampleDisk(vec3 p, vec3 rd, float r, float time) {
    float rNorm = (r - DISK_INNER) / (DISK_OUTER - DISK_INNER);
    if (rNorm <= 0.0 || rNorm >= 1.0) return vec4(0.0);

    float radialFade = smoothstep(0.0, 0.052, rNorm) * pow(max(1.0 - rNorm, 0.0), 1.46);

    // Razor-thin hot inner core flaring gently outward (NaN-safe squaring)
    float halfHeight = mix(0.038, 0.185, rNorm);
    float vy = p.y / halfHeight;
    float vertical = exp(-vy * vy);

    float baseMask = radialFade * vertical;
    if (baseMask < 0.012) return vec4(0.0);

    // Differential Keplerian orbital shear
    float omega = 2.08 / pow(max(r, 0.5), 1.38);
    float twist = time * omega * 0.24 + log(max(r, 0.1)) * 4.55;
    vec2 rotXz = rot2(twist) * p.xz;

    float n1 = fbm3(rotXz * 0.60 + vec2(time * 0.014, -time * 0.010));
    float n2 = fbm3(rotXz * 1.92 - vec2(n1 * 1.55, -time * 0.030));
    float ringFine = 0.54 + 0.46 * sin(r * 24.0 - n1 * 6.5);
    float ringBroad = 0.66 + 0.34 * sin(r * 8.2 + n2 * 3.6);
    float streak = mix(0.24, 1.28, n2) * mix(0.45, 1.38, n1) * ringFine * ringBroad;

    // Strong relativistic Doppler beaming (g^3-inspired luminance & temperature shift)
    vec3 tangent = safeNormalize(vec3(-p.z, 0.0, p.x), vec3(1.0, 0.0, 0.0));
    float cosTheta = dot(tangent, -rd);
    float dopplerRaw = clamp(1.0 + 0.52 * cosTheta * (1.0 - rNorm * 0.35), 0.52, 1.48);
    float doppler = dopplerRaw * dopplerRaw * dopplerRaw * 0.72;

    // Planckian-inspired cosmic color ramp: hot blue-white core -> champagne -> solar ochre -> ember
    vec3 incand    = vec3(1.08, 1.01, 0.94);
    vec3 champGold = vec3(0.92, 0.74, 0.50);
    vec3 solarOch  = vec3(0.76, 0.47, 0.26);
    vec3 deepEmber = vec3(0.22, 0.10, 0.05);
    vec3 blueCore  = vec3(0.70, 0.89, 0.96);

    vec3 diskColor = mix(incand, champGold, smoothstep(0.0, 0.22, rNorm));
    diskColor = mix(diskColor, solarOch, smoothstep(0.18, 0.56, rNorm));
    diskColor = mix(diskColor, deepEmber, smoothstep(0.50, 0.95, rNorm));

    // Blueshift strictly on the approaching prograde side (physically accurate)
    float blueShift = smoothstep(0.22, 0.92, cosTheta) * (1.0 - smoothstep(0.0, 0.32, rNorm));
    diskColor = mix(diskColor, blueCore * 1.15, blueShift * 0.30);

    float iscoBoost = 1.0 + exp(-rNorm * 10.5) * 1.55;
    float density = baseMask * streak;
    vec3 emission = diskColor * density * doppler * iscoBoost * (1.75 - rNorm * 0.48);

    return vec4(emission, density * 0.50);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 uv = (vUv - 0.5) * aspect;
    uv.x -= uCenterOffset * aspect.x;

    float motionScale = mix(1.0, 0.0, uReducedMotion);
    float time = uTime * motionScale;

    float portraitPullback = max(1.0, 1.32 / max(aspect.x, 0.48));
    float camDist = (11.6 + uScroll * 2.8) * portraitPullback;
    float yaw = -0.18 + uMouse.x * 0.28 * motionScale + time * 0.014;
    float pitch = 0.095 + uMouse.y * 0.14 * motionScale + uScroll * 0.085;

    vec3 ro = vec3(
      sin(yaw) * cos(pitch) * camDist,
      sin(pitch) * camDist,
      cos(yaw) * cos(pitch) * camDist
    );

    vec3 forward = safeNormalize(-ro, vec3(0.0, 0.0, -1.0));
    vec3 worldUp = normalize(vec3(0.16, 1.0, 0.0));
    vec3 right = safeNormalize(cross(forward, worldUp), vec3(1.0, 0.0, 0.0));
    vec3 up = cross(right, forward);

    vec3 rd = safeNormalize(forward * 1.48 + right * uv.x + up * uv.y, forward);

    // Analytic advance to bounding sphere so steps focus near photon sphere & arches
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
    float approachBias = 0.0;

    vec3 hVec = cross(ro, rd);
    float h2 = dot(hVec, hVec);

    // Adaptive 80-step RK2 geodesic raymarch (tighter near photon sphere for crisp n=1/n=2 arches)
    for (int i = 0; i < 80; i++) {
      float r = length(p);
      minR = min(minR, r);

      // Mild Kerr spin asymmetry: approaching prograde edge flattens subtly
      float spinOffset = clamp(dot(safeNormalize(vec3(-p.z, 0.0, p.x), vec3(1.0, 0.0, 0.0)), -dir), -1.0, 1.0);
      float effectiveRS = RS * (1.0 - 0.045 * spinOffset);

      if (r < effectiveRS) {
        hitHorizon = true;
        break;
      }

      float distToDisk = abs(p.y);
      float stepSize = clamp(r * 0.082, 0.028, 0.32);
      if (r < DISK_OUTER + 0.8) {
        stepSize = min(stepSize, max(0.022, distToDisk * 0.24 + 0.018));
      }
      if (r < RS * 2.25) {
        stepSize = min(stepSize, 0.040);
      }

      float r2 = r * r;
      float r5 = max(r2 * r2 * r, 0.075);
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
          approachBias = max(approachBias, clamp(spinOffset, 0.0, 1.0));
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

    if (!hitHorizon) {
      accum += starfield(dir, deflection, time) * transmittance;
    }

    // Crisp hairline photon ring aligned to the 1.62 * RS peak (blueshift only on approaching side)
    float photonR1 = RS * 1.62;
    float photonR2 = RS * 1.80;
    float ring1 = exp(-abs(minR - photonR1) * 28.0) * smoothstep(RS * 1.02, RS * 1.16, minR);
    float ring2 = exp(-abs(minR - photonR2) * 16.0) * smoothstep(RS * 1.05, RS * 1.25, minR) * 0.30;
    vec3 warmRing = vec3(0.99, 0.93, 0.83);
    vec3 coolRing = vec3(0.68, 0.89, 0.96);
    vec3 ringColor = mix(warmRing, coolRing, approachBias * 0.38);
    accum += ringColor * (ring1 * 1.02 + ring2) * (hitHorizon ? 0.04 : 1.0) * transmittance;

    // Subtle Einstein ring glow around the mass silhouette
    float einsteinHalo = exp(-max(minR - photonR1, 0.0) * 2.25) * 0.075;
    accum += vec3(0.76, 0.59, 0.42) * einsteinHalo * (hitHorizon ? 0.0 : 1.0) * transmittance;

    // Calm outer vignette keeping headline edge readable without dark patches
    vec2 vigUv = (vUv - vec2(0.5 + uCenterOffset * 0.55, 0.5)) * aspect;
    float vigDist = length(vigUv * vec2(0.56, 0.90));
    float edgeFade = 1.0 - smoothstep(0.82, 1.54, vigDist);
    accum *= mix(0.38, 1.0, edgeFade);

    // Filmic ACES tonemap preserving velvet-black shadow & luminous core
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
