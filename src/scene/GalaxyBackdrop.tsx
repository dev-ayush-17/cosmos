import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  GALAXY_CORE_FRAGMENT_SHADER,
  GALAXY_CORE_VERTEX_SHADER,
  GALAXY_POINTS_FRAGMENT_SHADER,
  GALAXY_POINTS_VERTEX_SHADER,
  SPINE_FRAGMENT_SHADER,
  SPINE_VERTEX_SHADER,
} from './shaders/galaxy';

function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function gaussianPair(index: number, salt: number): [number, number] {
  const u1 = Math.max(seeded(index, salt), 1e-5);
  const u2 = seeded(index, salt + 1.3);
  const mag = Math.sqrt(-2.0 * Math.log(u1));
  return [mag * Math.cos(u2 * Math.PI * 2), mag * Math.sin(u2 * Math.PI * 2)];
}

export interface PlanetStation {
  position: THREE.Vector3;
  radius: number;
  progress: number;
}

export function buildSpiralStations(count: number): PlanetStation[] {
  const stations: PlanetStation[] = [];
  const yOffsets = [0.18, -0.26, 0.32, -0.22, 0.24];
  const radii = [0.86, 0.84, 0.84, 0.82, 0.82];

  // Sweeping ~195° front-facing logarithmic arc so camera transitions stay silky and clear of the core
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    const armRadius = 5.4 + t * 7.8;
    const angle = 0.28 + t * 3.35;
    stations.push({
      position: new THREE.Vector3(
        Math.cos(angle) * armRadius,
        yOffsets[i % yOffsets.length],
        Math.sin(angle) * armRadius,
      ),
      radius: radii[i % radii.length],
      progress: t,
    });
  }
  return stations;
}

interface GalaxyBackdropProps {
  stations: PlanetStation[];
  focusDimRef: React.MutableRefObject<number>;
  activeProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

const CORE_COLOR = new THREE.Color('#f5e9d5');
const OCHRE_COLOR = new THREE.Color('#d4a574');
const AURORA_COLOR = new THREE.Color('#7dd3d8');
const VIOLET_HINT = new THREE.Color('#9e8ec9');
const STAR_IVORY = new THREE.Color('#f0eee9');
const STAR_COOL = new THREE.Color('#9ad7ea');
const scratchColor = new THREE.Color();

export function GalaxyBackdrop({
  stations,
  focusDimRef,
  activeProgressRef,
  reducedMotion,
}: GalaxyBackdropProps) {
  const { size, gl } = useThree();
  const isNarrow = size.width < 640;
  const starCount = isNarrow ? 6500 : 13000;

  const { galaxyGeometry, bgStarGeometry, spineGeometry } = useMemo(() => {
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);

    const arms = 4;
    const maxRadius = 21.0;

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      const isBulge = i < starCount * 0.16;

      if (isBulge) {
        const [gx, gz] = gaussianPair(i, 1.1);
        const [gy] = gaussianPair(i, 4.7);
        const r = Math.min(Math.hypot(gx, gz) * 1.45, 5.2);
        const theta = Math.atan2(gz, gx);
        positions[i3] = Math.cos(theta) * r;
        positions[i3 + 1] = gy * 0.42 * (1.0 - r / 8.0);
        positions[i3 + 2] = Math.sin(theta) * r;

        scratchColor.lerpColors(CORE_COLOR, OCHRE_COLOR, Math.min(r / 4.2, 1.0));
        colors[i3] = scratchColor.r;
        colors[i3 + 1] = scratchColor.g;
        colors[i3 + 2] = scratchColor.b;
        sizes[i] = 0.20 + seeded(i, 9.2) * 0.44;
      } else {
        const armIndex = i % arms;
        const isPrimaryArm = armIndex === 0 || armIndex === 2;
        const t = Math.pow(seeded(i, 2.3), isPrimaryArm ? 0.78 : 0.92);
        const r = 1.6 + t * (maxRadius - 1.6);

        // Align arm 0 smoothly with the sweeping planet station curve
        const armBase =
          armIndex * (Math.PI * 2 / arms) + 0.28 + Math.max(0, (r - 5.4) / 7.8) * 3.35;
        const spreadAngle = (isPrimaryArm ? 0.20 : 0.32) * (0.65 + t * 0.85);
        const [gSpread, gy] = gaussianPair(i, 6.4);
        const theta = armBase + gSpread * spreadAngle;

        positions[i3] = Math.cos(theta) * r;
        positions[i3 + 1] = gy * (0.28 + t * 0.58) * (isPrimaryArm ? 0.82 : 1.15);
        positions[i3 + 2] = Math.sin(theta) * r;

        const colorMix = Math.min(Math.max((r - 2.2) / 14.5, 0), 1);
        const rand = seeded(i, 12.7);
        if (colorMix < 0.36) {
          scratchColor.lerpColors(CORE_COLOR, OCHRE_COLOR, colorMix / 0.36);
        } else {
          scratchColor.lerpColors(OCHRE_COLOR, AURORA_COLOR, (colorMix - 0.36) / 0.64);
          if (rand > 0.86) {
            scratchColor.lerp(VIOLET_HINT, 0.45);
          } else if (rand < 0.22) {
            scratchColor.lerp(STAR_IVORY, 0.55);
          }
        }
        // Softly dim far trailing dust for cleaner foreground planet legibility
        const brightness = isPrimaryArm ? 0.92 : 0.56;
        colors[i3] = scratchColor.r * brightness;
        colors[i3 + 1] = scratchColor.g * brightness;
        colors[i3 + 2] = scratchColor.b * brightness;
        sizes[i] = (isPrimaryArm ? 0.14 : 0.10) + Math.pow(seeded(i, 15.1), 2.4) * 0.52;
      }

      phases[i] = seeded(i, 19.3);
    }

    const gGeom = new THREE.BufferGeometry();
    gGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    gGeom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    gGeom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    gGeom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    // Distant spherical deep-field stars so every camera angle has pinpoint depth
    const bgCount = isNarrow ? 360 : 680;
    const bgPos = new Float32Array(bgCount * 3);
    const bgCol = new Float32Array(bgCount * 3);
    const bgSize = new Float32Array(bgCount);
    const bgPhase = new Float32Array(bgCount);

    for (let i = 0; i < bgCount; i++) {
      const i3 = i * 3;
      const u = seeded(i, 21.1);
      const v = seeded(i, 23.7);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const rad = 36 + seeded(i, 27.9) * 20;

      bgPos[i3] = rad * Math.sin(phi) * Math.cos(theta);
      bgPos[i3 + 1] = rad * Math.cos(phi);
      bgPos[i3 + 2] = rad * Math.sin(phi) * Math.sin(theta);

      const t = seeded(i, 31.3);
      if (t < 0.30) {
        scratchColor.copy(STAR_COOL);
      } else if (t > 0.78) {
        scratchColor.copy(OCHRE_COLOR).lerp(STAR_IVORY, 0.45);
      } else {
        scratchColor.copy(STAR_IVORY);
      }
      const lum = 0.32 + seeded(i, 35.1) * 0.56;
      bgCol[i3] = scratchColor.r * lum;
      bgCol[i3 + 1] = scratchColor.g * lum;
      bgCol[i3 + 2] = scratchColor.b * lum;
      bgSize[i] = 0.22 + Math.pow(seeded(i, 37.9), 3.0) * 0.55;
      bgPhase[i] = seeded(i, 41.2);
    }

    const bgGeom = new THREE.BufferGeometry();
    bgGeom.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
    bgGeom.setAttribute('aColor', new THREE.BufferAttribute(bgCol, 3));
    bgGeom.setAttribute('aSize', new THREE.BufferAttribute(bgSize, 1));
    bgGeom.setAttribute('aPhase', new THREE.BufferAttribute(bgPhase, 1));

    // Subtle curved orbital spine running smoothly through all 5 planets
    const spineCurvePoints = stations.map((s) => s.position);
    const curve = new THREE.CatmullRomCurve3(spineCurvePoints, false, 'centripetal');
    const sampled = curve.getPoints(160);
    const sPos = new Float32Array(sampled.length * 3);
    const sProg = new Float32Array(sampled.length);
    for (let i = 0; i < sampled.length; i++) {
      sPos[i * 3] = sampled[i].x;
      sPos[i * 3 + 1] = sampled[i].y;
      sPos[i * 3 + 2] = sampled[i].z;
      sProg[i] = i / Math.max(sampled.length - 1, 1);
    }
    const sGeom = new THREE.BufferGeometry();
    sGeom.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sGeom.setAttribute('aProgress', new THREE.BufferAttribute(sProg, 1));

    return {
      galaxyGeometry: gGeom,
      bgStarGeometry: bgGeom,
      spineGeometry: sGeom,
    };
  }, [isNarrow, starCount, stations]);

  const galaxyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GALAXY_POINTS_VERTEX_SHADER,
        fragmentShader: GALAXY_POINTS_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: 1 },
          uReducedMotion: { value: 0 },
          uFocusDim: { value: 0 },
        },
      }),
    [],
  );

  const bgStarMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GALAXY_POINTS_VERTEX_SHADER,
        fragmentShader: GALAXY_POINTS_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: 1 },
          uReducedMotion: { value: 1 },
          uFocusDim: { value: 0 },
        },
      }),
    [],
  );

  const coreGeometry = useMemo(() => new THREE.PlaneGeometry(11.5, 11.5), []);
  const coreMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GALAXY_CORE_VERTEX_SHADER,
        fragmentShader: GALAXY_CORE_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uFocusDim: { value: 0 },
        },
      }),
    [],
  );

  const spineMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SPINE_VERTEX_SHADER,
        fragmentShader: SPINE_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uFocusDim: { value: 0 },
          uActiveProgress: { value: 0 },
        },
      }),
    [],
  );

  const spineLine = useMemo(
    () => new THREE.Line(spineGeometry, spineMaterial),
    [spineGeometry, spineMaterial],
  );

  useEffect(() => {
    const dpr = gl.getPixelRatio();
    galaxyMaterial.uniforms.uPixelRatio.value = dpr;
    bgStarMaterial.uniforms.uPixelRatio.value = dpr;
  }, [bgStarMaterial, galaxyMaterial, gl, size.width, size.height]);

  useEffect(() => {
    galaxyMaterial.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
  }, [galaxyMaterial, reducedMotion]);

  useEffect(() => {
    return () => {
      galaxyGeometry.dispose();
      bgStarGeometry.dispose();
      spineGeometry.dispose();
      coreGeometry.dispose();
      galaxyMaterial.dispose();
      bgStarMaterial.dispose();
      spineMaterial.dispose();
      coreMaterial.dispose();
    };
  }, [
    bgStarGeometry,
    bgStarMaterial,
    coreGeometry,
    coreMaterial,
    galaxyGeometry,
    galaxyMaterial,
    spineGeometry,
    spineMaterial,
  ]);

  useFrame((state) => {
    const dim = focusDimRef.current;
    galaxyMaterial.uniforms.uFocusDim.value = dim;
    bgStarMaterial.uniforms.uFocusDim.value = dim * 0.65;
    coreMaterial.uniforms.uFocusDim.value = dim;
    spineMaterial.uniforms.uFocusDim.value = dim;
    spineMaterial.uniforms.uActiveProgress.value = activeProgressRef.current;

    if (!reducedMotion) {
      galaxyMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <group>
      <points geometry={bgStarGeometry} material={bgStarMaterial} frustumCulled={false} />
      <points geometry={galaxyGeometry} material={galaxyMaterial} frustumCulled={false} />
      <mesh
        geometry={coreGeometry}
        material={coreMaterial}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.06, 0]}
        renderOrder={0}
      />
      <primitive object={spineLine} renderOrder={1} />
    </group>
  );
}
