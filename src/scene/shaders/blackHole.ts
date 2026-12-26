export const BLACK_HOLE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Exact Schwarzschild null-geodesic raytracer with analytic equatorial plane
 * crossings (inspired by Kip Thorne / DNGR Interstellar Gargantua).
 *
 * Why this looks 100% smooth with zero contour banding:
 *   - Pure lightweight geodesic integration inside the loop (zero FBM per step).
 *   - Accretion disk emission is evaluated ONLY at exact interpolated y = 0
 *     crossings (prevPos.y * pos.y <= 0.0), producing ONE unified continuous
 *     Gargantua: front disk (n=0), tall lensed upper/lower arches (n=1), and
 *     razor-sharp photon subring (n=2).
 */
export const BLACK_HOLE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform float uScroll;
  uniform float uCenterOffset;
  uniform float uReducedMotion;

  const float RS = 1.0;           // Schwarzschild radius (unit scale)
  const float DISK_INNER = 2.05;  // Inner luminous plasma edge (near-extremal Kerr feel)
  const float DISK_OUTER = 7.40;  // Outer fading dust skirt
  const float ESCAPE_R = 32.0;    // Far escape sphere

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

  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = m * p * 2.04 + vec2(1.9, 7.3);
      a *= 0.5;
    }
    return v;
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

  // Dual-basis cubemap starfield (zero poles, zero dark X-corridors, pinpoint crisp stars)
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

  vec3 tiltBasis(vec3 d) {
    vec3 a = vec3(0.8660254 * d.x + 0.5 * d.z, d.y, -0.5 * d.x + 0.8660254 * d.z);
    return vec3(a.x, 0.8191520 * a.y - 0.5735764 * a.z, 0.5735764 * a.y + 0.8191520 * a.z);
  }

  vec3 starLayer(vec2 uv, float face, float scale, float threshold, float maxLum, float time, float twinkleAmp) {
    vec2 scaled = uv * scale;
    vec2 id = floor(scaled);
    vec2 f = fract(scaled) - 0.5;
    float h = hash21(id + face * 37.17);
    if (h <= threshold) return vec3(0.0);

    vec2 jitter = (vec2(hash21(id + face * 11.3 + 1.7), hash21(id + face * 19.7 + 4.3)) - 0.5) * 0.62;
    float d = length(f - jitter);

    // Crisp pinpoint optical Airy-like star dot (zero stretched dash artifacts)
    float radius = 0.065 + 0.065 * smoothstep(threshold, 1.0, h);
    float core = 1.0 - smoothstep(0.0, radius, d);
    float halo = exp(-d * 20.0) * 0.24 * smoothstep(threshold + (1.0 - threshold) * 0.58, 1.0, h);

    float temp = hash21(id + face * 29.4 + 9.2);
    vec3 coolTint = vec3(0.70, 0.87, 0.98);
    vec3 ivory    = vec3(0.95, 0.94, 0.91);
    vec3 warmTint = vec3(0.99, 0.83, 0.64);
    vec3 tint = temp < 0.36
      ? mix(coolTint, ivory, temp / 0.36)
      : mix(ivory, warmTint, (temp - 0.36) / 0.64);

    float intensity = smoothstep(threshold, 0.9999, h);
    float seed = hash21(id + face * 13.7 + 5.3);
    float twinkle = 1.0 - twinkleAmp * (0.5 + 0.5 * sin(time * (0.65 + seed * 1.15) + seed * 6.283));
    return tint * (core + halo) * intensity * maxLum * twinkle;
  }

  vec3 starfield(vec3 dir, float deflection, float time) {
    vec3 pA = cubeProject(dir);
    vec3 pB = cubeProject(tiltBasis(dir));

    vec3 col = vec3(0.0);
    col += starLayer(pA.xy, pA.z, 32.0, 0.968, 1.25, time, 0.14);
    col += starLayer(pA.xy + vec2(0.19, 0.43), pA.z, 72.0, 0.952, 0.72, time, 0.0);
    col += starLayer(pB.xy, pB.z + 6.0, 48.0, 0.964, 0.82, time, 0.10);
    col += starLayer(pB.xy + vec2(0.67, 0.29), pB.z + 6.0, 128.0, 0.946, 0.40, time, 0.0);

    // Subtle gravitational lensing magnification right around the Einstein halo
    col *= 1.0 + clamp(deflection * 0.45, 0.0, 0.85);

    // Whisper-soft Milky Way dust lane
    float bandArg = dir.y * 2.5 + dir.x * 1.05 - dir.z * 0.30;
    float band = exp(-bandArg * bandArg);
    if (band > 0.015) {
      float dust = fbm4(dir.xz * 2.8 + vec2(dir.y * 1.4, 0.3));
      float lane = smoothstep(0.32, 0.72, fbm4(dir.xz * 5.6 - vec2(1.2, dir.y * 1.8)));
      vec3 milky = mix(vec3(0.010, 0.016, 0.032), vec3(0.024, 0.018, 0.014), dust);
      col += milky * band * dust * (1.0 - lane * 0.55) * 0.85;
    }

    return col;
  }

  // Evaluate silky, continuous Gargantua accretion disk at exact equatorial crossing point
  vec4 sampleDiskPlane(vec3 hit, vec3 rd, int crossingCount, float time) {
    float r = length(hit.xz);
    if (r < DISK_INNER || r > DISK_OUTER) return vec4(0.0);

    float rNorm = (r - DISK_INNER) / (DISK_OUTER - DISK_INNER);

    // Razor-clean bright inner edge (ISCO), graceful tapering outer dust skirt
    float innerEdge = smoothstep(0.0, 0.065, rNorm);
    float outerEdge = pow(max(1.0 - rNorm, 0.0), 1.55);
    float profile = innerEdge * outerEdge;

    // Differential Keplerian orbital shear (inner plasma orbits dramatically faster)
    float omega = 1.95 / pow(max(r, 1.0), 1.5);
    float swirl = time * omega * 0.65 + log(max(r, 0.1)) * 5.2;
    vec2 rotXz = rot2(swirl) * hit.xz;

    // Layered smooth filamentous plasma streams (zero contour banding!)
    float nMacro = fbm4(rotXz * 0.42 + vec2(time * 0.018, -time * 0.012));
    float nFine  = fbm4(rotXz * 1.55 - vec2(nMacro * 1.65, -time * 0.035));

    // Silky harmonic radial density bands softened by turbulence (reminiscent of DNGR)
    float band1 = 0.58 + 0.42 * sin(r * 7.2 + nMacro * 4.2);
    float band2 = 0.72 + 0.28 * sin(r * 16.5 - nFine * 3.8);
    float filaments = mix(0.32, 1.25, nFine) * mix(0.45, 1.28, nMacro) * band1 * band2;

    // Relativistic Doppler beaming (left approaching side brighter & slightly cooler/ivory)
    vec3 tangent = safeNormalize(vec3(-hit.z, 0.0, hit.x), vec3(1.0, 0.0, 0.0));
    float cosTheta = dot(tangent, -rd);
    float beta = 0.46 / sqrt(max(r / RS, 1.2));
    float gFactor = clamp(1.0 + beta * cosTheta, 0.58, 1.52);
    float doppler = gFactor * gFactor * gFactor * 0.92;

    // Authentic composed Interstellar Gargantua color ramp
    vec3 incand    = vec3(1.12, 1.03, 0.93); // Blazing ivory-white inner ISCO
    vec3 champGold = vec3(0.95, 0.76, 0.50); // Champagne gold
    vec3 solarOch  = vec3(0.76, 0.47, 0.26); // Solar ochre (#D4A574 family)
    vec3 deepEmber = vec3(0.24, 0.11, 0.06); // Smoked outer dust fading to black
    vec3 coolEdge  = vec3(0.72, 0.89, 0.97); // Subtle approaching relativistic blueshift

    vec3 col = mix(incand, champGold, smoothstep(0.0, 0.24, rNorm));
    col = mix(col, solarOch, smoothstep(0.20, 0.58, rNorm));
    col = mix(col, deepEmber, smoothstep(0.52, 0.96, rNorm));

    // Blueshift strictly on fast approaching inner plasma
    float blueShift = smoothstep(0.25, 0.95, cosTheta) * (1.0 - smoothstep(0.0, 0.34, rNorm));
    col = mix(col, coolEdge * 1.15, blueShift * 0.28);

    // Secondary/tertiary lensed crossings (n>=1) naturally form crisp thin bright subrings
    float iscoGlow = 1.0 + exp(-rNorm * 9.0) * 1.35;
    float orderBoost = crossingCount == 0 ? 1.0 : (crossingCount == 1 ? 0.92 : 0.65);

    float alpha = clamp(profile * mix(0.45, 0.98, filaments) * 0.92, 0.0, 0.95);
    vec3 emission = col * profile * filaments * doppler * iscoGlow * orderBoost * 1.45;

    return vec4(emission, alpha);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 uv = (vUv - 0.5) * aspect;

    // Shift focal center right on desktop so entire Gargantua frames cleanly beside headline
    uv.x -= uCenterOffset * aspect.x;

    float motionScale = mix(1.0, 0.0, uReducedMotion);
    float time = uTime * motionScale;

    // Properly framed distance so ENTIRE shadow + arches + sweeping disk fit with breathing room
    float portraitPullback = max(1.0, 1.42 / max(aspect.x, 0.46));
    float camDist = (22.5 + uScroll * 4.5) * portraitPullback;
    float yaw = -0.14 + uMouse.x * 0.32 * motionScale + time * 0.012;
    // Low near-equatorial pitch produces the iconic unified Interstellar Gargantua silhouette
    float pitch = 0.088 + uMouse.y * 0.14 * motionScale + uScroll * 0.075;

    vec3 ro = vec3(
      sin(yaw) * cos(pitch) * camDist,
      sin(pitch) * camDist,
      cos(yaw) * cos(pitch) * camDist
    );

    // Subtle cinematic Gargantua roll (-8.5 degrees)
    vec3 forward = safeNormalize(-ro, vec3(0.0, 0.0, -1.0));
    vec3 worldUp = normalize(vec3(0.148, 1.0, 0.0));
    vec3 right = safeNormalize(cross(forward, worldUp), vec3(1.0, 0.0, 0.0));
    vec3 up = cross(right, forward);

    vec3 rd = safeNormalize(forward * 1.65 + right * uv.x + up * uv.y, forward);

    // Exact constant of motion for Schwarzschild null geodesics
    vec3 hVec = cross(ro, rd);
    float h2 = dot(hVec, hVec);

    vec3 pos = ro;
    vec3 dir = rd;
    vec3 initialDir = rd;
    vec3 accum = vec3(0.0);
    float transmittance = 1.0;
    float minR = 100.0;
    bool hitHorizon = false;
    int crossings = 0;

    // Clean 110-step RK2 geodesic integration (zero FBM inside loop -> silky 60 FPS!)
    for (int i = 0; i < 110; i++) {
      float r = length(pos);
      minR = min(minR, r);

      // Mild Kerr-inspired prograde shadow flattening
      vec3 tangentDir = safeNormalize(vec3(-pos.z, 0.0, pos.x), vec3(1.0, 0.0, 0.0));
      float prograde = dot(tangentDir, -dir);
      float eventR = RS * (1.0 - 0.04 * prograde);

      if (r < eventR) {
        hitHorizon = true;
        break;
      }

      if (r > ESCAPE_R && dot(pos, dir) > 0.0) {
        break;
      }

      // Adaptive step: ultra-fine near photon sphere & disk, fast in empty space
      float hScale = clamp(r * 0.068, 0.045, 0.95);
      if (r < DISK_OUTER + 1.5) {
        hScale = min(hScale, max(0.045, abs(pos.y) * 0.28 + 0.040));
      }

      vec3 prevPos = pos;
      float prevY = pos.y;

      // RK2 midpoint acceleration for exact smooth curvature around shadow
      float r2 = r * r;
      float r5 = max(r2 * r2 * r, 0.12);
      vec3 a1 = -1.5 * RS * h2 * pos / r5;
      vec3 dirMid = safeNormalize(dir + a1 * (hScale * 0.5), dir);
      vec3 posMid = pos + dirMid * (hScale * 0.5);

      float rm2 = dot(posMid, posMid);
      float rm5 = max(rm2 * rm2 * sqrt(rm2), 0.12);
      vec3 aMid = -1.5 * RS * h2 * posMid / rm5;
      dir = safeNormalize(dir + aMid * hScale, dir);
      pos += dirMid * hScale;

      // Exact analytic equatorial plane crossing (prevents double-counting if pos.y == 0.0)
      if (((prevY > 0.0 && pos.y <= 0.0) || (prevY < 0.0 && pos.y >= 0.0)) && abs(prevY - pos.y) > 1e-6 && crossings < 3) {
        float tHit = clamp(prevY / (prevY - pos.y), 0.0, 1.0);
        vec3 hit = mix(prevPos, pos, tHit);
        vec4 disk = sampleDiskPlane(hit, dir, crossings, time);
        if (disk.a > 0.001) {
          accum += disk.rgb * transmittance;
          transmittance *= (1.0 - disk.a);
          crossings++;
          if (transmittance < 0.02) break;
        }
      }
    }

    float deflection = length(dir - initialDir);

    // Rich pinpoint warped starfield strictly on rays escaping the shadow
    if (!hitHorizon) {
      accum += starfield(dir, deflection, time) * transmittance;
    }

    // Razor-sharp natural photon ring hugging the exact Schwarzschild photon sphere (1.5 * RS)
    float photonDist = abs(minR - RS * 1.50);
    float photonRing = exp(-photonDist * 26.0) * smoothstep(RS * 1.04, RS * 1.18, minR);
    vec3 ringColor = vec3(1.00, 0.94, 0.85);
    accum += ringColor * photonRing * (hitHorizon ? 0.02 : 0.85) * transmittance;

    // Gentle Interstellar-style soft golden optical corona around the photon sphere
    float corona = exp(-max(minR - RS * 1.50, 0.0) * 1.85) * 0.11;
    accum += vec3(0.84, 0.64, 0.43) * corona * (hitHorizon ? 0.0 : 1.0) * transmittance;

    // ACES filmic tonemap preserving deep pure #000000 shadow & luminous white core
    accum = max(accum, 0.0);
    accum = (accum * (2.51 * accum + 0.03)) / (accum * (2.43 * accum + 0.59) + 0.14);
    accum = clamp(accum, 0.0, 1.0);

    // Soft outer dissolve keeping left headline legible without cutting off arches
    float edgeDist = length((vUv - vec2(0.5 + uCenterOffset * 0.5, 0.5)) * vec2(aspect.x * 0.52, 0.96));
    float edgeFade = 1.0 - smoothstep(0.76, 1.38, edgeDist);
    accum *= mix(0.45, 1.0, edgeFade);

    // Gamma + micro-dither to eliminate 8-bit OLED banding
    accum = pow(max(accum, 0.0), vec3(1.0 / 2.2));
    float dither = (hash21(gl_FragCoord.xy + fract(time)) - 0.5) / 255.0;
    accum = max(accum + dither, 0.0);

    gl_FragColor = vec4(accum, 1.0);
  }
`;
