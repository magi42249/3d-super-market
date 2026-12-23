import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Compass,
  Footprints,
  MapPin,
  Moon,
  Plus,
  Search,
  Sun,
  Sunset,
  Tag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  formatPrice,
  getProductById,
  PRODUCTS,
  STORE_HERO_IMAGE,
} from '../data/catalog';
import {
  formatCountdown,
  getDiscountedPriceINR,
  getOfferClosingLabel,
  getOfferProducts,
  getSoonestClosingOffer,
  getTodayOffers,
  getTomorrowOffers,
  formatTimeShort,
} from '../data/offers';
import {
  CameraPresetId,
  Currency,
  LightingPreset,
  NavMode,
  Product,
  StoreOffer,
} from '../types/store';
import { buildSupermarket, SupermarketBuildResult } from '../three/buildSupermarket';
import { playSoftClick } from '../utils/sound';

interface SupermarketCanvasProps {
  offers: StoreOffer[];
  currency: Currency;
  soundEnabled: boolean;
  onToggleSound: () => void;
  focusRequest: { productId?: string; preset?: CameraPresetId; token: number } | null;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (productId: string, variantId: string) => void;
}

const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

const PRESET_ORDER: CameraPresetId[] = [
  'overview',
  'produce',
  'bakery',
  'dairy',
  'pantry',
  'beverages',
  'checkout',
  'parking',
];

export const SupermarketCanvas: React.FC<SupermarketCanvasProps> = ({
  offers,
  currency,
  soundEnabled,
  onToggleSound,
  focusRequest,
  onSelectProduct,
  onQuickAdd,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [navMode, setNavMode] = useState<NavMode>('orbit');
  const [lighting, setLighting] = useState<LightingPreset>('daylight');
  const [dockOpen, setDockOpen] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelTab, setPanelTab] = useState<'offers' | 'items'>('offers');
  const [itemSearch, setItemSearch] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [contextLost, setContextLost] = useState(false);
  const [hoveredProduct, setHoveredProduct] = useState<{
    product: Product;
    x: number;
    y: number;
  } | null>(null);
  const [locatedBanner, setLocatedBanner] = useState<string | null>(null);

  // Live 1-second clock for offer countdown timers in both DOM HUD & 3D scene
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayOffers = useMemo(() => getTodayOffers(offers, nowMs), [offers, nowMs]);
  const tomorrowOffers = useMemo(() => getTomorrowOffers(offers), [offers]);
  const soonestOffer = useMemo(() => getSoonestClosingOffer(nowMs, offers), [nowMs, offers]);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return PRODUCTS;
    return PRODUCTS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q),
    );
  }, [itemSearch]);

  // Refs shared safely with the isolated WebGL loop (no teardown on state change)
  const navModeRef = useRef<NavMode>(navMode);
  const onSelectRef = useRef(onSelectProduct);
  const sceneBuildRef = useRef<SupermarketBuildResult | null>(null);
  const transitionRef = useRef<{
    active: boolean;
    camPos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    camPos: new THREE.Vector3(...CAMERA_PRESETS.overview.position),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
  });
  const requestRenderRef = useRef<() => void>(() => {});
  const walkEulerRef = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  useEffect(() => {
    navModeRef.current = navMode;
    if (navMode === 'walk') {
      setHoveredProduct(null);
    }
  }, [navMode]);

  useEffect(() => {
    onSelectRef.current = onSelectProduct;
  }, [onSelectProduct]);

  // Apply lighting presets live without recreating WebGL context
  useEffect(() => {
    sceneBuildRef.current?.lightingRig.applyPreset(lighting);
    requestRenderRef.current();
  }, [lighting]);

  // Handle H hotkey to hide/show bottom control dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key.toLowerCase() === 'h') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const focusProductInternal = (productId: string) => {
    const anchor = sceneBuildRef.current?.productAnchors.get(productId);
    const product = getProductById(productId);
    if (!product) return;

    if (anchor) {
      setNavMode('orbit');
      transitionRef.current = {
        active: true,
        camPos: anchor.cameraPos.clone(),
        target: anchor.worldPos.clone(),
      };
      const ring = sceneBuildRef.current!.focusRing;
      ring.visible = true;
      ring.position.set(anchor.worldPos.x, anchor.worldPos.y, anchor.worldPos.z);
    } else {
      const p = CAMERA_PRESETS[product.department];
      setActivePreset(product.department);
      setNavMode('orbit');
      transitionRef.current = {
        active: true,
        camPos: new THREE.Vector3(...p.position),
        target: new THREE.Vector3(...p.target),
      };
    }

    setLocatedBanner(`${product.name} · Aisle ${product.aisleNumber} (${product.shelfLabel})`);
    requestRenderRef.current();
    window.setTimeout(() => {
      setLocatedBanner((prev) => (prev?.startsWith(product.name) ? null : prev));
    }, 5500);
  };

  // Trigger camera transition when Catalog / Guide requests jumping to a preset or product
  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest.productId) {
      focusProductInternal(focusRequest.productId);
      return;
    }
    if (focusRequest.preset) {
      const p = CAMERA_PRESETS[focusRequest.preset];
      setActivePreset(focusRequest.preset);
      setNavMode('orbit');
      if (sceneBuildRef.current) {
        sceneBuildRef.current.focusRing.visible = false;
      }
      transitionRef.current = {
        active: true,
        camPos: new THREE.Vector3(...p.position),
        target: new THREE.Vector3(...p.target),
      };
      requestRenderRef.current();
    }
  }, [focusRequest]);

  // Mount Three.js scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight - 64;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 120);
    camera.position.set(...CAMERA_PRESETS.overview.position);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Procedural RoomEnvironment reflections for steel/glass/terrazzo realism
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const built = buildSupermarket(scene, maxAniso, isSoftwareGl);
    sceneBuildRef.current = built;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.minDistance = 2.0;
    controls.maxDistance = 38;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.18;
    controls.update();

    controls.addEventListener('start', () => {
      transitionRef.current.active = false;
    });

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    const bootTime = performance.now();
    let lastTime = bootTime;

    const keys: Record<string, boolean> = {};
    let isDraggingLook = false;
    let pointerDownPos = { x: 0, y: 0 };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const canWalkTo = (nx: number, nz: number): boolean => {
      if (nx < -13.0 || nx > 13.0 || nz < -10.8 || nz > 12.8) return false;
      for (const box of built.colliders) {
        if (nx > box.minX && nx < box.maxX && nz > box.minZ && nz < box.maxZ) {
          return false;
        }
      }
      return true;
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.1);
        const elapsedSec = prefersReducedMotion ? 0 : (now - bootTime) / 1000;
        lastTime = now;

        let needsMore = false;

        // Animate 3D offer totems, overhead countdown banner, rotating pedestal, and bobbing deal badges
        built.updateOffersAnimation(elapsedSec, Date.now());
        if (!isSoftwareGl && !prefersReducedMotion) {
          needsMore = true;
        }

        // 1. Handle Walk Mode keyboard movement
        if (navModeRef.current === 'walk') {
          controls.enabled = false;
          const speed = keys['ShiftLeft'] || keys['ShiftRight'] ? 6.2 : 3.8;
          let moveZ = 0;
          let moveX = 0;
          if (keys['KeyW'] || keys['ArrowUp']) moveZ += 1;
          if (keys['KeyS'] || keys['ArrowDown']) moveZ -= 1;
          if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;
          if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;

          camera.quaternion.setFromEuler(walkEulerRef.current);
          camera.getWorldDirection(_forward);
          _forward.y = 0;
          _forward.normalize();
          _right.crossVectors(_forward, _up).normalize();

          if (moveZ !== 0 || moveX !== 0) {
            const dx = (_forward.x * moveZ + _right.x * moveX) * speed * dt;
            const dz = (_forward.z * moveZ + _right.z * moveX) * speed * dt;
            if (canWalkTo(camera.position.x + dx, camera.position.z)) {
              camera.position.x += dx;
            }
            if (canWalkTo(camera.position.x, camera.position.z + dz)) {
              camera.position.z += dz;
            }
            needsMore = true;
          }
          camera.position.y = THREE.MathUtils.damp(camera.position.y, 1.65, 8, dt);
          if (Math.abs(camera.position.y - 1.65) > 0.01) needsMore = true;
        } else {
          controls.enabled = true;
          if (transitionRef.current.active) {
            _camGoal.copy(transitionRef.current.camPos);
            _targetGoal.copy(transitionRef.current.target);
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 5.2, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 5.2, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 5.2, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetGoal.x, 5.2, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetGoal.y, 5.2, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetGoal.z, 5.2, dt);

            if (
              camera.position.distanceTo(_camGoal) < 0.06 &&
              controls.target.distanceTo(_targetGoal) < 0.06
            ) {
              transitionRef.current.active = false;
            } else {
              needsMore = true;
            }
          }
          controls.update();
        }

        if (built.focusRing.visible) {
          built.focusRing.lookAt(camera.position);
          const s = 1 + Math.sin(now * 0.006) * 0.14;
          built.focusRing.scale.set(s, s, 1);
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    // Ensure 3D promo countdown displays tick once per second even on software WebGL
    const countdownRefreshId = window.setInterval(() => {
      if (isSoftwareGl) {
        requestRender();
      }
    }, 1000);

    // Raycasting hover & click picking
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let lastHoverTime = 0;

    const updatePointerNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      return rect;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (navModeRef.current === 'walk') {
        isDraggingLook = true;
        walkEulerRef.current.setFromQuaternion(camera.quaternion, 'YXZ');
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (navModeRef.current === 'walk' && isDraggingLook) {
        walkEulerRef.current.y -= e.movementX * 0.0032;
        walkEulerRef.current.x = THREE.MathUtils.clamp(
          walkEulerRef.current.x - e.movementY * 0.0028,
          -Math.PI / 3,
          Math.PI / 3,
        );
        requestRender();
        return;
      }

      const now = performance.now();
      if (now - lastHoverTime < 65) return;
      lastHoverTime = now;

      const rect = updatePointerNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(built.raycastTargets, false);
      if (hits.length > 0) {
        const pid = hits[0].object.userData.productId as string | undefined;
        const product = pid ? getProductById(pid) : undefined;
        if (product) {
          renderer.domElement.style.cursor = 'pointer';
          setHoveredProduct({
            product,
            x: Math.min(Math.max(e.clientX - rect.left + 16, 16), rect.width - 260),
            y: Math.max(e.clientY - rect.top - 12, 16),
          });
          return;
        }
      }
      renderer.domElement.style.cursor = navModeRef.current === 'walk' ? 'grab' : 'default';
      setHoveredProduct(null);
    };

    const onPointerUp = (e: PointerEvent) => {
      isDraggingLook = false;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;

      updatePointerNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(built.raycastTargets, false);
      if (hits.length > 0) {
        const pid = hits[0].object.userData.productId as string | undefined;
        const product = pid ? getProductById(pid) : undefined;
        if (product) {
          onSelectRef.current(product);
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      keys[e.code] = true;
      if (
        navModeRef.current === 'walk' &&
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.code,
        )
      ) {
        requestRender();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight - 64;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.clearInterval(countdownRefreshId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      built.disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      sceneBuildRef.current = null;
    };
  }, []);

  const handlePresetClick = (presetId: CameraPresetId) => {
    playSoftClick(soundEnabled);
    setActivePreset(presetId);
    setNavMode('orbit');
    setLocatedBanner(null);
    if (sceneBuildRef.current) {
      sceneBuildRef.current.focusRing.visible = false;
    }
    const p = CAMERA_PRESETS[presetId];
    transitionRef.current = {
      active: true,
      camPos: new THREE.Vector3(...p.position),
      target: new THREE.Vector3(...p.target),
    };
    requestRenderRef.current();
  };

  const handleModeSwitch = (mode: NavMode) => {
    playSoftClick(soundEnabled);
    setNavMode(mode);
    if (mode === 'walk') {
      transitionRef.current.active = false;
      walkEulerRef.current.set(-0.04, 0, 0, 'YXZ');
    }
    requestRenderRef.current();
  };

  const hoverPricing = hoveredProduct
    ? getDiscountedPriceINR(
        hoveredProduct.product.id,
        hoveredProduct.product.variants[0].priceINR,
        nowMs,
      )
    : null;

  return (
    <div className="relative w-full h-[calc(100vh-64px)] overflow-hidden bg-[#E9ECE9]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F6F7F5] p-8 text-center">
          <img
            src={STORE_HERO_IMAGE}
            alt="SmartMart flagship supermarket interior"
            className="mb-6 h-64 w-full max-w-2xl rounded-xl object-cover shadow-md"
          />
          <h2 className="text-xl font-bold text-[#141918]">3D Store View Unavailable</h2>
          <p className="mt-2 max-w-md text-sm text-[#545D59]">
            WebGL rendering is temporarily paused in this browser. Switch to Shop Catalog to browse
            all 24 products and complete your order.
          </p>
        </div>
      )}

      {/* Top-Left Live Offer Summary & Navigation Hint (Solid Surface, NO backdrop-filter) */}
      <div className="pointer-events-none absolute top-4 left-5 z-20 flex flex-col gap-2">
        <div className="rounded-lg border border-black/10 bg-white px-3.5 py-2 shadow-sm">
          <p className="text-xs font-semibold text-[#141918]">
            {navMode === 'walk'
              ? 'Walk Mode · W A S D to move · Drag to look around'
              : 'Click any product or offer screen inside 3D to inspect'}
          </p>
        </div>

        {soonestOffer && (
          <div className="flex items-center gap-3 rounded-lg bg-[#141918] px-3.5 py-2 text-white shadow-md">
            <Clock className="h-4 w-4 shrink-0 text-[#5BD3A8]" />
            <div className="text-xs">
              <span className="font-semibold">{soonestOffer.title}</span>
              <span className="mx-1.5 text-white/40">·</span>
              <span className="font-semibold text-[#5BD3A8]">{soonestOffer.badgeText}</span>
              <span className="mx-1.5 text-white/40">·</span>
              <span className="text-white/80">Closes in </span>
              <span className="font-mono font-bold text-white tabular-nums">
                {formatCountdown(soonestOffer.endsAt, nowMs)}
              </span>
            </div>
          </div>
        )}

        {locatedBanner && (
          <div className="rounded-lg bg-[#155E4B] px-3.5 py-2 text-xs font-medium text-white shadow-sm">
            Located: {locatedBanner}
          </div>
        )}
      </div>

      {/* Top-Right Collapsible Live Offers & Store Items Panel */}
      {!panelOpen ? (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="absolute top-4 right-5 z-30 inline-flex items-center gap-2 rounded-lg border border-black/12 bg-white px-3.5 py-2 text-xs font-semibold text-[#141918] shadow-md transition-colors hover:bg-[#F0F2EF] cursor-pointer"
        >
          <Tag className="h-3.5 w-3.5 text-[#C83E37]" />
          <span>Offers & Items ({todayOffers.length})</span>
        </button>
      ) : (
        <aside
          className="absolute top-4 right-5 z-30 flex w-[310px] max-h-[calc(100vh-175px)] flex-col overflow-hidden rounded-xl border border-black/12 bg-white shadow-xl"
          aria-label="Live Offers and Store Items"
        >
          {/* Panel Header */}
          <div className="flex items-center justify-between border-b border-black/8 px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-[#141918]">SmartMart Live Board</h2>
              <p className="text-[11px] text-[#5A6360]">
                {todayOffers.length} live · {tomorrowOffers.length} tomorrow · {PRODUCTS.length} items
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5A6360] hover:bg-[#F0F2EF] hover:text-[#141918] cursor-pointer"
              aria-label="Minimize offers panel"
              title="Minimize panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Segmented Tab Switch */}
          <div className="grid grid-cols-2 gap-1 bg-[#F0F2EF] p-1">
            <button
              type="button"
              onClick={() => setPanelTab('offers')}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                panelTab === 'offers'
                  ? 'bg-white text-[#141918] shadow-sm'
                  : 'text-[#5A6360] hover:text-[#141918]'
              }`}
            >
              Live Offers ({todayOffers.length})
            </button>
            <button
              type="button"
              onClick={() => setPanelTab('items')}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                panelTab === 'items'
                  ? 'bg-white text-[#141918] shadow-sm'
                  : 'text-[#5A6360] hover:text-[#141918]'
              }`}
            >
              All Items ({PRODUCTS.length})
            </button>
          </div>

          {/* Tab 1: Active Supermarket Offers + Tomorrow Preview */}
          {panelTab === 'offers' && (
            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
              {todayOffers.map((offer) => {
                const prods = getOfferProducts(offer);
                const leadProd = prods[0];
                const countdown = formatCountdown(offer.endsAt, nowMs);
                const closingTime = getOfferClosingLabel(offer.endsAt, nowMs);
                const isClosed = countdown === 'Closed';

                return (
                  <div
                    key={offer.id}
                    className="rounded-lg border border-black/10 bg-[#FAFAF8] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-[#5A6360]">
                          Aisle {offer.aisleNumber} · {closingTime}
                        </p>
                        <h3 className="text-xs font-bold text-[#141918] leading-snug">
                          {offer.title}
                        </h3>
                      </div>
                      <span
                        className="shrink-0 rounded px-2 py-0.5 font-mono text-[11px] font-bold text-white"
                        style={{ backgroundColor: offer.accentHex }}
                      >
                        {offer.badgeText}
                      </span>
                    </div>

                    {/* Included items preview */}
                    <p className="mt-1.5 text-[11px] text-[#3F4845] leading-relaxed">
                      {prods.map((p) => p.name.split(' ').slice(0, 2).join(' ')).join(', ')}
                    </p>

                    {/* Live countdown bar */}
                    <div className="mt-2.5 flex items-center justify-between rounded bg-[#141918] px-2.5 py-1.5 text-white">
                      <span className="text-[10px] font-medium text-white/75">
                        {isClosed ? 'Status' : 'Offer closes in'}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#5BD3A8] tabular-nums">
                        {countdown}
                      </span>
                    </div>

                    {/* Quick actions */}
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          playSoftClick(soundEnabled);
                          focusProductInternal(offer.featuredProductId);
                        }}
                        className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded border border-black/12 bg-white text-[11px] font-semibold text-[#141918] hover:bg-[#F0F2EF] cursor-pointer"
                      >
                        <MapPin className="h-3 w-3 text-[#155E4B]" />
                        <span>View in 3D</span>
                      </button>
                      {leadProd && !isClosed && (
                        <button
                          type="button"
                          onClick={() => onQuickAdd(leadProd.id, leadProd.variants[0].id)}
                          className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded bg-[#155E4B] text-[11px] font-semibold text-white hover:bg-[#114B3C] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add Deal</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {tomorrowOffers.length > 0 && (
                <div className="border-t border-black/8 pt-3">
                  <p className="mb-2 text-[11px] font-bold text-[#141918]">
                    Coming Tomorrow ({tomorrowOffers.length})
                  </p>
                  <div className="space-y-2">
                    {tomorrowOffers.map((offer) => (
                      <div
                        key={offer.id}
                        className="rounded-lg border border-dashed border-black/15 bg-white p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#141918] truncate">
                            {offer.title}
                          </span>
                          <span
                            className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                            style={{ backgroundColor: offer.accentHex }}
                          >
                            {offer.badgeText}
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] text-[#5A6360]">
                          Starts {formatTimeShort(offer.startsAt)} · Closes{' '}
                          {formatTimeShort(offer.endsAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Searchable Supermarket Items List */}
          {panelTab === 'items' && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="border-b border-black/8 p-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#5A6360]" />
                  <input
                    type="search"
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="Find item or aisle..."
                    className="h-8 w-full rounded-md border border-black/12 bg-[#FAFAF8] pr-2.5 pl-8 text-xs outline-none focus:border-[#155E4B]"
                  />
                </div>
              </div>

              <ul className="flex-1 divide-y divide-black/6 overflow-y-auto px-2 py-1">
                {filteredItems.map((prod) => {
                  const v0 = prod.variants[0];
                  const pricing = getDiscountedPriceINR(prod.id, v0.priceINR, nowMs);
                  return (
                    <li
                      key={prod.id}
                      className="flex items-center justify-between gap-2 rounded-md px-2 py-2 hover:bg-[#F4F6F3]"
                    >
                      <button
                        type="button"
                        onClick={() => focusProductInternal(prod.id)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate text-xs font-semibold text-[#141918]">{prod.name}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5A6360]">
                          <span>Aisle {prod.aisleNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-[#155E4B] tabular-nums">
                            {formatPrice(pricing.finalPriceINR, currency)}
                          </span>
                          {pricing.offer && (
                            <span className="font-mono text-[10px] font-bold text-[#C83E37]">
                              {pricing.offer.badgeText}
                            </span>
                          )}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(prod)}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-black/10 bg-white text-[#3F4845] hover:border-[#155E4B] hover:text-[#155E4B] cursor-pointer"
                        title={`Inspect ${prod.name}`}
                        aria-label={`Inspect ${prod.name}`}
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
                {filteredItems.length === 0 && (
                  <li className="py-8 text-center text-xs text-[#5A6360]">
                    No supermarket items found.
                  </li>
                )}
              </ul>
            </div>
          )}
        </aside>
      )}

      {/* Interactive Product Hover Tooltip with Live Offer Discount */}
      {hoveredProduct && hoverPricing && navMode === 'orbit' && (
        <div
          className="pointer-events-none absolute z-20 w-60 rounded-lg border border-black/10 bg-white px-3.5 py-2.5 shadow-lg"
          style={{ left: hoveredProduct.x, top: hoveredProduct.y }}
        >
          <p className="text-[11px] font-medium text-[#545D59]">
            {hoveredProduct.product.brand} · Aisle {hoveredProduct.product.aisleNumber}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-[#141918] leading-tight">
            {hoveredProduct.product.name}
          </p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-sm font-bold text-[#155E4B] tabular-nums">
                {formatPrice(hoverPricing.finalPriceINR, currency)}
              </span>
              {hoverPricing.offer && (
                <span className="font-mono text-[11px] text-[#7A837F] line-through tabular-nums">
                  {formatPrice(hoverPricing.originalPriceINR, currency)}
                </span>
              )}
            </div>
            <span className="text-[11px] text-[#545D59]">Click to view</span>
          </div>
          {hoverPricing.offer && (
            <p className="mt-1 font-mono text-[10px] font-semibold text-[#C83E37] tabular-nums">
              {hoverPricing.offer.badgeText} · Closes in {formatCountdown(hoverPricing.offer.endsAt, nowMs)}
            </p>
          )}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (NO backdrop-filter over WebGL) */}
      <div
        className="pointer-events-none fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center transition-transform duration-300 ease-out"
        style={{
          maxWidth: 'min(980px, 95vw)',
          transform: dockOpen ? 'translate(-50%, 0)' : 'translate(-50%, calc(100% - 34px))',
        }}
      >
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-black/10 bg-white px-3 py-1 text-[11px] font-semibold text-[#141918] shadow-sm transition-colors hover:bg-[#F0F2EF] whitespace-nowrap shrink-0 cursor-pointer"
          aria-expanded={dockOpen}
          title="Press H to toggle controls"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-xl border border-black/10 bg-white px-3 py-2.5 shadow-xl">
          <div className="flex items-center gap-1 overflow-x-auto">
            {PRESET_ORDER.map((id) => {
              const isActive = navMode === 'orbit' && activePreset === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handlePresetClick(id)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#155E4B] text-white'
                      : 'text-[#39423F] hover:bg-[#F0F2EF] hover:text-[#141918]'
                  }`}
                >
                  {CAMERA_PRESETS[id].label}
                </button>
              );
            })}
          </div>

          <div className="h-5 w-px bg-black/10 hidden sm:block" aria-hidden="true" />

          <div className="flex items-center gap-0.5 rounded-md bg-[#F0F2EF] p-0.5">
            <button
              type="button"
              onClick={() => handleModeSwitch('orbit')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                navMode === 'orbit'
                  ? 'bg-white text-[#141918] shadow-sm'
                  : 'text-[#545D59] hover:text-[#141918]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Orbit</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('walk')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                navMode === 'walk'
                  ? 'bg-white text-[#141918] shadow-sm'
                  : 'text-[#545D59] hover:text-[#141918]'
              }`}
            >
              <Footprints className="h-3.5 w-3.5" />
              <span>Walk</span>
            </button>
          </div>

          <div className="h-5 w-px bg-black/10 hidden sm:block" aria-hidden="true" />

          <div className="flex items-center gap-0.5 rounded-md bg-[#F0F2EF] p-0.5">
            {(
              [
                { id: 'daylight', label: 'Day', icon: Sun },
                { id: 'evening', label: 'Evening', icon: Sunset },
                { id: 'night', label: 'Night', icon: Moon },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playSoftClick(soundEnabled);
                  setLighting(id);
                }}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  lighting === id
                    ? 'bg-white text-[#141918] shadow-sm'
                    : 'text-[#545D59] hover:text-[#141918]'
                }`}
                title={`${label} lighting`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-black/8 bg-white text-[#39423F] transition-colors hover:bg-[#F0F2EF] hover:text-[#141918] cursor-pointer"
            title={soundEnabled ? 'Mute scanner sounds' : 'Enable scanner sounds'}
            aria-label={soundEnabled ? 'Mute scanner sounds' : 'Enable scanner sounds'}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
