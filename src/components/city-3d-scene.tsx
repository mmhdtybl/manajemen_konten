"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sun,
  Sunset,
  Moon,
  CloudRain,
  Umbrella,
  Coffee,
  Building2,
  Home,
  Layers,
  Eye,
  Sliders,
  Play,
  Pause,
  ExternalLink,
} from "lucide-react";
import { AiEmployee } from "./office-3d-viewer";

interface City3DSceneProps {
  employees: AiEmployee[];
  onSelectEmployee: (emp: AiEmployee) => void;
  onEnterFloorPlan?: () => void;
}

export function City3DScene({
  employees,
  onSelectEmployee,
  onEnterFloorPlan,
}: City3DSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // UI Interactive States
  const [selectedFloor, setSelectedFloor] = useState<"all" | "1" | "2" | "3" | "4">("all");
  const [exploded, setExploded] = useState(false);
  const [timeMode, setTimeMode] = useState<"day" | "sunset" | "night">("day");
  const [isRaining, setIsRaining] = useState(false);
  const [roofClosed, setRoofClosed] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeCamView, setActiveCamView] = useState<"iso" | "top" | "street" | "city">("iso");
  const [selectedEntity, setSelectedEntity] = useState<{
    type: "employee" | "house" | "room";
    name: string;
    role?: string;
    desc: string;
    badge?: string;
  } | null>(null);

  // References to communicate with Three.js render loop
  const sceneStateRef = useRef({
    selectedFloor: "all",
    exploded: false,
    timeMode: "day",
    isRaining: false,
    roofClosed: false,
    autoRotate: true,
    isPlaying: true,
    activeCamView: "iso",
  });

  // Keep ref synchronized with state
  useEffect(() => {
    sceneStateRef.current = {
      selectedFloor,
      exploded,
      timeMode,
      isRaining,
      roofClosed,
      autoRotate,
      isPlaying,
      activeCamView,
    };
  }, [selectedFloor, exploded, timeMode, isRaining, roofClosed, autoRotate, isPlaying, activeCamView]);

  // Handlers for Camera Actions
  const camActionsRef = useRef<{
    setCamera: (view: "iso" | "top" | "street" | "city") => void;
    zoom: (delta: number) => void;
    reset: () => void;
    triggerBreak: () => void;
  }>({
    setCamera: () => {},
    zoom: () => {},
    reset: () => {},
    triggerBreak: () => {},
  });

  useEffect(() => {
    const container = containerRef.current;
    const overlay = overlayRef.current;
    if (!container || !overlay) return;

    // --- Scene Setup ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbeafe);
    scene.fog = new THREE.Fog(0xdbeafe, 160, 420);

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / container.clientHeight,
      0.15,
      600
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    // --- Orbit Camera Controls ---
    const DEFAULT_TARGET = new THREE.Vector3(0, 5.5, 0);
    const camTarget = DEFAULT_TARGET.clone();
    const camTargetDesired = DEFAULT_TARGET.clone();
    const camCurrent = { theta: 0.72, phi: 0.88, radius: 52 };
    const camDesired = { theta: 0.72, phi: 0.88, radius: 52 };

    function updateCameraSpherical() {
      const sinPhi = Math.sin(camCurrent.phi);
      camera.position.set(
        camTarget.x + camCurrent.radius * sinPhi * Math.sin(camCurrent.theta),
        camTarget.y + camCurrent.radius * Math.cos(camCurrent.phi),
        camTarget.z + camCurrent.radius * sinPhi * Math.cos(camCurrent.theta)
      );
      camera.lookAt(camTarget);
    }
    updateCameraSpherical();

    // Camera preset setter
    camActionsRef.current.setCamera = (view) => {
      if (view === "iso") {
        camDesired.theta = 0.75;
        camDesired.phi = 0.88;
        camDesired.radius = 52;
        camTargetDesired.set(0, 5.5, 0);
      } else if (view === "top") {
        camDesired.theta = 0.01;
        camDesired.phi = 0.08;
        camDesired.radius = 48;
        camTargetDesired.set(0, 5.0, 0);
      } else if (view === "street") {
        camDesired.theta = 0.15;
        camDesired.phi = 1.38;
        camDesired.radius = 34;
        camTargetDesired.set(0, 3.2, 8.5);
      } else if (view === "city") {
        camDesired.theta = 0.82;
        camDesired.phi = 0.98;
        camDesired.radius = 120;
        camTargetDesired.set(0, 4.0, 15);
      }
    };

    camActionsRef.current.zoom = (delta) => {
      camDesired.radius = Math.max(12, Math.min(160, camDesired.radius + delta));
    };

    camActionsRef.current.reset = () => {
      camActionsRef.current.setCamera("iso");
    };

    // --- Lights ---
    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x64748b, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
    sunLight.position.set(30, 45, 25);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 160;
    const d = 40;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.35);
    fillLight.position.set(-25, 20, -18);
    scene.add(fillLight);

    // --- Shared Materials ---
    const matSlab = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75, metalness: 0.1 });
    const matFrame = new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.32, metalness: 0.75 });
    const matGlass = new THREE.MeshPhysicalMaterial({
      color: 0x090d16,
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      metalness: 0.28,
      reflectivity: 0.85,
      depthWrite: false,
    });
    const matWood = new THREE.MeshStandardMaterial({ color: 0xc89b6e, roughness: 0.65 });
    const matDarkWood = new THREE.MeshStandardMaterial({ color: 0x7c5436, roughness: 0.65 });
    const matTile = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
    const matDesk = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const matChair = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const matScreen = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 });
    const matAsphalt = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 });
    const matSidewalk = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 });
    const matRoadLine = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const matPlant = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 });

    function addBox(
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      cast = true,
      receive = true
    ) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      parent.add(mesh);
      return mesh;
    }

    // --- City Ground, Roadways & Landscaping ---
    const envGroup = new THREE.Group();
    scene.add(envGroup);

    // Green Grass Lawn
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(480, 460),
      new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    envGroup.add(ground);

    // Office Plaza Base
    addBox(envGroup, 34, 0.22, 24, 0, 0.05, -2.5, new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.85 }), false, true);

    // Main Boulevard Road
    const roadZ = 13.0;
    const roadWidth = 8.6;
    addBox(envGroup, 380, 0.12, roadWidth, 0, 0.01, roadZ, matAsphalt, false, true);
    addBox(envGroup, 380, 0.22, 2.0, 0, 0.08, roadZ - roadWidth / 2 - 1.0, matSidewalk, false, true);
    addBox(envGroup, 380, 0.22, 2.4, 0, 0.08, roadZ + roadWidth / 2 + 1.2, matSidewalk, false, true);

    // Road White Markings
    for (let x = -170; x <= 170; x += 6.5) {
      addBox(envGroup, 3.0, 0.03, 0.18, x, 0.08, roadZ, matRoadLine, false, false);
    }

    // Cross Avenues (Left & Right to residential zone)
    [-52, 52].forEach((rx) => {
      addBox(envGroup, 7.8, 0.11, 340, rx, 0.005, 10, matAsphalt, false, true);
      addBox(envGroup, 1.8, 0.2, 340, rx - 4.8, 0.06, 10, matSidewalk, false, true);
      addBox(envGroup, 1.8, 0.2, 340, rx + 4.8, 0.06, 10, matSidewalk, false, true);
    });

    // Residential avenue south
    addBox(envGroup, 360, 0.11, 7.5, 0, 0.005, 48, matAsphalt, false, true);

    // Surrounding City Highrise Skyline Towers
    function addCityTower(x: number, z: number, w: number, h: number, d: number, color: number) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      addBox(g, w, h, d, 0, h / 2, 0, new THREE.MeshStandardMaterial({ color, roughness: 0.72 }), true, true);
      addBox(g, w + 0.3, 0.35, d + 0.3, 0, h + 0.15, 0, matFrame, false, false);
      // Window strips
      const floors = Math.floor(h / 3.2);
      for (let f = 0; f < floors; f++) {
        const wy = 1.8 + f * 2.8;
        if (wy + 0.8 < h) {
          addBox(g, w + 0.06, 1.0, d - 1.4, 0, wy, 0, new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: 0x38bdf8, emissiveIntensity: 0.15 }), false, false);
        }
      }
      envGroup.add(g);
    }

    const cityTowers = [
      [-82, -22, 18, 22, 16, 0x64748b],
      [-110, -25, 20, 32, 18, 0x475569],
      [-80, -75, 22, 26, 18, 0x94a3b8],
      [18, -80, 24, 34, 18, 0x334155],
      [82, -20, 18, 24, 16, 0x475569],
      [110, -24, 20, 30, 18, 0x64748b],
      [84, -75, 22, 36, 20, 0x334155],
      [-120, 38, 18, 18, 16, 0x94a3b8],
      [120, 42, 20, 20, 18, 0x64748b],
    ];
    cityTowers.forEach(([x, z, w, h, d, col]) => addCityTower(x, z, w, h, d, col));

    // Trees
    function addTree(x: number, z: number, scale = 1) {
      const g = new THREE.Group();
      g.position.set(x, 0.1, z);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 1.7 * scale, 7),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
      );
      trunk.position.y = 0.85 * scale;
      trunk.castShadow = true;
      g.add(trunk);
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.35 * scale, 1),
        matPlant
      );
      crown.position.y = 2.35 * scale;
      crown.castShadow = true;
      g.add(crown);
      envGroup.add(g);
    }
    const treeCoords = [
      [-19, 7.6, 1.05],
      [-12, 7.6, 0.9],
      [12, 7.6, 0.95],
      [19, 7.6, 1.0],
      [-24, 20, 1.15],
      [-10, 20, 1.0],
      [12, 20, 1.05],
      [24, 20, 1.15],
      [-22, -6, 1.1],
      [26, -10, 1.1],
    ];
    treeCoords.forEach(([x, z, s]) => addTree(x, z, s));

    // --- 9 Employee Residential Houses (Perumahan 9 Karyawan AI) ---
    // Mapping 9 employees to distinct houses
    const HOUSE_COORDS = [
      { empName: "Ibul", role: "Lead Marketing", x: -28, z: 32, wall: 0xfef3c7, roof: 0xb45309 },
      { empName: "Qowiy", role: "Performance Ads", x: -10, z: 32, wall: 0xe0f2fe, roof: 0x1e3a8a },
      { empName: "Angga", role: "Community Lead", x: 10, z: 32, wall: 0xdcfce7, roof: 0x14532d },
      { empName: "Bela", role: "Concept & Copywriter", x: 28, z: 32, wall: 0xfce7f3, roof: 0x9d174d },
      { empName: "Apta", role: "Video & 3D Artist", x: -36, z: 62, wall: 0xfef9c3, roof: 0x7c2d12 },
      { empName: "Bintang", role: "Tech Lead Workstation", x: -18, z: 62, wall: 0xf1f5f9, roof: 0x334155 },
      { empName: "Fikri", role: "Backend Pipeline", x: 0, z: 62, wall: 0xede9fe, roof: 0x4c1d95 },
      { empName: "Faiz", role: "Frontend UI Architect", x: 18, z: 62, wall: 0xffedd5, roof: 0x9a3412 },
      { empName: "Hana", role: "DevOps & Cloud Infra", x: 36, z: 62, wall: 0xfdf4ff, roof: 0x86198f },
    ];

    const clickableObjects: Array<{
      mesh: THREE.Object3D;
      onClick: () => void;
    }> = [];

    HOUSE_COORDS.forEach((h) => {
      const g = new THREE.Group();
      g.position.set(h.x, 0, h.z);

      // Yard Lot
      addBox(g, 12, 0.16, 12, 0, 0.06, 0, new THREE.MeshStandardMaterial({ color: 0x6ee7b7, roughness: 0.92 }), false, true);
      addBox(g, 3.5, 0.18, 5.5, 3.2, 0.08, 3.2, matSidewalk, false, true);

      // House Body
      const body = addBox(g, 7.2, 3.5, 6.2, -0.6, 1.85, -0.5, new THREE.MeshStandardMaterial({ color: h.wall, roughness: 0.78 }), true, true);

      // Pyramid Hip Roof
      const roofGeo = new THREE.ConeGeometry(5.6, 2.4, 4);
      roofGeo.rotateY(Math.PI / 4);
      const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: h.roof, roughness: 0.7 }));
      roof.position.set(-0.6, 4.8, -0.5);
      roof.castShadow = true;
      g.add(roof);

      // Door & Windows
      addBox(g, 1.2, 2.1, 0.16, -0.6, 1.15, 2.65, matDarkWood);
      addBox(g, 1.3, 1.1, 0.14, -2.6, 1.9, 2.65, new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.3 }), false, false);
      addBox(g, 1.3, 1.1, 0.14, 1.4, 1.9, 2.65, new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.3 }), false, false);

      // Clickable Hitbox
      const hitbox = new THREE.Mesh(new THREE.BoxGeometry(11, 6, 11), new THREE.MeshBasicMaterial({ visible: false }));
      hitbox.position.set(0, 3, 0);
      g.add(hitbox);

      envGroup.add(g);

      // Target employee
      const emp = employees.find((e) => e.nickname === h.empName);

      clickableObjects.push({
        mesh: hitbox,
        onClick: () => {
          setSelectedEntity({
            type: "house",
            name: `Rumah ${h.empName}`,
            role: h.role,
            desc: `Kediaman resmi staf AI ${h.empName}. Terletak di Magelang Selatan, berjarak nyaman dari Nexora Tower HQ.`,
            badge: "Residential",
          });
          camDesired.radius = 28;
          camTargetDesired.set(h.x, 2.5, h.z);
          if (emp) onSelectEmployee(emp);
        },
      });
    });

    // --- 4-Story Building Model (Nexora Tower - Magelang) ---
    const buildingGroup = new THREE.Group();
    buildingGroup.position.set(0, 0.15, -2.5);
    scene.add(buildingGroup);

    const BW = 24;
    const BD = 15;
    const FLOOR_BASE_Y = [0.0, 3.25, 6.5, 9.75];
    const FLOOR_EXPLODED_Y = [0.0, 6.2, 12.4, 18.6];
    const floorGroups: THREE.Group[] = [];

    function buildFloorShell(levelIdx: number) {
      const fg = new THREE.Group();
      fg.position.y = FLOOR_BASE_Y[levelIdx];
      buildingGroup.add(fg);
      floorGroups.push(fg);

      // Floor Slab
      addBox(fg, BW + 0.4, 0.28, BD + 0.4, 0, -0.14, 0, matSlab, true, true);

      // Exterior Transparent Smoked-Glass Walls
      const wallH = 2.95;
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x070c18,
        transparent: true,
        opacity: 0.35,
        roughness: 0.08,
        metalness: 0.3,
        depthWrite: false,
      });

      // Front, back, left, right perimeter glass
      addBox(fg, BW, wallH, 0.08, 0, wallH / 2, BD / 2, glassMat, false, false);
      addBox(fg, BW, wallH, 0.08, 0, wallH / 2, -BD / 2, glassMat, false, false);
      addBox(fg, 0.08, wallH, BD, -BW / 2, wallH / 2, 0, glassMat, false, false);
      addBox(fg, 0.08, wallH, BD, BW / 2, wallH / 2, 0, glassMat, false, false);

      // Corner Pillars
      [
        [-BW / 2, -BD / 2],
        [BW / 2, -BD / 2],
        [-BW / 2, BD / 2],
        [BW / 2, BD / 2],
      ].forEach(([px, pz]) => {
        addBox(fg, 0.3, wallH, 0.3, px, wallH / 2, pz, matFrame);
      });

      return fg;
    }

    // ================= FLOOR 1: MARKETING HUB =================
    const f1 = buildFloorShell(0);
    // Workstations for Ibul, Qowiy, Angga
    [-6, 0, 6].forEach((wx) => {
      addBox(f1, 2.8, 0.75, 1.4, wx, 0.38, 2.5, matDesk);
      addBox(f1, 0.8, 0.5, 0.06, wx, 0.95, 2.0, matScreen);
      addBox(f1, 0.6, 0.8, 0.6, wx, 0.4, 3.8, matChair);
    });

    // ================= FLOOR 2: CREATIVE PRODUCTION STUDIO =================
    const f2 = buildFloorShell(1);
    // Workstations for Bela, Apta
    [-4, 4].forEach((wx) => {
      addBox(f2, 3.2, 0.75, 1.5, wx, 0.38, 1.5, matDarkWood);
      addBox(f2, 1.2, 0.6, 0.06, wx, 1.05, 1.0, matScreen);
      addBox(f2, 0.6, 0.8, 0.6, wx, 0.4, 2.8, matChair);
    });
    // Softbox Studio Stage
    addBox(f2, 2.0, 0.1, 2.0, -8, 0.05, -3.5, matTile);
    addBox(f2, 0.8, 1.4, 0.5, -8, 1.4, -3.5, new THREE.MeshStandardMaterial({ color: 0xfce7f3, emissive: 0xf472b6, emissiveIntensity: 0.6 }));

    // ================= FLOOR 3: IT SERVER ROOM & CODE LAB =================
    const f3 = buildFloorShell(2);
    // 4 Server Blade Racks
    [-8, -5, 5, 8].forEach((rx) => {
      addBox(f3, 1.4, 2.4, 0.9, rx, 1.2, -4.5, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.8 }));
      // Blinking cyan indicator
      addBox(f3, 1.2, 0.1, 0.8, rx, 2.0, -4.4, new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x22d3ee, emissiveIntensity: 0.8 }));
    });
    // Workstations for Bintang, Fikri, Faiz, Hana
    [-6, -2, 2, 6].forEach((wx) => {
      addBox(f3, 2.2, 0.75, 1.2, wx, 0.38, 2.5, matDesk);
      addBox(f3, 0.9, 0.55, 0.05, wx, 1.0, 2.1, matScreen);
      addBox(f3, 0.55, 0.8, 0.55, wx, 0.4, 3.6, matChair);
    });

    // ================= FLOOR 4: ROOFTOP SKY OASIS, POOL & SKY CAFÉ =================
    const f4 = buildFloorShell(3);
    // Sky Café Counter
    addBox(f4, 5.5, 1.05, 1.2, -6.5, 0.55, -4.5, matDarkWood);
    addBox(f4, 0.8, 0.6, 0.6, -7.5, 1.35, -4.5, matFrame); // Espresso machine
    // Café Round Tables & Chairs
    [-8, -4].forEach((tx) => {
      addBox(f4, 1.4, 0.75, 1.4, tx, 0.38, 2.0, matWood);
      addBox(f4, 0.5, 0.8, 0.5, tx, 0.4, 3.2, matChair);
    });

    // Swimming Pool Basin & Aqua Water
    const poolX = 5.5;
    const poolZ = -0.5;
    const poolW = 9.0;
    const poolD = 12.0;
    addBox(f4, poolW + 0.6, 0.35, poolD + 0.6, poolX, 0.18, poolZ, matTile);
    const poolWater = new THREE.Mesh(
      new THREE.BoxGeometry(poolW, 0.15, poolD),
      new THREE.MeshPhysicalMaterial({
        color: 0x22d3ee,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.8,
        roughness: 0.06,
        metalness: 0.15,
      })
    );
    poolWater.position.set(poolX, 0.35, poolZ);
    f4.add(poolWater);

    // Sunbeds
    [1.5, 4.5].forEach((sz) => {
      addBox(f4, 1.0, 0.25, 2.2, 0.2, 0.25, sz, matWood);
    });

    // Tapered Glass Pyramid Roof & Lightning Rod (Anti-Petir)
    const roofH = 3.6;
    const roofApexY = 3.2 + 4.2;
    const rodGroup = new THREE.Group();
    rodGroup.position.set(0, 3.2 + roofH, 0);
    f4.add(rodGroup);

    // Spire
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.1, 3.5, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 })
    );
    spire.position.y = 1.75;
    rodGroup.add(spire);

    // Red Aviation Warning Beacon
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 })
    );
    beacon.position.y = 3.3;
    rodGroup.add(beacon);

    // 3D Rain Particle System
    const rainCount = 900;
    const rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 80;
      rainPositions[i * 3 + 1] = Math.random() * 35 + 2;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
    const rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        color: 0xbae6fd,
        size: 0.28,
        transparent: true,
        opacity: 0.75,
      })
    );
    rainPoints.visible = false;
    scene.add(rainPoints);

    // --- Animated Moving Cars along Highway ---
    function buildCar(bodyColor: number) {
      const car = new THREE.Group();
      addBox(car, 3.4, 0.65, 1.65, 0, 0.52, 0, new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.6 }));
      addBox(car, 1.85, 0.55, 1.4, -0.15, 1.08, 0, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15 }));
      return car;
    }

    const movingCars: Array<{ mesh: THREE.Group; dir: number; speed: number }> = [];
    const carColors = [0xef4444, 0x2563eb, 0xf8fafc, 0x334155, 0xf59e0b, 0x10b981];
    for (let i = 0; i < 8; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const c = buildCar(carColors[i % carColors.length]);
      const lz = dir === 1 ? roadZ - 2.1 : roadZ + 2.1;
      c.position.set(-140 + i * 40, 0.08, lz);
      if (dir === -1) c.rotation.y = Math.PI;
      envGroup.add(c);
      movingCars.push({ mesh: c, dir, speed: 10 + (i % 3) * 2.5 });
    }

    // --- 9 3D AI Employee Characters inside Building ---
    const employeeMeshes: Array<{
      emp: AiEmployee;
      mesh: THREE.Group;
      homeY: number;
      targetFloor: number;
    }> = [];

    // Assign employees to floors
    const EMP_FLOOR_MAP: Record<string, { floorIdx: number; x: number; z: number }> = {
      Ibul: { floorIdx: 0, x: -6, z: 3.5 },
      Qowiy: { floorIdx: 0, x: 0, z: 3.5 },
      Angga: { floorIdx: 0, x: 6, z: 3.5 },
      Bela: { floorIdx: 1, x: -4, z: 2.5 },
      Apta: { floorIdx: 1, x: 4, z: 2.5 },
      Bintang: { floorIdx: 2, x: -6, z: 3.2 },
      Fikri: { floorIdx: 2, x: -2, z: 3.2 },
      Faiz: { floorIdx: 2, x: 2, z: 3.2 },
      Hana: { floorIdx: 2, x: 6, z: 3.2 },
    };

    employees.forEach((emp) => {
      const spec = EMP_FLOOR_MAP[emp.nickname] || { floorIdx: 0, x: 0, z: 0 };
      const fg = floorGroups[spec.floorIdx];

      const g = new THREE.Group();
      g.position.set(spec.x, 0, spec.z);

      // Body Capsule
      const bodyMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.85, 10),
        new THREE.MeshStandardMaterial({
          color: emp.department === "MARKETING" ? 0x6366f1 : emp.department === "CONTENT" ? 0xec4899 : 0x06b6d4,
          roughness: 0.5,
        })
      );
      bodyMesh.position.y = 0.7;
      g.add(bodyMesh);

      // Head
      const headMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.6 })
      );
      headMesh.position.y = 1.3;
      g.add(headMesh);

      // Clickable Hitbox
      const hitbox = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 2.0, 1.2),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.y = 0.9;
      g.add(hitbox);

      fg.add(g);

      clickableObjects.push({
        mesh: hitbox,
        onClick: () => {
          setSelectedEntity({
            type: "employee",
            name: `${emp.name} (${emp.nickname})`,
            role: emp.role,
            desc: emp.shift.statusLabel,
            badge: emp.department,
          });
          onSelectEmployee(emp);
        },
      });

      employeeMeshes.push({
        emp,
        mesh: g,
        homeY: 0,
        targetFloor: spec.floorIdx + 1,
      });
    });

    // Trigger Break: Send an employee to Floor 4 Pool / Sky Café
    camActionsRef.current.triggerBreak = () => {
      const candidates = employeeMeshes.filter((e) => e.targetFloor < 4);
      if (candidates.length === 0) return;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      // Move to Floor 4
      f4.add(pick.mesh);
      pick.mesh.position.set(5.5 + (Math.random() - 0.5) * 4, 0.2, -0.5 + (Math.random() - 0.5) * 4);
      setSelectedEntity({
        type: "employee",
        name: `${pick.emp.name} (${pick.emp.nickname})`,
        role: pick.emp.role,
        desc: `${pick.emp.nickname} sedang istirahat berenang & ngopi di Lt. 4 Sky Café!`,
        badge: "Rooftop Break",
      });
      onSelectEmployee(pick.emp);
    };

    // --- Raycaster Mouse Interaction ---
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const onPointerDown = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / container.clientWidth) * 2 - 1;
      mouse.y = -(((e.clientY - rect.top) / container.clientHeight) * 2 - 1);

      raycaster.setFromCamera(mouse, camera);
      const targets = clickableObjects.map((c) => c.mesh);
      const intersects = raycaster.intersectObjects(targets, true);

      if (intersects.length > 0) {
        const found = clickableObjects.find((c) => c.mesh === intersects[0].object || c.mesh.children.includes(intersects[0].object));
        if (found) {
          found.onClick();
        }
      }
    };
    container.addEventListener("pointerdown", onPointerDown);

    // --- Mouse Drag to Rotate & Pan ---
    let isDragging = false;
    let prevMouseX = 0;
    let prevMouseY = 0;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        isDragging = true;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevMouseX;
      const dy = e.clientY - prevMouseY;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;

      camDesired.theta -= dx * 0.008;
      camDesired.phi = Math.max(0.08, Math.min(Math.PI * 0.48, camDesired.phi - dy * 0.008));
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camDesired.radius = Math.max(12, Math.min(160, camDesired.radius + e.deltaY * 0.05));
    };

    container.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    container.addEventListener("wheel", onWheel, { passive: false });

    // --- Resize Handler ---
    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", onResize);

    // --- Main Animation Render Loop ---
    let clock = new THREE.Clock();
    let animId: number;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const st = sceneStateRef.current;

      // Auto rotation
      if (st.autoRotate && !isDragging) {
        camDesired.theta += delta * 0.12;
      }

      // Smooth camera interpolation
      camCurrent.theta += (camDesired.theta - camCurrent.theta) * 0.08;
      camCurrent.phi += (camDesired.phi - camCurrent.phi) * 0.08;
      camCurrent.radius += (camDesired.radius - camCurrent.radius) * 0.08;
      camTarget.lerp(camTargetDesired, 0.08);
      updateCameraSpherical();

      // Floor Visibility & Exploded View animation
      floorGroups.forEach((fg, idx) => {
        const floorNumStr = String(idx + 1);
        const isVisible = st.selectedFloor === "all" || st.selectedFloor === floorNumStr;
        fg.visible = isVisible;

        const targetY = st.exploded ? FLOOR_EXPLODED_Y[idx] : FLOOR_BASE_Y[idx];
        fg.position.y += (targetY - fg.position.y) * 0.1;
      });

      // Moving cars animation
      if (st.isPlaying) {
        movingCars.forEach((c) => {
          c.mesh.position.x += c.dir * c.speed * delta;
          if (c.dir === 1 && c.mesh.position.x > 180) c.mesh.position.x = -180;
          if (c.dir === -1 && c.mesh.position.x < -180) c.mesh.position.x = 180;
        });
      }

      // Rain animation
      if (st.isRaining) {
        rainPoints.visible = true;
        const pos = rainGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < rainCount; i++) {
          pos[i * 3 + 1] -= delta * 32;
          if (pos[i * 3 + 1] < 0) {
            pos[i * 3 + 1] = 35;
          }
        }
        rainGeo.attributes.position.needsUpdate = true;
      } else {
        rainPoints.visible = false;
      }

      // Sky and time mode adjustments
      if (st.timeMode === "night") {
        scene.background = new THREE.Color(0x0a0f1d);
        scene.fog!.color.set(0x0a0f1d);
        hemiLight.intensity = 0.2;
        sunLight.intensity = 0.15;
      } else if (st.timeMode === "sunset") {
        scene.background = new THREE.Color(0xfdba74);
        scene.fog!.color.set(0xfdba74);
        hemiLight.intensity = 0.6;
        sunLight.intensity = 0.8;
      } else {
        scene.background = new THREE.Color(0xdbeafe);
        scene.fog!.color.set(0xdbeafe);
        hemiLight.intensity = 0.85;
        sunLight.intensity = 1.15;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      container.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [employees, onSelectEmployee]);

  return (
    <div className="relative flex flex-col rounded-2xl border border-white/10 bg-[#070913] overflow-hidden shadow-2xl">
      {/* Top 3D Control Bar */}
      <div className="relative z-30 flex flex-wrap items-center justify-between border-b border-white/[0.08] bg-[#0c0e18]/85 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-sky-500/20 text-indigo-300 ring-1 ring-indigo-500/40 shadow-inner">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white tracking-wide">
                NEXORA SKYSCRAPER & LIVE CITY 3D
              </span>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
                Gedung 4 Lantai + Kolam Renang + Perumahan 9 Karyawan
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Gedung 4L modern dengan Kolam Renang Rooftop, Sky Café, lalu lintas kota & 9 rumah staf AI Magelang.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Camera Presets */}
          <div className="flex items-center rounded-lg border border-white/10 bg-black/40 p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveCamView("iso");
                camActionsRef.current.setCamera("iso");
              }}
              className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                activeCamView === "iso" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              Isometrik
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveCamView("top");
                camActionsRef.current.setCamera("top");
              }}
              className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                activeCamView === "top" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              Tegak Atas
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveCamView("street");
                camActionsRef.current.setCamera("street");
              }}
              className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                activeCamView === "street" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              Sisi Jalan
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveCamView("city");
                camActionsRef.current.setCamera("city");
              }}
              className={`rounded px-2 py-1 text-[11px] font-bold transition ${
                activeCamView === "city" ? "bg-indigo-600 text-white" : "text-indigo-300 hover:text-white"
              }`}
            >
              🏙️ 1 Kota
            </button>
          </div>

          {/* Time & Weather */}
          <div className="flex items-center rounded-lg border border-white/10 bg-black/40 p-1 gap-1">
            <button
              type="button"
              onClick={() => setTimeMode("day")}
              className={`rounded p-1 text-xs transition ${timeMode === "day" ? "bg-amber-500/30 text-amber-300" : "text-zinc-400"}`}
              title="Siang"
            >
              <Sun className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setTimeMode("sunset")}
              className={`rounded p-1 text-xs transition ${timeMode === "sunset" ? "bg-orange-500/30 text-orange-300" : "text-zinc-400"}`}
              title="Sore"
            >
              <Sunset className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setTimeMode("night")}
              className={`rounded p-1 text-xs transition ${timeMode === "night" ? "bg-indigo-500/30 text-indigo-300" : "text-zinc-400"}`}
              title="Malam"
            >
              <Moon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsRaining((r) => !r)}
              className={`rounded p-1 text-xs transition ${isRaining ? "bg-sky-500/40 text-sky-200" : "text-zinc-400"}`}
              title="Hujan"
            >
              <CloudRain className="h-4 w-4" />
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center rounded-lg border border-white/10 bg-black/40 p-1 gap-1">
            <button
              type="button"
              onClick={() => camActionsRef.current.zoom(-10)}
              className="rounded p-1 text-zinc-300 hover:bg-white/10"
              title="Zoom In"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => camActionsRef.current.zoom(10)}
              className="rounded p-1 text-zinc-300 hover:bg-white/10"
              title="Zoom Out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => camActionsRef.current.reset()}
              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              title="Reset"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main 3D WebGL Canvas */}
      <div
        ref={containerRef}
        className="relative h-[720px] w-full cursor-grab active:cursor-grabbing overflow-hidden bg-[#0a0f1d] select-none"
      >
        <div ref={overlayRef} className="absolute inset-0 pointer-events-none z-10" />

        {/* Selected Entity Inspector Panel (Floating Top Right) */}
        {selectedEntity && (
          <div className="absolute top-4 right-4 z-20 w-72 rounded-2xl border border-white/15 bg-black/80 p-4 shadow-2xl backdrop-blur-md">
            <div className="flex items-start justify-between">
              <div>
                <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300 border border-indigo-400/30">
                  {selectedEntity.badge || "Detail 3D"}
                </span>
                <h4 className="mt-1 text-sm font-bold text-white">{selectedEntity.name}</h4>
                {selectedEntity.role && (
                  <p className="text-xs text-indigo-300">{selectedEntity.role}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntity(null)}
                className="text-xs text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <p className="mt-2 text-xs text-zinc-300 leading-relaxed">{selectedEntity.desc}</p>
          </div>
        )}

        {/* Bottom Interactive Dock */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-between gap-3 w-[calc(100%-32px)] max-w-4xl rounded-2xl border border-white/10 bg-black/80 px-4 py-3 backdrop-blur-md">
          {/* Floor Filters */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold text-zinc-400">Lantai:</span>
            {(["all", "1", "2", "3", "4"] as const).map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => setSelectedFloor(fl)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  selectedFloor === fl
                    ? fl === "4"
                      ? "bg-sky-500 text-black shadow"
                      : "bg-indigo-600 text-white shadow"
                    : "bg-white/5 text-zinc-300 hover:bg-white/10"
                }`}
              >
                {fl === "all" ? "Semua" : fl === "4" ? "Lt. 4 🏊" : `Lt. ${fl}`}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setExploded((x) => !x)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                exploded
                  ? "bg-amber-500 text-black"
                  : "bg-white/5 text-amber-300 border border-amber-500/30 hover:bg-amber-500/10"
              }`}
            >
              ↕ Pisah Lantai
            </button>
          </div>

          {/* Special Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => camActionsRef.current.triggerBreak()}
              className="flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/30 transition shadow-lg"
            >
              <Coffee className="h-3.5 w-3.5 text-sky-300" />
              <span>Istirahat Lt. 4 🏊</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoRotate((r) => !r)}
              className={`rounded-xl px-2.5 py-1.5 text-xs font-medium border transition ${
                autoRotate
                  ? "border-indigo-400/50 bg-indigo-600/30 text-indigo-200"
                  : "border-white/10 bg-white/5 text-zinc-400"
              }`}
            >
              ⟳ Putar
            </button>

            {onEnterFloorPlan && (
              <button
                type="button"
                onClick={onEnterFloorPlan}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow hover:from-indigo-500 hover:to-violet-500 transition"
              >
                <span>Denah Detail</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
