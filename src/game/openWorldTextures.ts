import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRough: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  streetCourtMap: THREE.CanvasTexture;
  graffitiMuralMap: THREE.CanvasTexture;
  woodFloorMap: THREE.CanvasTexture;
  stuccoMap: THREE.CanvasTexture;
  buildingGlassMap: THREE.CanvasTexture;
  buildingGlassEmissive: THREE.CanvasTexture;
  oceanNormalMap: THREE.CanvasTexture;
  grassLawnMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finishTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  srgb: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(4, anisotropy);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export function createOpenWorldTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(4, maxAnisotropy));

  // 1. Crisp PBR Asphalt Road + Roughness (subtle aggregate & tire sheen)
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#252932';
  actx.fillRect(0, 0, 512, 512);
  const arng = makeRng(101);
  for (let i = 0; i < 16000; i++) {
    const x = arng() * 512;
    const y = arng() * 512;
    const v = 26 + Math.floor(arng() * 34);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    actx.fillRect(x, y, 2, 2);
  }
  // Subtle longitudinal tire wear bands
  const wear = actx.createLinearGradient(0, 0, 512, 0);
  wear.addColorStop(0.0, 'rgba(0,0,0,0.22)');
  wear.addColorStop(0.18, 'rgba(0,0,0,0.0)');
  wear.addColorStop(0.30, 'rgba(18,22,28,0.28)');
  wear.addColorStop(0.50, 'rgba(0,0,0,0.02)');
  wear.addColorStop(0.70, 'rgba(18,22,28,0.28)');
  wear.addColorStop(0.82, 'rgba(0,0,0,0.0)');
  wear.addColorStop(1.0, 'rgba(0,0,0,0.22)');
  actx.fillStyle = wear;
  actx.fillRect(0, 0, 512, 512);

  const aRoughCanvas = document.createElement('canvas');
  aRoughCanvas.width = 256;
  aRoughCanvas.height = 256;
  const arctx = aRoughCanvas.getContext('2d')!;
  arctx.fillStyle = '#bdbdbd';
  arctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 135 + Math.floor(arng() * 95);
    arctx.fillStyle = `rgb(${v},${v},${v})`;
    arctx.fillRect(arng() * 256, arng() * 256, 2, 2);
  }
  // Glossy damp tire tracks (GTA 6 Vice City coastal sheen!)
  const rwear = arctx.createLinearGradient(0, 0, 256, 0);
  rwear.addColorStop(0.2, 'rgba(200,200,200,0)');
  rwear.addColorStop(0.32, 'rgba(75,75,75,0.45)');
  rwear.addColorStop(0.5, 'rgba(200,200,200,0)');
  rwear.addColorStop(0.68, 'rgba(75,75,75,0.45)');
  rwear.addColorStop(0.8, 'rgba(200,200,200,0)');
  arctx.fillStyle = rwear;
  arctx.fillRect(0, 0, 256, 256);

  // 2. Warm Coastal Terrazzo Sidewalk
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 512;
  swCanvas.height = 512;
  const sctx = swCanvas.getContext('2d')!;
  sctx.fillStyle = '#c8c2b8';
  sctx.fillRect(0, 0, 512, 512);
  const srng = makeRng(202);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const shade = 186 + Math.floor(srng() * 22);
      sctx.fillStyle = `rgb(${shade + 4},${shade},${shade - 6})`;
      sctx.fillRect(c * 64 + 2, r * 64 + 2, 60, 60);
    }
  }
  for (let i = 0; i < 6000; i++) {
    const v = 150 + Math.floor(srng() * 75);
    sctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.35)`;
    sctx.fillRect(srng() * 512, srng() * 512, 2, 2);
  }

  // 3. Urban Street Football Court (painted weathered teal/coral concrete!)
  const scCanvas = document.createElement('canvas');
  scCanvas.width = 1024;
  scCanvas.height = 1024;
  const cctx = scCanvas.getContext('2d')!;
  cctx.fillStyle = '#1d3c47';
  cctx.fillRect(0, 0, 1024, 1024);
  // Warm sunset terracotta outer border apron
  cctx.fillStyle = '#c95c3f';
  cctx.fillRect(0, 0, 1024, 92);
  cctx.fillRect(0, 932, 1024, 92);
  cctx.fillRect(0, 0, 92, 1024);
  cctx.fillRect(932, 0, 92, 1024);
  // Concrete grit & shoe scuffs
  const crng = makeRng(303);
  for (let i = 0; i < 24000; i++) {
    const x = crng() * 1024;
    const y = crng() * 1024;
    const light = crng() > 0.5;
    cctx.fillStyle = light ? 'rgba(255,248,232,0.06)' : 'rgba(5,12,18,0.11)';
    cctx.fillRect(x, y, 2 + crng() * 2, 2);
  }
  // Subtle geometric street court blocks
  cctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
  cctx.fillRect(92, 92, 840, 150);
  cctx.fillRect(92, 782, 840, 150);
  // Crisp painted chalk street lines
  cctx.strokeStyle = 'rgba(248,250,252,0.92)';
  cctx.lineWidth = 10;
  cctx.strokeRect(92, 92, 840, 840);
  // Halfway line
  cctx.beginPath();
  cctx.moveTo(92, 512);
  cctx.lineTo(932, 512);
  cctx.stroke();
  // Bold golden center street circle + custom crest ring
  cctx.strokeStyle = '#fbbf24';
  cctx.lineWidth = 10;
  cctx.beginPath();
  cctx.arc(512, 512, 118, 0, Math.PI * 2);
  cctx.stroke();
  cctx.fillStyle = 'rgba(251,191,36,0.18)';
  cctx.beginPath();
  cctx.arc(512, 512, 112, 0, Math.PI * 2);
  cctx.fill();
  cctx.fillStyle = '#fef3c7';
  cctx.font = 'bold 42px sans-serif';
  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';
  cctx.fillText('PALM CAGE', 512, 492);
  cctx.font = 'bold 26px sans-serif';
  cctx.fillStyle = '#38bdf8';
  cctx.fillText('STREET 1V1', 512, 536);
  // Goal arcs
  cctx.strokeStyle = 'rgba(248,250,252,0.92)';
  cctx.lineWidth = 10;
  cctx.beginPath();
  cctx.arc(512, 92, 165, 0, Math.PI);
  cctx.stroke();
  cctx.beginPath();
  cctx.arc(512, 932, 165, Math.PI, Math.PI * 2);
  cctx.stroke();
  // Corner scuff accents
  for (let i = 0; i < 42; i++) {
    cctx.strokeStyle = 'rgba(12,18,24,0.22)';
    cctx.lineWidth = 2;
    const sx = 120 + crng() * 784;
    const sy = 120 + crng() * 784;
    cctx.beginPath();
    cctx.moveTo(sx, sy);
    cctx.lineTo(sx + (crng() - 0.5) * 45, sy + (crng() - 0.5) * 28);
    cctx.stroke();
  }

  // 4. Street Art Mural Backdrop Wall
  const grCanvas = document.createElement('canvas');
  grCanvas.width = 1024;
  grCanvas.height = 512;
  const gctx = grCanvas.getContext('2d')!;
  const gg = gctx.createLinearGradient(0, 0, 1024, 512);
  gg.addColorStop(0.0, '#1e1b4b');
  gg.addColorStop(0.38, '#e11d48');
  gg.addColorStop(0.72, '#f59e0b');
  gg.addColorStop(1.0, '#0891b2');
  gctx.fillStyle = gg;
  gctx.fillRect(0, 0, 1024, 512);
  // Bold graphic street chevrons
  gctx.fillStyle = 'rgba(15,23,42,0.55)';
  gctx.beginPath();
  gctx.moveTo(0, 512);
  gctx.lineTo(340, 140);
  gctx.lineTo(540, 512);
  gctx.closePath();
  gctx.fill();
  gctx.strokeStyle = '#fef08a';
  gctx.lineWidth = 14;
  gctx.beginPath();
  gctx.arc(760, 220, 120, 0, Math.PI * 2);
  gctx.stroke();
  gctx.fillStyle = '#ffffff';
  gctx.font = '900 italic 118px sans-serif';
  gctx.textAlign = 'center';
  gctx.textBaseline = 'middle';
  gctx.fillText('STREET', 512, 225);
  gctx.fillStyle = '#fde047';
  gctx.font = '900 italic 78px sans-serif';
  gctx.fillText('LEGENDS · PALM AVE', 512, 345);

  // 5. Warm Oak Herringbone Interior Floor
  const wdCanvas = document.createElement('canvas');
  wdCanvas.width = 512;
  wdCanvas.height = 512;
  const wctx = wdCanvas.getContext('2d')!;
  const wrng = makeRng(404);
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 4; c++) {
      const off = (r % 2) * 64;
      const base = 138 + Math.floor(wrng() * 28);
      wctx.fillStyle = `rgb(${base + 22},${base - 6},${base - 44})`;
      wctx.fillRect((c * 128 + off) % 512, r * 32, 126, 30);
      wctx.strokeStyle = 'rgba(55,34,18,0.35)';
      wctx.lineWidth = 1.5;
      wctx.strokeRect((c * 128 + off) % 512, r * 32, 126, 30);
    }
  }

  // 6. Travertine / Architectural Stucco Wall
  const stCanvas = document.createElement('canvas');
  stCanvas.width = 256;
  stCanvas.height = 256;
  const stctx = stCanvas.getContext('2d')!;
  stctx.fillStyle = '#ebe4d8';
  stctx.fillRect(0, 0, 256, 256);
  const strng = makeRng(505);
  for (let i = 0; i < 5500; i++) {
    const v = 212 + Math.floor(strng() * 34);
    stctx.fillStyle = `rgba(${v},${v - 5},${v - 14},0.4)`;
    stctx.fillRect(strng() * 256, strng() * 256, 2, 1.5);
  }

  // 7. Skyline Glass Tower Facade + Warm Evening Emissive Map
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = 512;
  bgCanvas.height = 512;
  const bctx = bgCanvas.getContext('2d')!;
  const beCanvas = document.createElement('canvas');
  beCanvas.width = 512;
  beCanvas.height = 512;
  const bectx = beCanvas.getContext('2d')!;
  bctx.fillStyle = '#1b2838';
  bctx.fillRect(0, 0, 512, 512);
  bectx.fillStyle = '#000000';
  bectx.fillRect(0, 0, 512, 512);
  const brng = makeRng(606);
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 8; c++) {
      const lit = brng() > 0.42;
      const warm = brng() > 0.35;
      bctx.fillStyle = lit ? (warm ? '#4a6278' : '#355068') : '#16202e';
      bctx.fillRect(c * 64 + 6, r * 32 + 5, 52, 22);
      if (lit) {
        const bright = 0.55 + brng() * 0.45;
        bectx.fillStyle = warm
          ? `rgba(255, 206, 138, ${bright.toFixed(2)})`
          : `rgba(148, 214, 255, ${(bright * 0.72).toFixed(2)})`;
        bectx.fillRect(c * 64 + 8, r * 32 + 7, 48, 18);
      }
    }
  }

  // 8. Ocean Normal Map
  const onCanvas = document.createElement('canvas');
  onCanvas.width = 256;
  onCanvas.height = 256;
  const octx = onCanvas.getContext('2d')!;
  const oImg = octx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const nx = Math.sin(u * 4 + Math.cos(v * 3)) * 0.25 + Math.sin(u * 9 - v * 5) * 0.1;
      const ny = Math.cos(v * 5 + Math.sin(u * 2)) * 0.25 + Math.cos(v * 8 + u * 4) * 0.1;
      const idx = (y * 256 + x) * 4;
      oImg.data[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      oImg.data[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      oImg.data[idx + 2] = 240;
      oImg.data[idx + 3] = 255;
    }
  }
  octx.putImageData(oImg, 0, 0);

  // 9. Coastal Lawn Grass
  const glCanvas = document.createElement('canvas');
  glCanvas.width = 256;
  glCanvas.height = 256;
  const glctx = glCanvas.getContext('2d')!;
  glctx.fillStyle = '#2d5e24';
  glctx.fillRect(0, 0, 256, 256);
  const grng = makeRng(707);
  for (let i = 0; i < 8000; i++) {
    const g = 78 + Math.floor(grng() * 58);
    const r = Math.floor(g * 0.48);
    const b = Math.floor(g * 0.34);
    glctx.fillStyle = `rgb(${r},${g},${b})`;
    glctx.fillRect(grng() * 256, grng() * 256, 2, 4);
  }

  const asphaltMap = finishTex(asphaltCanvas, aniso, true, 1, 1);
  const asphaltRough = finishTex(aRoughCanvas, aniso, false, 1, 1);
  const sidewalkMap = finishTex(swCanvas, aniso, true, 4, 4);
  const streetCourtMap = finishTex(scCanvas, aniso, true, 1, 1);
  const graffitiMuralMap = finishTex(grCanvas, aniso, true, 1, 1);
  const woodFloorMap = finishTex(wdCanvas, aniso, true, 3, 3);
  const stuccoMap = finishTex(stCanvas, aniso, true, 2, 2);
  const buildingGlassMap = finishTex(bgCanvas, aniso, true, 2, 4);
  const buildingGlassEmissive = finishTex(beCanvas, aniso, true, 2, 4);
  const oceanNormalMap = finishTex(onCanvas, aniso, false, 14, 14);
  const grassLawnMap = finishTex(glCanvas, aniso, true, 36, 36);

  return {
    asphaltMap,
    asphaltRough,
    sidewalkMap,
    streetCourtMap,
    graffitiMuralMap,
    woodFloorMap,
    stuccoMap,
    buildingGlassMap,
    buildingGlassEmissive,
    oceanNormalMap,
    grassLawnMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltRough.dispose();
      sidewalkMap.dispose();
      streetCourtMap.dispose();
      graffitiMuralMap.dispose();
      woodFloorMap.dispose();
      stuccoMap.dispose();
      buildingGlassMap.dispose();
      buildingGlassEmissive.dispose();
      oceanNormalMap.dispose();
      grassLawnMap.dispose();
    },
  };
}
