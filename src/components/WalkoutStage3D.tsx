import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { AssetLoader, PlayerTemplateAsset } from '../game/AssetLoader';
import { getDefaultPerformanceProfile } from '../game/devicePerformance';
import { PlayerRig, resolvePlayerHeadKey } from '../game/PlayerModel';
import { CardTier, PlayerProfile } from '../game/types';

export type WalkoutAnimStage =
  | 'tunnel_charge'
  | 'tunnel_burst'
  | 'tease_nation'
  | 'tease_pos'
  | 'tease_club'
  | 'walkout';

interface WalkoutStage3DProps {
  tier: CardTier;
  profile: PlayerProfile;
  stage: WalkoutAnimStage;
  isBallonDor?: boolean;
  onFirstFrame?: () => void;
  className?: string;
}

export const WalkoutStage3D: React.FC<WalkoutStage3DProps> = ({
  tier,
  profile,
  stage,
  isBallonDor = false,
  onFirstFrame,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<WalkoutAnimStage>(stage);
  const tierRef = useRef<CardTier>(tier);
  const profileRef = useRef<PlayerProfile>(profile);
  const onFirstFrameRef = useRef(onFirstFrame);
  const celebrationTriggeredRef = useRef(false);

  useEffect(() => {
    stageRef.current = stage;
    if (stage === 'tunnel_charge') {
      celebrationTriggeredRef.current = false;
    }
  }, [stage]);

  useEffect(() => {
    tierRef.current = tier;
  }, [tier]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    onFirstFrameRef.current = onFirstFrame;
  }, [onFirstFrame]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const perf = getDefaultPerformanceProfile();
    const isSoftwareGl = perf.isSoftwareGl;
    const w = container.clientWidth || 960;
    const h = container.clientHeight || 540;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: perf.antialias && !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.warn('WalkoutStage3D WebGL unavailable:', err);
      onFirstFrameRef.current?.();
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 0.9 : perf.maxPixelRatio),
    );
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = !isSoftwareGl && perf.shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    let contextLostFlag = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLostFlag = true;
    };
    const onContextRestored = () => {
      contextLostFlag = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const activeTier = tierRef.current;
    const isPoolA = activeTier === 'icon';
    const isPoolB = activeTier === 'hero';

    // Tier signature palette (Pool A = Ballon d'Or Champagne Gold, Pool B = Electric Magenta/Cyan, Pool C = Emerald)
    const primaryHex = isPoolA ? 0xf5d27a : isPoolB ? 0xff4d8d : 0x00e072;
    const secondaryHex = isPoolA ? 0xffaa2b : isPoolB ? 0x38bdf8 : 0x38bdf8;
    const fogHex = isPoolA ? 0x160f04 : isPoolB ? 0x14081c : 0x04120c;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(fogHex);
    scene.fog = new THREE.FogExp2(fogHex, 0.042);

    const assetLoader = new AssetLoader(renderer);
    scene.environment = assetLoader.getDefaultEnv();

    const camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 80);
    camera.position.set(0, 1.45, 5.4);
    camera.lookAt(0, 1.25, -4);

    // 3-Point Dramatic Walkout Tunnel Lighting (sculpted studio key + restrained rims)
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x070a12, 0.46);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(2.8, 5.5, 4.4);
    keyLight.castShadow = !isSoftwareGl && perf.shadowsEnabled;
    keyLight.shadow.mapSize.set(perf.shadowMapSize, perf.shadowMapSize);
    scene.add(keyLight);

    const rimLeft = new THREE.PointLight(primaryHex, 4.2, 18, 1.6);
    rimLeft.position.set(-2.6, 2.2, 0.5);
    scene.add(rimLeft);

    const rimRight = new THREE.PointLight(secondaryHex, 3.8, 18, 1.6);
    rimRight.position.set(2.6, 2.2, -1.2);
    scene.add(rimRight);

    const backLight = new THREE.PointLight(isPoolA ? 0xffe8a3 : secondaryHex, 8.5, 22, 1.5);
    backLight.position.set(0, 2.8, -5.5);
    scene.add(backLight);

    // Disposables registry
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // 1. Reflective Runway Floor with Glowing Center Stripes
    const floorCanvas = document.createElement('canvas');
    floorCanvas.width = 512;
    floorCanvas.height = 512;
    const fCtx = floorCanvas.getContext('2d')!;
    fCtx.fillStyle = isPoolA ? '#0e0a04' : isPoolB ? '#090915' : '#06110c';
    fCtx.fillRect(0, 0, 512, 512);
    // Subtle brushed panels
    fCtx.strokeStyle = isPoolA
      ? 'rgba(245, 210, 122, 0.14)'
      : isPoolB
      ? 'rgba(56, 189, 248, 0.14)'
      : 'rgba(0, 224, 114, 0.14)';
    fCtx.lineWidth = 2;
    for (let y = 0; y < 512; y += 64) {
      fCtx.beginPath();
      fCtx.moveTo(0, y);
      fCtx.lineTo(512, y);
      fCtx.stroke();
    }
    // Glowing sideline strips
    const stripGradL = fCtx.createLinearGradient(56, 0, 76, 0);
    stripGradL.addColorStop(0, 'rgba(0,0,0,0)');
    stripGradL.addColorStop(0.5, isPoolA ? '#ffe28a' : isPoolB ? '#ff4d8d' : '#00e072');
    stripGradL.addColorStop(1, 'rgba(0,0,0,0)');
    fCtx.fillStyle = stripGradL;
    fCtx.fillRect(52, 0, 26, 512);

    const stripGradR = fCtx.createLinearGradient(436, 0, 456, 0);
    stripGradR.addColorStop(0, 'rgba(0,0,0,0)');
    stripGradR.addColorStop(0.5, isPoolA ? '#ffe28a' : isPoolB ? '#38bdf8' : '#38bdf8');
    stripGradR.addColorStop(1, 'rgba(0,0,0,0)');
    fCtx.fillStyle = stripGradR;
    fCtx.fillRect(434, 0, 26, 512);

    const floorTex = new THREE.CanvasTexture(floorCanvas);
    floorTex.colorSpace = THREE.SRGBColorSpace;
    floorTex.wrapS = THREE.ClampToEdgeWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(1, 6);
    textures.push(floorTex);

    const floorMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(7.2, 32)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: floorTex,
          roughness: 0.22,
          metalness: 0.72,
          envMapIntensity: 1.2,
        }),
      ),
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, -8);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Glowing Spotlight Plinth Pad where the player lands for celebration
    const padRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    const padRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.95, 1.08, 48)), padRingMat);
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(-0.48, 0.012, 0.9);
    scene.add(padRing);

    const innerPadMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: secondaryHex,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
      }),
    );
    const innerPad = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.55, 0.62, 48)), innerPadMat);
    innerPad.rotation.x = -Math.PI / 2;
    innerPad.position.set(-0.48, 0.014, 0.9);
    scene.add(innerPad);

    // 2. Tunnel Arch Ribs (11 glowing hexagonal ribs rushing toward camera)
    const ribCount = 11;
    const ribSpacing = 2.6;
    const tunnelGroup = new THREE.Group();
    scene.add(tunnelGroup);

    const shellMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0a0d16,
        roughness: 0.38,
        metalness: 0.85,
      }),
    );
    const ribGlowMatA = trackMat(
      new THREE.MeshStandardMaterial({
        color: primaryHex,
        emissive: primaryHex,
        emissiveIntensity: isPoolA ? 2.4 : 2.1,
        roughness: 0.2,
        metalness: 0.5,
      }),
    );
    const ribGlowMatB = trackMat(
      new THREE.MeshStandardMaterial({
        color: secondaryHex,
        emissive: secondaryHex,
        emissiveIntensity: 1.9,
        roughness: 0.2,
        metalness: 0.5,
      }),
    );

    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.28, 3.6, 0.34));
    const lintelGeo = trackGeo(new THREE.BoxGeometry(5.6, 0.26, 0.34));
    const stripGeo = trackGeo(new THREE.BoxGeometry(0.11, 3.55, 0.14));
    const topStripGeo = trackGeo(new THREE.BoxGeometry(5.2, 0.11, 0.14));

    const ribs: THREE.Group[] = [];
    for (let i = 0; i < ribCount; i++) {
      const rib = new THREE.Group();
      const leftPillar = new THREE.Mesh(pillarGeo, shellMat);
      leftPillar.position.set(-2.75, 1.8, 0);
      const rightPillar = new THREE.Mesh(pillarGeo, shellMat);
      rightPillar.position.set(2.75, 1.8, 0);
      const topBeam = new THREE.Mesh(lintelGeo, shellMat);
      topBeam.position.set(0, 3.55, 0);

      const glowMat = i % 2 === 0 ? ribGlowMatA : ribGlowMatB;
      const stripL = new THREE.Mesh(stripGeo, glowMat);
      stripL.position.set(-2.55, 1.8, 0.14);
      const stripR = new THREE.Mesh(stripGeo, glowMat);
      stripR.position.set(2.55, 1.8, 0.14);
      const stripT = new THREE.Mesh(topStripGeo, glowMat);
      stripT.position.set(0, 3.38, 0.14);

      rib.add(leftPillar, rightPillar, topBeam, stripL, stripR, stripT);
      rib.position.z = 2.0 - i * ribSpacing;
      tunnelGroup.add(rib);
      ribs.push(rib);
    }

    // 3. Tunnel Blast Doors (slide wide open during tease_club -> walkout)
    const doorGeo = trackGeo(new THREE.BoxGeometry(2.8, 3.8, 0.22));
    const doorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b0e17,
        roughness: 0.32,
        metalness: 0.88,
      }),
    );
    const doorAccentGeo = trackGeo(new THREE.BoxGeometry(0.16, 3.5, 0.26));
    const doorLeft = new THREE.Group();
    const doorLMesh = new THREE.Mesh(doorGeo, doorMat);
    const doorLTrim = new THREE.Mesh(doorAccentGeo, ribGlowMatA);
    doorLTrim.position.set(1.25, 0, 0);
    doorLeft.add(doorLMesh, doorLTrim);
    doorLeft.position.set(-1.42, 1.9, -4.6);

    const doorRight = new THREE.Group();
    const doorRMesh = new THREE.Mesh(doorGeo, doorMat);
    const doorRTrim = new THREE.Mesh(doorAccentGeo, ribGlowMatA);
    doorRTrim.position.set(-1.25, 0, 0);
    doorRight.add(doorRMesh, doorRTrim);
    doorRight.position.set(1.42, 1.9, -4.6);
    scene.add(doorLeft, doorRight);

    // 4. Volumetric Light Beams (Pool A Gold Beams / Pool B Neon Beams)
    const beamMatA = trackMat(
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: isPoolA ? 0.12 : 0.10,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const beamMatB = trackMat(
      new THREE.MeshBasicMaterial({
        color: secondaryHex,
        transparent: true,
        opacity: 0.09,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const beamGeo = trackGeo(new THREE.ConeGeometry(1.4, 7.5, 20, 1, true));
    const beamLeft = new THREE.Mesh(beamGeo, beamMatA);
    beamLeft.position.set(-2.3, 3.8, -1.0);
    beamLeft.rotation.z = -0.36;
    const beamRight = new THREE.Mesh(beamGeo, beamMatB);
    beamRight.position.set(2.3, 3.8, -1.0);
    beamRight.rotation.z = 0.36;
    const heroSpotBeam = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.5, 5.2, 24, 1, true)),
      beamMatA,
    );
    heroSpotBeam.position.set(-0.48, 2.55, 0.9);
    scene.add(beamLeft, beamRight, heroSpotBeam);

    // 5. 3D Ballon d'Or Trophy Monument on Illuminated Pedestal (/models/ballondor.glb)
    const monumentGroup = new THREE.Group();
    monumentGroup.position.set(0, 1.15, -2.2);
    scene.add(monumentGroup);

    const goldMonumentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd66b,
        emissive: 0x7c4d06,
        emissiveIntensity: 0.55,
        metalness: 0.92,
        roughness: 0.16,
        envMapIntensity: 1.85,
      }),
    );

    // Pedestal base underneath the trophy so it stays grounded and clearly framed
    const plinthBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.46, 0.58, 0.24, 32)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x10141f,
          metalness: 0.86,
          roughness: 0.24,
        }),
      ),
    );
    plinthBase.position.set(0, -0.78, 0);
    const plinthGoldRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.48, 0.025, 10, 48)),
      goldMonumentMat,
    );
    plinthGoldRing.rotation.x = Math.PI / 2;
    plinthGoldRing.position.set(0, -0.66, 0);
    monumentGroup.add(plinthBase, plinthGoldRing);

    const trophyKeyLight = new THREE.PointLight(0xffe082, 5.5, 10, 1.4);
    trophyKeyLight.position.set(0.6, 1.1, 1.6);
    monumentGroup.add(trophyKeyLight);

    if (isPoolA || isBallonDor) {
      const outerHalo = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.98, 0.026, 10, 64)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: 0xffe28a,
            transparent: true,
            opacity: 0.72,
          }),
        ),
      );
      outerHalo.position.y = 0.05;
      monumentGroup.add(outerHalo);
    } else if (isPoolB) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.92, 0.028, 12, 48)),
        trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })),
      );
      ring.position.y = 0.05;
      monumentGroup.add(ring);
    }

    const fallbackGroup = new THREE.Group();
    const fallbackSphere = new THREE.Mesh(
      trackGeo(new THREE.IcosahedronGeometry(0.46, 2)),
      goldMonumentMat,
    );
    fallbackSphere.position.y = 0.14;
    const fallbackStem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.34, 0.56, 20)),
      goldMonumentMat,
    );
    fallbackStem.position.y = -0.38;
    fallbackGroup.add(fallbackSphere, fallbackStem);
    monumentGroup.add(fallbackGroup);

    assetLoader.loadBallonDorModel().then((trophy) => {
      if (disposed || !trophy) return;
      monumentGroup.remove(fallbackGroup);
      // Normalize bounding box cleanly so the trophy always stands ~1.35m tall right atop the pedestal
      const box = new THREE.Box3().setFromObject(trophy);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.01);
      const targetHeight = isPoolA || isBallonDor ? 1.48 : 1.28;
      const scale = targetHeight / maxDim;
      trophy.scale.setScalar(scale);
      trophy.position.set(-center.x * scale, -box.min.y * scale - 0.65, -center.z * scale);
      trophy.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.frustumCulled = false;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              const std = mat as THREE.MeshStandardMaterial;
              std.envMapIntensity = 2.0;
              std.emissive = new THREE.Color(0x523204);
              std.emissiveIntensity = 0.25;
            }
          });
        }
      });
      monumentGroup.add(trophy);
    });

    // 6. Floating Spark / Ember Particles (240 points)
    const particleCount = 240;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = (Math.random() - 0.5) * 6.0;
      pPositions[i * 3 + 1] = Math.random() * 3.8;
      pPositions[i * 3 + 2] = 3.0 - Math.random() * 14.0;
      pSpeeds[i] = 1.4 + Math.random() * 2.8;
    }
    const pGeo = trackGeo(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = trackMat(
      new THREE.PointsMaterial({
        color: isPoolA ? 0xffe28a : isPoolB ? 0xff70a6 : 0x5effb2,
        size: 0.085,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // 7. 3D Star PlayerRig (walks out of tunnel facing +Z toward camera during 'walkout')
    let disposed = false;
    const rig = new PlayerRig(profileRef.current);
    rig.setNameplateVisible(false);
    rig.setActiveIndicator(false);
    rig.joints.root.visible = false;
    rig.joints.root.position.set(-0.48, 0, -4.6);
    rig.joints.root.rotation.y = 0.14; // +Z faces camera directly (modelWrap internally rotates PI)
    scene.add(rig.joints.root);

    const headKey = resolvePlayerHeadKey(profileRef.current);
    assetLoader.loadUploadedPlayerTemplate([headKey]).then((tmpl: PlayerTemplateAsset | null) => {
      if (disposed || !tmpl) return;
      if (tmpl.headTemplates?.[headKey]) {
        rig.attachUploadedGlb(tmpl.scene, tmpl.animations, tmpl.headTemplates);
      } else {
        rig.attachUploadedGlb(tmpl.scene, tmpl.animations, tmpl.headTemplates);
        assetLoader.loadHeadTemplates([headKey]).then((heads) => {
          if (disposed) return;
          tmpl.headTemplates = { ...tmpl.headTemplates, ...heads };
          if (!rig.refreshHead(tmpl.headTemplates)) {
            rig.attachUploadedGlb(tmpl.scene, tmpl.animations, tmpl.headTemplates);
          }
        });
      }
    });

    // ResizeObserver
    let lastW = w;
    let lastH = h;
    let resizeRafId = 0;
    const onResize = () => {
      if (disposed) return;
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        if (disposed) return;
        const nw = container.clientWidth || 960;
        const nh = container.clientHeight || 540;
        if (nw === lastW && nh === lastH) return;
        lastW = nw;
        lastH = nh;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh, false);
      });
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let rafId = 0;
    let softTimeoutId = 0;
    let prev = performance.now();
    let appHidden = typeof document !== 'undefined' && document.hidden;
    let elapsed = 0;
    let doorSlide = 0;
    let walkZ = -4.6;
    let sentFirstFrame = false;
    const lookCur = new THREE.Vector3(0, 1.25, -4);

    const scheduleNext = () => {
      if (disposed || appHidden) return;
      if (isSoftwareGl) {
        softTimeoutId = window.setTimeout(() => {
          if (!disposed && !appHidden) rafId = requestAnimationFrame(tick);
        }, 72);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      if (disposed || appHidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      elapsed += dt;

      const curStage = stageRef.current;

      // Animate rushing tunnel ribs during intro & tease stages
      const tunnelSpeed =
        curStage === 'tunnel_charge'
          ? 9.5
          : curStage === 'tunnel_burst'
          ? 14.5
          : curStage === 'walkout'
          ? 1.5
          : 5.5;
      floorTex.offset.y -= dt * tunnelSpeed * 0.24;
      for (let i = 0; i < ribs.length; i++) {
        const rib = ribs[i];
        rib.position.z += dt * tunnelSpeed;
        if (rib.position.z > 4.2) {
          rib.position.z -= ribCount * ribSpacing;
        }
      }

      // Sweep spotlights
      beamLeft.rotation.z = -0.32 + Math.sin(elapsed * 1.9) * 0.22;
      beamRight.rotation.z = 0.32 - Math.sin(elapsed * 1.7 + 0.5) * 0.22;

      // Blast doors split open on tease_club -> walkout
      const targetDoor =
        curStage === 'walkout'
          ? 2.45
          : curStage === 'tease_club' || curStage === 'tease_pos'
          ? 1.15
          : curStage === 'tunnel_burst'
          ? 0.45
          : 0;
      doorSlide = THREE.MathUtils.damp(doorSlide, targetDoor, 6.5, dt);
      doorLeft.position.x = -1.42 - doorSlide;
      doorRight.position.x = 1.42 + doorSlide;

      // 3D Ballon d'Or Monument stays illuminated center tunnel on reveal, then glides onto stage left beside the player
      monumentGroup.rotation.y += dt * (curStage === 'tunnel_burst' ? 2.6 : 1.15);
      const targetMonX = curStage === 'walkout' ? -1.66 : 0;
      const targetMonY =
        (curStage === 'walkout' ? 0.88 : 1.16) + Math.sin(elapsed * 2.2) * 0.045;
      const targetMonZ = curStage === 'walkout' ? 0.68 : -2.15;
      monumentGroup.position.x = THREE.MathUtils.damp(monumentGroup.position.x, targetMonX, 5.5, dt);
      monumentGroup.position.y = THREE.MathUtils.damp(monumentGroup.position.y, targetMonY, 6.0, dt);
      monumentGroup.position.z = THREE.MathUtils.damp(monumentGroup.position.z, targetMonZ, 5.5, dt);
      const targetMonScale =
        curStage === 'walkout'
          ? 0.94
          : curStage === 'tunnel_burst'
          ? 1.18
          : curStage === 'tease_nation' || curStage === 'tease_pos' || curStage === 'tease_club'
          ? 0.92
          : 1.02;
      const nextMonScale = THREE.MathUtils.damp(monumentGroup.scale.x, targetMonScale, 7, dt);
      monumentGroup.scale.setScalar(nextMonScale);
      monumentGroup.visible = true;

      // Update ember particle drift
      const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let pz = posAttr.getZ(i) + dt * pSpeeds[i] * (curStage === 'walkout' ? 0.65 : 1.35);
        let py = posAttr.getY(i) + dt * 0.35;
        if (pz > 4.5 || py > 4.2) {
          pz = -10.5;
          py = 0.15 + Math.random() * 2.2;
        }
        posAttr.setZ(i, pz);
        posAttr.setY(i, py);
      }
      posAttr.needsUpdate = true;

      // Star walkout onto spotlight stage + signature celebration (facing +Z toward camera)
      if (curStage === 'walkout') {
        rig.joints.root.visible = true;
        heroSpotBeam.visible = true;
        walkZ = THREE.MathUtils.damp(walkZ, 1.0, 3.8, dt);
        rig.joints.root.position.x = THREE.MathUtils.damp(rig.joints.root.position.x, -0.46, 5.5, dt);
        rig.joints.root.position.z = walkZ;
        rig.joints.root.rotation.y = 0.14;
        const speed = Math.abs(walkZ - 1.0) > 0.18 ? 4.4 : 0;
        if (speed > 0.2) {
          rig.updateAnimation(dt, speed, 'run');
        } else {
          if (!celebrationTriggeredRef.current) {
            celebrationTriggeredRef.current = true;
          }
          const celebState =
            profileRef.current.celebration === 'sky_point' ? 'celebrate_sky' : 'celebrate_fist';
          rig.updateAnimation(dt, 0, celebState);
        }
      } else {
        walkZ = -4.6;
        rig.joints.root.position.set(-0.48, 0, -4.6);
        rig.joints.root.rotation.y = 0.14;
        rig.joints.root.visible = false;
        heroSpotBeam.visible = false;
      }

      // Dynamic camera framing
      let targetCamX = 0;
      let targetCamY = 1.45;
      let targetCamZ = 5.4;
      let targetLookX = 0;
      let targetLookY = 1.25;
      let targetLookZ = -3.2;

      if (curStage === 'tunnel_charge') {
        targetCamZ = 5.5 - Math.min(1.1, elapsed * 0.8);
        targetCamY = 1.35;
        targetLookY = 1.28;
      } else if (curStage === 'tunnel_burst') {
        targetCamZ = 3.2;
        targetCamY = 1.48;
        targetLookZ = -2.6;
      } else if (curStage === 'walkout') {
        // Center-left 3D footballer hero shot beside right-aligned oversized card
        targetCamX = 0.22;
        targetCamY = 1.34;
        targetCamZ = 4.35;
        targetLookX = -0.15;
        targetLookY = 1.08;
        targetLookZ = 0.85;
      } else {
        targetCamZ = 4.2;
        targetCamY = 1.42;
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 5.5, dt);
      lookCur.x = THREE.MathUtils.damp(lookCur.x, targetLookX, 6.0, dt);
      lookCur.y = THREE.MathUtils.damp(lookCur.y, targetLookY, 6.0, dt);
      lookCur.z = THREE.MathUtils.damp(lookCur.z, targetLookZ, 6.0, dt);
      camera.lookAt(lookCur);

      if (!contextLostFlag) {
        try {
          renderer.render(scene, camera);
        } catch (err) {
          console.warn('WalkoutStage3D frame warning:', err);
        }
      }
      if (!sentFirstFrame) {
        sentFirstFrame = true;
        onFirstFrameRef.current?.();
      }
      scheduleNext();
    };

    const handleVisibility = () => {
      const nextHidden = typeof document !== 'undefined' && document.hidden;
      if (nextHidden === appHidden) return;
      appHidden = nextHidden;
      if (appHidden) {
        cancelAnimationFrame(rafId);
        clearTimeout(softTimeoutId);
        rafId = 0;
      } else if (!disposed) {
        prev = performance.now();
        if (rafId === 0) rafId = requestAnimationFrame(tick);
      }
    };
    const handlePageHide = () => {
      appHidden = true;
      cancelAnimationFrame(rafId);
      clearTimeout(softTimeoutId);
      rafId = 0;
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    if (!appHidden) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(softTimeoutId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      assetLoader.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        /* ignore context loss errors */
      }
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className={`w-full h-full ${className}`} />;
};
