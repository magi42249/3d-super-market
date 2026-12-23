import * as THREE from 'three';
import { PRODUCTS } from '../data/catalog';
import {
  formatCountdown,
  getLiveOffersRegistry,
  getOfferClosingLabel,
  getOfferProducts,
  getSoonestClosingOffer,
  getTodayOffers,
} from '../data/offers';
import { LightingPreset, Product } from '../types/store';
import {
  createAisleSignTexture,
  createAsphaltTexture,
  createBrandWallSignTexture,
  createContactShadowTexture,
  createConveyorTexture,
  createDealTagTexture,
  createExteriorFasciaTexture,
  createLaneSignTexture,
  createOakWoodTexture,
  createOverheadOfferBannerTexture,
  createParkingSignTexture,
  createPriceRailTexture,
  createProductLabelTexture,
  createPromoTotemTexture,
  createTerrazzoFloorTextures,
  createWallPanelTexture,
  drawOverheadOfferBanner,
  drawPromoTotemCanvas,
} from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ProductAnchor {
  productId: string;
  worldPos: THREE.Vector3;
  cameraPos: THREE.Vector3;
  meshes: THREE.Object3D[];
}

export interface LightingRig {
  applyPreset: (preset: LightingPreset) => void;
}

export interface SupermarketBuildResult {
  root: THREE.Group;
  raycastTargets: THREE.Object3D[];
  productAnchors: Map<string, ProductAnchor>;
  colliders: ColliderBox[];
  lightingRig: LightingRig;
  focusRing: THREE.Mesh;
  updateOffersAnimation: (elapsedSec: number, nowMs: number) => boolean;
  disposables: Array<{ dispose: () => void }>;
}

const STORE_W = 28; // X: -14 .. +14
const STORE_D = 26; // Z: -12 .. +14
const WALL_H = 5.2;
const BACK_Z = -12;
const FRONT_Z = 14;

export function buildSupermarket(
  scene: THREE.Scene,
  maxAniso: number,
  isSoftwareGl: boolean,
): SupermarketBuildResult {
  const root = new THREE.Group();
  const raycastTargets: THREE.Object3D[] = [];
  const productAnchors = new Map<string, ProductAnchor>();
  const colliders: ColliderBox[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  // ---- SHARED PROCEDURAL TEXTURES & PBR MATERIALS ----
  const floorTex = createTerrazzoFloorTextures(maxAniso);
  track(floorTex.map);
  track(floorTex.roughnessMap);

  const oakTex = track(createOakWoodTexture(maxAniso, 2, 1));
  const oakTexLong = track(createOakWoodTexture(maxAniso, 4, 1));
  const wallTex = track(createWallPanelTexture(maxAniso, 8, 2));
  const priceRailTex = track(createPriceRailTexture(maxAniso));
  const conveyorTex = track(createConveyorTexture(maxAniso));
  const shadowTex = track(createContactShadowTexture());
  const brandSignTex = track(createBrandWallSignTexture(maxAniso));
  const asphaltTex = track(createAsphaltTexture(maxAniso));
  const exteriorFasciaTex = track(createExteriorFasciaTexture(maxAniso));

  const matFloor = track(
    new THREE.MeshStandardMaterial({
      map: floorTex.map,
      roughnessMap: floorTex.roughnessMap,
      roughness: 0.34,
      metalness: 0.06,
    }),
  );

  const matWall = track(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const matWallTrim = track(
    new THREE.MeshStandardMaterial({
      color: 0x202725,
      roughness: 0.45,
      metalness: 0.25,
    }),
  );

  const matOak = track(
    new THREE.MeshStandardMaterial({
      map: oakTex,
      roughness: 0.68,
      metalness: 0.02,
    }),
  );

  const matOakLong = track(
    new THREE.MeshStandardMaterial({
      map: oakTexLong,
      roughness: 0.68,
      metalness: 0.02,
    }),
  );

  const matSteelDark = track(
    new THREE.MeshStandardMaterial({
      color: 0x232a28,
      roughness: 0.46,
      metalness: 0.52,
    }),
  );

  const matSteelShelf = track(
    new THREE.MeshStandardMaterial({
      color: 0x2f3634,
      roughness: 0.42,
      metalness: 0.48,
    }),
  );

  const matChrome = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9dedd,
      roughness: 0.18,
      metalness: 0.92,
    }),
  );

  const matBrandGreen = track(
    new THREE.MeshStandardMaterial({
      color: 0x155e4b,
      roughness: 0.42,
      metalness: 0.08,
    }),
  );

  const matPriceRail = track(
    new THREE.MeshStandardMaterial({
      map: priceRailTex,
      roughness: 0.4,
      metalness: 0.05,
    }),
  );

  const matGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6f2f0,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 0.22,
      depthWrite: false,
      clearcoat: 1.0,
    }),
  );

  const matLedWhite = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffaf0,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
  );

  const matLedWarm = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff4df,
      emissive: 0xffd79e,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );

  const matLedCool = track(
    new THREE.MeshStandardMaterial({
      color: 0xf0f9ff,
      emissive: 0xcbeeff,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    }),
  );

  const matShadowPlane = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );

  const productLabelMats = new Map<string, THREE.MeshStandardMaterial>();
  PRODUCTS.forEach((p) => {
    const tex = track(createProductLabelTexture(p, maxAniso));
    const mat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: p.shape === 'tin' ? 0.28 : p.shape === 'bottle' ? 0.22 : 0.58,
        metalness: p.shape === 'tin' ? 0.65 : p.shape === 'bottle' ? 0.1 : 0.02,
      }),
    );
    productLabelMats.set(p.id, mat);
  });

  // Helper to ground a soft contact shadow under freestanding fixtures
  const addContactShadow = (x: number, z: number, w: number, d: number) => {
    const geo = track(new THREE.PlaneGeometry(w, d));
    const mesh = new THREE.Mesh(geo, matShadowPlane);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.012, z);
    root.add(mesh);
  };

  // Helper to register interactive product mesh(es)
  const registerProductMesh = (
    product: Product,
    meshOrGroup: THREE.Object3D,
    worldCenter: THREE.Vector3,
    camOffset: THREE.Vector3,
  ) => {
    meshOrGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.productId = product.id;
        child.userData.productName = product.name;
        raycastTargets.push(child);
      }
    });

    if (!productAnchors.has(product.id)) {
      productAnchors.set(product.id, {
        productId: product.id,
        worldPos: worldCenter.clone(),
        cameraPos: worldCenter.clone().add(camOffset),
        meshes: [meshOrGroup],
      });
    } else {
      productAnchors.get(product.id)!.meshes.push(meshOrGroup);
    }
  };

  // ---- 1. ARCHITECTURAL SHELL (Floor, Walls, Storefront Glass, Ceiling) ----
  const floorGeo = track(new THREE.PlaneGeometry(STORE_W, STORE_D));
  const floorMesh = new THREE.Mesh(floorGeo, matFloor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, 0, (BACK_Z + FRONT_Z) / 2);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Back wall
  const backWallGeo = track(new THREE.BoxGeometry(STORE_W, WALL_H, 0.25));
  const backWall = new THREE.Mesh(backWallGeo, matWall);
  backWall.position.set(0, WALL_H / 2, BACK_Z);
  backWall.receiveShadow = true;
  root.add(backWall);

  // Back wall accent oak fascia above chillers
  const backFasciaGeo = track(new THREE.BoxGeometry(STORE_W, 0.72, 0.34));
  const backFascia = new THREE.Mesh(backFasciaGeo, matBrandGreen);
  backFascia.position.set(0, WALL_H - 0.85, BACK_Z + 0.1);
  root.add(backFascia);

  // Main SmartMart Brand Signage on back wall center
  const brandPlaneGeo = track(new THREE.PlaneGeometry(7.2, 1.65));
  const brandPlaneMat = track(
    new THREE.MeshStandardMaterial({
      map: brandSignTex,
      roughness: 0.4,
      emissive: 0x0c3c2f,
      emissiveIntensity: 0.22,
    }),
  );
  const brandSign = new THREE.Mesh(brandPlaneGeo, brandPlaneMat);
  brandSign.position.set(1.2, 4.12, BACK_Z + 0.29);
  root.add(brandSign);

  // Side walls
  const sideWallGeo = track(new THREE.BoxGeometry(0.25, WALL_H, STORE_D));
  const leftWall = new THREE.Mesh(sideWallGeo, matWall);
  leftWall.position.set(-STORE_W / 2, WALL_H / 2, 1);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, matWall);
  rightWall.position.set(STORE_W / 2, WALL_H / 2, 1);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // Architectural dark baseboards along back and sides
  const bbBack = new THREE.Mesh(track(new THREE.BoxGeometry(STORE_W, 0.18, 0.32)), matWallTrim);
  bbBack.position.set(0, 0.09, BACK_Z + 0.06);
  root.add(bbBack);

  const bbSideGeo = track(new THREE.BoxGeometry(0.32, 0.18, STORE_D));
  const bbLeft = new THREE.Mesh(bbSideGeo, matWallTrim);
  bbLeft.position.set(-STORE_W / 2 + 0.06, 0.09, 1);
  root.add(bbLeft);
  const bbRight = new THREE.Mesh(bbSideGeo, matWallTrim);
  bbRight.position.set(STORE_W / 2 - 0.06, 0.09, 1);
  root.add(bbRight);

  // Architectural concrete pillars along left/right edges
  const pillarGeo = track(new THREE.BoxGeometry(0.55, WALL_H, 0.55));
  const matPillar = track(new THREE.MeshStandardMaterial({ color: 0xd0d3cf, roughness: 0.72 }));
  [-4, 4, 11].forEach((z) => {
    const pL = new THREE.Mesh(pillarGeo, matPillar);
    pL.position.set(-STORE_W / 2 + 0.32, WALL_H / 2, z);
    pL.castShadow = !isSoftwareGl;
    pL.receiveShadow = true;
    root.add(pL);
    const pR = new THREE.Mesh(pillarGeo, matPillar);
    pR.position.set(STORE_W / 2 - 0.32, WALL_H / 2, z);
    pR.castShadow = !isSoftwareGl;
    pR.receiveShadow = true;
    root.add(pR);
  });

  // Exterior Campus (Storefront Canopy, Fascia Sign, Sidewalk, Bike & Car Parking Areas)
  const matExteriorGround = track(
    new THREE.MeshStandardMaterial({ color: 0xcfd5cc, roughness: 0.96, metalness: 0.0 }),
  );
  const exteriorGround = new THREE.Mesh(track(new THREE.PlaneGeometry(140, 120)), matExteriorGround);
  exteriorGround.rotation.x = -Math.PI / 2;
  exteriorGround.position.set(0, -0.05, 16);
  exteriorGround.receiveShadow = true;
  root.add(exteriorGround);

  // Exterior building shell wrap (clean crisp rear/side siding visible from Parking camera)
  const extRoofTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(STORE_W + 0.6, 0.36, STORE_D + 0.5)),
    matWallTrim,
  );
  extRoofTrim.position.set(0, WALL_H + 0.16, 1);
  root.add(extRoofTrim);

  // Front projecting entrance canopy & illuminated SmartMart 3D fascia sign
  const canopy = new THREE.Mesh(
    track(new THREE.BoxGeometry(STORE_W + 0.7, 0.24, 2.25)),
    matWallTrim,
  );
  canopy.position.set(0, 4.18, FRONT_Z + 1.05);
  canopy.castShadow = !isSoftwareGl;
  canopy.receiveShadow = true;
  root.add(canopy);

  const canopySoffit = new THREE.Mesh(
    track(new THREE.BoxGeometry(STORE_W + 0.4, 0.06, 2.05)),
    matOakLong,
  );
  canopySoffit.position.set(0, 4.04, FRONT_Z + 1.0);
  root.add(canopySoffit);

  const fasciaMat = track(
    new THREE.MeshStandardMaterial({
      map: exteriorFasciaTex,
      roughness: 0.34,
      emissive: 0x0d3f31,
      emissiveIntensity: 0.32,
    }),
  );
  const extFascia = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.6, 1.55, 0.22)),
    [matWallTrim, matWallTrim, matWallTrim, matWallTrim, fasciaMat, matWallTrim],
  );
  extFascia.position.set(0, 4.95, FRONT_Z + 2.05);
  root.add(extFascia);

  // Steel canopy support columns flanking the sidewalk entrance
  [-13.6, -4.6, 4.6, 13.6].forEach((cx) => {
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.11, 4.05, 12)), matWallTrim);
    col.position.set(cx, 2.025, FRONT_Z + 1.9);
    col.castShadow = !isSoftwareGl;
    root.add(col);
  });

  // Raised concrete front sidewalk apron & curb
  const matConcrete = track(
    new THREE.MeshStandardMaterial({ color: 0xd6d8d4, roughness: 0.88, metalness: 0.0 }),
  );
  const sidewalk = new THREE.Mesh(track(new THREE.BoxGeometry(34, 0.08, 3.2)), matConcrete);
  sidewalk.position.set(0, 0.02, FRONT_Z + 1.55);
  sidewalk.receiveShadow = true;
  root.add(sidewalk);

  const curb = new THREE.Mesh(track(new THREE.BoxGeometry(34, 0.1, 0.2)), matWallTrim);
  curb.position.set(0, 0.03, FRONT_Z + 3.18);
  root.add(curb);

  // Asphalt parking lot deck & access drive lane
  const matAsphalt = track(
    new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92, metalness: 0.0 }),
  );
  const asphaltLot = new THREE.Mesh(track(new THREE.PlaneGeometry(46, 22)), matAsphalt);
  asphaltLot.rotation.x = -Math.PI / 2;
  asphaltLot.position.set(0, -0.01, FRONT_Z + 14.1);
  asphaltLot.receiveShadow = true;
  root.add(asphaltLot);

  const matPaintWhite = track(
    new THREE.MeshStandardMaterial({ color: 0xf1f3ef, roughness: 0.72 }),
  );
  const matPaintAmber = track(
    new THREE.MeshStandardMaterial({ color: 0xe3a82b, roughness: 0.65 }),
  );

  // Zebra pedestrian crossing from front door into the parking campus
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(track(new THREE.PlaneGeometry(0.42, 2.8)), matPaintWhite);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(-1.75 + i * 0.7, 0.004, FRONT_Z + 4.8);
    root.add(stripe);
  }
  // Pedestrian walkway guide leading south between Bike & Car zones
  [-2.15, 2.15].forEach((wx) => {
    const guide = new THREE.Mesh(track(new THREE.PlaneGeometry(0.14, 7.6)), matPaintAmber);
    guide.rotation.x = -Math.PI / 2;
    guide.position.set(wx, 0.003, FRONT_Z + 9.9);
    root.add(guide);
  });

  // Dashed lane divider along the main driving lane in front of stalls
  for (let dx = -20; dx <= 20; dx += 4.2) {
    const dash = new THREE.Mesh(track(new THREE.PlaneGeometry(2.1, 0.14)), matPaintWhite);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(dx, 0.004, FRONT_Z + 17.8);
    root.add(dash);
  }

  // ---- SEPARATE 2-WHEELER / BIKE PARKING ZONE (LEFT: x = -14.6 .. -3.4) ----
  const bikeZonePad = new THREE.Mesh(
    track(new THREE.PlaneGeometry(11.4, 7.4)),
    track(new THREE.MeshStandardMaterial({ color: 0x333c3a, roughness: 0.9 })),
  );
  bikeZonePad.rotation.x = -Math.PI / 2;
  bikeZonePad.position.set(-9.0, 0.001, FRONT_Z + 9.8);
  bikeZonePad.receiveShadow = true;
  root.add(bikeZonePad);

  // Green zone perimeter stripe
  const bikeBorderGeoH = track(new THREE.PlaneGeometry(11.6, 0.16));
  [-3.7, 3.7].forEach((dz) => {
    const line = new THREE.Mesh(bikeBorderGeoH, matBrandGreen);
    line.rotation.x = -Math.PI / 2;
    line.position.set(-9.0, 0.005, FRONT_Z + 9.8 + dz);
    root.add(line);
  });
  // Individual Bike bays
  for (let i = 0; i <= 7; i++) {
    const bx = -14.1 + i * 1.45;
    const bayLine = new THREE.Mesh(track(new THREE.PlaneGeometry(0.1, 3.4)), matPaintWhite);
    bayLine.rotation.x = -Math.PI / 2;
    bayLine.position.set(bx, 0.005, FRONT_Z + 8.6);
    root.add(bayLine);
  }
  // Galvanized bike steel wheel-stop bar
  const bikeRail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 10.2, 8)), matChrome);
  bikeRail.rotation.z = Math.PI / 2;
  bikeRail.position.set(-9.0, 0.24, FRONT_Z + 6.95);
  root.add(bikeRail);
  [-13.8, -9.0, -4.2].forEach((px) => {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 8)), matChrome);
    post.position.set(px, 0.13, FRONT_Z + 6.95);
    root.add(post);
  });

  // Pole Sign: 2W BIKE PARKING
  const buildParkingZoneSign = (
    sx: number,
    sz: number,
    symbol: string,
    title: string,
    subtitle: string,
    accentHex: string,
  ) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.07, 3.1, 10)), matWallTrim);
    pole.position.y = 1.55;
    pole.castShadow = !isSoftwareGl;
    g.add(pole);

    const signTex = track(createParkingSignTexture(symbol, title, subtitle, accentHex, maxAniso));
    const signFaceMat = track(
      new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.36,
        emissive: 0x101413,
        emissiveIntensity: 0.25,
      }),
    );
    const board = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.3, 1.08, 0.12)),
      [matWallTrim, matWallTrim, matWallTrim, matWallTrim, signFaceMat, signFaceMat],
    );
    board.position.y = 3.05;
    g.add(board);

    g.position.set(sx, 0, sz);
    root.add(g);
  };
  buildParkingZoneSign(-3.6, FRONT_Z + 6.3, '2W', 'BIKE PARKING', 'Two-Wheelers Only', '#155E4B');

  // Composite Multi-Part Scooters & Motorbikes helper
  const buildBikeModel = (bx: number, bz: number, rotY: number, colorHex: number, isScooter: boolean) => {
    const g = new THREE.Group();
    const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x1b1e1f, roughness: 0.9 }));
    const bodyMat = track(
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.35 }),
    );
    const seatMat = track(new THREE.MeshStandardMaterial({ color: 0x242628, roughness: 0.82 }));
    const wheelGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.11, 16));
    const rimGeo = track(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12));

    // Front & rear tires
    [-0.52, 0.52].forEach((wz) => {
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(0, 0.28, wz);
      tire.castShadow = !isSoftwareGl;
      g.add(tire);
      const rim = new THREE.Mesh(rimGeo, matChrome);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(0, 0.28, wz);
      g.add(rim);
    });

    // Main frame / deck
    const deck = new THREE.Mesh(
      track(new THREE.BoxGeometry(isScooter ? 0.36 : 0.28, isScooter ? 0.2 : 0.26, 1.05)),
      bodyMat,
    );
    deck.position.set(0, isScooter ? 0.34 : 0.5, 0);
    g.add(deck);

    // Front apron / tank
    const frontShield = new THREE.Mesh(
      track(new THREE.BoxGeometry(isScooter ? 0.38 : 0.3, isScooter ? 0.62 : 0.32, isScooter ? 0.22 : 0.48)),
      bodyMat,
    );
    frontShield.position.set(0, isScooter ? 0.64 : 0.72, isScooter ? -0.36 : -0.22);
    frontShield.rotation.x = isScooter ? 0.22 : 0.08;
    g.add(frontShield);

    // Seat
    const seat = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.28, 0.11, isScooter ? 0.68 : 0.56)),
      seatMat,
    );
    seat.position.set(0, isScooter ? 0.68 : 0.76, 0.2);
    g.add(seat);

    // Steering column, handlebars & headlight
    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.46, 8)), matChrome);
    stem.position.set(0, 0.86, -0.44);
    stem.rotation.x = 0.22;
    g.add(stem);

    const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8)), matWallTrim);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.04, -0.38);
    g.add(bar);

    const headlight = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.075, 10, 8)),
      matLedWarm,
    );
    headlight.position.set(0, 0.94, -0.48);
    g.add(headlight);

    g.position.set(bx, 0, bz);
    g.rotation.y = rotY;
    root.add(g);
    addContactShadow(bx, bz, 0.9, 1.65);
  };

  const bikeSpecs = [
    { x: -13.35, z: FRONT_Z + 8.55, rot: 0.05, color: 0xc83e37, scooter: false },
    { x: -11.9, z: FRONT_Z + 8.62, rot: -0.04, color: 0xe6e8e4, scooter: true },
    { x: -10.45, z: FRONT_Z + 8.52, rot: 0.02, color: 0x155e4b, scooter: true },
    { x: -7.55, z: FRONT_Z + 8.6, rot: -0.05, color: 0x2b6cb0, scooter: false },
    { x: -6.1, z: FRONT_Z + 8.56, rot: 0.03, color: 0xd97706, scooter: true },
    { x: -4.65, z: FRONT_Z + 8.58, rot: -0.03, color: 0x3b4246, scooter: false },
  ];
  bikeSpecs.forEach((b) => buildBikeModel(b.x, b.z, b.rot, b.color, b.scooter));

  // ---- SEPARATE 4-WHEELER / CAR PARKING ZONE (RIGHT: x = +3.2 .. +16.2) ----
  const matBlueZone = track(
    new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.55 }),
  );
  const carBorderGeoH = track(new THREE.PlaneGeometry(13.2, 0.16));
  [-4.1, 4.1].forEach((dz) => {
    const line = new THREE.Mesh(carBorderGeoH, matBlueZone);
    line.rotation.x = -Math.PI / 2;
    line.position.set(9.8, 0.005, FRONT_Z + 10.2 + dz);
    root.add(line);
  });

  // 5 Wide Car Stalls with concrete wheel stoppers
  for (let i = 0; i <= 5; i++) {
    const cxLine = 3.3 + i * 2.6;
    const stallLine = new THREE.Mesh(track(new THREE.PlaneGeometry(0.12, 5.4)), matPaintWhite);
    stallLine.rotation.x = -Math.PI / 2;
    stallLine.position.set(cxLine, 0.005, FRONT_Z + 9.2);
    root.add(stallLine);

    if (i < 5) {
      const stopper = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.11, 0.18)), matPaintAmber);
      stopper.position.set(cxLine + 1.3, 0.055, FRONT_Z + 7.05);
      root.add(stopper);
    }
  }

  buildParkingZoneSign(3.5, FRONT_Z + 6.3, '4W', 'CAR PARKING', 'Four-Wheelers Only', '#2B6CB0');

  // Composite Multi-Part Cars & SUVs helper
  const buildCarModel = (cx: number, cz: number, rotY: number, colorHex: number, isSuv: boolean) => {
    const g = new THREE.Group();
    const bodyMat = track(
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.24, metalness: 0.58 }),
    );
    const glassTintMat = track(
      new THREE.MeshStandardMaterial({ color: 0x1c2830, roughness: 0.08, metalness: 0.85 }),
    );
    const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x181b1c, roughness: 0.92 }));
    const tailMat = track(
      new THREE.MeshStandardMaterial({ color: 0xc82828, emissive: 0x701010, emissiveIntensity: 0.4 }),
    );

    const carW = isSuv ? 1.88 : 1.78;
    const carL = isSuv ? 4.25 : 4.05;
    const chassisH = isSuv ? 0.68 : 0.54;
    const cabinH = isSuv ? 0.62 : 0.5;
    const cabinL = isSuv ? 2.55 : 2.1;

    // Lower body chassis
    const lower = new THREE.Mesh(track(new THREE.BoxGeometry(carW, chassisH, carL)), bodyMat);
    lower.position.y = 0.34 + chassisH / 2;
    lower.castShadow = !isSoftwareGl;
    lower.receiveShadow = true;
    g.add(lower);

    // Cabin greenhouse
    const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(carW - 0.22, cabinH, cabinL)), bodyMat);
    cabin.position.set(0, 0.34 + chassisH + cabinH / 2 - 0.04, isSuv ? 0.25 : 0.14);
    cabin.castShadow = !isSoftwareGl;
    g.add(cabin);

    // Tinted glass wrap
    const glassBand = new THREE.Mesh(
      track(new THREE.BoxGeometry(carW - 0.18, cabinH - 0.14, cabinL - 0.18)),
      glassTintMat,
    );
    glassBand.position.set(0, 0.34 + chassisH + cabinH / 2 - 0.06, isSuv ? 0.25 : 0.14);
    g.add(glassBand);

    // SUV roof rails
    if (isSuv) {
      [-0.68, 0.68].forEach((rx) => {
        const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.06, 1.9)), matChrome);
        rail.position.set(rx, 0.34 + chassisH + cabinH, 0.35);
        g.add(rail);
      });
    }

    // 4 Wheels & alloy rims
    const wheelGeo = track(new THREE.CylinderGeometry(0.35, 0.35, 0.22, 16));
    const rimGeo = track(new THREE.CylinderGeometry(0.21, 0.21, 0.24, 12));
    [
      [-carW / 2 + 0.06, 0.35, -1.28],
      [carW / 2 - 0.06, 0.35, -1.28],
      [-carW / 2 + 0.06, 0.35, 1.28],
      [carW / 2 - 0.06, 0.35, 1.28],
    ].forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, wy, wz);
      wheel.castShadow = !isSoftwareGl;
      g.add(wheel);
      const rim = new THREE.Mesh(rimGeo, matChrome);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, wy, wz);
      g.add(rim);
    });

    // Headlights (front = -Z facing store) & taillights (+Z facing parking lane)
    [-0.58, 0.58].forEach((lx) => {
      const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.14, 0.06)), matLedWhite);
      head.position.set(lx, 0.62, -carL / 2 - 0.01);
      g.add(head);
      const tail = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.13, 0.06)), tailMat);
      tail.position.set(lx, 0.66, carL / 2 + 0.01);
      g.add(tail);
    });

    // Side mirrors
    [-carW / 2 - 0.08, carW / 2 + 0.08].forEach((mx) => {
      const mirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.11, 0.14)), bodyMat);
      mirror.position.set(mx, 0.34 + chassisH + 0.08, -0.58);
      g.add(mirror);
    });

    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    root.add(g);
    addContactShadow(cx, cz, carW + 0.9, carL + 0.8);
  };

  buildCarModel(4.6, FRONT_Z + 9.45, 0.02, 0xd4d9dc, false); // Silver Sedan (Stall 1)
  buildCarModel(7.2, FRONT_Z + 9.55, -0.02, 0x1e5c4a, true); // Emerald SUV (Stall 2)
  // Stall 3 intentionally left open for realism!
  buildCarModel(12.4, FRONT_Z + 9.45, 0.01, 0xf2f2ef, false); // Pearl White Sedan (Stall 4)
  buildCarModel(15.0, FRONT_Z + 9.55, -0.03, 0x2c3438, true); // Graphite SUV (Stall 5)

  // Outdoor landscaped turf islands, shade trees & LED streetlamps
  const matTurf = track(new THREE.MeshStandardMaterial({ color: 0x4b7748, roughness: 0.96 }));
  const matTrunk = track(new THREE.MeshStandardMaterial({ color: 0x564131, roughness: 0.92 }));
  const matCanopy = track(new THREE.MeshStandardMaterial({ color: 0x356942, roughness: 0.82 }));
  const buildOutdoorTree = (tx: number, tz: number, scale = 1) => {
    const g = new THREE.Group();
    const island = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 1.2, 0.12, 16)), matTurf);
    island.position.y = 0.06;
    g.add(island);
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.22, 2.2 * scale, 10)), matTrunk);
    trunk.position.y = 1.1 * scale;
    trunk.castShadow = !isSoftwareGl;
    g.add(trunk);
    [
      [0, 2.85 * scale, 0, 1.08 * scale],
      [-0.65 * scale, 2.5 * scale, 0.35 * scale, 0.72 * scale],
      [0.65 * scale, 2.55 * scale, -0.28 * scale, 0.68 * scale],
    ].forEach(([fx, fy, fz, r]) => {
      const puff = new THREE.Mesh(track(new THREE.IcosahedronGeometry(r, 1)), matCanopy);
      puff.position.set(fx, fy, fz);
      puff.castShadow = !isSoftwareGl;
      g.add(puff);
    });
    g.position.set(tx, 0, tz);
    root.add(g);
  };
  buildOutdoorTree(-16.8, FRONT_Z + 6.5, 1.0);
  buildOutdoorTree(-16.8, FRONT_Z + 12.8, 0.92);
  buildOutdoorTree(18.0, FRONT_Z + 6.5, 1.05);
  buildOutdoorTree(18.0, FRONT_Z + 12.8, 0.95);

  const buildStreetLamp = (lx: number, lz: number) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.09, 5.2, 8)), matWallTrim);
    pole.position.y = 2.6;
    g.add(pole);
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.09, 0.14)), matWallTrim);
    arm.position.set(lx < 0 ? 0.42 : -0.42, 5.15, 0);
    g.add(arm);
    const lamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.07, 0.24)), matLedWarm);
    lamp.position.set(lx < 0 ? 0.74 : -0.74, 5.08, 0);
    g.add(lamp);
    g.position.set(lx, 0, lz);
    root.add(g);
  };
  buildStreetLamp(-15.2, FRONT_Z + 14.5);
  buildStreetLamp(16.6, FRONT_Z + 14.5);
  buildStreetLamp(-2.5, FRONT_Z + 14.5);
  buildStreetLamp(2.5, FRONT_Z + 14.5);

  // Aluminum storefront window mullions & sliding door frame
  const frontGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(STORE_W, WALL_H)), matGlass);
  frontGlass.position.set(0, WALL_H / 2, FRONT_Z);
  frontGlass.rotation.y = Math.PI;
  frontGlass.renderOrder = 5;
  root.add(frontGlass);

  const mullionGeoV = track(new THREE.BoxGeometry(0.14, WALL_H, 0.22));
  [-13.9, -9.5, -5.0, -2.2, 2.2, 5.0, 9.5, 13.9].forEach((x) => {
    const m = new THREE.Mesh(mullionGeoV, matWallTrim);
    m.position.set(x, WALL_H / 2, FRONT_Z);
    root.add(m);
  });
  const transom = new THREE.Mesh(track(new THREE.BoxGeometry(STORE_W, 0.22, 0.26)), matWallTrim);
  transom.position.set(0, 3.1, FRONT_Z);
  root.add(transom);

  // Welcome entrance mat (offset slightly above floor to prevent z-fighting)
  const matWelcome = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.4, 0.024, 1.8)),
    track(new THREE.MeshStandardMaterial({ color: 0x2a312f, roughness: 0.96 })),
  );
  matWelcome.position.set(0, 0.012, FRONT_Z - 1.1);
  root.add(matWelcome);

  // Ceiling slab + recessed linear LED luminaires + acoustic beams
  const ceilingMat = track(new THREE.MeshStandardMaterial({ color: 0xf0f1ee, roughness: 0.92 }));
  const ceiling = new THREE.Mesh(track(new THREE.PlaneGeometry(STORE_W, STORE_D)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, WALL_H, 1);
  root.add(ceiling);

  // Linear LED strips running front-to-back along each aisle (matches hero inspiration photo!)
  const ledStripGeo = track(new THREE.BoxGeometry(0.14, 0.06, 21.5));
  const ledHousingGeo = track(new THREE.BoxGeometry(0.24, 0.1, 21.6));
  const stripXPositions = [-11.0, -6.5, -1.8, 2.8, 7.6, 11.4];
  const emissiveStrips: THREE.MeshStandardMaterial[] = [matLedWhite];

  stripXPositions.forEach((x) => {
    const housing = new THREE.Mesh(ledHousingGeo, matWallTrim);
    housing.position.set(x, WALL_H - 0.05, 0.5);
    root.add(housing);
    const strip = new THREE.Mesh(ledStripGeo, matLedWhite);
    strip.position.set(x, WALL_H - 0.11, 0.5);
    root.add(strip);
  });

  // Architectural square LED pendant frames over Fresh Produce (left foreground)
  const buildPendantFrame = (px: number, pz: number, size: number) => {
    const g = new THREE.Group();
    const y = 4.35;
    const barThick = 0.09;
    const matFrame = matWallTrim;
    const sides = [
      { pos: [0, y, -size / 2], dim: [size, barThick, barThick] },
      { pos: [0, y, size / 2], dim: [size, barThick, barThick] },
      { pos: [-size / 2, y, 0], dim: [barThick, barThick, size] },
      { pos: [size / 2, y, 0], dim: [barThick, barThick, size] },
    ];
    sides.forEach((s) => {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(s.dim[0], s.dim[1], s.dim[2])), matFrame);
      m.position.set(s.pos[0], s.pos[1], s.pos[2]);
      g.add(m);
      const glow = new THREE.Mesh(
        track(
          new THREE.BoxGeometry(
            s.dim[0] > s.dim[2] ? s.dim[0] - 0.12 : 0.04,
            0.025,
            s.dim[2] > s.dim[0] ? s.dim[2] - 0.12 : 0.04,
          ),
        ),
        matLedWarm,
      );
      glow.position.set(s.pos[0], y - 0.052, s.pos[2]);
      g.add(glow);
    });
    // Suspension cables
    [
      [-size / 2 + 0.12, -size / 2 + 0.12],
      [size / 2 - 0.12, -size / 2 + 0.12],
      [-size / 2 + 0.12, size / 2 - 0.12],
      [size / 2 - 0.12, size / 2 - 0.12],
    ].forEach(([cx, cz]) => {
      const cable = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, WALL_H - y, 6)), matChrome);
      cable.position.set(cx, y + (WALL_H - y) / 2, cz);
      g.add(cable);
    });
    g.position.set(px, 0, pz);
    root.add(g);
  };
  buildPendantFrame(-8.0, 2.2, 2.8);
  buildPendantFrame(-8.0, -2.8, 2.8);

  // ---- 2. OVERHEAD HANGING AISLE SIGNS ----
  const buildHangingAisleSign = (
    x: number,
    z: number,
    aisleNum: string,
    title: string,
    subtitle: string,
    accentHex: string,
  ) => {
    const tex = track(createAisleSignTexture(aisleNum, title, subtitle, accentHex, maxAniso));
    const matFace = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.38,
        emissive: 0x111514,
        emissiveIntensity: 0.25,
      }),
    );
    const body = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.6, 0.88, 0.09)),
      [matWallTrim, matWallTrim, matWallTrim, matWallTrim, matFace, matFace],
    );
    body.position.set(x, 3.65, z);
    root.add(body);

    [-0.95, 0.95].forEach((ox) => {
      const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 1.15, 6)), matWallTrim);
      rod.position.set(x + ox, 4.65, z);
      root.add(rod);
    });
  };

  buildHangingAisleSign(-8.0, 0.5, '1', 'Fresh Produce', 'Fruits · Greens · Organics', '#2F6F4E');
  buildHangingAisleSign(-9.6, -7.2, '2', 'Artisan Bakery', 'Sourdough · Baguettes · Pastry', '#C48A4B');
  buildHangingAisleSign(1.2, -7.5, '3', 'Dairy & Chilled', 'Milk · Yogurt · Butter · Juice', '#3C7FA8');
  buildHangingAisleSign(0.6, 1.4, '4', 'Pantry & Grains', 'Olive Oil · Pasta · Rice · Coffee', '#9A7B56');
  buildHangingAisleSign(7.6, 1.4, '5', 'Beverages', 'Sparkling · Cold Brew · Snacks', '#4A9E7E');

  // ---- 3. HELPER: BUILD REALISTIC 3D PRODUCT PACKAGING ----
  const createProductModel = (product: Product): THREE.Group => {
    const g = new THREE.Group();
    const labelMat = productLabelMats.get(product.id)!;
    const solidColorMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(product.primaryColor),
        roughness: product.shape === 'bottle' ? 0.22 : product.shape === 'tin' ? 0.28 : 0.65,
        metalness: product.shape === 'tin' ? 0.62 : 0.04,
      }),
    );
    const capMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(product.accentColor),
        roughness: 0.32,
        metalness: product.shape === 'tin' ? 0.72 : 0.12,
      }),
    );

    switch (product.shape) {
      case 'bottle': {
        const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.085, 0.31, 16)), solidColorMat);
        body.position.y = 0.155;
        g.add(body);
        const shoulder = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.08, 0.09, 16)), solidColorMat);
        shoulder.position.y = 0.35;
        g.add(shoulder);
        const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.04, 0.07, 14)), solidColorMat);
        neck.position.y = 0.43;
        g.add(neck);
        const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.041, 0.041, 0.045, 14)), capMat);
        cap.position.y = 0.48;
        g.add(cap);
        const label = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.0825, 0.084, 0.19, 16, 1, true)),
          labelMat,
        );
        label.position.y = 0.155;
        label.rotation.y = Math.PI;
        g.add(label);
        break;
      }
      case 'jar': {
        const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.095, 0.24, 16)), labelMat);
        body.position.y = 0.12;
        g.add(body);
        const rim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.088, 0.092, 0.025, 16)), matChrome);
        rim.position.y = 0.25;
        g.add(rim);
        const lid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.094, 0.094, 0.035, 16)), capMat);
        lid.position.y = 0.275;
        g.add(lid);
        break;
      }
      case 'tin': {
        const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.095, 0.29, 18)), labelMat);
        body.position.y = 0.145;
        g.add(body);
        const rimB = new THREE.Mesh(track(new THREE.CylinderGeometry(0.098, 0.098, 0.018, 18)), capMat);
        rimB.position.y = 0.009;
        g.add(rimB);
        const lid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.10, 0.10, 0.032, 18)), capMat);
        lid.position.y = 0.295;
        g.add(lid);
        break;
      }
      case 'bag': {
        const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.34, 0.12)), [
          solidColorMat,
          solidColorMat,
          capMat,
          solidColorMat,
          labelMat,
          labelMat,
        ]);
        body.position.y = 0.17;
        g.add(body);
        // Folded top crimp
        const crimp = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.032, 0.035)), capMat);
        crimp.position.y = 0.355;
        g.add(crimp);
        break;
      }
      case 'bar': {
        const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.12, 0.045)), [
          solidColorMat,
          solidColorMat,
          solidColorMat,
          solidColorMat,
          labelMat,
          labelMat,
        ]);
        body.position.y = 0.06;
        g.add(body);
        break;
      }
      case 'wedge': {
        const body = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.14, 0.13, 3)), solidColorMat);
        body.position.y = 0.065;
        body.rotation.y = Math.PI / 6;
        g.add(body);
        const tag = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.07, 0.015)), labelMat);
        tag.position.set(0, 0.07, 0.085);
        g.add(tag);
        break;
      }
      case 'loaf': {
        if (product.id === 'prod-french-baguette') {
          const bag = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.055, 0.34, 6, 12)), solidColorMat);
          bag.rotation.z = Math.PI / 2;
          bag.rotation.y = 0.2;
          bag.position.y = 0.06;
          g.add(bag);
        } else {
          const dome = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)), solidColorMat);
          dome.scale.set(1.1, 0.85, 0.9);
          dome.position.y = 0.015;
          g.add(dome);
          const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.06, 0.02)), labelMat);
          band.position.set(0, 0.045, 0.125);
          g.add(band);
        }
        break;
      }
      case 'fruit': {
        const radius = product.id === 'prod-broccoli' ? 0.095 : 0.075;
        const geom = track(new THREE.SphereGeometry(radius, 12, 10));
        // Cluster of 4 fruits neatly nested inside basket slot
        const offsets = [
          [-0.07, radius * 0.88, -0.05],
          [0.07, radius * 0.88, -0.05],
          [-0.07, radius * 0.88, 0.08],
          [0.07, radius * 0.88, 0.08],
          [0, radius * 1.9, 0.01],
        ];
        offsets.forEach(([ox, oy, oz], idx) => {
          const piece = new THREE.Mesh(geom, solidColorMat);
          piece.position.set(ox, oy, oz);
          if (product.id === 'prod-hass-avocados') piece.scale.set(0.82, 1.15, 0.82);
          if (idx === 4) piece.scale.multiplyScalar(0.95);
          g.add(piece);
        });
        break;
      }
      case 'box':
      default: {
        const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.34, 0.11)), [
          solidColorMat,
          solidColorMat,
          capMat,
          solidColorMat,
          labelMat,
          labelMat,
        ]);
        body.position.y = 0.17;
        g.add(body);
        break;
      }
    }

    g.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = !isSoftwareGl;
        c.receiveShadow = true;
      }
    });
    return g;
  };

  // ---- 4. DEPARTMENT 1: FRESH PRODUCE (Oak Tiered Islands) ----
  const buildProduceIsland = (
    cx: number,
    cz: number,
    assignedProducts: Product[],
  ) => {
    const islandW = 3.2;
    const islandD = 1.9;
    const group = new THREE.Group();

    // Base oak cabinet with inset kickplate
    const kick = new THREE.Mesh(track(new THREE.BoxGeometry(islandW - 0.16, 0.14, islandD - 0.16)), matWallTrim);
    kick.position.y = 0.07;
    group.add(kick);

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(islandW, 0.72, islandD)), matOak);
    base.position.y = 0.5;
    base.castShadow = !isSoftwareGl;
    base.receiveShadow = true;
    group.add(base);

    // Top raised rim framing produce crates
    const topDeck = new THREE.Mesh(track(new THREE.BoxGeometry(islandW + 0.1, 0.07, islandD + 0.1)), matOakLong);
    topDeck.position.y = 0.895;
    group.add(topDeck);

    // Center angled riser beam
    const riser = new THREE.Mesh(track(new THREE.BoxGeometry(islandW - 0.12, 0.24, 0.28)), matSteelDark);
    riser.position.y = 1.05;
    group.add(riser);

    // Overhead mini chalkboard price rail stand
    [-islandW / 2 + 0.2, islandW / 2 - 0.2].forEach((ox) => {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8)), matSteelDark);
      post.position.set(ox, 1.48, 0);
      group.add(post);
    });
    const banner = new THREE.Mesh(track(new THREE.BoxGeometry(islandW - 0.3, 0.26, 0.05)), matBrandGreen);
    banner.position.y = 1.92;
    group.add(banner);

    // Place wicker-toned oak crates with fresh produce clusters
    const crateMat = track(new THREE.MeshStandardMaterial({ color: 0x8b623b, roughness: 0.88 }));
    const slotCount = 3;
    const stepX = (islandW - 0.3) / slotCount;

    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < slotCount; i++) {
        const prod = assignedProducts[(i + (side === 1 ? 1 : 0)) % assignedProducts.length];
        const sx = -islandW / 2 + 0.15 + stepX * (i + 0.5);
        const sz = side * 0.48;

        const crate = new THREE.Mesh(track(new THREE.BoxGeometry(stepX - 0.12, 0.16, 0.66)), crateMat);
        crate.position.set(sx, 1.01, sz);
        crate.rotation.x = side * 0.14;
        group.add(crate);

        // Two neat fruit clusters per crate
        [-0.22, 0.22].forEach((fx) => {
          const item = createProductModel(prod);
          item.position.set(sx + fx, 1.07, sz);
          item.rotation.x = side * 0.14;
          group.add(item);

          const worldCenter = new THREE.Vector3(cx + sx + fx, 1.2, cz + sz);
          registerProductMesh(
            prod,
            item,
            worldCenter,
            new THREE.Vector3(side === 1 ? 0.5 : -0.5, 0.9, side * 1.9),
          );
        });
      }
    }

    group.position.set(cx, 0, cz);
    root.add(group);
    addContactShadow(cx, cz, islandW + 0.9, islandD + 0.9);
    colliders.push({
      minX: cx - islandW / 2 - 0.3,
      maxX: cx + islandW / 2 + 0.3,
      minZ: cz - islandD / 2 - 0.3,
      maxZ: cz + islandD / 2 + 0.3,
    });
  };

  const produceItems = PRODUCTS.filter((p) => p.department === 'produce');
  buildProduceIsland(-8.0, 2.2, produceItems.slice(0, 3));
  buildProduceIsland(-8.0, -2.5, produceItems.slice(2));

  // ---- 5. DEPARTMENT 2: ARTISAN BAKERY (Back-left Oak Counter + Glass Case) ----
  const buildBakeryCounter = () => {
    const cx = -9.6;
    const cz = -10.2;
    const w = 6.2;
    const d = 1.65;
    const group = new THREE.Group();

    // Warm timber lower counter
    const lower = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.95, d)), matOakLong);
    lower.position.y = 0.475;
    lower.castShadow = !isSoftwareGl;
    lower.receiveShadow = true;
    group.add(lower);

    // Dark slate worktop
    const top = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.12, 0.08, d + 0.12)), matSteelDark);
    top.position.y = 0.99;
    group.add(top);

    // Back warm display shelving unit behind counter
    const backCabinet = new THREE.Mesh(track(new THREE.BoxGeometry(w, 3.1, 0.55)), matOak);
    backCabinet.position.set(0, 1.55, -d / 2 - 0.35);
    group.add(backCabinet);

    // Warm glowing LED shelf canopy strips
    const warmLight = new THREE.Mesh(track(new THREE.BoxGeometry(w - 0.2, 0.06, 0.16)), matLedWarm);
    warmLight.position.set(0, 2.85, -d / 2 + 0.05);
    group.add(warmLight);

    // Clear angled glass sneeze guard showcase
    const glassTop = new THREE.Mesh(track(new THREE.BoxGeometry(w - 0.2, 0.03, 0.95)), matGlass);
    glassTop.position.set(0, 1.68, 0.05);
    glassTop.renderOrder = 4;
    group.add(glassTop);
    const glassFront = new THREE.Mesh(track(new THREE.BoxGeometry(w - 0.2, 0.65, 0.03)), matGlass);
    glassFront.position.set(0, 1.35, 0.52);
    glassFront.renderOrder = 4;
    group.add(glassFront);

    // Side chrome dividers
    [-w / 2 + 0.1, 0, w / 2 - 0.1].forEach((sx) => {
      const frame = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.68, 0.98)), matSteelDark);
      frame.position.set(sx, 1.36, 0.05);
      group.add(frame);
    });

    // Stock Bakery loaves, baguettes, croissants & seeded loaves
    const bakeryItems = PRODUCTS.filter((p) => p.department === 'bakery');
    bakeryItems.forEach((prod, idx) => {
      for (let copy = 0; copy < 3; copy++) {
        const px = -2.3 + idx * 1.5 + (copy - 1) * 0.42;
        const item = createProductModel(prod);
        item.position.set(px, 1.04, 0.05);
        group.add(item);

        // Also stock on back timber shelf for rich visual depth
        const backItem = createProductModel(prod);
        backItem.position.set(px, 1.92, -d / 2 - 0.05);
        group.add(backItem);

        const worldCenter = new THREE.Vector3(cx + px, 1.25, cz + 0.05);
        registerProductMesh(prod, item, worldCenter, new THREE.Vector3(0.3, 0.9, 2.8));
        registerProductMesh(prod, backItem, worldCenter, new THREE.Vector3(0.3, 0.9, 2.8));
      }
    });

    group.position.set(cx, 0, cz);
    root.add(group);
    addContactShadow(cx, cz, w + 0.6, d + 0.6);
    colliders.push({
      minX: cx - w / 2 - 0.25,
      maxX: cx + w / 2 + 0.25,
      minZ: cz - d / 2 - 0.7,
      maxZ: cz + d / 2 + 0.3,
    });
  };
  buildBakeryCounter();

  // ---- 6. DEPARTMENT 3: DAIRY & CHILLED (Glass-Door Eco Chillers on Back Wall) ----
  const buildDairyChillers = () => {
    const startX = -3.8;
    const cz = -10.8;
    const unitW = 3.1;
    const unitH = 2.85;
    const unitD = 1.25;
    const dairyItems = PRODUCTS.filter((p) => p.department === 'dairy');
    emissiveStrips.push(matLedCool);

    const interiorMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf4f8fa, roughness: 0.45, metalness: 0.05 }),
    );

    for (let u = 0; u < 3; u++) {
      const cx = startX + u * (unitW + 0.22) + unitW / 2;
      const g = new THREE.Group();

      // Stainless steel insulated housing
      const back = new THREE.Mesh(track(new THREE.BoxGeometry(unitW, unitH, 0.14)), interiorMat);
      back.position.set(0, unitH / 2, -unitD / 2 + 0.07);
      g.add(back);

      const bottom = new THREE.Mesh(track(new THREE.BoxGeometry(unitW, 0.48, unitD)), matSteelDark);
      bottom.position.set(0, 0.24, 0);
      g.add(bottom);

      const top = new THREE.Mesh(track(new THREE.BoxGeometry(unitW, 0.34, unitD)), matSteelDark);
      top.position.set(0, unitH - 0.17, 0);
      g.add(top);

      // Cool interior LED light bar
      const coolBar = new THREE.Mesh(track(new THREE.BoxGeometry(unitW - 0.2, 0.05, 0.12)), matLedCool);
      coolBar.position.set(0, unitH - 0.36, 0.35);
      g.add(coolBar);

      // Side walls
      [-unitW / 2 + 0.07, unitW / 2 - 0.07].forEach((sx) => {
        const s = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, unitH, unitD)), matSteelDark);
        s.position.set(sx, unitH / 2, 0);
        g.add(s);
      });

      // 3 interior shelves with chilled dairy products
      const shelfYs = [0.62, 1.24, 1.86];
      shelfYs.forEach((sy, sIdx) => {
        const shelf = new THREE.Mesh(track(new THREE.BoxGeometry(unitW - 0.24, 0.04, unitD - 0.22)), matChrome);
        shelf.position.set(0, sy, 0.04);
        g.add(shelf);

        const rail = new THREE.Mesh(track(new THREE.BoxGeometry(unitW - 0.24, 0.05, 0.02)), matPriceRail);
        rail.position.set(0, sy, unitD / 2 - 0.07);
        g.add(rail);

        const prodA = dairyItems[(u * 2 + sIdx) % dairyItems.length];
        const prodB = dairyItems[(u * 2 + sIdx + 1) % dairyItems.length];

        for (let slot = 0; slot < 6; slot++) {
          const prod = slot < 3 ? prodA : prodB;
          const px = -1.15 + slot * 0.46;
          const item = createProductModel(prod);
          item.position.set(px, sy + 0.02, 0.16);
          g.add(item);

          registerProductMesh(
            prod,
            item,
            new THREE.Vector3(cx + px, sy + 0.2, cz + 0.16),
            new THREE.Vector3(0, 0.55, 2.7),
          );
        }
      });

      // Twin glass doors with thin chrome handles
      [-unitW / 4, unitW / 4].forEach((dx) => {
        const door = new THREE.Mesh(
          track(new THREE.BoxGeometry(unitW / 2 - 0.12, unitH - 0.85, 0.025)),
          matGlass,
        );
        door.position.set(dx, unitH / 2 + 0.07, unitD / 2);
        door.renderOrder = 4;
        g.add(door);

        const handle = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.56, 0.06)), matChrome);
        handle.position.set(dx + (dx < 0 ? unitW / 4 - 0.16 : -unitW / 4 + 0.16), 1.38, unitD / 2 + 0.04);
        g.add(handle);
      });

      g.position.set(cx, 0, cz);
      root.add(g);
      colliders.push({
        minX: cx - unitW / 2 - 0.15,
        maxX: cx + unitW / 2 + 0.15,
        minZ: cz - unitD / 2 - 0.15,
        maxZ: cz + unitD / 2 + 0.28,
      });
    }
  };
  buildDairyChillers();

  // ---- 7. DEPARTMENTS 4 & 5: DOUBLE-SIDED MATTE STEEL GONDOLA AISLES ----
  const buildGondolaAisle = (
    cx: number,
    cz: number,
    lengthZ: number,
    aisleProducts: Product[],
  ) => {
    const gondolaW = 1.15;
    const gondolaH = 2.25;
    const g = new THREE.Group();

    // Central spine board
    const spine = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, gondolaH, lengthZ)), matSteelDark);
    spine.position.y = gondolaH / 2;
    spine.castShadow = !isSoftwareGl;
    spine.receiveShadow = true;
    g.add(spine);

    // Kickplate base
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(gondolaW, 0.18, lengthZ)), matSteelDark);
    base.position.y = 0.09;
    g.add(base);

    // Endcap warm oak accent panel
    [-lengthZ / 2, lengthZ / 2].forEach((ez) => {
      const end = new THREE.Mesh(track(new THREE.BoxGeometry(gondolaW, gondolaH, 0.09)), matOak);
      end.position.set(0, gondolaH / 2, ez);
      g.add(end);
    });

    // Top crown rail
    const crown = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.08, lengthZ + 0.1)), matSteelDark);
    crown.position.y = gondolaH + 0.04;
    g.add(crown);

    const shelfYs = [0.24, 0.78, 1.32, 1.84];
    const itemsPerSide = 10;

    shelfYs.forEach((sy, sIdx) => {
      [-1, 1].forEach((side) => {
        // Horizontal shelf deck
        const deck = new THREE.Mesh(
          track(new THREE.BoxGeometry((gondolaW - 0.1) / 2, 0.036, lengthZ - 0.08)),
          matSteelShelf,
        );
        deck.position.set(side * (gondolaW / 4 + 0.02), sy, 0);
        deck.receiveShadow = true;
        g.add(deck);

        // Front price rail strip
        const rail = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.02, 0.055, lengthZ - 0.1)),
          matPriceRail,
        );
        rail.position.set(side * (gondolaW / 2), sy, 0);
        g.add(rail);

        // Populate neatly aligned products along this shelf
        const stepZ = (lengthZ - 0.6) / itemsPerSide;
        for (let i = 0; i < itemsPerSide; i++) {
          const prodIndex = (sIdx + Math.floor(i / 2) + (side === 1 ? 0 : 2)) % aisleProducts.length;
          const prod = aisleProducts[prodIndex];
          const pz = -lengthZ / 2 + 0.3 + stepZ * (i + 0.5);
          const item = createProductModel(prod);
          item.position.set(side * 0.36, sy + 0.018, pz);
          item.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;
          g.add(item);

          registerProductMesh(
            prod,
            item,
            new THREE.Vector3(cx + side * 0.36, sy + 0.18, cz + pz),
            new THREE.Vector3(side * 2.15, 0.32, 0.85),
          );
        }
      });
    });

    g.position.set(cx, 0, cz);
    root.add(g);
    addContactShadow(cx, cz, gondolaW + 0.75, lengthZ + 0.65);
    colliders.push({
      minX: cx - gondolaW / 2 - 0.28,
      maxX: cx + gondolaW / 2 + 0.28,
      minZ: cz - lengthZ / 2 - 0.28,
      maxZ: cz + lengthZ / 2 + 0.28,
    });
  };

  const pantryProducts = PRODUCTS.filter((p) => p.department === 'pantry');
  const bevProducts = PRODUCTS.filter((p) => p.department === 'beverages');

  // Aisle 4: Pantry & Grains (2 facing gondolas forming an authentic walkable aisle)
  buildGondolaAisle(-1.8, -1.6, 7.6, pantryProducts);
  buildGondolaAisle(2.6, -1.6, 7.6, pantryProducts);

  // Aisle 5: Beverages & Snacks (2 facing gondolas)
  buildGondolaAisle(6.4, -1.6, 7.6, bevProducts);
  buildGondolaAisle(10.6, -1.6, 7.6, bevProducts);

  // ---- 8. CHECKOUT LANES (Realistic Conveyor, Scanner, Card Terminal, Signs) ----
  const matConveyor = track(
    new THREE.MeshStandardMaterial({ map: conveyorTex, roughness: 0.72, metalness: 0.05 }),
  );
  const buildCheckoutLane = (cx: number, cz: number, laneNum: string) => {
    const g = new THREE.Group();
    const counterW = 1.05;
    const counterL = 3.2;

    // Lower cabinet body
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(counterW, 0.88, counterL)), matSteelDark);
    body.position.y = 0.44;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;
    g.add(body);

    // Side oak accent panel
    const sideOak = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.62, counterL - 0.2)), matOak);
    sideOak.position.set(counterW / 2 + 0.01, 0.48, 0);
    g.add(sideOak);

    // Stainless top & black rubber conveyor belt
    const belt = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.04, 1.9)), matConveyor);
    belt.position.set(0, 0.9, -0.5);
    g.add(belt);

    const bagDeck = new THREE.Mesh(track(new THREE.BoxGeometry(counterW - 0.04, 0.04, 1.15)), matChrome);
    bagDeck.position.set(0, 0.9, 0.98);
    g.add(bagDeck);

    // Barcode scanner glass insert
    const scanner = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 0.045, 0.26)),
      track(new THREE.MeshStandardMaterial({ color: 0x0b1613, emissive: 0x1e604b, emissiveIntensity: 0.55 })),
    );
    scanner.position.set(-0.08, 0.9, 0.32);
    g.add(scanner);

    // Cashier POS touchscreen monitor & card payment terminal
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8)), matChrome);
    pole.position.set(-0.34, 1.16, 0.38);
    g.add(pole);
    const screen = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.26, 0.03)), matWallTrim);
    screen.position.set(-0.34, 1.42, 0.38);
    screen.rotation.y = 0.4;
    g.add(screen);

    const cardTerm = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.12, 0.2)), matWallTrim);
    cardTerm.position.set(0.32, 0.96, 0.46);
    cardTerm.rotation.x = -0.35;
    g.add(cardTerm);

    // Tall chrome lane pole with illuminated overhead Lane # sign
    const signPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 2.35, 10)), matChrome);
    signPole.position.set(-0.38, 2.02, 0.95);
    g.add(signPole);

    const laneTex = track(createLaneSignTexture(laneNum, maxAniso));
    const laneMat = track(
      new THREE.MeshStandardMaterial({
        map: laneTex,
        emissive: 0x0f4739,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      }),
    );
    const signBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.58, 0.58)), laneMat);
    signBox.position.set(-0.38, 3.2, 0.95);
    g.add(signBox);

    g.position.set(cx, 0, cz);
    root.add(g);
    addContactShadow(cx, cz, counterW + 0.7, counterL + 0.6);
    colliders.push({
      minX: cx - counterW / 2 - 0.3,
      maxX: cx + counterW / 2 + 0.3,
      minZ: cz - counterL / 2 - 0.3,
      maxZ: cz + counterL / 2 + 0.3,
    });
  };

  buildCheckoutLane(3.6, 6.8, '1');
  buildCheckoutLane(7.8, 6.8, '2');

  // ---- 9. SHOPPING CART CORRAL (Multi-Part Chrome Wire Carts near Entrance) ----
  const buildShoppingCart = (cx: number, cz: number, rotY = 0) => {
    const g = new THREE.Group();
    // Wheels (4 casters)
    const wheelGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12));
    const wheelMat = track(new THREE.MeshStandardMaterial({ color: 0x222625, roughness: 0.85 }));
    [
      [-0.24, 0.06, -0.34],
      [0.24, 0.06, -0.34],
      [-0.24, 0.06, 0.34],
      [0.24, 0.06, 0.34],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      g.add(w);
    });

    // Lower chassis frame
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.04, 0.74)), matChrome);
    base.position.y = 0.16;
    g.add(base);

    // Basket walls (thin wire-effect metallic frame)
    const basketBottom = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.03, 0.68)), matChrome);
    basketBottom.position.y = 0.48;
    g.add(basketBottom);

    const railGeo = track(new THREE.BoxGeometry(0.5, 0.03, 0.03));
    const sideRailGeo = track(new THREE.BoxGeometry(0.03, 0.03, 0.68));
    [0.64, 0.82].forEach((ry) => {
      const front = new THREE.Mesh(railGeo, matChrome);
      front.position.set(0, ry, -0.33);
      g.add(front);
      const back = new THREE.Mesh(railGeo, matChrome);
      back.position.set(0, ry, 0.33);
      g.add(back);
      const left = new THREE.Mesh(sideRailGeo, matChrome);
      left.position.set(-0.24, ry, 0);
      g.add(left);
      const right = new THREE.Mesh(sideRailGeo, matChrome);
      right.position.set(0.24, ry, 0);
      g.add(right);
    });

    // Upright struts & ergonomic SmartMart green push handle
    [-0.24, 0.24].forEach((sx) => {
      const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.82, 8)), matChrome);
      post.position.set(sx, 0.56, 0.36);
      g.add(post);
      const fpost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8)), matChrome);
      fpost.position.set(sx, 0.66, -0.33);
      g.add(fpost);
    });
    const handle = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.026, 0.026, 0.54, 12)),
      matBrandGreen,
    );
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.96, 0.41);
    g.add(handle);

    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    root.add(g);
    addContactShadow(cx, cz, 0.85, 1.05);
  };

  buildShoppingCart(-5.2, 8.2, 0.12);
  buildShoppingCart(-6.2, 8.2, 0.04);
  buildShoppingCart(-7.2, 8.2, -0.05);

  // ---- 10. ARCHITECTURAL POTTED INDOOR PLANTS (Entrance & Service Corners) ----
  const buildPlanter = (px: number, pz: number) => {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.38, 0.28, 0.62, 16)),
      track(new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.72 })),
    );
    pot.position.y = 0.31;
    pot.castShadow = !isSoftwareGl;
    g.add(pot);

    const soil = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 14)),
      track(new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 })),
    );
    soil.position.y = 0.61;
    g.add(soil);

    const trunk = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.045, 0.07, 1.05, 8)),
      track(new THREE.MeshStandardMaterial({ color: 0x5c4432, roughness: 0.9 })),
    );
    trunk.position.y = 1.08;
    g.add(trunk);

    const leafMat = track(new THREE.MeshStandardMaterial({ color: 0x2f6845, roughness: 0.78 }));
    const foliageOffsets = [
      [0, 1.72, 0, 0.42],
      [-0.24, 1.54, 0.16, 0.28],
      [0.24, 1.56, -0.14, 0.27],
      [0.12, 1.9, 0.14, 0.25],
      [-0.14, 1.84, -0.16, 0.24],
    ];
    foliageOffsets.forEach(([fx, fy, fz, r]) => {
      const puff = new THREE.Mesh(track(new THREE.IcosahedronGeometry(r, 1)), leafMat);
      puff.position.set(fx, fy, fz);
      g.add(puff);
    });

    g.position.set(px, 0, pz);
    root.add(g);
    addContactShadow(px, pz, 1.1, 1.1);
  };
  buildPlanter(-11.8, 11.4);
  buildPlanter(11.6, 11.4);
  buildPlanter(10.6, -10.2);

  // ---- 11. SUBTLE FOCUS RING (Shown when user clicks "Locate in 3D Store") ----
  const focusRing = new THREE.Mesh(
    track(new THREE.RingGeometry(0.28, 0.36, 32)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x155e4b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthTest: false,
      }),
    ),
  );
  focusRing.visible = false;
  focusRing.renderOrder = 20;
  root.add(focusRing);

  // ---- 12. LIGHTING RIG (Warm Key + Cool Sky Fill + Sunset/Night Modes) ----
  const hemiLight = new THREE.HemisphereLight(0xf3f7fa, 0xc9c4b8, 0.85);
  hemiLight.position.set(0, 12, 0);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff7e8, 1.35);
  keyLight.position.set(8, 14, 10);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 42;
  keyLight.shadow.camera.left = -16;
  keyLight.shadow.camera.right = 16;
  keyLight.shadow.camera.top = 15;
  keyLight.shadow.camera.bottom = -15;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xdbeaf7, 0.55);
  fillLight.position.set(-10, 8, -8);
  scene.add(fillLight);

  const bakeryWarmLight = new THREE.PointLight(0xffcb8c, 2.2, 9, 1.5);
  bakeryWarmLight.position.set(-9.6, 2.7, -9.2);
  scene.add(bakeryWarmLight);

  const dairyCoolLight = new THREE.PointLight(0xcbeeff, 2.1, 10, 1.5);
  dairyCoolLight.position.set(1.2, 2.7, -9.0);
  scene.add(dairyCoolLight);

  const applyPreset = (preset: LightingPreset) => {
    if (preset === 'daylight') {
      scene.background = new THREE.Color(0xeef1ee);
      scene.fog = new THREE.Fog(0xeef1ee, 42, 86);
      hemiLight.color.set(0xf3f7fa);
      hemiLight.groundColor.set(0xc9c4b8);
      hemiLight.intensity = 0.85;
      keyLight.color.set(0xfff7e8);
      keyLight.intensity = 1.35;
      fillLight.intensity = 0.55;
      matLedWhite.emissiveIntensity = 1.55;
      matLedWarm.emissiveIntensity = 1.5;
      matLedCool.emissiveIntensity = 1.35;
      bakeryWarmLight.intensity = 2.2;
      dairyCoolLight.intensity = 2.1;
    } else if (preset === 'evening') {
      scene.background = new THREE.Color(0xd7d4ce);
      scene.fog = new THREE.Fog(0xd7d4ce, 38, 82);
      hemiLight.color.set(0xe4d5c6);
      hemiLight.groundColor.set(0x6b6058);
      hemiLight.intensity = 0.55;
      keyLight.color.set(0xffcf99);
      keyLight.intensity = 0.95;
      fillLight.intensity = 0.3;
      matLedWhite.emissiveIntensity = 1.9;
      matLedWarm.emissiveIntensity = 2.2;
      matLedCool.emissiveIntensity = 1.7;
      bakeryWarmLight.intensity = 3.4;
      dairyCoolLight.intensity = 2.6;
    } else {
      scene.background = new THREE.Color(0x161c1d);
      scene.fog = new THREE.Fog(0x161c1d, 34, 76);
      hemiLight.color.set(0x4b6375);
      hemiLight.groundColor.set(0x1e2220);
      hemiLight.intensity = 0.38;
      keyLight.color.set(0xc9ddf2);
      keyLight.intensity = 0.42;
      fillLight.intensity = 0.18;
      matLedWhite.emissiveIntensity = 1.4;
      matLedWarm.emissiveIntensity = 2.4;
      matLedCool.emissiveIntensity = 2.1;
      bakeryWarmLight.intensity = 3.6;
      dairyCoolLight.intensity = 3.2;
    }
  };

  // ---- 11B. ANIMATED 3D OFFERS: Overhead Banner, Promo Totems, Deal Tags & Rotating Showcase ----
  const nowInit = Date.now();
  const soonestInit = getSoonestClosingOffer(nowInit);
  const bannerInitCountdown = soonestInit ? formatCountdown(soonestInit.endsAt, nowInit) : 'Closed';

  // 1) Suspended Overhead Live Offer Banner spanning the main entrance view
  const overheadBannerAsset = createOverheadOfferBannerTexture(
    'Up to 30% OFF Storewide',
    'Produce · Bakery · Dairy · Pantry · Cold Brew',
    bannerInitCountdown,
    maxAniso,
  );
  track(overheadBannerAsset.texture);
  const matOverheadBanner = track(
    new THREE.MeshStandardMaterial({
      map: overheadBannerAsset.texture,
      roughness: 0.36,
      emissive: 0x0d362b,
      emissiveIntensity: 0.32,
    }),
  );
  const overheadBanner = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.8, 1.05, 0.12)),
    [matWallTrim, matWallTrim, matWallTrim, matWallTrim, matOverheadBanner, matOverheadBanner],
  );
  overheadBanner.position.set(0.4, 3.85, 4.9);
  root.add(overheadBanner);
  [-2.1, 2.9].forEach((ox) => {
    const rod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 6)), matWallTrim);
    rod.position.set(ox, 4.78, 4.9);
    root.add(rod);
  });

  // 2) Live Digital Promo Totem Kiosks (display offer items, % OFF, live countdown & close time)
  interface LiveTotemHandle {
    canvas: HTMLCanvasElement;
    texture: THREE.CanvasTexture;
    offerId: string;
    title: string;
    itemsLine: string;
    discountLabel: string;
    aisleLabel: string;
    accentHex: string;
    endsAt: number;
  }
  const liveTotems: LiveTotemHandle[] = [];

  const activeOffersInit = getTodayOffers(getLiveOffersRegistry(), nowInit);
  const allOffersInit = getLiveOffersRegistry();
  const totemPlacements: Array<{ offerIndex: number; x: number; z: number; rotY: number }> = [
    { offerIndex: 0, x: -5.4, z: 4.5, rotY: 0.38 }, // Produce Deal
    { offerIndex: 3, x: 0.4, z: 3.1, rotY: 0.0 }, // Pantry Deal
    { offerIndex: 4, x: 8.5, z: 3.1, rotY: -0.22 }, // Beverages & Cacao Deal
  ];

  totemPlacements.forEach(({ offerIndex, x, z, rotY }) => {
    const offer = activeOffersInit[offerIndex] ?? allOffersInit[offerIndex];
    if (!offer) return;
    const offerProds = getOfferProducts(offer);
    const itemsLine = offerProds
      .slice(0, 2)
      .map((p) => p.name.split(' ').slice(0, 2).join(' '))
      .join(' · ');
    const aisleLabel = `Aisle ${offer.aisleNumber}`;
    const cd = formatCountdown(offer.endsAt, nowInit);
    const closeLbl = getOfferClosingLabel(offer.endsAt, nowInit);

    const screenAsset = createPromoTotemTexture(
      offer.title,
      itemsLine,
      offer.badgeText,
      cd,
      closeLbl,
      aisleLabel,
      offer.accentHex,
      maxAniso,
    );
    track(screenAsset.texture);

    const g = new THREE.Group();
    // Weighted brushed dark steel base plinth
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.08, 0.44)), matSteelDark);
    base.position.y = 0.04;
    g.add(base);

    // Sleek kiosk chassis
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 1.56, 0.14)), matWallTrim);
    body.position.y = 0.86;
    body.castShadow = !isSoftwareGl;
    g.add(body);

    // Thin accent edge strip on top
    const cap = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.86, 0.05, 0.16)),
      track(new THREE.MeshStandardMaterial({ color: new THREE.Color(offer.accentHex), roughness: 0.3 })),
    );
    cap.position.y = 1.66;
    g.add(cap);

    // Glowing digital display screen (front & back clickable -> opens featured offer product)
    const screenMat = track(
      new THREE.MeshStandardMaterial({
        map: screenAsset.texture,
        emissive: 0x222625,
        emissiveIntensity: 0.42,
        roughness: 0.25,
      }),
    );
    const screenFront = new THREE.Mesh(track(new THREE.PlaneGeometry(0.76, 1.06)), screenMat);
    screenFront.position.set(0, 1.06, 0.075);
    screenFront.userData.productId = offer.featuredProductId;
    screenFront.userData.productName = offer.title;
    raycastTargets.push(screenFront);
    g.add(screenFront);

    const screenBack = new THREE.Mesh(track(new THREE.PlaneGeometry(0.76, 1.06)), screenMat);
    screenBack.position.set(0, 1.06, -0.075);
    screenBack.rotation.y = Math.PI;
    screenBack.userData.productId = offer.featuredProductId;
    screenBack.userData.productName = offer.title;
    raycastTargets.push(screenBack);
    g.add(screenBack);

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    root.add(g);
    addContactShadow(x, z, 1.15, 0.7);
    colliders.push({ minX: x - 0.55, maxX: x + 0.55, minZ: z - 0.35, maxZ: z + 0.35 });

    liveTotems.push({
      canvas: screenAsset.canvas,
      texture: screenAsset.texture,
      offerId: offer.id,
      title: offer.title,
      itemsLine,
      discountLabel: offer.badgeText,
      aisleLabel,
      accentHex: offer.accentHex,
      endsAt: offer.endsAt,
    });
  });

  // 3) Animated Rotating Featured Deal Pedestal near center entrance court
  const heroOffer = allOffersInit[4] ?? allOffersInit[0];
  const heroProduct = PRODUCTS.find((p) => p.id === heroOffer.featuredProductId) ?? PRODUCTS[0];
  const pedestalGroup = new THREE.Group();
  const pedX = -2.9;
  const pedZ = 5.4;

  const pedBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.58, 0.64, 0.1, 24)),
    matSteelDark,
  );
  pedBase.position.y = 0.05;
  pedestalGroup.add(pedBase);

  const pedColumn = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.42, 0.46, 0.86, 24)),
    matOak,
  );
  pedColumn.position.y = 0.53;
  pedColumn.castShadow = !isSoftwareGl;
  pedestalGroup.add(pedColumn);

  const pedCap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 24)),
    matBrandGreen,
  );
  pedCap.position.y = 0.99;
  pedestalGroup.add(pedCap);

  const rotatingRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.48, 0.016, 10, 36)),
    track(new THREE.MeshBasicMaterial({ color: 0xf59e0b })),
  );
  rotatingRing.rotation.x = Math.PI / 2;
  rotatingRing.position.y = 1.03;
  pedestalGroup.add(rotatingRing);

  const featuredShowcaseModel = createProductModel(heroProduct);
  featuredShowcaseModel.scale.setScalar(1.85);
  featuredShowcaseModel.position.set(0, 1.15, 0);
  featuredShowcaseModel.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.userData.productId = heroProduct.id;
      c.userData.productName = heroProduct.name;
      raycastTargets.push(c);
    }
  });
  pedestalGroup.add(featuredShowcaseModel);

  const heroDealBadgeTex = track(createDealTagTexture(heroOffer.badgeText, maxAniso));
  const heroDealBadge = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.68, 0.25)),
    track(new THREE.MeshBasicMaterial({ map: heroDealBadgeTex, transparent: true, side: THREE.DoubleSide })),
  );
  heroDealBadge.position.set(0, 2.25, 0);
  pedestalGroup.add(heroDealBadge);

  pedestalGroup.position.set(pedX, 0, pedZ);
  root.add(pedestalGroup);
  addContactShadow(pedX, pedZ, 1.5, 1.5);
  colliders.push({ minX: pedX - 0.65, maxX: pedX + 0.65, minZ: pedZ - 0.65, maxZ: pedZ + 0.65 });

  // 4) Compact gently bobbing 3D "% OFF" tags above active department offer zones
  const floatingDealTags: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  const deptTagSpecs: Array<{ offer: (typeof allOffersInit)[number]; x: number; y: number; z: number }> = [
    { offer: allOffersInit[0], x: -8.0, y: 2.35, z: 2.2 }, // Produce
    { offer: allOffersInit[1], x: -9.6, y: 2.65, z: -9.2 }, // Bakery
    { offer: allOffersInit[2], x: 1.2, y: 3.15, z: -9.8 }, // Dairy
    { offer: allOffersInit[3], x: 0.4, y: 2.65, z: -1.6 }, // Pantry
    { offer: allOffersInit[4], x: 8.5, y: 2.65, z: -1.6 }, // Beverages
  ].filter((spec) => Boolean(spec.offer));
  deptTagSpecs.forEach(({ offer, x, y, z }, idx) => {
    const tex = track(createDealTagTexture(offer.badgeText, maxAniso));
    const mesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.86, 0.32)),
      track(
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          side: THREE.DoubleSide,
        }),
      ),
    );
    mesh.position.set(x, y, z);
    mesh.userData.productId = offer.featuredProductId;
    mesh.userData.productName = `${offer.badgeText} · ${offer.title}`;
    raycastTargets.push(mesh);
    root.add(mesh);
    floatingDealTags.push({ mesh, baseY: y, phase: idx * 1.15 });
  });

  // ---- 11C. ANIMATED PEOPLE: 2 CASHIERS & 10 WALKING SHOPPERS ----
  interface HumanRig {
    group: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    head: THREE.Group;
    basket?: THREE.Mesh;
  }

  const sharedSkinColors = [0xe8c4a0, 0xd9a77e, 0xc68a5e, 0x8d5a3b, 0xf0d2b6];
  const sharedPantsMat = track(
    new THREE.MeshStandardMaterial({ color: 0x262f33, roughness: 0.88 }),
  );
  const sharedHairColors = [0x1c1816, 0x3a2a20, 0x222024, 0x4b3523];
  const sharedShoeMat = track(new THREE.MeshStandardMaterial({ color: 0x161819, roughness: 0.85 }));

  const createHumanRig = (
    shirtHex: number,
    skinHex: number,
    hairHex: number,
    withApron: boolean,
    withBasket: boolean,
    heightScale = 1.0,
  ): HumanRig => {
    const group = new THREE.Group();
    const matSkin = track(new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.65 }));
    const matShirt = track(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.78 }));
    const matHair = track(new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.88 }));

    // Ground contact shadow under feet
    const footShadow = new THREE.Mesh(track(new THREE.PlaneGeometry(0.68, 0.68)), matShadowPlane);
    footShadow.rotation.x = -Math.PI / 2;
    footShadow.position.y = 0.015;
    group.add(footShadow);

    // Articulated legs pivoted at hip
    const makeLeg = (ox: number) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(ox, 0.78, 0);
      const thigh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.06, 0.72, 10)), sharedPantsMat);
      thigh.position.y = -0.36;
      thigh.castShadow = !isSoftwareGl;
      legPivot.add(thigh);
      const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.09, 0.21)), sharedShoeMat);
      shoe.position.set(0, -0.73, 0.045);
      legPivot.add(shoe);
      group.add(legPivot);
      return legPivot;
    };
    const leftLeg = makeLeg(-0.11);
    const rightLeg = makeLeg(0.11);

    // Torso
    const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.52, 0.22)), matShirt);
    torso.position.y = 1.04;
    torso.castShadow = !isSoftwareGl;
    group.add(torso);

    if (withApron) {
      const apron = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.32, 0.54, 0.04)),
        matBrandGreen,
      );
      apron.position.set(0, 0.88, 0.115);
      group.add(apron);
    }

    // Articulated arms pivoted at shoulders
    const makeArm = (ox: number) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(ox, 1.24, 0);
      const sleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.048, 0.46, 10)), matShirt);
      sleeve.position.y = -0.22;
      armPivot.add(sleeve);
      const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.052, 8, 8)), matSkin);
      hand.position.y = -0.46;
      armPivot.add(hand);
      group.add(armPivot);
      return armPivot;
    };
    const leftArm = makeArm(-0.24);
    const rightArm = makeArm(0.24);

    let basket: THREE.Mesh | undefined;
    if (withBasket) {
      basket = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.28, 0.19, 0.34)),
        matBrandGreen,
      );
      basket.position.set(0.02, -0.52, 0.1);
      rightArm.add(basket);
    }

    // Head + hair cap
    const head = new THREE.Group();
    head.position.set(0, 1.44, 0);
    const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 14, 12)), matSkin);
    skull.castShadow = !isSoftwareGl;
    head.add(skull);
    const hair = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      matHair,
    );
    hair.position.y = 0.015;
    head.add(hair);
    group.add(head);

    group.scale.setScalar(heightScale);
    root.add(group);
    return { group, leftLeg, rightLeg, leftArm, rightArm, head, basket };
  };

  // 2 Animated Cashiers standing behind Checkout Lanes 1 & 2
  const cashier1 = createHumanRig(0x155e4b, sharedSkinColors[1], sharedHairColors[0], true, false, 1.0);
  cashier1.group.position.set(2.58, 0, 6.95);
  cashier1.group.rotation.y = Math.PI / 2;

  const cashier2 = createHumanRig(0x155e4b, sharedSkinColors[2], sharedHairColors[1], true, false, 0.98);
  cashier2.group.position.set(6.78, 0, 6.95);
  cashier2.group.rotation.y = Math.PI / 2;

  // Waypoint-based continuous shopper loops (Bike/Car Parking -> Entrance -> Aisles -> Billing -> Exit)
  interface Waypoint {
    x: number;
    z: number;
    pauseSec?: number;
    lookAngle?: number; // Optional shelf-facing angle while paused
    showBasketAfter?: boolean;
  }

  interface ShopperAgent {
    rig: HumanRig;
    waypoints: Waypoint[];
    speed: number;
    totalCycleSec: number;
    phaseOffsetSec: number;
    segments: Array<{
      startTime: number;
      moveEnd: number;
      pauseEnd: number;
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
      lookAngle?: number;
      showBasket: boolean;
    }>;
  }

  const buildShopperAgent = (
    shirtHex: number,
    skinIdx: number,
    hairIdx: number,
    heightScale: number,
    speed: number,
    phaseOffsetSec: number,
    waypoints: Waypoint[],
  ): ShopperAgent => {
    const rig = createHumanRig(
      shirtHex,
      sharedSkinColors[skinIdx % sharedSkinColors.length],
      sharedHairColors[hairIdx % sharedHairColors.length],
      false,
      true,
      heightScale,
    );
    const segments: ShopperAgent['segments'] = [];
    let t = 0;
    let basketVisible = false;
    for (let i = 0; i < waypoints.length; i++) {
      const a = waypoints[i];
      const b = waypoints[(i + 1) % waypoints.length];
      if (a.showBasketAfter !== undefined) basketVisible = a.showBasketAfter;
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const moveDur = Math.max(0.25, dist / speed);
      const pauseDur = b.pauseSec ?? 0;
      segments.push({
        startTime: t,
        moveEnd: t + moveDur,
        pauseEnd: t + moveDur + pauseDur,
        fromX: a.x,
        fromZ: a.z,
        toX: b.x,
        toZ: b.z,
        lookAngle: b.lookAngle,
        showBasket: basketVisible,
      });
      t += moveDur + pauseDur;
    }
    return { rig, waypoints, speed, totalCycleSec: t, phaseOffsetSec, segments };
  };

  // All routes cleanly steer around produce islands (-8±1.6, 2.2/-2.5), gondolas (-1.8, 2.6, 6.4, 10.6),
  // totems (-5.4,4.5 / 0.4,3.1 / 8.5,3.1), pedestal (-2.9,5.4), and checkout lanes (3.6,6.8 / 7.8,6.8).
  const shopperRoutes: Waypoint[][] = [
    // Route 0: Bike Parking -> Produce -> Checkout Lane 1 -> Bike Parking
    [
      { x: -10.4, z: 24.4, showBasketAfter: false },
      { x: -1.1, z: 21.8 },
      { x: -0.6, z: 14.5 },
      { x: -0.8, z: 9.2, showBasketAfter: true },
      { x: -4.2, z: 8.6 },
      { x: -4.4, z: 2.2, pauseSec: 2.6, lookAngle: -Math.PI / 2 },
      { x: -4.4, z: -6.8 },
      { x: 4.55, z: -6.8 },
      { x: 4.55, z: 4.6 },
      { x: 4.55, z: 6.95, pauseSec: 3.4, lookAngle: -Math.PI / 2 },
      { x: 4.55, z: 10.2, showBasketAfter: false },
      { x: -0.5, z: 14.5 },
      { x: -1.1, z: 21.8 },
    ],
    // Route 1: Car Parking -> Bakery -> Dairy -> Checkout Lane 2 -> Car Parking
    [
      { x: 9.8, z: 24.6, showBasketAfter: false },
      { x: 1.0, z: 21.6 },
      { x: 0.7, z: 14.4 },
      { x: -1.0, z: 8.8, showBasketAfter: true },
      { x: -11.4, z: 6.5 },
      { x: -11.4, z: -6.8 },
      { x: -9.6, z: -7.8, pauseSec: 2.5, lookAngle: Math.PI },
      { x: 1.2, z: -8.6, pauseSec: 2.8, lookAngle: Math.PI },
      { x: 12.1, z: -6.8 },
      { x: 12.1, z: 4.8 },
      { x: 8.75, z: 6.95, pauseSec: 3.6, lookAngle: -Math.PI / 2 },
      { x: 8.75, z: 10.4, showBasketAfter: false },
      { x: 0.8, z: 14.4 },
      { x: 1.1, z: 21.6 },
    ],
    // Route 2: Car Parking -> Pantry Aisle (from north) -> Checkout Lane 1 -> Car Parking
    [
      { x: 5.8, z: 24.8, showBasketAfter: false },
      { x: 0.8, z: 18.8 },
      { x: 0.2, z: 12.2, showBasketAfter: true },
      { x: 4.55, z: 3.2 },
      { x: 4.55, z: -2.0, pauseSec: 2.4, lookAngle: -Math.PI / 2 },
      { x: 4.55, z: -6.4 },
      { x: 0.4, z: -6.4 },
      { x: 0.4, z: -1.4, pauseSec: 2.6, lookAngle: Math.PI / 2 },
      { x: 0.4, z: -6.4 },
      { x: 4.55, z: -6.4 },
      { x: 4.55, z: 6.95, pauseSec: 3.2, lookAngle: -Math.PI / 2 },
      { x: 4.55, z: 10.6, showBasketAfter: false },
      { x: 0.4, z: 14.5 },
      { x: 0.9, z: 21.0 },
    ],
    // Route 3: Bike Parking -> Beverages -> Checkout Lane 2 -> Bike Parking
    [
      { x: -6.8, z: 24.5, showBasketAfter: false },
      { x: -0.9, z: 18.6 },
      { x: 0.4, z: 12.0, showBasketAfter: true },
      { x: 4.65, z: 3.2 },
      { x: 4.65, z: -1.2, pauseSec: 2.3, lookAngle: Math.PI / 2 },
      { x: 4.65, z: -6.6 },
      { x: 8.5, z: -6.6 },
      { x: 8.5, z: -1.8, pauseSec: 2.6, lookAngle: -Math.PI / 2 },
      { x: 8.5, z: -6.6 },
      { x: 12.2, z: -6.6 },
      { x: 12.2, z: 4.6 },
      { x: 8.75, z: 6.95, pauseSec: 3.5, lookAngle: -Math.PI / 2 },
      { x: 8.75, z: 10.6, showBasketAfter: false },
      { x: -0.4, z: 14.6 },
      { x: -0.9, z: 21.2 },
    ],
    // Route 4: Produce Browser looping smoothly around fresh produce islands
    [
      { x: -12.6, z: 22.8, showBasketAfter: false },
      { x: -1.2, z: 19.4 },
      { x: -0.6, z: 13.8, showBasketAfter: true },
      { x: -4.2, z: 9.0 },
      { x: -11.0, z: 7.4 },
      { x: -11.0, z: 2.0, pauseSec: 2.4, lookAngle: Math.PI / 2 },
      { x: -11.0, z: -2.6, pauseSec: 2.2, lookAngle: Math.PI / 2 },
      { x: -4.6, z: -6.4 },
      { x: -4.6, z: 0.4, pauseSec: 2.0, lookAngle: -Math.PI / 2 },
      { x: 4.55, z: 4.8 },
      { x: 4.55, z: 6.95, pauseSec: 3.0, lookAngle: -Math.PI / 2 },
      { x: 0.6, z: 11.4, showBasketAfter: false },
      { x: -0.8, z: 15.8 },
      { x: -1.4, z: 21.0 },
    ],
  ];

  const shopperAgents: ShopperAgent[] = [
    buildShopperAgent(0x3a6fa8, 0, 0, 1.0, 1.38, 0, shopperRoutes[0]),
    buildShopperAgent(0xc8524b, 1, 1, 0.94, 1.32, 14, shopperRoutes[0]),
    buildShopperAgent(0x455a64, 2, 2, 1.02, 1.35, 6, shopperRoutes[1]),
    buildShopperAgent(0xd49442, 3, 0, 0.96, 1.28, 22, shopperRoutes[1]),
    buildShopperAgent(0x52796f, 4, 3, 1.0, 1.42, 4, shopperRoutes[2]),
    buildShopperAgent(0x7c4d6e, 1, 1, 0.95, 1.3, 18, shopperRoutes[2]),
    buildShopperAgent(0x2f4858, 0, 2, 1.04, 1.36, 9, shopperRoutes[3]),
    buildShopperAgent(0xb5654d, 2, 3, 0.93, 1.31, 25, shopperRoutes[3]),
    buildShopperAgent(0x4a7c59, 4, 1, 0.98, 1.34, 11, shopperRoutes[4]),
    buildShopperAgent(0x5a6b8c, 3, 0, 1.01, 1.39, 29, shopperRoutes[4]),
  ];

  // Live animation & 1-second countdown redraw hook
  let lastCountdownSec = -1;
  const updateOffersAnimation = (elapsedSec: number, nowMs: number): boolean => {
    // Smooth showcase product turntable rotation + subtle gentle hover
    featuredShowcaseModel.rotation.y = elapsedSec * 0.85;
    featuredShowcaseModel.position.y = 1.18 + Math.sin(elapsedSec * 2.1) * 0.06;
    rotatingRing.rotation.z = elapsedSec * 0.4;
    heroDealBadge.position.y = 2.26 + Math.sin(elapsedSec * 2.4) * 0.05;

    // Gentle floating motion on aisle offer badges
    for (const tag of floatingDealTags) {
      tag.mesh.position.y = tag.baseY + Math.sin(elapsedSec * 1.9 + tag.phase) * 0.07;
    }

    // Subtle cashier scanning arm & head motion at Billing Lanes 1 & 2
    cashier1.rightArm.rotation.x = -0.75 + Math.sin(elapsedSec * 2.8) * 0.25;
    cashier1.leftArm.rotation.x = -0.55 + Math.cos(elapsedSec * 2.2) * 0.16;
    cashier1.head.rotation.y = Math.sin(elapsedSec * 0.9) * 0.22;

    cashier2.rightArm.rotation.x = -0.72 + Math.sin(elapsedSec * 2.5 + 1.4) * 0.24;
    cashier2.leftArm.rotation.x = -0.52 + Math.cos(elapsedSec * 2.1 + 1.1) * 0.16;
    cashier2.head.rotation.y = Math.sin(elapsedSec * 0.85 + 2.0) * 0.24;

    // Continuous shopper walking, picking & checkout queue loop
    for (let i = 0; i < shopperAgents.length; i++) {
      const s = shopperAgents[i];
      const localT = (elapsedSec + s.phaseOffsetSec) % s.totalCycleSec;
      let seg = s.segments[0];
      for (let j = 0; j < s.segments.length; j++) {
        if (localT <= s.segments[j].pauseEnd) {
          seg = s.segments[j];
          break;
        }
      }

      if (s.rig.basket) {
        s.rig.basket.visible = seg.showBasket;
      }

      if (localT <= seg.moveEnd) {
        const dur = Math.max(0.01, seg.moveEnd - seg.startTime);
        const u = Math.min(1, (localT - seg.startTime) / dur);
        const px = seg.fromX + (seg.toX - seg.fromX) * u;
        const pz = seg.fromZ + (seg.toZ - seg.fromZ) * u;
        const dx = seg.toX - seg.fromX;
        const dz = seg.toZ - seg.fromZ;
        s.rig.group.position.set(px, 0, pz);
        if (dx * dx + dz * dz > 0.0001) {
          s.rig.group.rotation.y = Math.atan2(dx, dz);
        }
        const stride = elapsedSec * s.speed * 5.2 + i * 0.9;
        const swing = Math.sin(stride) * 0.42;
        s.rig.leftLeg.rotation.x = swing;
        s.rig.rightLeg.rotation.x = -swing;
        s.rig.leftArm.rotation.x = -swing * 0.65;
        s.rig.rightArm.rotation.x = seg.showBasket ? -0.22 : swing * 0.65;
        s.rig.head.rotation.y = Math.sin(elapsedSec * 1.1 + i) * 0.08;
      } else {
        // Paused at shelf picking items or at billing counter paying
        s.rig.group.position.set(seg.toX, 0, seg.toZ);
        if (seg.lookAngle !== undefined) {
          s.rig.group.rotation.y = seg.lookAngle;
        }
        s.rig.leftLeg.rotation.x = 0;
        s.rig.rightLeg.rotation.x = 0;
        s.rig.leftArm.rotation.x = -0.35 + Math.sin(elapsedSec * 2.2 + i) * 0.14;
        s.rig.rightArm.rotation.x = -0.28 + Math.cos(elapsedSec * 2.4 + i) * 0.1;
        s.rig.head.rotation.y = Math.sin(elapsedSec * 1.4 + i) * 0.18;
      }
    }

    // Update live countdown textures once per second
    const currentSec = Math.floor(nowMs / 1000);
    if (currentSec !== lastCountdownSec) {
      lastCountdownSec = currentSec;
      const soonest = getSoonestClosingOffer(nowMs);
      const bannerCd = soonest ? formatCountdown(soonest.endsAt, nowMs) : 'Closed';
      drawOverheadOfferBanner(
        overheadBannerAsset.canvas,
        'Up to 30% OFF Storewide',
        'Produce · Bakery · Dairy · Pantry · Cold Brew',
        bannerCd,
      );
      overheadBannerAsset.texture.needsUpdate = true;

      for (const totem of liveTotems) {
        drawPromoTotemCanvas(
          totem.canvas,
          totem.title,
          totem.itemsLine,
          totem.discountLabel,
          formatCountdown(totem.endsAt, nowMs),
          getOfferClosingLabel(totem.endsAt, nowMs),
          totem.aisleLabel,
          totem.accentHex,
        );
        totem.texture.needsUpdate = true;
      }
      return true;
    }
    return false;
  };

  applyPreset('daylight');
  scene.add(root);

  return {
    root,
    raycastTargets,
    productAnchors,
    colliders,
    lightingRig: { applyPreset },
    focusRing,
    updateOffersAnimation,
    disposables,
  };
}
