import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowLeft, Building2, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { Language, Nation, Province } from '../sim/types';
import { formatPopulation, tLoc, UI_TEXT } from '../sim/i18n';
import { FlagBadge } from './FlagBadge';

interface ProvinceView3DProps {
  province: Province;
  nation: Nation;
  lang: Language;
  isPlayerProvince: boolean;
  onBackTo2D: () => void;
  onQuickBuild: (provinceId: string) => void;
}

type CameraPreset = 'overview' | 'city' | 'industry' | 'farms';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [26, 20, 28], target: [0, 0.5, 0] },
  city: { pos: [11, 9, 13], target: [-4, 1.5, -2] },
  industry: { pos: [18, 10, 14], target: [7, 1.5, -4] },
  farms: { pos: [-14, 10, 18], target: [-6, 0.5, 7] },
};

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Builds a composite 5-part low-poly building tower (base, shaft, recessed core, roof crown, spire).
 */
function createCityTower(height: number, width: number, bodyColor: number, accentColor: number): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.1 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.55, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.18, metalness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.45 });

  // 1. Podium base
  const podium = new THREE.Mesh(new THREE.BoxGeometry(width * 1.18, 0.45, width * 1.18), baseMat);
  podium.position.y = 0.225;
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  // 2. Primary shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), bodyMat);
  shaft.position.y = 0.45 + height / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // 3. Glass window band
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(width * 1.03, height * 0.65, width * 0.72), glassMat);
  glassBand.position.y = 0.45 + height * 0.52;
  group.add(glassBand);

  // 4. Roof crown
  const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.32, width * 0.84), trimMat);
  crown.position.y = 0.45 + height + 0.16;
  crown.castShadow = true;
  group.add(crown);

  // 5. Roof antenna / spire
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.9, 6), trimMat);
  spire.position.y = 0.45 + height + 0.75;
  group.add(spire);

  return group;
}

/**
 * Builds a composite 6-part industrial factory (hall, sawtooth roofs, dual smokestacks, storage silo, loading bay).
 */
function createFactoryComplex(level: number, accentHex: number): THREE.Group {
  const group = new THREE.Group();
  const hallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.42, metalness: 0.4 });
  const stackMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65, metalness: 0.3 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5, metalness: 0.1 });

  const scale = 0.9 + Math.min(0.6, (level - 1) * 0.14);

  // 1. Concrete foundation pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(3.4 * scale, 0.16, 2.6 * scale),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 }),
  );
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  group.add(pad);

  // 2. Main factory hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(2.4 * scale, 1.2 * scale, 1.8 * scale), hallMat);
  hall.position.set(-0.2 * scale, 0.16 + 0.6 * scale, 0);
  hall.castShadow = true;
  hall.receiveShadow = true;
  group.add(hall);

  // 3. Sawtooth roof ridge
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.45 * scale, 0.25 * scale, 0.85 * scale), roofMat);
  roof.position.set(-0.2 * scale, 0.16 + 1.3 * scale, -0.35 * scale);
  roof.rotation.x = 0.24;
  group.add(roof);

  // 4. Cylindrical storage silo
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * scale, 0.42 * scale, 1.55 * scale, 10), stackMat);
  silo.position.set(1.25 * scale, 0.16 + 0.78 * scale, 0.45 * scale);
  silo.castShadow = true;
  group.add(silo);

  // 5 & 6. Twin smokestacks with red hazard band
  for (let i = 0; i < 2; i++) {
    const stackH = (2.1 + i * 0.45) * scale;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.22 * scale, stackH, 8), stackMat);
    stack.position.set(1.1 * scale, 0.16 + stackH / 2, (-0.55 + i * 0.5) * scale);
    stack.castShadow = true;
    group.add(stack);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.17 * scale, 0.22 * scale, 8), stripeMat);
    band.position.set(1.1 * scale, 0.16 + stackH - 0.3 * scale, (-0.55 + i * 0.5) * scale);
    group.add(band);
  }

  return group;
}

/**
 * Builds a composite 5-part agricultural farm plot (paddy beds, irrigation berm, barn, pitched roof, water tank).
 */
function createFarmCompound(cropColor: number): THREE.Group {
  const group = new THREE.Group();
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.92, metalness: 0.0 });
  const cropMat = new THREE.MeshStandardMaterial({ color: cropColor, roughness: 0.82, metalness: 0.0 });
  const barnMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7, metalness: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5, metalness: 0.15 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.4 });

  // 1. Irrigated plot base
  const bed = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 2.6), soilMat);
  bed.position.y = 0.07;
  bed.receiveShadow = true;
  group.add(bed);

  // 2. Three terraced crop strips
  for (let r = -1; r <= 1; r++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.62), cropMat);
    strip.position.set(0, 0.18, r * 0.78);
    strip.receiveShadow = true;
    group.add(strip);
  }

  // 3. Farm storage barn
  const barn = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.62, 0.7), barnMat);
  barn.position.set(-1.1, 0.45, -0.8);
  barn.castShadow = true;
  group.add(barn);

  // 4. Pitched barn roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.42, 4), roofMat);
  roof.position.set(-1.1, 0.96, -0.8);
  roof.rotation.y = Math.PI / 4;
  group.add(roof);

  // 5. Water irrigation tank
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 8), tankMat);
  tank.position.set(1.15, 0.65, -0.85);
  group.add(tank);

  return group;
}

/**
 * Builds a composite 4-part low-poly truck for moving highway traffic.
 */
function createTrafficVehicle(colorHex: number): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.35 });
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.45 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

  const trailer = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.32), bodyMat);
  trailer.position.set(-0.14, 0.22, 0);
  group.add(trailer);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), cabMat);
  cab.position.set(0.28, 0.2, 0);
  group.add(cab);

  const frontAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 6), wheelMat);
  frontAxle.rotation.x = Math.PI / 2;
  frontAxle.position.set(0.24, 0.08, 0);
  group.add(frontAxle);

  const rearAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 6), wheelMat);
  rearAxle.rotation.x = Math.PI / 2;
  rearAxle.position.set(-0.22, 0.08, 0);
  group.add(rearAxle);

  return group;
}

export const ProvinceView3D: React.FC<ProvinceView3DProps> = ({
  province,
  nation,
  lang,
  isPlayerProvince,
  onBackTo2D,
  onQuickBuild,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const targetCameraRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  // Trigger smooth damped camera transition on preset click
  const applyPreset = (p: CameraPreset) => {
    setPreset(p);
    const cfg = CAMERA_PRESETS[p];
    targetCameraRef.current = {
      pos: new THREE.Vector3(...cfg.pos),
      target: new THREE.Vector3(...cfg.target),
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1729);
    scene.fog = new THREE.FogExp2(0x0c1729, 0.014);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 220);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio Environment Reflections (PMREM RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Warm Key + Cool Hemisphere Fill + Rim Lighting
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d0, 2.0);
    keyLight.position.set(22, 34, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -26;
      keyLight.shadow.camera.right = 26;
      keyLight.shadow.camera.top = 26;
      keyLight.shadow.camera.bottom = -26;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.7);
    rimLight.position.set(-24, 14, -22);
    scene.add(rimLight);

    // Extended natural outdoor terrain (never boxed inside walls)
    const groundColor =
      province.terrain === 'delta'
        ? 0x244a38
        : province.terrain === 'highland'
          ? 0x3b4d2b
          : province.terrain === 'coastal'
            ? 0x26483e
            : province.terrain === 'mountain'
              ? 0x33413d
              : 0x2b4539;

    const oceanPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ color: 0x0b2540, roughness: 0.22, metalness: 0.35 }),
    );
    oceanPlane.rotation.x = -Math.PI / 2;
    oceanPlane.position.y = -0.35;
    scene.add(oceanPlane);

    const landPlatform = new THREE.Mesh(
      new THREE.CylinderGeometry(23, 25.5, 0.7, 24),
      new THREE.MeshStandardMaterial({ color: groundColor, roughness: 0.88, metalness: 0.02 }),
    );
    landPlatform.position.y = -0.35;
    landPlatform.receiveShadow = true;
    scene.add(landPlatform);

    // River / Lake feature
    if (province.hasRiver || province.hasLake) {
      const riverMat = new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.18,
        metalness: 0.4,
      });
      const river = new THREE.Mesh(new THREE.BoxGeometry(42, 0.06, 2.8), riverMat);
      river.position.set(0, 0.02, 2.2);
      river.rotation.y = 0.22;
      scene.add(river);
    }

    // Mountain peaks at northern perimeter if mountain/highland
    if (province.hasMountains || province.terrain === 'highland' || province.terrain === 'mountain') {
      const peakMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, flatShading: true });
      const snowMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7, flatShading: true });
      const peakCoords: Array<[number, number, number, number]> = [
        [-12, -13, 3.8, 5.2],
        [-7, -14.5, 4.4, 6.4],
        [-1.5, -13.5, 3.2, 4.5],
        [4.5, -14.8, 3.9, 5.6],
      ];
      for (const [px, pz, rad, h] of peakCoords) {
        const mGroup = new THREE.Group();
        const body = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), peakMat);
        body.position.y = h / 2;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.42, h * 0.34, 6), snowMat);
        cap.position.y = h * 0.84;
        mGroup.add(body, cap);
        mGroup.position.set(px, 0, pz);
        scene.add(mGroup);
      }
    }

    // Elevated Road Network (y = +0.03 to prevent Z-fighting)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 });
    const laneMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });
    const roadX = new THREE.Mesh(new THREE.BoxGeometry(28, 0.05, 1.5), roadMat);
    roadX.position.set(0, 0.03, -1.5);
    scene.add(roadX);

    const laneX = new THREE.Mesh(new THREE.BoxGeometry(27, 0.06, 0.12), laneMat);
    laneX.position.set(0, 0.035, -1.5);
    scene.add(laneX);

    const roadZ = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 22), roadMat);
    roadZ.position.set(1.5, 0.03, 0);
    scene.add(roadZ);

    // 1. City District (scales with province population & housing infrastructure)
    const towerCount = Math.min(10, Math.max(4, Math.round(province.infrastructure.housing + 2)));
    const cityColors = [0x94a3b8, 0x64748b, 0xcbd5e1, 0x475569];
    for (let i = 0; i < towerCount; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const h = 1.6 + ((i * 1.37) % 3.4) + (province.isCapital ? 1.2 : 0);
      const w = 1.05 + ((i * 0.29) % 0.45);
      const tower = createCityTower(h, w, cityColors[i % cityColors.length], province.isCapital ? 0xf59e0b : 0x38bdf8);
      tower.position.set(-7.5 + col * 2.4, 0, -6.8 + row * 2.2);
      scene.add(tower);
    }

    // 2. Industrial Factories (exact parity with province.factories!)
    const factoryAccentMap: Record<string, number> = {
      steel: 0xef4444,
      cement: 0x94a3b8,
      textiles: 0xec4899,
      processed_food: 0x22c55e,
      chemicals: 0xa855f7,
      automobiles: 0x3b82f6,
      electronics: 0x06b6d4,
      machinery: 0xf97316,
      construction_materials: 0xeab308,
    };

    province.factories.slice(0, 9).forEach((fac, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const complex = createFactoryComplex(fac.level, factoryAccentMap[fac.industryId] ?? 0xf59e0b);
      complex.position.set(5.2 + col * 4.2, 0, -7.2 + row * 3.6);
      scene.add(complex);
    });

    // 3. Agricultural Farms (exact parity with province.farms!)
    const cropColorMap: Record<string, number> = {
      rice: 0x65a30d,
      corn: 0xca8a04,
      wheat: 0xd97706,
      vegetables: 0x16a34a,
      fruits: 0x22c55e,
      coffee: 0x15803d,
      rubber: 0x166534,
      livestock: 0x4d7c0f,
      aquaculture: 0x0ea5e9,
    };

    province.farms.slice(0, 6).forEach((farm, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const compound = createFarmCompound(cropColorMap[farm.cropId] ?? 0x65a30d);
      compound.position.set(-10.5 + col * 4.0, 0, 6.2 + row * 3.5);
      scene.add(compound);
    });

    // 4. Power Plants & Mines in Southeast Quadrant
    const ppCount = Math.min(4, province.powerPlants.reduce((s, pp) => s + pp.count, 0));
    for (let i = 0; i < ppCount; i++) {
      const pGroup = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.3, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }),
      );
      base.position.y = 0.15;
      const coolingTower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.82, 2.1, 12),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 }),
      );
      coolingTower.position.set(-0.35, 1.2, 0);
      const turbine = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.9, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.35 }),
      );
      turbine.position.set(0.6, 0.65, 0.2);
      pGroup.add(base, coolingTower, turbine);
      pGroup.position.set(6.5 + (i % 2) * 3.8, 0, 6.8 + Math.floor(i / 2) * 3.4);
      scene.add(pGroup);
    }

    // 5. Instanced Low-Poly Trees along perimeter
    const treeCount = 36;
    const trunkGeo = new THREE.CylinderGeometry(0.09, 0.13, 0.65, 5);
    const crownGeo = new THREE.ConeGeometry(0.45, 1.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.9 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    const dummy = new THREE.Object3D();
    const colorScratch = new THREE.Color();

    for (let i = 0; i < treeCount; i++) {
      const angle = (i / treeCount) * Math.PI * 2;
      const radius = 16.8 + (i % 3) * 1.4;
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;
      const sc = 0.85 + ((i * 19) % 30) / 100;

      dummy.position.set(tx, 0.32 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 0.98 * sc, tz);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      colorScratch.setHSL(0.36 + ((i % 5) - 2) * 0.015, 0.55, 0.26 + (i % 3) * 0.04);
      crowns.setColorAt(i, colorScratch);
    }
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    scene.add(trunks, crowns);

    // 6. Animated Low-Poly Vehicles gliding on highway
    const vehicles: Array<{ mesh: THREE.Group; axis: 'x' | 'z'; speed: number; offset: number; lane: number }> = [
      { mesh: createTrafficVehicle(0xf59e0b), axis: 'x', speed: 3.4, offset: -10, lane: -1.15 },
      { mesh: createTrafficVehicle(0x38bdf8), axis: 'x', speed: -3.0, offset: 8, lane: -1.85 },
      { mesh: createTrafficVehicle(0x10b981), axis: 'z', speed: 2.8, offset: -6, lane: 1.85 },
      { mesh: createTrafficVehicle(0xf43f5e), axis: 'z', speed: -2.6, offset: 5, lane: 1.15 },
    ];
    vehicles.forEach((v) => {
      if (v.axis === 'z') v.mesh.rotation.y = v.speed > 0 ? -Math.PI / 2 : Math.PI / 2;
      else if (v.speed < 0) v.mesh.rotation.y = Math.PI;
      scene.add(v.mesh);
    });

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minDistance = 9;
    controls.maxDistance = 52;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.addEventListener('start', () => {
      targetCameraRef.current = null;
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ResizeObserver for crisp portrait & landscape transitions
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Animation loop (paced with afterDraw on Software WebGL, 60fps rAF on GPU)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Update moving vehicles smoothly
      for (const v of vehicles) {
        v.offset += v.speed * dt;
        if (v.offset > 12) v.offset = -12;
        if (v.offset < -12) v.offset = 12;
        if (v.axis === 'x') v.mesh.position.set(v.offset, 0.06, v.lane);
        else v.mesh.position.set(v.lane, 0.06, v.offset);
      }

      // Smooth damped camera preset glide
      if (targetCameraRef.current) {
        const alpha = 1 - Math.exp(-6 * dt);
        camera.position.lerp(targetCameraRef.current.pos, alpha);
        controls.target.lerp(targetCameraRef.current.target, alpha);
        if (
          camera.position.distanceTo(targetCameraRef.current.pos) < 0.15 &&
          controls.target.distanceTo(targetCameraRef.current.target) < 0.15
        ) {
          targetCameraRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      envTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [province.id, province.factories.length, province.farms.length, province.powerPlants.length, province.infrastructure.housing]);

  const popTotalK = province.population.children + province.population.working + province.population.elderly;

  return (
    <div className="relative w-full h-full bg-[#0C1729] overflow-hidden">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="w-full h-full" data-testid="province-3d-canvas" />

      {/* Top Overlay Bar: Flex container guarantees zero overlap on 390px mobile */}
      <div className="absolute top-2.5 left-2.5 right-2.5 sm:top-3 sm:left-3 sm:right-3 z-20 flex items-start justify-between gap-2 pointer-events-none">
        {/* Minimal Top-Left Province Spec Header (Solid/RGBA, NO backdrop-filter over WebGL) */}
        <div className="pointer-events-auto min-w-0 flex items-center gap-2 bg-[#0B1220]/90 border border-slate-700/80 rounded-lg px-2.5 sm:px-3 py-1.5 sm:py-2">
          <FlagBadge nation={nation} size="sm" />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-slate-100 leading-tight truncate">
              {tLoc(province.name, lang)}
            </div>
            <div className="text-[11px] text-slate-400 font-mono-num truncate">
              {formatPopulation(popTotalK, lang)} · {province.factories.reduce((s, f) => s + f.level, 0)}{' '}
              {lang === 'vi' ? 'nhà máy' : 'factories'}
              <span className="hidden sm:inline">
                {' '}· {province.farms.length} {lang === 'vi' ? 'vùng nông sản' : 'farms'}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right Return to 2D Button */}
        <button
          type="button"
          onClick={onBackTo2D}
          className="pointer-events-auto shrink-0 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-[#0B1220]/90 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="sm:hidden">{lang === 'vi' ? 'Bản đồ 2D' : '2D Map'}</span>
          <span className="hidden sm:inline">{tLoc(UI_TEXT.map.backTo2d, lang)}</span>
        </button>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(640px,94vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="px-3 py-1 rounded-t-lg bg-[#0F1A2E]/95 border border-b-0 border-slate-700/80 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed
            ? lang === 'vi'
              ? 'Hiện bảng điều khiển 3D'
              : 'Show 3D Controls'
            : lang === 'vi'
              ? 'Thu gọn điều khiển'
              : 'Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="w-full bg-[#0F1A2E]/95 border border-slate-700/80 rounded-xl px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xl">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  ['overview', lang === 'vi' ? 'Tổng thể' : 'Overview'],
                  ['city', lang === 'vi' ? 'Đô thị' : 'City'],
                  ['industry', lang === 'vi' ? 'Công nghiệp' : 'Industry'],
                  ['farms', lang === 'vi' ? 'Nông trại' : 'Farms'],
                ] as Array<[CameraPreset, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyPreset(id)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    preset === id
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('overview')}
                aria-label={lang === 'vi' ? 'Đặt lại góc quay 3D' : 'Reset 3D camera'}
                className="w-9 h-9 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              {isPlayerProvince && (
                <button
                  type="button"
                  onClick={() => onQuickBuild(province.id)}
                  className="min-h-[36px] px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  {tLoc(UI_TEXT.map.buildHere, lang)}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
