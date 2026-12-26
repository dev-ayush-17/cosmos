export const BLACK_HOLE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Exact Schwarzschild null-geodesic raytracer with analytic equatorial plane
 * crossings — tuned to the iconic near-equatorial Interstellar Gargantua:
 *   - Unified continuous shadow (constant RS, zero prograde tear crease)
 *   - Near-equatorial pitch (~2.4°) so upper and lower arches form ONE balanced halo
 *   - Bright luminous plasma rings + translucent front belt so the unbroken
 *     photon ring glows straight behind the crossing stream.
 */
export const BLACK_HOLE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform float uScroll;
  uniform float uPulse;
  uniform float uCenterOffset;
  uniform float uReducedMotion;

  const float RS = 1.0;           // Schwarzschild event horizon radius
  const float DISK_INNER = 1.98;  // Bright inner plasma rim hugging photon sphere
  const float DISK_OUTER = 7.65;  // Wide sweeping outer dust disk
  const float ESCAPE_R = 34.0;    // Far escape sphere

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

  // Dual-basis cubemap starfield (zero poles, zero dark X-corridors, pinpoint stars)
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

    float radius = 0.064 + 0.062 * smoothstep(threshold, 1.0, h);
    float core = 1.0 - smoothstep(0.0, radius, d);
    float halo = exp(-d * 20.0) * 0.26 * smoothstep(threshold + (1.0 - threshold) * 0.56, 1.0, h);

    float temp = hash21(id + face * 29.4 + 9.2);
    vec3 coolTint = vec3(0.72, 0.88, 0.99);
    vec3 ivory    = vec3(0.96, 0.95, 0.92);
    vec3 warmTint = vec3(1.00, 0.84, 0.66);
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
    col += starLayer(pA.xy, pA.z, 32.0, 0.967, 1.32, time, 0.14);
    col += starLayer(pA.xy + vec2(0.19, 0.43), pA.z, 72.0, 0.950, 0.78, time, 0.0);
    col += starLayer(pB.xy, pB.z + 6.0, 48.0, 0.962, 0.88, time, 0.10);
    col += starLayer(pB.xy + vec2(0.67, 0.29), pB.z + 6.0, 128.0, 0.944, 0.44, time, 0.0);

    // Subtle Einstein magnification around the photon sphere
    col *= 1.0 + clamp(deflection * 0.48, 0.0, 0.90);

    // Whisper-soft Milky Way band
    float bandArg = dir.y * 2.5 + dir.x * 1.05 - dir.z * 0.30;
    float band = exp(-bandArg * bandArg);
    if (band > 0.015) {
      float dust = fbm4(dir.xz * 2.8 + vec2(dir.y * 1.4, 0.3));
      float lane = smoothstep(0.32, 0.72, fbm4(dir.xz * 5.6 - vec2(1.2, dir.y * 1.8)));
      vec3 milky = mix(vec3(0.011, 0.018, 0.036), vec3(0.028, 0.020, 0.015), dust);
      col += milky * band * dust * (1.0 - lane * 0.52) * 0.90;
    }

    return col;
  }

  // Evaluate luminous, silky Gargantua plasma rings at exact equatorial plane crossing
  vec4 sampleDiskPlane(vec3 hit, vec3 rd, int crossingCount, float time, float lowerScale) {
    float r = length(hit.xz);
    if (r < DISK_INNER || r > DISK_OUTER) return vec4(0.0);

    float rNorm = (r - DISK_INNER) / (DISK_OUTER - DISK_INNER);

    // Silky feathered inner & outer edges so the front disk never cuts a hard step across the lower arch
    float innerEdge = smoothstep(0.0, 0.12, rNorm);
    float outerEdge = pow(max(1.0 - rNorm, 0.0), 1.95);
    float profile = innerEdge * outerEdge;

    // Differential Keplerian orbital shear
    float omega = 2.0 / pow(max(r, 1.0), 1.5);
    float swirl = time * omega * 0.65 + log(max(r, 0.1)) * 5.4;
    vec2 rotXz = rot2(swirl) * hit.xz;

    // Smooth, radiant, silky plasma streams (neater harmonic rings, less noisy grain)
    float nMacro = fbm4(rotXz * 0.36 + vec2(time * 0.016, -time * 0.010));
    float nFine  = fbm4(rotXz * 1.22 - vec2(nMacro * 1.15, -time * 0.028));

    float band1 = 0.62 + 0.38 * sin(r * 6.2 + nMacro * 2.8);
    float band2 = 0.72 + 0.28 * sin(r * 13.0 - nFine * 2.2);
    float band3 = 0.84 + 0.16 * sin(r * 23.0 + nMacro * 1.4);
    float filaments = mix(0.48, 1.38, nFine) * mix(0.60, 1.34, nMacro) * band1 * band2 * band3;

    // Relativistic Doppler beaming (approaching side glows luminous white-gold & ice cyan)
    vec3 tangent = safeNormalize(vec3(-hit.z, 0.0, hit.x), vec3(1.0, 0.0, 0.0));
    float cosTheta = dot(tangent, -rd);
    float beta = 0.42 / sqrt(max(r / RS, 1.25));
    float gFactor = clamp(1.0 + beta * cosTheta, 0.66, 1.46);
    float doppler = gFactor * gFactor * gFactor * 1.02;

    // Bright, crisp, magnetic Interstellar plasma palette
    vec3 incand    = vec3(1.42, 1.31, 1.16); // Blazing starlight ivory core
    vec3 champGold = vec3(1.22, 0.96, 0.60); // Bright champagne gold
    vec3 solarOch  = vec3(0.95, 0.59, 0.31); // Vibrant composed solar ochre
    vec3 deepEmber = vec3(0.32, 0.15, 0.07); // Smooth warm outer fade
    vec3 coolEdge  = vec3(0.78, 0.93, 1.00); // Clean approaching blueshift

    vec3 col = mix(incand, champGold, smoothstep(0.0, 0.24, rNorm));
    col = mix(col, solarOch, smoothstep(0.20, 0.56, rNorm));
    col = mix(col, deepEmber, smoothstep(0.50, 0.96, rNorm));

    float blueShift = smoothstep(0.20, 0.92, cosTheta) * (1.0 - smoothstep(0.0, 0.36, rNorm));
    col = mix(col, coolEdge * 1.28, blueShift * 0.32);

    // Dense, optically rich mid-disk plasma so you CANNOT see through the bright rings
    // to the dark void or hanging lower arch legs behind it.
    float iscoRing = exp(-rNorm * 10.5) * 2.15;
    float orderBoost = crossingCount == 0 ? 1.06 : (crossingCount == 1 ? 1.04 * lowerScale : 0.78 * lowerScale);

    float coreOpacity = smoothstep(0.0, 0.10, rNorm) * (1.0 - smoothstep(0.52, 1.0, rNorm));
    float baseAlpha = clamp(profile * mix(0.62, 1.0, filaments) * 1.18 + coreOpacity * 0.42, 0.0, 0.985);
    float alpha = crossingCount == 0 ? baseAlpha : baseAlpha * lowerScale;
    vec3 emission = col * profile * filaments * doppler * (1.0 + iscoRing) * orderBoost * 1.62;

    return vec4(emission, alpha);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 uv = (vUv - 0.5) * aspect;
    uv.x -= uCenterOffset * aspect.x;

    float motionScale = mix(1.0, 0.0, uReducedMotion);
    float time = uTime * motionScale;

    // Slightly pulled-back camera distance so the wider 3D tilted vortex breathes cleanly;
    // click-and-hold gravity pulse subtly draws the camera inward.
    float portraitPullback = max(1.0, 1.42 / max(aspect.x, 0.46));
    float pulse = uPulse * motionScale;
    float camDist = (23.2 + uScroll * 4.5 - pulse * 1.9) * portraitPullback;
    // Open 3D Interstellar/M87* tilt (~14° at rest) so the disk wraps around the sphere
    // as ONE continuous swirling vortex, never a flat line slicing it in two.
    // Moving cursor vertically orbits interactively from near-edge-on (~3°) to open vortex (~28°)!
    float yaw = -0.14 + uMouse.x * 0.42 * motionScale + time * 0.014;
    float pitch = clamp(0.245 + uMouse.y * 0.22 * motionScale + uScroll * 0.08, 0.06, 0.52);

    vec3 ro = vec3(
      sin(yaw) * cos(pitch) * camDist,
      sin(pitch) * camDist,
      cos(yaw) * cos(pitch) * camDist
    );

    vec3 forward = safeNormalize(-ro, vec3(0.0, 0.0, -1.0));
    vec3 worldUp = normalize(vec3(0.22, 1.0, 0.0));
    vec3 right = safeNormalize(cross(forward, worldUp), vec3(1.0, 0.0, 0.0));
    vec3 up = cross(right, forward);

    vec3 rd = safeNormalize(forward * 1.65 + right * uv.x + up * uv.y, forward);

    // Exact initial orbital invariant
    vec3 hInit = cross(ro, rd);
    float h2Init = dot(hInit, hInit);

    vec3 pos = ro;
    vec3 dir = rd;
    vec3 initialDir = rd;
    vec3 accum = vec3(0.0);
    float transmittance = 1.0;
    float minR = 100.0;
    bool hitHorizon = false;
    int crossings = 0;
    float sheathGlow = 0.0;

    // Extra brightness/bloom specifically for near-edge-on inclination (<= ~4°, pitch <= 0.070 rad)
    // so the equatorial plasma belt glows smoothly across the middle without any visible break.
    float lowIncBoost = 1.0 - smoothstep(0.062, 0.115, pitch);

    // Pure smooth 130-step RK2 geodesic integration (constant RS -> ZERO seam tear!)
    for (int i = 0; i < 130; i++) {
      float r = length(pos);
      minR = min(minR, r);

      if (r < RS) {
        hitHorizon = true;
        break;
      }

      if (r > ESCAPE_R && dot(pos, dir) > 0.0) {
        break;
      }

      float hScale = clamp(r * 0.058, 0.036, 0.85);
      if (r < DISK_OUTER + 1.5) {
        hScale = min(hScale, max(0.036, abs(pos.y) * 0.24 + 0.032));
      }

      vec3 prevPos = pos;
      float prevY = pos.y;

      // Exact Schwarzschild null-geodesic term (gravity pulse briefly tightens curvature)
      float bendStrength = 1.5 + pulse * 0.22;
      float r2 = r * r;
      float r5 = max(r2 * r2 * r, 0.10);
      vec3 a1 = -bendStrength * RS * h2Init * pos / r5;
      vec3 dirMid = safeNormalize(dir + a1 * (hScale * 0.5), dir);
      vec3 posMid = pos + dirMid * (hScale * 0.5);

      float rm2 = dot(posMid, posMid);
      float rm5 = max(rm2 * rm2 * sqrt(rm2), 0.10);
      vec3 aMid = -bendStrength * RS * h2Init * posMid / rm5;
      dir = safeNormalize(dir + aMid * hScale, dir);
      pos += dirMid * hScale;

      // Soft analytical volumetric plasma sheath around y=0 (zero FBM, zero banding!)
      // Gives the front belt soft Interstellar thickness instead of a razor-wire cut.
      float rMidXZ = length(posMid.xz);
      if (rMidXZ > DISK_INNER * 0.92 && rMidXZ < DISK_OUTER * 1.02) {
        float rn = clamp((rMidXZ - DISK_INNER * 0.92) / (DISK_OUTER - DISK_INNER * 0.92), 0.0, 1.0);
        float radialW = smoothstep(0.0, 0.12, rn) * pow(max(1.0 - rn, 0.0), 1.75);
        float halfH = mix(0.24, 0.52, rn) * (1.0 + lowIncBoost * 0.65);
        float dy = posMid.y / halfH;
        sheathGlow += exp(-dy * dy) * radialW * hScale * (0.19 + lowIncBoost * 0.28);
      }

      // Exact analytic equatorial plane crossing (zero double-counting on y == 0.0)
      if (((prevY > 0.0 && pos.y <= 0.0) || (prevY < 0.0 && pos.y >= 0.0)) && abs(prevY - pos.y) > 1e-6 && crossings < 3) {
        float tHit = clamp(prevY / (prevY - pos.y), 0.0, 1.0);
        vec3 hit = mix(prevPos, pos, tHit);
        // Smoothly vanish the lower arch as cursor tilts upward (eliminates hanging cylinder legs!)
        float isLowerRay = 1.0 - smoothstep(-0.04, 0.03, uv.y);
        float lowerScale = mix(1.0, 1.0 - smoothstep(0.10, 0.28, pitch), isLowerRay);
        vec4 disk = sampleDiskPlane(hit, dir, crossings, time, lowerScale);
        if (disk.a > 0.001) {
          if (crossings == 0) {
            disk.rgb *= 1.0 + lowIncBoost * 1.15;
            disk.a = min(disk.a + lowIncBoost * 0.18, 0.99);
          }
          accum += disk.rgb * transmittance;
          transmittance *= (1.0 - disk.a);
          crossings++;
          if (transmittance < 0.02) break;
        }
      }
    }

    // Add silky golden-ivory volumetric plasma mist wrapping the front disk & arches
    vec3 mistColor = mix(vec3(0.95, 0.72, 0.44), vec3(1.18, 1.08, 0.94), clamp(sheathGlow * 0.45 + lowIncBoost * 0.45, 0.0, 1.0));
    accum += mistColor * min(sheathGlow, 1.45 + lowIncBoost * 1.15) * (0.58 + lowIncBoost * 0.42);

    float deflection = length(dir - initialDir);

    // Rich warped starfield strictly outside event horizon
    if (!hitHorizon) {
      accum += starfield(dir, deflection, time) * transmittance;
    }

    // Blazing unbroken relativistic double photon ring wrapping the sphere
    // (respects lower arch fade & dense front disk transmittance so zero ghost legs leak!)
    float photonDist1 = abs(minR - RS * 1.50);
    float photonDist2 = abs(minR - RS * 1.62);
    float ring1 = exp(-photonDist1 * 30.0) * smoothstep(RS * 1.02, RS * 1.15, minR);
    float ring2 = exp(-photonDist2 * 14.0) * smoothstep(RS * 1.05, RS * 1.24, minR) * 0.48;
    vec3 ringColor = mix(vec3(1.14, 1.04, 0.92), vec3(1.02, 0.62, 0.34), uScroll * 0.65);
    float lowerRingFade = mix(1.0, 1.0 - smoothstep(0.12, 0.30, pitch), 1.0 - smoothstep(-0.06, 0.02, uv.y));
    float ringMask = hitHorizon ? 0.0 : transmittance * lowerRingFade;
    accum += ringColor * (ring1 * (1.68 + pulse * 0.48) + ring2) * ringMask;

    // Warm golden optical bloom / gravitational corona wrapping cleanly around the sphere
    float corona = exp(-max(minR - RS * 1.50, 0.0) * 1.55) * (0.22 + pulse * 0.10);
    accum += vec3(0.96, 0.74, 0.46) * corona * (hitHorizon ? 0.0 : transmittance * lowerRingFade);

    // #1 Scroll-reactive gravitational redshift & warp fade into pure #000000
    float redshift = smoothstep(0.05, 0.95, uScroll);
    accum = mix(accum, accum * vec3(1.12, 0.68, 0.42), redshift * 0.55);
    accum *= 1.0 - smoothstep(0.18, 1.0, uScroll) * 0.58;

    // Subtle lift + ACES filmic tonemap (vivid luminous plasma rings, crisp #000000 shadow)
    accum = max(accum * (1.28 + pulse * 0.14), 0.0);
    accum = (accum * (2.51 * accum + 0.03)) / (accum * (2.43 * accum + 0.59) + 0.14);
    accum = clamp(accum, 0.0, 1.0);

    // Soft outer dissolve keeping left headline legible
    float edgeDist = length((vUv - vec2(0.5 + uCenterOffset * 0.5, 0.5)) * vec2(aspect.x * 0.50, 0.95));
    float edgeFade = 1.0 - smoothstep(0.78, 1.42, edgeDist);
    accum *= mix(0.45, 1.0, edgeFade);

    // Gamma + micro-dither
    accum = pow(max(accum, 0.0), vec3(1.0 / 2.2));
    float dither = (hash21(gl_FragCoord.xy + fract(time)) - 0.5) / 255.0;
    accum = max(accum + dither, 0.0);

    gl_FragColor = vec4(accum, 1.0);
  }
`;
