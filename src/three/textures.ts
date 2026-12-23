import * as THREE from 'three';
import { Product } from '../types/store';

/** Helper to configure standard procedural albedo texture */
function finalizeAlbedo(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Helper to configure linear data texture (bump / roughness) */
function finalizeData(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Polished architectural terrazzo supermarket floor (albedo + roughness + bump) */
export function createTerrazzoFloorTextures(maxAniso: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Base warm-neutral light gray tile
  ctx.fillStyle = '#E4E5E1';
  ctx.fillRect(0, 0, size, size);

  // Subtle tile checkerboard tonal variation (2x2 large tiles)
  const tile = size / 2;
  const tileColors = ['#E3E4E0', '#DCDEE0', '#DDDFDB', '#E5E6E2'];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillStyle = tileColors[r * 2 + c];
      ctx.fillRect(c * tile, r * tile, tile, tile);
    }
  }

  // Terrazzo mineral flecks (deterministic pseudo-random)
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const fleckColors = ['#C4C6C1', '#AEAFAA', '#F2F3F0', '#8F9591', '#D0C7B9'];
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 0.8 + rand() * 3.0;
    ctx.fillStyle = fleckColors[Math.floor(rand() * fleckColors.length)];
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * (0.5 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp subtle grout seams
  ctx.strokeStyle = 'rgba(130, 134, 130, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, size, size);
  ctx.beginPath();
  ctx.moveTo(tile, 0);
  ctx.lineTo(tile, size);
  ctx.moveTo(0, tile);
  ctx.lineTo(size, tile);
  ctx.stroke();

  // Roughness map (polished tiles with matte grout seams)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#383838'; // ~0.22 roughness for polished terrazzo sheen
  rctx.fillRect(0, 0, size, size);
  rctx.strokeStyle = '#C8C8C8'; // rough grout lines
  rctx.lineWidth = 4;
  rctx.strokeRect(0, 0, size, size);
  rctx.beginPath();
  rctx.moveTo(tile, 0);
  rctx.lineTo(tile, size);
  rctx.moveTo(0, tile);
  rctx.lineTo(size, tile);
  rctx.stroke();

  return {
    map: finalizeAlbedo(colorCanvas, maxAniso, 12, 10),
    roughnessMap: finalizeData(roughCanvas, 12, 10),
  };
}

/** Natural warm oak wood plank texture for produce islands & bakery counters */
export function createOakWoodTexture(maxAniso: number, repeatX = 2, repeatY = 1) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C49A6C';
  ctx.fillRect(0, 0, w, h);

  let seed = 109;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Horizontal planks
  const planks = 4;
  const ph = h / planks;
  for (let p = 0; p < planks; p++) {
    const shade = (rand() - 0.5) * 14;
    ctx.fillStyle = `rgb(${194 + shade}, ${152 + shade * 0.8}, ${106 + shade * 0.6})`;
    ctx.fillRect(0, p * ph, w, ph);

    // Fine wood grain fibers
    for (let g = 0; g < 60; g++) {
      ctx.strokeStyle = `rgba(92, 60, 32, ${0.06 + rand() * 0.1})`;
      ctx.lineWidth = 0.8 + rand() * 1.4;
      ctx.beginPath();
      const y = p * ph + rand() * ph;
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) {
        ctx.lineTo(x, y + Math.sin(x * 0.02 + g) * 2.5);
      }
      ctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(72, 46, 22, 0.45)';
    ctx.fillRect(0, p * ph, w, 2);
  }

  return finalizeAlbedo(canvas, maxAniso, repeatX, repeatY);
}

/** Acoustic architectural concrete wall panel texture */
export function createWallPanelTexture(maxAniso: number, repeatX = 6, repeatY = 2) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EFEFED';
  ctx.fillRect(0, 0, size, size);

  let seed = 77;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = `rgba(180, 182, 178, ${rand() * 0.12})`;
    ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2);
  }

  // Subtle vertical seam
  ctx.fillStyle = 'rgba(150, 154, 150, 0.25)';
  ctx.fillRect(0, 0, 2, size);
  ctx.fillRect(size / 2, 0, 2, size);

  return finalizeAlbedo(canvas, maxAniso, repeatX, repeatY);
}

/** Overhead directional hanging aisle sign texture */
export function createAisleSignTexture(
  aisleNumber: string,
  title: string,
  subtitle: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 180;
  const ctx = canvas.getContext('2d')!;

  // Matte architectural charcoal body
  ctx.fillStyle = '#181E1C';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top accent bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, canvas.width, 10);

  // Aisle number box on left
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 84px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(aisleNumber, 72, 96);

  // Thin vertical separator
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(130, 34, 2, 112);

  // Main department title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(title, 158, 76);

  // Subtitle
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText(subtitle, 158, 122);

  return finalizeAlbedo(canvas, maxAniso);
}

/** Crisp supermarket price tag rail running along the front edge of shelves */
export function createPriceRailTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E2422';
  ctx.fillRect(0, 0, 512, 48);

  // White price tags spaced evenly
  const tags = 8;
  const step = 512 / tags;
  for (let i = 0; i < tags; i++) {
    const x = i * step + 6;
    ctx.fillStyle = '#FAFAF7';
    ctx.fillRect(x, 6, step - 12, 36);
    // Tiny green strip at top of tag
    ctx.fillStyle = i % 3 === 0 ? '#155E4B' : '#C83E37';
    ctx.fillRect(x, 6, step - 12, 7);
    // Tiny price lines
    ctx.fillStyle = '#141918';
    ctx.fillRect(x + 6, 19, step - 34, 5);
    ctx.fillStyle = '#555C59';
    ctx.fillRect(x + 6, 29, step - 24, 4);
  }

  return finalizeAlbedo(canvas, maxAniso, 2, 1);
}

/** Branded front label CanvasTexture for each 3D product on shelves */
export function createProductLabelTexture(product: Product, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // Primary packaging color
  ctx.fillStyle = product.primaryColor;
  ctx.fillRect(0, 0, 256, 320);

  // Clean horizontal accent band
  ctx.fillStyle = product.accentColor;
  ctx.fillRect(0, 224, 256, 96);

  // Top minimal stripe
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 0, 256, 14);

  // Brand name
  ctx.fillStyle = product.textColor;
  ctx.globalAlpha = 0.78;
  ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(product.brand.toUpperCase(), 128, 52);
  ctx.globalAlpha = 1;

  // Center emblem / minimal graphic
  ctx.strokeStyle = product.textColor;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 126, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Product name wrapped cleanly to 2 lines
  ctx.fillStyle = product.textColor;
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  const words = product.name.split(' ');
  const line1 = words.slice(0, 2).join(' ');
  const line2 = words.slice(2, 4).join(' ');
  ctx.fillText(line1, 128, 122);
  if (line2) {
    ctx.fillText(line2, 128, 152);
  }

  // Price & weight in bottom accent band
  const v0 = product.variants[0];
  ctx.fillStyle =
    product.accentColor === '#155E4B' ||
    product.accentColor === '#1E5B70' ||
    product.accentColor === '#1E4638' ||
    product.accentColor === '#1E4F7A' ||
    product.accentColor === '#2B6CB0' ||
    product.accentColor === '#2B231D' ||
    product.accentColor === '#1E2421' ||
    product.accentColor === '#8B5A2B' ||
    product.accentColor === '#7B4B23' ||
    product.accentColor === '#4A7C44' ||
    product.accentColor === '#4A9E5B'
      ? '#FFFFFF'
      : '#141918';

  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillText(`₹${v0.priceINR}`, 128, 264);
  ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(v0.weightText, 128, 294);

  return finalizeAlbedo(canvas, maxAniso);
}

/** Main SmartMart storefront architectural signage */
export function createBrandWallSignTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#155E4B';
  ctx.fillRect(0, 0, 1024, 240);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 112px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SmartMart', 512, 102);

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '500 32px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Fresh Market  ·  Artisan Bakery  ·  Daily Essentials', 512, 178);

  return finalizeAlbedo(canvas, maxAniso);
}

/** Rubber checkout conveyor belt texture */
export function createConveyorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#202423';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  return finalizeAlbedo(canvas, maxAniso, 1, 3);
}

/** Soft radial contact shadow sprite texture for grounding carts & islands */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(15, 20, 18, 0.32)');
  grad.addColorStop(0.65, 'rgba(15, 20, 18, 0.12)');
  grad.addColorStop(1, 'rgba(15, 20, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Checkout Lane overhead illuminated number sign */
export function createLaneSignTexture(laneNum: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#155E4B';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 34px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CHECKOUT', 128, 72);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 116px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(laneNum, 128, 178);

  return finalizeAlbedo(canvas, maxAniso);
}

/** Subtle sunlit street/building backdrop visible outside the glass entrance doors */
export function createExteriorSkyTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#9EC4E0');
  grad.addColorStop(0.55, '#DCE9F2');
  grad.addColorStop(1, '#F2F3EE');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Soft distant modern city blocks
  const buildings = [
    { x: 10, w: 72, h: 120, c: '#C6D2DA' },
    { x: 96, w: 94, h: 155, c: '#B9C7D1' },
    { x: 210, w: 68, h: 105, c: '#CAD5DC' },
    { x: 300, w: 108, h: 165, c: '#B4C3CE' },
    { x: 425, w: 78, h: 130, c: '#C1CED7' },
  ];
  buildings.forEach((b) => {
    ctx.fillStyle = b.c;
    ctx.fillRect(b.x, 220 - b.h, b.w, b.h + 36);
  });

  // Soft green tree tops along sidewalk horizon
  ctx.fillStyle = '#86A888';
  for (let x = 24; x < 512; x += 68) {
    ctx.beginPath();
    ctx.arc(x, 225, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#E0E1DC';
  ctx.fillRect(0, 232, 512, 24);

  return finalizeAlbedo(canvas, maxAniso);
}

/** Draw/update live digital promotional totem screen showing offer title, items, % OFF, and live countdown */
export function drawPromoTotemCanvas(
  canvas: HTMLCanvasElement,
  title: string,
  itemsLine: string,
  discountLabel: string,
  countdownText: string,
  closingTimeText: string,
  aisleLabel: string,
  accentHex: string,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  // Clean high-contrast architectural background
  ctx.fillStyle = '#141918';
  ctx.fillRect(0, 0, w, h);

  // Top accent ribbon
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, w, 16);

  // Quiet top header
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SMARTMART  ·  ${aisleLabel.toUpperCase()}`, w / 2, 56);

  // Big bold discount figure
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 84px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(discountLabel, w / 2, 158);

  // Thin divider
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(44, 198, w - 88, 2);

  // Offer title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(title, w / 2, 246);

  // Featured items
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
  ctx.fillText(itemsLine, w / 2, 286);

  // Countdown box
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(38, 326, w - 76, 124, 14);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText('OFFER CLOSES IN', w / 2, 360);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 48px "IBM Plex Mono", monospace';
  ctx.fillText(countdownText, w / 2, 412);

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '500 19px "DM Sans", system-ui, sans-serif';
  ctx.fillText(closingTimeText, w / 2, 482);
}

export function createPromoTotemTexture(
  title: string,
  itemsLine: string,
  discountLabel: string,
  countdownText: string,
  closingTimeText: string,
  aisleLabel: string,
  accentHex: string,
  maxAniso: number,
): { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 512;
  drawPromoTotemCanvas(
    canvas,
    title,
    itemsLine,
    discountLabel,
    countdownText,
    closingTimeText,
    aisleLabel,
    accentHex,
  );
  const texture = finalizeAlbedo(canvas, maxAniso);
  return { texture, canvas };
}

/** Suspended overhead promotional offer banner above center aisle */
export function drawOverheadOfferBanner(
  canvas: HTMLCanvasElement,
  headline: string,
  subline: string,
  countdownText: string,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#155E4B';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText('LIVE STORE OFFERS', 42, 54);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 48px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(headline, 42, 112);

  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText(subline, 42, 152);

  // Right-hand countdown panel
  ctx.fillStyle = '#141918';
  ctx.beginPath();
  ctx.roundRect(w - 320, 30, 278, h - 60, 12);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#5BD3A8';
  ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText('NEXT DEAL CLOSES IN', w - 181, 68);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px "IBM Plex Mono", monospace';
  ctx.fillText(countdownText, w - 181, 124);
}

export function createOverheadOfferBannerTexture(
  headline: string,
  subline: string,
  countdownText: string,
  maxAniso: number,
): { texture: THREE.CanvasTexture; canvas: HTMLCanvasElement } {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 186;
  drawOverheadOfferBanner(canvas, headline, subline, countdownText);
  const texture = finalizeAlbedo(canvas, maxAniso);
  return { texture, canvas };
}

/** Crisp compact floating offer badge above deal shelves */
export function createDealTagTexture(label: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C83E37';
  ctx.beginPath();
  ctx.roundRect(4, 4, 248, 88, 18);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 76, 14);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 50);

  return finalizeAlbedo(canvas, maxAniso);
}

/** Realistic weathered asphalt texture for outdoor parking campus */
export function createAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3B4042';
  ctx.fillRect(0, 0, size, size);

  let seed = 313;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2200; i++) {
    const shade = 48 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 3})`;
    ctx.fillRect(rand() * size, rand() * size, 1.5 + rand() * 2, 1.5 + rand() * 2);
  }
  return finalizeAlbedo(canvas, maxAniso, 14, 10);
}

/** Architectural parking zone pole signboard texture (Bike vs Car) */
export function createParkingSignTexture(
  symbolText: string,
  title: string,
  subtitle: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141918';
  ctx.fillRect(0, 0, 512, 240);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 18);

  // Left circular badge
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(92, 128, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbolText, 92, 130);

  // Right text
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 40px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(title, 174, 106);

  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '500 24px "DM Sans", system-ui, sans-serif';
  ctx.fillText(subtitle, 174, 158);

  return finalizeAlbedo(canvas, maxAniso);
}

/** Bold exterior storefront fascia sign over the glass supermarket entrance */
export function createExteriorFasciaTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 180;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#155E4B';
  ctx.fillRect(0, 0, 1024, 180);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 92px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SmartMart 3D', 512, 78);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '500 26px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Supermarket · Bakery · Fresh Produce · Free Parking', 512, 138);

  return finalizeAlbedo(canvas, maxAniso);
}


