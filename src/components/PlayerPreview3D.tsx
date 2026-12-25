import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AssetLoader, PlayerTemplateAsset } from '../game/AssetLoader';
import { PlayerRig, resolvePlayerHeadKey } from '../game/PlayerModel';
import { PlayerProfile } from '../game/types';

export type PreviewCameraView = 'full' | 'face' | 'back' | 'hero';

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface PlayerPreview3DProps {
  profile: PlayerProfile;
  viewBack?: boolean;
  cameraView?: PreviewCameraView;
  theme?: 'light' | 'dark';
  className?: string;
}

export const PlayerPreview3D: React.FC<PlayerPreview3DProps> = ({
  profile,
  viewBack = false,
  cameraView,
  theme = 'light',
  className = '',
}) => {
  const effectiveView: PreviewCameraView = cameraView ?? (viewBack ? 'back' : 'full');
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<PlayerRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const assetLoaderRef = useRef<AssetLoader | null>(null);
  const playerTemplateRef = useRef<PlayerTemplateAsset | null>(null);
  const disposedRef = useRef(false);
  const yawTargetRef = useRef<number>(effectiveView === 'back' ? Math.PI : 0);
  const yawCurrentRef = useRef<number>(effectiveView === 'back' ? Math.PI : 0);
  const camViewRef = useRef<PreviewCameraView>(effectiveView);
  const isDraggingRef = useRef(false);
  const lastXRef = useRef(0);
  const [contextLost, setContextLost] = useState(false);

  // Smoothly turn & frame when camera preset changes
  useEffect(() => {
    camViewRef.current = effectiveView;
    yawTargetRef.current = effectiveView === 'back' ? Math.PI : 0;
  }, [effectiveView]);

  // Mount Three.js Studio Canvas once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const w = container.clientWidth || 340;
    const h = container.clientHeight || 420;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.03;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2.0));
    renderer.setSize(w, h, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    let contextLostFlag = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLostFlag = true;
      setContextLost(true);
    };
    const handleContextRestored = () => {
      contextLostFlag = false;
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const assetLoader = new AssetLoader(renderer);
    assetLoaderRef.current = assetLoader;
    scene.environment = assetLoader.getDefaultEnv();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.2, 40);
    camera.position.set(0, 1.18, 3.35);
    camera.lookAt(0, 0.96, 0);

    // Balanced Studio 3-point lighting (prevents pale/washed skin highlights)
    const isDark = theme === 'dark';
    const hemi = new THREE.HemisphereLight(
      isDark ? 0xdbeafe : 0xf8fafc,
      isDark ? 0x062022 : 0x334155,
      isDark ? 0.72 : 0.85,
    );
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff5e4, isDark ? 1.82 : 1.75);
    key.position.set(2.4, 4.2, 3.2);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const rim = new THREE.DirectionalLight(isDark ? 0x34f5a3 : 0x60a5fa, isDark ? 1.25 : 0.9);
    rim.position.set(-2.6, 2.5, -2.5);
    scene.add(rim);

    // Subtle studio plinth disc
    const plinthGeo = new THREE.CylinderGeometry(0.95, 1.02, 0.08, 40);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x0a1e21 : 0xe2e8f0,
      roughness: 0.45,
      metalness: isDark ? 0.3 : 0.15,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.04;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const ringGeo = new THREE.RingGeometry(0.86, 0.93, 40);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isDark ? 0x34f5a3 : 0x059669,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isDark ? 0.72 : 0.65,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    scene.add(ring);

    let disposed = false;
    disposedRef.current = false;

    const hydrateRig = (rig: PlayerRig, prof: PlayerProfile) => {
      const headKey = resolvePlayerHeadKey(prof);
      const cached = playerTemplateRef.current;
      if (cached) {
        if (cached.headTemplates?.[headKey]) {
          rig.attachUploadedGlb(cached.scene, cached.animations, cached.headTemplates);
        } else {
          rig.attachUploadedGlb(cached.scene, cached.animations, cached.headTemplates);
          assetLoader.loadHeadTemplates([headKey]).then((heads) => {
            if (disposed || rigRef.current !== rig || !playerTemplateRef.current) return;
            playerTemplateRef.current.headTemplates = {
              ...playerTemplateRef.current.headTemplates,
              ...heads,
            };
            if (!rig.refreshHead(playerTemplateRef.current.headTemplates)) {
              rig.attachUploadedGlb(
                playerTemplateRef.current.scene,
                playerTemplateRef.current.animations,
                playerTemplateRef.current.headTemplates,
              );
            }
          });
        }
        return;
      }

      assetLoader.loadUploadedPlayerTemplate([headKey]).then((tmpl) => {
        if (disposed || !tmpl) return;
        playerTemplateRef.current = tmpl;
        if (rigRef.current) {
          const currentKey = resolvePlayerHeadKey(rigRef.current.profile);
          if (!tmpl.headTemplates?.[currentKey]) {
            assetLoader.loadHeadTemplates([currentKey]).then((heads) => {
              if (disposed || !rigRef.current || !playerTemplateRef.current) return;
              playerTemplateRef.current.headTemplates = {
                ...playerTemplateRef.current.headTemplates,
                ...heads,
              };
              rigRef.current.attachUploadedGlb(
                playerTemplateRef.current.scene,
                playerTemplateRef.current.animations,
                playerTemplateRef.current.headTemplates,
              );
            });
          } else {
            rigRef.current.attachUploadedGlb(tmpl.scene, tmpl.animations, tmpl.headTemplates);
          }
        }
      });
    };

    const buildRig = (nextProfile: PlayerProfile) => {
      if (rigRef.current) {
        scene.remove(rigRef.current.joints.root);
      }
      const rig = new PlayerRig(nextProfile);
      rig.setNameplateVisible(false);
      rig.setActiveIndicator(false);
      rig.joints.root.rotation.y = yawCurrentRef.current;
      scene.add(rig.joints.root);
      rigRef.current = rig;
      hydrateRig(rig, nextProfile);
    };

    buildRig(profile);

    let lastW = w;
    let lastH = h;
    let resizeRafId = 0;
    const onResize = () => {
      if (disposed) return;
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        if (disposed) return;
        const nw = container.clientWidth || 340;
        const nh = container.clientHeight || 420;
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
    const camLookCur = new THREE.Vector3(0, 0.96, 0);
    const tick = (now: number) => {
      if (disposed || appHidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;

      let diff = yawTargetRef.current - yawCurrentRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      yawCurrentRef.current += diff * (1 - Math.exp(-9 * dt));

      const view = camViewRef.current;
      const targetCamX = view === 'hero' ? 0.16 : 0;
      const targetCamY = view === 'face' ? 1.56 : view === 'hero' ? 1.32 : view === 'back' ? 1.24 : 1.18;
      const targetCamZ = view === 'face' ? 1.05 : view === 'hero' ? 2.42 : view === 'back' ? 2.55 : 3.35;
      const targetLookY = view === 'face' ? 1.56 : view === 'hero' ? 1.12 : view === 'back' ? 1.22 : 0.96;
      const targetLookZ = view === 'face' ? 0.04 : 0;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 7.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 7.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 7.5, dt);
      camLookCur.y = THREE.MathUtils.damp(camLookCur.y, targetLookY, 7.5, dt);
      camLookCur.z = THREE.MathUtils.damp(camLookCur.z, targetLookZ, 7.5, dt);
      camera.lookAt(camLookCur);

      if (rigRef.current) {
        rigRef.current.joints.root.rotation.y = yawCurrentRef.current;
        rigRef.current.updateAnimation(dt, 0, 'idle');
      }
      if (!contextLostFlag) {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        softTimeoutId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(tick);
        }, 72);
      } else {
        rafId = requestAnimationFrame(tick);
      }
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
      disposedRef.current = true;
      cancelAnimationFrame(rafId);
      clearTimeout(softTimeoutId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      plinthGeo.dispose();
      plinthMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      assetLoader.dispose();
      assetLoaderRef.current = null;
      playerTemplateRef.current = null;
      try {
        renderer.forceContextLoss();
      } catch {
        /* ignore */
      }
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
      rigRef.current = null;
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild PlayerRig live whenever customized appearance/jersey changes
  useEffect(() => {
    const scene = sceneRef.current;
    const assetLoader = assetLoaderRef.current;
    if (!scene || !assetLoader) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.joints.root);
    }
    const rig = new PlayerRig(profile);
    rig.setNameplateVisible(false);
    rig.setActiveIndicator(false);
    rig.joints.root.rotation.y = yawCurrentRef.current;
    scene.add(rig.joints.root);
    rigRef.current = rig;

    const headKey = resolvePlayerHeadKey(profile);
    const cached = playerTemplateRef.current;
    if (cached) {
      rig.attachUploadedGlb(cached.scene, cached.animations, cached.headTemplates);
      if (!cached.headTemplates?.[headKey]) {
        assetLoader.loadHeadTemplates([headKey]).then((heads) => {
          if (disposedRef.current || rigRef.current !== rig || !playerTemplateRef.current) return;
          playerTemplateRef.current.headTemplates = {
            ...playerTemplateRef.current.headTemplates,
            ...heads,
          };
          if (!rig.refreshHead(playerTemplateRef.current.headTemplates)) {
            rig.attachUploadedGlb(
              playerTemplateRef.current.scene,
              playerTemplateRef.current.animations,
              playerTemplateRef.current.headTemplates,
            );
          }
        });
      }
    }
  }, [profile]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    lastXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    yawTargetRef.current += dx * 0.014;
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative cursor-grab active:cursor-grabbing select-none ${className}`}
    >
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100/90 text-xs font-semibold text-slate-700">
          Restoring 3D Preview...
        </div>
      )}
    </div>
  );
};
