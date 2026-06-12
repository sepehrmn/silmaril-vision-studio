import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { FontLoader, type Font, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import helvetikerRegular from "three/examples/fonts/helvetiker_regular.typeface.json";
import helvetikerBold from "three/examples/fonts/helvetiker_bold.typeface.json";
import { SplatMesh, SplatFileType } from "@sparkjsdev/spark";
import { readFile } from "@tauri-apps/plugin-fs";
import type { TextPlacement } from "../../store";

export type SplatViewportMode = "select" | "place";

export interface SplatViewportSceneStats {
  center: { x: number; y: number; z: number };
  radius: number;
  points: number;
}

export interface SplatViewportHandle {
  resetView: () => void;
  focusSelected: () => void;
  takeSnapshotPngDataUrl: () => string | null;
}

export interface SplatViewportProps {
  active: boolean;
  plyBase64: string | null;
  plyUrl: string | null;
  textPlacements: TextPlacement[];
  selectedTextId: string | null;
  mode: SplatViewportMode;

  pointSize: number;
  showGrid: boolean;
  showAxes: boolean;

  onSelectTextId: (id: string | null) => void;
  onMoveText: (id: string, position: { x: number; y: number; z: number }) => void;
  onPlace: (position: { x: number; y: number; z: number }) => void;
  onSceneStats?: (stats: SplatViewportSceneStats) => void;
}

function clamp01(value: number) {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function safeNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function computeFraming(camera: THREE.PerspectiveCamera, center: THREE.Vector3, radius: number) {
  const clampedRadius = Math.max(0.001, radius);
  const fov = (camera.fov * Math.PI) / 180;
  const distance = clampedRadius / Math.tan(fov / 2);
  const offset = new THREE.Vector3(clampedRadius * 0.65, clampedRadius * 0.35, distance * 1.15);
  const position = center.clone().add(offset);
  return { position, near: clampedRadius / 500, far: clampedRadius * 500 };
}

function createTextGeometry(text: string, font: Font, size: number) {
  const clampedSize = Math.max(0.001, size);
  const depth = Math.max(0.0005, clampedSize * 0.18);
  const bevelThickness = Math.max(0.0005, clampedSize * 0.03);
  const bevelSize = Math.max(0.0005, clampedSize * 0.015);

  const geometry = new TextGeometry(text, {
    font,
    size: clampedSize,
    depth,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 4,
  });

  geometry.computeBoundingBox();
  if (geometry.boundingBox) {
    const center = new THREE.Vector3();
    geometry.boundingBox.getCenter(center);
    geometry.translate(-center.x, -center.y, -center.z);
  }

  geometry.computeBoundingSphere();
  return geometry;
}

function createTextMaterial(placement: TextPlacement, selected: boolean) {
  const opacity = clamp01(safeNumber(placement.style.opacity, 1));
  const alwaysOnTop = placement.alwaysOnTop === true;
  const transparent = opacity < 0.999 || alwaysOnTop;

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(placement.style.color || "#ffffff"),
    transparent,
    opacity,
    roughness: 0.35,
    metalness: 0.15,
    depthTest: !alwaysOnTop,
    depthWrite: !alwaysOnTop,
    emissive: new THREE.Color(selected ? "#c9a227" : "#000000"),
    emissiveIntensity: selected ? 0.55 : 0.0,
  });

  return material;
}

export const SplatViewport = forwardRef<SplatViewportHandle, SplatViewportProps>(function SplatViewport(
  {
    active,
    plyBase64,
    plyUrl,
    textPlacements,
    selectedTextId,
    mode,
    pointSize: _pointSize,
    showGrid,
    showAxes,
    onSelectTextId,
    onMoveText,
    onPlace,
    onSceneStats,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textPlacementsRef = useRef<TextPlacement[]>([]);
  const activeRef = useRef(active);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const transformHelperRef = useRef<THREE.Object3D | null>(null);

  const gridRef = useRef<THREE.GridHelper | null>(null);
  const axesRef = useRef<THREE.AxesHelper | null>(null);

  // SparkJS SplatMesh instead of THREE.Points
  const splatMeshRef = useRef<SplatMesh | null>(null);
  const splatBoundsRef = useRef<{ center: THREE.Vector3; radius: number; points: number } | null>(null);

  const textGroupRef = useRef<THREE.Group | null>(null);
  const textMeshByIdRef = useRef<Map<string, THREE.Mesh>>(new Map());

  const [isReady, setIsReady] = useState(false);
  const [isLoadingPly, setIsLoadingPly] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fonts = useMemo(() => {
    const loader = new FontLoader();
    const regular = loader.parse(helvetikerRegular as unknown as FontData);
    const bold = loader.parse(helvetikerBold as unknown as FontData);
    return { regular, bold };
  }, []);

  useEffect(() => {
    textPlacementsRef.current = textPlacements;
  }, [textPlacements]);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useImperativeHandle(
    ref,
    () => ({
      resetView: () => {
        const camera = cameraRef.current;
        const orbit = orbitRef.current;
        const bounds = splatBoundsRef.current;
        if (!camera || !orbit || !bounds) return;
        const { position, near, far } = computeFraming(camera, bounds.center, bounds.radius);
        camera.position.copy(position);
        camera.near = Math.max(near, 0.001);
        camera.far = Math.max(far, 10);
        camera.updateProjectionMatrix();
        orbit.target.copy(bounds.center);
        orbit.update();
      },
      focusSelected: () => {
        const camera = cameraRef.current;
        const orbit = orbitRef.current;
        const bounds = splatBoundsRef.current;
        if (!camera || !orbit || !bounds) return;
        if (!selectedTextId) return;
        const mesh = textMeshByIdRef.current.get(selectedTextId);
        if (!mesh) return;
        orbit.target.copy(mesh.position);
        orbit.update();
      },
      takeSnapshotPngDataUrl: () => {
        const renderer = rendererRef.current;
        if (!renderer) return null;
        try {
          return renderer.domElement.toDataURL("image/png");
        } catch {
          return null;
        }
      },
    }),
    [selectedTextId]
  );

  // One-time Three.js setup.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#08080a");

    const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 5000);
    camera.position.set(0.9, 0.55, 2.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.07;
    orbit.rotateSpeed = 0.45;
    orbit.zoomSpeed = 0.85;
    orbit.panSpeed = 0.65;

    const transform = new TransformControls(camera, renderer.domElement);
    transform.setMode("translate");
    transform.setSpace("world");
    transform.size = 0.75;

    transform.addEventListener("dragging-changed", (event) => {
      orbit.enabled = !Boolean(event.value);
    });

    // Lights tuned for high-contrast dark UI.
    const ambient = new THREE.AmbientLight("#ffffff", 0.55);
    const key = new THREE.DirectionalLight("#ffffff", 1.15);
    key.position.set(2.8, 4.0, 3.2);
    const fill = new THREE.DirectionalLight("#c9a227", 0.35);
    fill.position.set(-2.4, 1.4, 2.6);

    scene.add(ambient, key, fill);

    const textGroup = new THREE.Group();
    scene.add(textGroup);

    const transformHelper = transform.getHelper();
    scene.add(transformHelper);

    const grid = new THREE.GridHelper(2, 20, 0x2a2825, 0x18171a);
    grid.visible = false;
    scene.add(grid);

    const axes = new THREE.AxesHelper(1.2);
    axes.visible = false;
    scene.add(axes);

    container.appendChild(renderer.domElement);

    const resize = () => {
      const { clientWidth, clientHeight } = container;
      const width = Math.max(1, clientWidth);
      const height = Math.max(1, clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let raf = 0;
    const animate = () => {
      raf = window.requestAnimationFrame(animate);
      if (!activeRef.current) return;
      orbit.update();

      // Billboard text for readability.
      const cam = cameraRef.current;
      if (cam) {
        for (const placement of textPlacementsRef.current) {
          if (!placement.billboard) continue;
          const mesh = textMeshByIdRef.current.get(placement.id);
          if (mesh) mesh.quaternion.copy(cam.quaternion);
        }
      }

      renderer.render(scene, camera);
    };

    raf = window.requestAnimationFrame(animate);

    // Store refs.
    rendererRef.current = renderer;
    sceneRef.current = scene;
    cameraRef.current = camera;
    orbitRef.current = orbit;
    transformRef.current = transform;
    transformHelperRef.current = transformHelper;
    gridRef.current = grid;
    axesRef.current = axes;
    textGroupRef.current = textGroup;

    setIsReady(true);

    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();

      transform.detach();
      orbit.dispose();
      if (transformHelperRef.current) scene.remove(transformHelperRef.current);
      transform.dispose();

      for (const mesh of textMeshByIdRef.current.values()) {
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material.dispose();
      }
      textMeshByIdRef.current.clear();

      // Cleanup SparkJS SplatMesh
      if (splatMeshRef.current) {
        splatMeshRef.current.dispose();
        splatMeshRef.current = null;
      }

      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);

      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      orbitRef.current = null;
      transformRef.current = null;
      transformHelperRef.current = null;
      gridRef.current = null;
      axesRef.current = null;
      textGroupRef.current = null;
      splatMeshRef.current = null;
      splatBoundsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // PLY load/update using SparkJS SplatMesh.
  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const orbit = orbitRef.current;
    if (!scene || !camera || !orbit) return;

    let canceled = false;

    const cleanupPrevious = () => {
      if (splatMeshRef.current) {
        scene.remove(splatMeshRef.current);
        splatMeshRef.current.dispose();
        splatMeshRef.current = null;
        splatBoundsRef.current = null;
      }
    };

    const load = async () => {
      cleanupPrevious();
      setLoadError(null);

      if (!plyUrl && !plyBase64) return;
      setIsLoadingPly(true);

      let fileBytes: Uint8Array;

      try {
        if (plyUrl) {
          // Read directly from filesystem - handles large files (60MB+)
          fileBytes = await readFile(plyUrl);
        } else if (plyBase64) {
          // Decode base64 efficiently using fetch + blob
          const base64Match = plyBase64.match(/^data:[^;]+;base64,(.+)$/);
          if (base64Match) {
            // Use fetch to decode base64 efficiently (avoids byte-by-byte loop)
            const response = await fetch(plyBase64);
            const buffer = await response.arrayBuffer();
            fileBytes = new Uint8Array(buffer);
          } else {
            // Direct URL fetch
            const buffer = await (await fetch(plyBase64)).arrayBuffer();
            fileBytes = new Uint8Array(buffer);
          }
        } else {
          return;
        }

        if (canceled) return;

        // Create SparkJS SplatMesh with PLY data
        const splatMesh = new SplatMesh({
          fileBytes,
          fileType: SplatFileType.PLY,
          onLoad: (mesh) => {
            if (canceled) return;

            // Get bounding box for camera framing
            const bbox = mesh.getBoundingBox();
            const center = new THREE.Vector3();
            bbox.getCenter(center);
            const size = new THREE.Vector3();
            bbox.getSize(size);
            const radius = Math.max(size.x, size.y, size.z) / 2;

            // Count splats (approximate from packed data)
            const points = mesh.packedSplats?.numSplats ?? 0;

            splatBoundsRef.current = { center, radius, points };

            // Frame camera
            const { position, near, far } = computeFraming(camera, center, radius);
            camera.position.copy(position);
            camera.near = Math.max(near, 0.001);
            camera.far = Math.max(far, 10);
            camera.updateProjectionMatrix();
            orbit.target.copy(center);
            orbit.update();

            onSceneStats?.({
              center: { x: center.x, y: center.y, z: center.z },
              radius,
              points,
            });

            // Size helpers to scene
            if (gridRef.current) {
              const major = Math.max(size.x, size.y, size.z);
              const safeMajor = Math.max(0.1, major);
              gridRef.current.scale.setScalar(safeMajor);
            }

            setIsLoadingPly(false);
          },
        });

        // ML-SHARP outputs Y-up PLY files, rotate to match Three.js convention
        splatMesh.quaternion.set(1, 0, 0, 0);
        
        scene.add(splatMesh);
        splatMeshRef.current = splatMesh;

      } catch (err) {
        if (!canceled) {
          const message = err instanceof Error ? err.message : String(err);
          setLoadError(message);
        }
        setIsLoadingPly(false);
      }
    };

    load();

    return () => {
      canceled = true;
    };
  }, [plyUrl, plyBase64, onSceneStats]);

  // Helper visibility/settings.
  useEffect(() => {
    if (gridRef.current) gridRef.current.visible = showGrid;
    if (axesRef.current) axesRef.current.visible = showAxes;
  }, [showGrid, showAxes]);

  // Text meshes sync.
  useEffect(() => {
    const group = textGroupRef.current;
    if (!group) return;

    const aliveIds = new Set(textPlacements.map((p) => p.id));

    for (const [id, mesh] of textMeshByIdRef.current.entries()) {
      if (aliveIds.has(id)) continue;
      group.remove(mesh);
      if (mesh.geometry) mesh.geometry.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material.dispose();
      textMeshByIdRef.current.delete(id);
    }

    for (const placement of textPlacements) {
      const selected = placement.id === selectedTextId;
      const desiredText = placement.text ?? "";
      const desiredSize = safeNumber(placement.style.fontSize, 0.12);
      const desiredWeight = safeNumber(placement.style.fontWeight, 400);
      const font = desiredWeight >= 600 ? fonts.bold : fonts.regular;

      const existing = textMeshByIdRef.current.get(placement.id);
      const needsRebuild =
        !existing ||
        existing.userData.__text !== desiredText ||
        existing.userData.__size !== desiredSize ||
        existing.userData.__weight !== desiredWeight;

      if (needsRebuild) {
        if (existing) {
          group.remove(existing);
          if (existing.geometry) existing.geometry.dispose();
          const oldMat = existing.material;
          if (Array.isArray(oldMat)) oldMat.forEach((m) => m.dispose());
          else oldMat.dispose();
          textMeshByIdRef.current.delete(placement.id);
        }

        const geometry = createTextGeometry(desiredText || " ", font, desiredSize);
        const material = createTextMaterial(placement, selected);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(placement.position.x, placement.position.y, placement.position.z);
        mesh.userData.__textId = placement.id;
        mesh.userData.__text = desiredText;
        mesh.userData.__size = desiredSize;
        mesh.userData.__weight = desiredWeight;
        mesh.visible = placement.visible !== false;
        if (placement.alwaysOnTop) mesh.renderOrder = 10;
        group.add(mesh);
        textMeshByIdRef.current.set(placement.id, mesh);
      } else {
        // Update transform + styling (only recreate material if style changed)
        existing.position.set(placement.position.x, placement.position.y, placement.position.z);
        existing.visible = placement.visible !== false;
        existing.renderOrder = placement.alwaysOnTop ? 10 : 0;

        // Check if material needs update (color, opacity, selection changed)
        const mat = existing.material as THREE.MeshStandardMaterial;
        const needsMaterialUpdate =
          existing.userData.__selected !== selected ||
          existing.userData.__color !== placement.style.color ||
          existing.userData.__opacity !== placement.style.opacity ||
          existing.userData.__alwaysOnTop !== placement.alwaysOnTop;

        if (needsMaterialUpdate) {
          mat.dispose();
          existing.material = createTextMaterial(placement, selected);
          existing.userData.__selected = selected;
          existing.userData.__color = placement.style.color;
          existing.userData.__opacity = placement.style.opacity;
          existing.userData.__alwaysOnTop = placement.alwaysOnTop;
        }
      }
    }
  }, [fonts, textPlacements, selectedTextId]);

  // Selection / transform binding.
  useEffect(() => {
    const transform = transformRef.current;
    if (!transform) return;

    if (!selectedTextId) {
      transform.detach();
      return;
    }

    const mesh = textMeshByIdRef.current.get(selectedTextId);
    if (!mesh) {
      transform.detach();
      return;
    }

    transform.attach(mesh);
  }, [selectedTextId]);

  // Pointer interactions (selection + placement).
  useEffect(() => {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    const orbit = orbitRef.current;
    if (!renderer || !camera || !orbit) return;

    const dom = renderer.domElement;
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const getMouse = (event: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickText = (event: PointerEvent) => {
      getMouse(event);
      raycaster.setFromCamera(mouse, camera);
      const meshes = Array.from(textMeshByIdRef.current.values());
      const hits = raycaster.intersectObjects(meshes, true);
      if (!hits.length) return null;
      const hit = hits[0].object as THREE.Object3D;
      const id = hit.userData.__textId as string | undefined;
      return id ?? null;
    };

    const intersectPlaneAtTarget = (event: PointerEvent) => {
      getMouse(event);
      raycaster.setFromCamera(mouse, camera);

      const target = orbit.target.clone();
      const planeNormal = new THREE.Vector3().subVectors(camera.position, target).normalize();
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(planeNormal, target);
      const hitPoint = new THREE.Vector3();
      const ok = raycaster.ray.intersectPlane(plane, hitPoint);
      if (!ok) return null;
      return hitPoint;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const id = pickText(event);
      if (id) {
        onSelectTextId(id);
        return;
      }
      onSelectTextId(null);
    };

    const onDoubleClick = (event: MouseEvent) => {
      if (mode !== "place") return;

      // Use plane intersection for placement (SparkJS doesn't support raycasting splats directly)
      const point = intersectPlaneAtTarget(event as unknown as PointerEvent);

      if (!point) return;
      onPlace({ x: point.x, y: point.y, z: point.z });
    };

    const onPointerMove = (event: PointerEvent) => {
      if (mode !== "place") {
        const id = pickText(event);
        dom.style.cursor = id ? "pointer" : "grab";
        return;
      }
      dom.style.cursor = "crosshair";
    };

    dom.addEventListener("pointerdown", onPointerDown);
    dom.addEventListener("pointermove", onPointerMove);
    dom.addEventListener("dblclick", onDoubleClick);

    return () => {
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointermove", onPointerMove);
      dom.removeEventListener("dblclick", onDoubleClick);
      dom.style.cursor = "default";
    };
  }, [mode, onPlace, onSelectTextId]);

  // Commit transform moves.
  useEffect(() => {
    const transform = transformRef.current;
    if (!transform) return;

    let raf = 0;

    const onObjectChange = () => {
      if (!selectedTextId) return;
      const mesh = textMeshByIdRef.current.get(selectedTextId);
      if (!mesh) return;

      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        onMoveText(selectedTextId, { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z });
      });
    };

    transform.addEventListener("objectChange", onObjectChange);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      transform.removeEventListener("objectChange", onObjectChange);
    };
  }, [onMoveText, selectedTextId]);

  const bounds = splatBoundsRef.current;
  const points = bounds?.points ?? 0;
  const radius = bounds?.radius ?? 0;
  const hasSplat = plyUrl || plyBase64;
  const hint =
    mode === "place"
      ? "Double‑click in the viewport to place your text."
      : "Click a label to select. Drag the gizmo to move.";

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="absolute inset-0" />

      {/* Overlay chrome */}
      <div className="absolute left-4 top-4 right-4 flex items-start justify-between pointer-events-none">
        <div className="pointer-events-none">
          <div className="text-[10px] tracking-[0.28em] uppercase text-[#6a6560]">
            Viewport
            {isReady && hasSplat ? (
              <span className="ml-3 text-[#3d3a38] tracking-[0.2em]">
                {points ? `${points.toLocaleString()} splats` : ""}
                {radius ? ` · r=${radius.toFixed(2)}` : ""}
              </span>
            ) : null}
          </div>
          <div className="mt-2 text-[11px] text-[#807a70]">{hint}</div>
        </div>

        {(isLoadingPly || loadError) && (
          <div className="pointer-events-none bg-[#0a0a0c]/80 border border-[#18171a] px-3 py-2">
            {isLoadingPly ? (
              <div className="flex items-center gap-2 text-[10px] tracking-[0.2em] uppercase text-[#807a70]">
                <span className="inline-block w-3 h-3 rounded-full border border border-[#c9a227]/50 border-t-transparent animate-spin" />
                Loading Splat…
              </div>
            ) : (
              <div className="text-[11px] text-red-400 max-w-[360px] whitespace-pre-wrap break-words">
                {loadError}
              </div>
            )}
          </div>
        )}
      </div>

      {!hasSplat && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="border border-dashed border-[#18171a] bg-[#08080a] px-10 py-10 text-center max-w-[520px]">
            <p className="text-[10px] tracking-[0.3em] uppercase text-[#3d3a38] mb-3">
              No Splat Loaded
            </p>
            <p className="text-[12px] text-[#7a7570] leading-relaxed">
              Generate a splat from an image, then place 3D text labels directly in the scene.
            </p>
          </div>
        </div>
      )}
    </div>
  );
});
