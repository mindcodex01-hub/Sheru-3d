import * as THREE from 'three';

export interface ProceduralTexturePack {
  marble: THREE.CanvasTexture;
  marbleBump: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  brick: THREE.CanvasTexture;
  buildingWindowDay: THREE.CanvasTexture;
  buildingWindowNight: THREE.CanvasTexture;
  helipad: THREE.CanvasTexture;
  basketball: THREE.CanvasTexture;
  football: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sandstone: THREE.CanvasTexture;
  mansionSign: THREE.CanvasTexture;
  schoolSign: THREE.CanvasTexture;
  ghopSign: THREE.CanvasTexture;
  gunShopSign: THREE.CanvasTexture;
  clubSign: THREE.CanvasTexture;
  cashBillTex: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalize(
  c: HTMLCanvasElement,
  maxAniso: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = Math.min(8, maxAniso);
  t.needsUpdate = true;
  return t;
}

export function createProceduralTextures(maxAniso: number): ProceduralTexturePack {
  const all: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // Cream Marble Stone for Sheru Mansion
  const [mCan, mCtx] = makeCanvas(512, 512);
  mCtx.fillStyle = '#f1eadc';
  mCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    mCtx.strokeStyle = `rgba(195, 180, 152, ${0.12 + Math.random() * 0.14})`;
    mCtx.lineWidth = 1 + Math.random() * 2;
    mCtx.beginPath();
    mCtx.moveTo(x, y);
    mCtx.bezierCurveTo(x + 40, y + 18, x + 80, y - 16, x + 120, y + 25);
    mCtx.stroke();
  }
  mCtx.strokeStyle = 'rgba(160, 142, 112, 0.35)';
  mCtx.lineWidth = 2;
  for (let y = 0; y <= 512; y += 64) {
    mCtx.beginPath();
    mCtx.moveTo(0, y);
    mCtx.lineTo(512, y);
    mCtx.stroke();
  }
  for (let row = 0; row < 8; row++) {
    const off = row % 2 === 0 ? 0 : 64;
    for (let x = off; x < 512; x += 128) {
      mCtx.beginPath();
      mCtx.moveTo(x, row * 64);
      mCtx.lineTo(x, (row + 1) * 64);
      mCtx.stroke();
    }
  }
  const marble = reg(finalize(mCan, maxAniso, true, 3, 2));

  // Marble bump map
  const [mbCan, mbCtx] = makeCanvas(256, 256);
  mbCtx.fillStyle = '#e0e0e0';
  mbCtx.fillRect(0, 0, 256, 256);
  mbCtx.strokeStyle = '#606060';
  mbCtx.lineWidth = 3;
  for (let y = 0; y <= 256; y += 32) {
    mbCtx.beginPath();
    mbCtx.moveTo(0, y);
    mbCtx.lineTo(256, y);
    mbCtx.stroke();
  }
  const marbleBump = reg(finalize(mbCan, maxAniso, false, 3, 2));

  // Asphalt Road Texture
  const [aCan, aCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#2d3138';
  aCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const v = 35 + Math.floor(Math.random() * 28);
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    aCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // White road edges
  aCtx.fillStyle = '#e5e7eb';
  aCtx.fillRect(14, 0, 8, 512);
  aCtx.fillRect(490, 0, 8, 512);
  // Center dashed yellow line
  aCtx.fillStyle = '#f59e0b';
  for (let y = 0; y < 512; y += 96) {
    aCtx.fillRect(250, y, 12, 54);
  }
  const asphalt = reg(finalize(aCan, maxAniso, true, 1, 16));

  // Sidewalk paver texture
  const [swCan, swCtx] = makeCanvas(256, 256);
  swCtx.fillStyle = '#c8c2b4';
  swCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      const shade = 186 + Math.floor(Math.random() * 24);
      swCtx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 12})`;
      swCtx.fillRect(i * 32 + 1, j * 32 + 1, 30, 30);
    }
  }
  const sidewalk = reg(finalize(swCan, maxAniso, true, 24, 24));

  // Lush Grass
  const [gCan, gCtx] = makeCanvas(512, 512);
  gCtx.fillStyle = '#4e7e3c';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    const g = 105 + Math.floor(Math.random() * 48);
    gCtx.fillStyle = `rgb(${Math.floor(g * 0.56)}, ${g}, ${Math.floor(g * 0.42)})`;
    gCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 5);
  }
  const grass = reg(finalize(gCan, maxAniso, true, 28, 28));

  // Brick / school accent
  const [bCan, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#c4a484';
  bCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const off = (row % 2) * 16;
    for (let col = -1; col < 10; col++) {
      const r = 165 + Math.floor(Math.random() * 25);
      const gr = 92 + Math.floor(Math.random() * 20);
      const bl = 68 + Math.floor(Math.random() * 14);
      bCtx.fillStyle = `rgb(${r},${gr},${bl})`;
      bCtx.fillRect(col * 32 + off + 1, row * 16 + 1, 30, 14);
    }
  }
  const brick = reg(finalize(bCan, maxAniso, true, 4, 2));

  // Delhi Building Windows (Day)
  const [wdCan, wdCtx] = makeCanvas(256, 512);
  wdCtx.fillStyle = '#d7d2c8';
  wdCtx.fillRect(0, 0, 256, 512);
  for (let r = 0; r < 12; r++) {
    for (let c = 0; c < 6; c++) {
      const lit = Math.random();
      wdCtx.fillStyle = lit > 0.6 ? '#4a7b9d' : lit > 0.25 ? '#2f4e68' : '#1f3344';
      wdCtx.fillRect(10 + c * 40, 14 + r * 42, 26, 28);
      wdCtx.fillStyle = 'rgba(255,255,255,0.22)';
      wdCtx.fillRect(12 + c * 40, 16 + r * 42, 8, 22);
    }
  }
  const buildingWindowDay = reg(finalize(wdCan, maxAniso, true, 1, 1));

  // Night emissive windows
  const [wnCan, wnCtx] = makeCanvas(256, 512);
  wnCtx.fillStyle = '#000000';
  wnCtx.fillRect(0, 0, 256, 512);
  for (let r = 0; r < 12; r++) {
    for (let c = 0; c < 6; c++) {
      if (Math.random() > 0.42) {
        wnCtx.fillStyle = Math.random() > 0.35 ? '#ffd485' : '#9ee7ff';
        wnCtx.fillRect(10 + c * 40, 14 + r * 42, 26, 28);
      }
    }
  }
  const buildingWindowNight = reg(finalize(wnCan, maxAniso, true, 1, 1));

  // Helipad Texture
  const [hCan, hCtx] = makeCanvas(512, 512);
  hCtx.fillStyle = '#2b3038';
  hCtx.fillRect(0, 0, 512, 512);
  hCtx.strokeStyle = '#facc15';
  hCtx.lineWidth = 18;
  hCtx.beginPath();
  hCtx.arc(256, 256, 210, 0, Math.PI * 2);
  hCtx.stroke();
  hCtx.strokeStyle = '#ffffff';
  hCtx.lineWidth = 12;
  hCtx.beginPath();
  hCtx.arc(256, 256, 178, 0, Math.PI * 2);
  hCtx.stroke();
  hCtx.fillStyle = '#facc15';
  hCtx.fillRect(164, 128, 42, 256);
  hCtx.fillRect(306, 128, 42, 256);
  hCtx.fillRect(164, 234, 184, 44);
  const helipad = reg(finalize(hCan, maxAniso, true, 1, 1));
  helipad.wrapS = THREE.ClampToEdgeWrapping;
  helipad.wrapT = THREE.ClampToEdgeWrapping;

  // Basketball court
  const [bbCan, bbCtx] = makeCanvas(512, 256);
  bbCtx.fillStyle = '#2e6f95';
  bbCtx.fillRect(0, 0, 512, 256);
  bbCtx.fillStyle = '#c45b33';
  bbCtx.fillRect(20, 20, 472, 216);
  bbCtx.strokeStyle = '#ffffff';
  bbCtx.lineWidth = 5;
  bbCtx.strokeRect(20, 20, 472, 216);
  bbCtx.beginPath();
  bbCtx.moveTo(256, 20);
  bbCtx.lineTo(256, 236);
  bbCtx.stroke();
  bbCtx.beginPath();
  bbCtx.arc(256, 128, 34, 0, Math.PI * 2);
  bbCtx.stroke();
  bbCtx.strokeRect(20, 88, 72, 80);
  bbCtx.strokeRect(420, 88, 72, 80);
  const basketball = reg(finalize(bbCan, maxAniso, true, 1, 1));
  basketball.wrapS = THREE.ClampToEdgeWrapping;
  basketball.wrapT = THREE.ClampToEdgeWrapping;

  // Football pitch
  const [fbCan, fbCtx] = makeCanvas(512, 320);
  for (let i = 0; i < 10; i++) {
    fbCtx.fillStyle = i % 2 === 0 ? '#2f7d32' : '#388e3c';
    fbCtx.fillRect(i * 51.2, 0, 52, 320);
  }
  fbCtx.strokeStyle = 'rgba(255,255,255,0.9)';
  fbCtx.lineWidth = 4;
  fbCtx.strokeRect(18, 18, 476, 284);
  fbCtx.beginPath();
  fbCtx.moveTo(256, 18);
  fbCtx.lineTo(256, 302);
  fbCtx.stroke();
  fbCtx.beginPath();
  fbCtx.arc(256, 160, 40, 0, Math.PI * 2);
  fbCtx.stroke();
  fbCtx.strokeRect(18, 96, 62, 128);
  fbCtx.strokeRect(432, 96, 62, 128);
  const football = reg(finalize(fbCan, maxAniso, true, 1, 1));
  football.wrapS = THREE.ClampToEdgeWrapping;
  football.wrapT = THREE.ClampToEdgeWrapping;

  // Soft Radial Contact Shadow
  const [csCan, csCtx] = makeCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = reg(finalize(csCan, maxAniso, true, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // Red/Warm Sandstone for India Gate Monument
  const [sCan, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#c89b6e';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 800; i++) {
    const shade = 155 + Math.floor(Math.random() * 48);
    sCtx.fillStyle = `rgba(${shade}, ${Math.floor(shade * 0.76)}, ${Math.floor(shade * 0.54)}, 0.4)`;
    sCtx.fillRect(Math.random() * 256, Math.random() * 256, 8, 4);
  }
  const sandstone = reg(finalize(sCan, maxAniso, true, 2, 2));

  // Sheru Bhai Golden Signage
  const [msCan, msCtx] = makeCanvas(1024, 192);
  msCtx.fillStyle = '#181411';
  msCtx.fillRect(0, 0, 1024, 192);
  msCtx.strokeStyle = '#d4af37';
  msCtx.lineWidth = 10;
  msCtx.strokeRect(10, 10, 1004, 172);
  msCtx.fillStyle = '#f7d560';
  msCtx.font = 'bold 92px Georgia, serif';
  msCtx.textAlign = 'center';
  msCtx.textBaseline = 'middle';
  msCtx.fillText('SHERU BHAI MANSION', 512, 98);
  const mansionSign = reg(finalize(msCan, maxAniso, true, 1, 1));
  mansionSign.wrapS = THREE.ClampToEdgeWrapping;
  mansionSign.wrapT = THREE.ClampToEdgeWrapping;

  // Tigeren Academy Signage
  const [scCan, scCtx] = makeCanvas(1024, 192);
  scCtx.fillStyle = '#0f2947';
  scCtx.fillRect(0, 0, 1024, 192);
  scCtx.strokeStyle = '#facc15';
  scCtx.lineWidth = 10;
  scCtx.strokeRect(10, 10, 1004, 172);
  scCtx.fillStyle = '#ffffff';
  scCtx.font = 'bold 82px -apple-system, sans-serif';
  scCtx.textAlign = 'center';
  scCtx.textBaseline = 'middle';
  scCtx.fillText('TIGEREN MODERN ACADEMY', 512, 98);
  const schoolSign = reg(finalize(scCan, maxAniso, true, 1, 1));
  schoolSign.wrapS = THREE.ClampToEdgeWrapping;
  schoolSign.wrapT = THREE.ClampToEdgeWrapping;

  // Ghop Ghop International HQ Signage
  const [ggCan, ggCtx] = makeCanvas(1024, 192);
  ggCtx.fillStyle = '#082032';
  ggCtx.fillRect(0, 0, 1024, 192);
  ggCtx.strokeStyle = '#22d3ee';
  ggCtx.lineWidth = 10;
  ggCtx.strokeRect(10, 10, 1004, 172);
  ggCtx.fillStyle = '#e0f2fe';
  ggCtx.font = 'bold 68px -apple-system, sans-serif';
  ggCtx.textAlign = 'center';
  ggCtx.textBaseline = 'middle';
  ggCtx.fillText('GHOP GHOP INTERNATIONAL', 512, 98);
  const ghopSign = reg(finalize(ggCan, maxAniso, true, 1, 1));
  ghopSign.wrapS = THREE.ClampToEdgeWrapping;
  ghopSign.wrapT = THREE.ClampToEdgeWrapping;

  // Royal Arms Luxury Gun Shop Signage
  const [gsCan, gsCtx] = makeCanvas(1024, 192);
  gsCtx.fillStyle = '#180d0d';
  gsCtx.fillRect(0, 0, 1024, 192);
  gsCtx.strokeStyle = '#d4af37';
  gsCtx.lineWidth = 10;
  gsCtx.strokeRect(10, 10, 1004, 172);
  gsCtx.fillStyle = '#facc15';
  gsCtx.font = 'bold 72px Georgia, serif';
  gsCtx.textAlign = 'center';
  gsCtx.textBaseline = 'middle';
  gsCtx.fillText('ROYAL ARMS · GUN SHOP', 512, 98);
  const gunShopSign = reg(finalize(gsCan, maxAniso, true, 1, 1));
  gunShopSign.wrapS = THREE.ClampToEdgeWrapping;
  gunShopSign.wrapT = THREE.ClampToEdgeWrapping;

  // Crown Gold Club & Pub Signage
  const [clCan, clCtx] = makeCanvas(1024, 192);
  clCtx.fillStyle = '#1b0729';
  clCtx.fillRect(0, 0, 1024, 192);
  clCtx.strokeStyle = '#e879f9';
  clCtx.lineWidth = 10;
  clCtx.strokeRect(10, 10, 1004, 172);
  clCtx.fillStyle = '#f5d0fe';
  clCtx.font = 'bold 74px -apple-system, sans-serif';
  clCtx.textAlign = 'center';
  clCtx.textBaseline = 'middle';
  clCtx.fillText('CROWN GOLD CLUB & PUB', 512, 98);
  const clubSign = reg(finalize(clCan, maxAniso, true, 1, 1));
  clubSign.wrapS = THREE.ClampToEdgeWrapping;
  clubSign.wrapT = THREE.ClampToEdgeWrapping;

  // Stylized fluttering cash bill texture
  const [cbCan, cbCtx] = makeCanvas(256, 128);
  cbCtx.fillStyle = '#2d7a47';
  cbCtx.fillRect(0, 0, 256, 128);
  cbCtx.strokeStyle = '#c8f7d6';
  cbCtx.lineWidth = 8;
  cbCtx.strokeRect(8, 8, 240, 112);
  cbCtx.fillStyle = '#1d5230';
  cbCtx.beginPath();
  cbCtx.arc(128, 64, 34, 0, Math.PI * 2);
  cbCtx.fill();
  cbCtx.fillStyle = '#d4af37';
  cbCtx.font = 'bold 42px Georgia, serif';
  cbCtx.textAlign = 'center';
  cbCtx.textBaseline = 'middle';
  cbCtx.fillText('$', 128, 66);
  const cashBillTex = reg(finalize(cbCan, maxAniso, true, 1, 1));
  cashBillTex.wrapS = THREE.ClampToEdgeWrapping;
  cashBillTex.wrapT = THREE.ClampToEdgeWrapping;

  // Water ripple pattern
  const [wtCan, wtCtx] = makeCanvas(256, 256);
  wtCtx.fillStyle = '#20a4c4';
  wtCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    wtCtx.strokeStyle = `rgba(180, 245, 255, ${0.15 + Math.random() * 0.25})`;
    wtCtx.lineWidth = 2;
    wtCtx.beginPath();
    wtCtx.ellipse(Math.random() * 256, Math.random() * 256, 18 + Math.random() * 24, 5 + Math.random() * 7, 0.2, 0, Math.PI * 2);
    wtCtx.stroke();
  }
  const waterNormal = reg(finalize(wtCan, maxAniso, true, 3, 3));

  return {
    marble,
    marbleBump,
    asphalt,
    sidewalk,
    grass,
    brick,
    buildingWindowDay,
    buildingWindowNight,
    helipad,
    basketball,
    football,
    contactShadow,
    sandstone,
    mansionSign,
    schoolSign,
    ghopSign,
    gunShopSign,
    clubSign,
    cashBillTex,
    waterNormal,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
