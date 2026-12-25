import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AssetLoader, UPLOADED_ASSETS } from './AssetLoader';
import { PITCH, PitchDimensions, StadiumAtmosphere, TeamSide } from './types';

interface NetRipple {
  impactLocal: THREE.Vector3;
  age: number;
  strength: number;
}

interface DynamicGoalNet {
  mesh: THREE.Mesh;
  basePositions: Float32Array;
  ripples: NetRipple[];
}

export class StadiumBuilder {
  public readonly group = new THREE.Group();
  private readonly maxAnisotropy: number;
  private readonly assetLoader?: AssetLoader;
  private pitch: PitchDimensions = PITCH;
  private nets!: Record<TeamSide, DynamicGoalNet>;
  private turfMaterial!: THREE.MeshStandardMaterial;
  private grassTuftMesh!: THREE.InstancedMesh;
  private grassTuftMat!: THREE.MeshStandardMaterial;
  private concreteMat!: THREE.MeshStandardMaterial;

  // Multi-part fallback crowd (replaced immediately once crowd-spectator.glb finishes loading)
  private crowdLegsMesh!: THREE.InstancedMesh;
  private crowdTorsoMesh!: THREE.InstancedMesh;
  private crowdHeadMesh!: THREE.InstancedMesh;
  private crowdHairMesh!: THREE.InstancedMesh;
  private crowdArmLMesh!: THREE.InstancedMesh;
  private crowdArmRMesh!: THREE.InstancedMesh;
  private crowdWebStandMesh: THREE.InstancedMesh | null = null;
  private crowdWebCheerMesh: THREE.InstancedMesh | null = null;
  private crowdWebStandIndices = new Uint16Array(0);
  private crowdWebCheerIndices = new Uint16Array(0);
  private crowdShirtPaletteColors: THREE.Color[] = [];
  private crowdShirtChoice = new Uint8Array(0);
  private usingWebCrowd = false;
  private crowdBaseX = new Float32Array(0);
  private crowdBaseY = new Float32Array(0);
  private crowdBaseZ = new Float32Array(0);
  private crowdRotY = new Float32Array(0);
  private crowdScale = new Float32Array(0);
  private crowdPhase = new Float32Array(0);
  private crowdCheerStyle = new Float32Array(0);
  private crowdCount = 0;
  private crowdDensity = 1.0;
  private crowdUpdateHz = 24;
  private crowdTime = 0;
  private crowdExcitement = 0;
  private crowdUpdateAccum = 0;
  private crowdIdleUploaded = false;
  private grassBladesEnabled = true;
  private grassTuftMaxCount = 9600;
  private readonly grassFocusXZ = new THREE.Vector2(0, 0);
  private readonly grassTramplers: THREE.Vector4[] = [
    new THREE.Vector4(0, -100, 0, 0.5),
    new THREE.Vector4(0, -100, 0, 0.7),
    new THREE.Vector4(0, -100, 0, 0.7),
    new THREE.Vector4(0, -100, 0, 0.7),
    new THREE.Vector4(0, -100, 0, 0.7),
  ];
  private cachedGrassPbr: {
    albedoCanvas: HTMLCanvasElement;
    albedoTex: THREE.CanvasTexture;
    normalTex: THREE.DataTexture;
    roughnessTex: THREE.DataTexture;
  } | null = null;
  private currentAtmosphere: StadiumAtmosphere = 'night';
  private cachedCrowdAsset: {
    standingGeo: THREE.BufferGeometry;
    cheeringGeo: THREE.BufferGeometry;
    map: THREE.Texture | null;
  } | null = null;
  private cachedBowlModelTemplate: THREE.Group | null = null;
  private cachedGoalAsset: {
    netAlbedo: THREE.Texture;
    netNormal: THREE.Texture;
  } | null = null;
  private goalContainers: Partial<
    Record<TeamSide, { group: THREE.Group; frameGroup: THREE.Group }>
  > = {};

  private cornerFlags: THREE.Mesh[] = [];
  private floodlightBeams: THREE.Mesh[] = [];
  private ledMaterials: THREE.MeshStandardMaterial[] = [];
  private fallbackStandsGroup = new THREE.Group();
  private uploadedStadiumGroup = new THREE.Group();
  private eastFallbackRoofParts: THREE.Object3D[] = [];
  private westFallbackRoofParts: THREE.Object3D[] = [];
  private eastCanopyMeshes: THREE.Mesh[] = [];
  private westCanopyMeshes: THREE.Mesh[] = [];
  private highCameraClearance = false;
  private highCameraSide: 'east' | 'west' = 'east';
  private compactStadiumMode = false;

  constructor(maxAnisotropy: number, assetLoader?: AssetLoader, initialPitch: PitchDimensions = PITCH) {
    this.maxAnisotropy = maxAnisotropy;
    this.assetLoader = assetLoader;
    this.pitch = initialPitch;
    this.buildArenaGeometry();
  }

  private buildArenaGeometry(): void {
    this.buildPitch(this.maxAnisotropy, this.assetLoader);
    this.buildPitchGrassBlades();
    this.buildPerimeterLED();
    this.buildStandsAndRoof(this.assetLoader);
    this.buildAnimatedCrowd();
    this.buildFloodlights();
    this.buildCornerFlags();
    this.group.add(this.uploadedStadiumGroup);

    const awayNet = this.buildGoal('away', -this.pitch.HALF_LENGTH);
    const homeNet = this.buildGoal('home', this.pitch.HALF_LENGTH);
    this.nets = { away: awayNet, home: homeNet };
    this.setAtmosphere(this.currentAtmosphere);
    this.setPerformanceQuality({
      crowdDensity: this.crowdDensity,
      grassBladesEnabled: this.grassBladesEnabled,
      crowdUpdateHz: this.crowdUpdateHz,
    });
    this.setHighCameraClearance(this.highCameraClearance, this.highCameraSide);
  }

  public setPitchDimensions(
    nextPitch: PitchDimensions,
    compactMode = this.compactStadiumMode,
  ): void {
    if (
      nextPitch.LENGTH === this.pitch.LENGTH &&
      nextPitch.WIDTH === this.pitch.WIDTH &&
      compactMode === this.compactStadiumMode
    ) {
      this.pitch = nextPitch;
      return;
    }

    // Dispose current dynamic meshes cleanly while retaining cached crowd/bowl/goal templates
    const retainedTextures = new Set<THREE.Texture>();
    const retainedGeometries = new Set<THREE.BufferGeometry>();
    if (this.cachedCrowdAsset?.map) retainedTextures.add(this.cachedCrowdAsset.map);
    const collectRetained = (root: THREE.Object3D | null) => {
      if (!root) return;
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (mesh.geometry) retainedGeometries.add(mesh.geometry);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => {
          const std = mat as THREE.MeshStandardMaterial;
          if (!std) return;
          if (std.map) retainedTextures.add(std.map);
          if (std.normalMap) retainedTextures.add(std.normalMap);
          if (std.roughnessMap) retainedTextures.add(std.roughnessMap);
          if (std.emissiveMap) retainedTextures.add(std.emissiveMap);
        });
      });
    };
    collectRetained(this.cachedBowlModelTemplate);
    if (this.cachedGoalAsset) {
      retainedTextures.add(this.cachedGoalAsset.netAlbedo);
      retainedTextures.add(this.cachedGoalAsset.netNormal);
    }
    if (this.cachedGrassPbr) {
      retainedTextures.add(this.cachedGrassPbr.albedoTex);
      retainedTextures.add(this.cachedGrassPbr.normalTex);
      retainedTextures.add(this.cachedGrassPbr.roughnessTex);
    }

    const disposedMats = new Set<THREE.Material>();
    const disposeTexIfOwned = (tex: THREE.Texture | null | undefined) => {
      if (tex && !retainedTextures.has(tex)) {
        tex.userData.disposed = true;
        tex.dispose();
      }
    };

    this.group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry && !retainedGeometries.has(m.geometry)) {
        m.geometry.dispose();
      }
      const mats = Array.isArray(m.material)
        ? (m.material as THREE.Material[])
        : [m.material as THREE.Material | undefined];
      mats.forEach((mat) => {
        if (!mat || disposedMats.has(mat)) return;
        disposedMats.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        disposeTexIfOwned(std.map);
        disposeTexIfOwned(std.normalMap);
        disposeTexIfOwned(std.roughnessMap);
        disposeTexIfOwned(std.emissiveMap);
        mat.dispose();
      });
    });
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    if (this.grassTuftMat?.userData) {
      this.grassTuftMat.userData.shader = null;
    }

    this.cornerFlags = [];
    this.floodlightBeams = [];
    this.ledMaterials = [];
    this.eastFallbackRoofParts = [];
    this.westFallbackRoofParts = [];
    this.eastCanopyMeshes = [];
    this.westCanopyMeshes = [];
    this.crowdWebStandMesh = null;
    this.crowdWebCheerMesh = null;
    this.usingWebCrowd = false;
    this.crowdIdleUploaded = false;
    this.fallbackStandsGroup = new THREE.Group();
    this.uploadedStadiumGroup = new THREE.Group();

    this.pitch = nextPitch;
    this.compactStadiumMode = compactMode;
    this.buildArenaGeometry();

    if (this.cachedCrowdAsset) {
      this.attachCrowdSpectatorAssetInternal({
        standingGeo: this.cachedCrowdAsset.standingGeo.clone(),
        cheeringGeo: this.cachedCrowdAsset.cheeringGeo.clone(),
        map: this.cachedCrowdAsset.map,
      });
    }
    if (this.cachedBowlModelTemplate && !this.compactStadiumMode) {
      this.attachStadiumBowlModelInternal(this.cachedBowlModelTemplate.clone());
    } else {
      this.fallbackStandsGroup.visible = true;
      this.uploadedStadiumGroup.visible = false;
    }
    if (this.cachedGoalAsset) {
      this.attachGoalAssetInternal(this.cachedGoalAsset);
    }
  }

  public attachCrowdSpectatorAsset(asset: {
    standingGeo: THREE.BufferGeometry;
    cheeringGeo: THREE.BufferGeometry;
    map: THREE.Texture | null;
  }): void {
    this.cachedCrowdAsset = {
      standingGeo: asset.standingGeo.clone(),
      cheeringGeo: asset.cheeringGeo.clone(),
      map: asset.map,
    };
    this.attachCrowdSpectatorAssetInternal(asset);
  }

  private attachCrowdSpectatorAssetInternal(asset: {
    standingGeo: THREE.BufferGeometry;
    cheeringGeo: THREE.BufferGeometry;
    map: THREE.Texture | null;
  }): void {
    if (this.crowdCount <= 0) {
      asset.standingGeo.dispose();
      asset.cheeringGeo.dispose();
      return;
    }

    // Dispose primitive fallback crowd meshes cleanly before attaching real web 3D human crowd
    const fallbackParts = [
      this.crowdLegsMesh,
      this.crowdTorsoMesh,
      this.crowdHeadMesh,
      this.crowdHairMesh,
      this.crowdArmLMesh,
      this.crowdArmRMesh,
    ];
    const disposedMats = new Set<THREE.Material>();
    for (const part of fallbackParts) {
      if (!part) continue;
      this.group.remove(part);
      part.geometry?.dispose();
      const mat = Array.isArray(part.material) ? part.material[0] : part.material;
      if (mat && !disposedMats.has(mat)) {
        disposedMats.add(mat);
        mat.dispose();
      }
    }

    // Real web 3D human texture material with torso-band instanceColor shirt tinting
    // so faces, hair, jeans, and shoes retain natural real-world texture colors.
    const crowdMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asset.map,
      roughness: 0.78,
      metalness: 0.04,
    });
    crowdMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vCrowdLocalY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrowdLocalY = position.y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vCrowdLocalY;')
        .replace(
          '#include <color_fragment>',
          `#ifdef USE_COLOR_ALPHA
            diffuseColor *= vColor;
          #elif defined( USE_COLOR )
            float shirtMask = smoothstep(0.06, 0.16, vCrowdLocalY) * (1.0 - smoothstep(0.54, 0.62, vCrowdLocalY));
            float pantMask = 1.0 - smoothstep(0.02, 0.10, vCrowdLocalY);
            vec3 tinted = mix(vec3(1.0), mix(vec3(0.95), vColor.rgb * 1.18, 0.88), shirtMask);
            tinted = mix(tinted, vec3(0.18, 0.21, 0.27), pantMask * 0.72);
            diffuseColor.rgb *= tinted;
          #endif`,
        );
    };

    const standIdx: number[] = [];
    const cheerIdx: number[] = [];
    for (let i = 0; i < this.crowdCount; i++) {
      if (this.crowdCheerStyle[i] > 0.68) cheerIdx.push(i);
      else standIdx.push(i);
    }

    this.crowdWebStandIndices = new Uint16Array(standIdx);
    this.crowdWebCheerIndices = new Uint16Array(cheerIdx);

    const standMesh = new THREE.InstancedMesh(asset.standingGeo, crowdMat, Math.max(1, standIdx.length));
    const cheerMesh = new THREE.InstancedMesh(asset.cheeringGeo, crowdMat, Math.max(1, cheerIdx.length));
    standMesh.castShadow = false;
    standMesh.receiveShadow = false;
    standMesh.frustumCulled = false;
    cheerMesh.castShadow = false;
    cheerMesh.receiveShadow = false;
    cheerMesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    for (let k = 0; k < standIdx.length; k++) {
      const idx = standIdx[k];
      dummy.position.set(this.crowdBaseX[idx], this.crowdBaseY[idx], this.crowdBaseZ[idx]);
      dummy.rotation.set(0, this.crowdRotY[idx], 0);
      dummy.scale.setScalar(this.crowdScale[idx]);
      dummy.updateMatrix();
      standMesh.setMatrixAt(k, dummy.matrix);
      const col = this.crowdShirtPaletteColors[this.crowdShirtChoice[idx]] || this.crowdShirtPaletteColors[0];
      if (col) standMesh.setColorAt(k, col);
    }
    for (let k = 0; k < cheerIdx.length; k++) {
      const idx = cheerIdx[k];
      dummy.position.set(this.crowdBaseX[idx], this.crowdBaseY[idx], this.crowdBaseZ[idx]);
      dummy.rotation.set(0, this.crowdRotY[idx], 0);
      dummy.scale.setScalar(this.crowdScale[idx]);
      dummy.updateMatrix();
      cheerMesh.setMatrixAt(k, dummy.matrix);
      const col = this.crowdShirtPaletteColors[this.crowdShirtChoice[idx]] || this.crowdShirtPaletteColors[0];
      if (col) cheerMesh.setColorAt(k, col);
    }
    standMesh.instanceMatrix.needsUpdate = true;
    cheerMesh.instanceMatrix.needsUpdate = true;
    if (standMesh.instanceColor) standMesh.instanceColor.needsUpdate = true;
    if (cheerMesh.instanceColor) cheerMesh.instanceColor.needsUpdate = true;

    this.crowdWebStandMesh = standMesh;
    this.crowdWebCheerMesh = cheerMesh;
    this.usingWebCrowd = true;
    this.applyCrowdDensityCounts();
    this.group.add(standMesh);
    this.group.add(cheerMesh);
  }

  public attachCrowdSpectatorGeometry(_geo: THREE.BufferGeometry): void {
    _geo.dispose();
  }

  public attachStadiumBowlModel(model: THREE.Group): void {
    this.cachedBowlModelTemplate = model.clone();
    if (this.compactStadiumMode) {
      this.fallbackStandsGroup.visible = true;
      this.uploadedStadiumGroup.visible = false;
      return;
    }
    this.attachStadiumBowlModelInternal(model);
  }

  private attachStadiumBowlModelInternal(model: THREE.Group): void {
    this.uploadedStadiumGroup.visible = true;
    while (this.uploadedStadiumGroup.children.length > 0) {
      this.uploadedStadiumGroup.remove(this.uploadedStadiumGroup.children[0]);
    }

    // Center & align pre-oriented PES stadium.glb (112x72.5 baseline at Y=0) around active pitch
    const box = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    box.getCenter(center);

    const wrap = new THREE.Group();
    model.position.set(-center.x, 0, -center.z);
    wrap.add(model);
    wrap.rotation.y = 0;
    const scale = this.pitch.HALF_LENGTH / PITCH.HALF_LENGTH;
    wrap.scale.setScalar(scale);
    wrap.position.y = -0.15;

    wrap.updateMatrixWorld(true);

    // Inner arena zone containing our authoritative turf, LED boards, and goals
    const innerHalfX = this.pitch.HALF_WIDTH + 5.0;
    const innerHalfZ = this.pitch.HALF_LENGTH + 7.5;
    const innerMaxY = 6.5;

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();

    this.eastCanopyMeshes = [];
    this.westCanopyMeshes = [];
    const meshesToProcess: THREE.Mesh[] = [];
    wrap.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry = m.geometry.clone();
        meshesToProcess.push(m);
      }
    });

    for (let mi = 0; mi < meshesToProcess.length; mi++) {
      const m = meshesToProcess[mi];
      m.castShadow = false;
      m.receiveShadow = false;

      // Hide dedicated pitch markings mesh from the generic GLB if present
      const matNames = Array.isArray(m.material)
        ? m.material.map((mat) => mat.name).join(' ')
        : m.material?.name || '';
      if (/kich-thuoc|pitch|field_line/i.test(matNames)) {
        m.visible = false;
        continue;
      }

      // Strip individual triangles whose centroid lies inside the inner pitch & goal volume,
      // and split +X/-X upper canopy triangles into a toggleable mesh for unobstructed broadcast cam.
      const geo = m.geometry;
      const posAttr = geo.attributes.position as THREE.BufferAttribute | undefined;
      if (!posAttr) continue;

      const matWorld = m.matrixWorld;
      const idxAttr = geo.index;

      if (idxAttr) {
        const triCount = Math.floor(idxAttr.count / 3);
        const kept: number[] = [];
        const eastCanopy: number[] = [];
        const westCanopy: number[] = [];
        let modified = false;

        for (let t = 0; t < triCount; t++) {
          const i0 = idxAttr.getX(t * 3);
          const i1 = idxAttr.getX(t * 3 + 1);
          const i2 = idxAttr.getX(t * 3 + 2);

          vA.fromBufferAttribute(posAttr, i0).applyMatrix4(matWorld);
          vB.fromBufferAttribute(posAttr, i1).applyMatrix4(matWorld);
          vC.fromBufferAttribute(posAttr, i2).applyMatrix4(matWorld);

          const cx = (vA.x + vB.x + vC.x) / 3;
          const cy = (vA.y + vB.y + vC.y) / 3;
          const cz = (vA.z + vB.z + vC.z) / 3;

          if (Math.abs(cx) < innerHalfX && Math.abs(cz) < innerHalfZ && cy < innerMaxY) {
            modified = true;
          } else if (cx > this.pitch.HALF_WIDTH + 1.5 && cy > 3.8) {
            eastCanopy.push(i0, i1, i2);
            modified = true;
          } else if (cx < -(this.pitch.HALF_WIDTH + 1.5) && cy > 3.8) {
            westCanopy.push(i0, i1, i2);
            modified = true;
          } else {
            kept.push(i0, i1, i2);
          }
        }

        if (modified) {
          if (kept.length === 0) {
            m.visible = false;
          } else {
            const use32 = posAttr.count > 65535;
            const nextIdx = use32 ? new Uint32Array(kept) : new Uint16Array(kept);
            geo.setIndex(new THREE.BufferAttribute(nextIdx, 1));
            geo.computeBoundingSphere();
          }

          if (eastCanopy.length > 0 && m.parent) {
            const canopyGeo = geo.clone();
            const use32 = posAttr.count > 65535;
            const canopyIdx = use32 ? new Uint32Array(eastCanopy) : new Uint16Array(eastCanopy);
            canopyGeo.setIndex(new THREE.BufferAttribute(canopyIdx, 1));
            canopyGeo.computeBoundingSphere();
            const canopyMesh = new THREE.Mesh(canopyGeo, m.material);
            canopyMesh.position.copy(m.position);
            canopyMesh.quaternion.copy(m.quaternion);
            canopyMesh.scale.copy(m.scale);
            canopyMesh.receiveShadow = false;
            canopyMesh.visible = !(this.highCameraClearance && this.highCameraSide === 'east');
            m.parent.add(canopyMesh);
            this.eastCanopyMeshes.push(canopyMesh);
          }
          if (westCanopy.length > 0 && m.parent) {
            const canopyGeo = geo.clone();
            const use32 = posAttr.count > 65535;
            const canopyIdx = use32 ? new Uint32Array(westCanopy) : new Uint16Array(westCanopy);
            canopyGeo.setIndex(new THREE.BufferAttribute(canopyIdx, 1));
            canopyGeo.computeBoundingSphere();
            const canopyMesh = new THREE.Mesh(canopyGeo, m.material);
            canopyMesh.position.copy(m.position);
            canopyMesh.quaternion.copy(m.quaternion);
            canopyMesh.scale.copy(m.scale);
            canopyMesh.receiveShadow = false;
            canopyMesh.visible = !(this.highCameraClearance && this.highCameraSide === 'west');
            m.parent.add(canopyMesh);
            this.westCanopyMeshes.push(canopyMesh);
          }
        }
      } else {
        const triCount = Math.floor(posAttr.count / 3);
        const keptCoords: number[] = [];
        const eastCanopyCoords: number[] = [];
        const westCanopyCoords: number[] = [];
        let modified = false;

        for (let t = 0; t < triCount; t++) {
          const b = t * 3;
          vA.fromBufferAttribute(posAttr, b).applyMatrix4(matWorld);
          vB.fromBufferAttribute(posAttr, b + 1).applyMatrix4(matWorld);
          vC.fromBufferAttribute(posAttr, b + 2).applyMatrix4(matWorld);

          const cx = (vA.x + vB.x + vC.x) / 3;
          const cy = (vA.y + vB.y + vC.y) / 3;
          const cz = (vA.z + vB.z + vC.z) / 3;

          if (Math.abs(cx) < innerHalfX && Math.abs(cz) < innerHalfZ && cy < innerMaxY) {
            modified = true;
          } else if (cx > this.pitch.HALF_WIDTH + 1.5 && cy > 3.8) {
            for (let k = 0; k < 3; k++) {
              eastCanopyCoords.push(posAttr.getX(b + k), posAttr.getY(b + k), posAttr.getZ(b + k));
            }
            modified = true;
          } else if (cx < -(this.pitch.HALF_WIDTH + 1.5) && cy > 3.8) {
            for (let k = 0; k < 3; k++) {
              westCanopyCoords.push(posAttr.getX(b + k), posAttr.getY(b + k), posAttr.getZ(b + k));
            }
            modified = true;
          } else {
            for (let k = 0; k < 3; k++) {
              keptCoords.push(posAttr.getX(b + k), posAttr.getY(b + k), posAttr.getZ(b + k));
            }
          }
        }

        if (modified) {
          if (keptCoords.length === 0) {
            m.visible = false;
          } else {
            geo.setAttribute('position', new THREE.Float32BufferAttribute(keptCoords, 3));
            geo.computeBoundingSphere();
          }
          if (eastCanopyCoords.length > 0 && m.parent) {
            const canopyGeo = new THREE.BufferGeometry();
            canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(eastCanopyCoords, 3));
            canopyGeo.computeVertexNormals();
            canopyGeo.computeBoundingSphere();
            const canopyMesh = new THREE.Mesh(canopyGeo, m.material);
            canopyMesh.position.copy(m.position);
            canopyMesh.quaternion.copy(m.quaternion);
            canopyMesh.scale.copy(m.scale);
            canopyMesh.receiveShadow = false;
            canopyMesh.visible = !(this.highCameraClearance && this.highCameraSide === 'east');
            m.parent.add(canopyMesh);
            this.eastCanopyMeshes.push(canopyMesh);
          }
          if (westCanopyCoords.length > 0 && m.parent) {
            const canopyGeo = new THREE.BufferGeometry();
            canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(westCanopyCoords, 3));
            canopyGeo.computeVertexNormals();
            canopyGeo.computeBoundingSphere();
            const canopyMesh = new THREE.Mesh(canopyGeo, m.material);
            canopyMesh.position.copy(m.position);
            canopyMesh.quaternion.copy(m.quaternion);
            canopyMesh.scale.copy(m.scale);
            canopyMesh.receiveShadow = false;
            canopyMesh.visible = !(this.highCameraClearance && this.highCameraSide === 'west');
            m.parent.add(canopyMesh);
            this.westCanopyMeshes.push(canopyMesh);
          }
        }
      }
    }

    this.uploadedStadiumGroup.add(wrap);
    // Hide boxy concrete fallback stands now that real 3D web stadium stands & roof surround the pitch
    this.fallbackStandsGroup.visible = false;

    // Snap seated crowd directly onto the physical PES stadium concrete stand steps
    this.snapCrowdToStadiumBowl(wrap);
  }

  private snapCrowdToStadiumBowl(bowlRoot: THREE.Object3D): void {
    if (this.crowdCount <= 0 || this.pitch.LENGTH > 100) return;
    bowlRoot.updateMatrixWorld(true);
    const tierMeshes: THREE.Mesh[] = [];
    bowlRoot.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.visible && /cncr001|cncr002/i.test(m.name)) {
        tierMeshes.push(m);
      }
    });
    if (tierMeshes.length === 0) return;

    const ray = new THREE.Raycaster();
    const origin = new THREE.Vector3();
    const down = new THREE.Vector3(0, -1, 0);
    for (let i = 0; i < this.crowdCount; i++) {
      origin.set(this.crowdBaseX[i], 32, this.crowdBaseZ[i]);
      ray.set(origin, down);
      const hits = ray.intersectObjects(tierMeshes, false);
      if (hits.length > 0) {
        // Pick lowest reasonable lower-tier bench surface (<13.5m) first so roof beams don't block
        let benchY = hits[0].point.y;
        for (let h = 0; h < hits.length; h++) {
          if (hits[h].point.y >= 1.2 && hits[h].point.y <= 13.5) {
            benchY = hits[h].point.y;
            break;
          }
        }
        this.crowdBaseY[i] = benchY + 0.02;
      }
    }
    this.updateCrowdTransforms(this.crowdExcitement);
  }

  private ensureGrassPbrTriad(maxAnisotropy: number): {
    albedoCanvas: HTMLCanvasElement;
    albedoTex: THREE.CanvasTexture;
    normalTex: THREE.DataTexture;
    roughnessTex: THREE.DataTexture;
  } {
    if (this.cachedGrassPbr) return this.cachedGrassPbr;

    const S = 512;
    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = S;
    albedoCanvas.height = S;
    const ctx = albedoCanvas.getContext('2d')!;

    // Deep dark organic soil & thatch root bed (authentic depth between blades!)
    ctx.fillStyle = '#17300e';
    ctx.fillRect(0, 0, S, S);

    // Subtle humus/moss micro-mottling so bare root gaps never look uniform
    const heightBuf = new Float32Array(S * S);
    const roughBuf = new Uint8Array(S * S);
    roughBuf.fill(244); // matte soil ~0.96

    let seed = 90210;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 420; i++) {
      const mx = rand() * S;
      const my = rand() * S;
      const mr = 8 + rand() * 20;
      const g = ctx.createRadialGradient(mx, my, 1, mx, my, mr);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(34, 62, 18, 0.34)' : 'rgba(14, 28, 9, 0.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    }

    // Helper: paint a single seamlessly-wrapped tapered grass blade into albedo + height + roughness
    const drawBlade = (
      x0: number,
      y0: number,
      ang: number,
      len: number,
      baseW: number,
      bend: number,
      hBase: number,
      hTip: number,
      roughTip: number,
      r0: number,
      g0: number,
      b0: number,
      r1: number,
      g1: number,
      b1: number,
    ) => {
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const px = -dy;
      const py = dx;
      const x1 = x0 + dx * len * 0.52 + px * bend * 0.45;
      const y1 = y0 + dy * len * 0.52 + py * bend * 0.45;
      const x2 = x0 + dx * len + px * bend;
      const y2 = y0 + dy * len + py * bend;

      const grad = ctx.createLinearGradient(x0, y0, x2, y2);
      grad.addColorStop(0, `rgb(${r0},${g0},${b0})`);
      grad.addColorStop(1, `rgb(${r1},${g1},${b1})`);
      ctx.fillStyle = grad;

      // Wrap across tile edges so texture tiles with ZERO seams
      for (let wx = -1; wx <= 1; wx++) {
        for (let wy = -1; wy <= 1; wy++) {
          const ox = wx * S;
          const oy = wy * S;
          const rx0 = x0 + ox;
          const ry0 = y0 + oy;
          const rx2 = x2 + ox;
          const ry2 = y2 + oy;
          if (
            Math.max(rx0, rx2) < -6 ||
            Math.min(rx0, rx2) > S + 6 ||
            Math.max(ry0, ry2) < -6 ||
            Math.min(ry0, ry2) > S + 6
          ) {
            continue;
          }
          const rx1 = x1 + ox;
          const ry1 = y1 + oy;
          ctx.beginPath();
          ctx.moveTo(rx0 - px * baseW, ry0 - py * baseW);
          ctx.quadraticCurveTo(rx1 - px * baseW * 0.58, ry1 - py * baseW * 0.58, rx2, ry2);
          ctx.quadraticCurveTo(rx1 + px * baseW * 0.58, ry1 + py * baseW * 0.58, rx0 + px * baseW, ry0 + py * baseW);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Stamp matching height & dew roughness along blade spine (tile-wrapped)
      const steps = 6;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const omt = 1 - t;
        const bx = omt * omt * x0 + 2 * omt * t * x1 + t * t * x2;
        const by = omt * omt * y0 + 2 * omt * t * y1 + t * t * y2;
        const hVal = hBase + (hTip - hBase) * t;
        const halfW = Math.max(0.6, baseW * (1 - t * 0.85));
        const rVal = Math.round(THREE.MathUtils.lerp(222, roughTip, t));
        const rad = Math.ceil(halfW);
        for (let oy = -rad; oy <= rad; oy++) {
          for (let ox = -rad; ox <= rad; ox++) {
            const dist = Math.hypot(ox, oy);
            if (dist > halfW + 0.35) continue;
            const ridge = 1 - (dist / (halfW + 0.5)) * 0.45;
            const pxI = ((Math.floor(bx + ox) % S) + S) % S;
            const pyI = ((Math.floor(by + oy) % S) + S) % S;
            const idx = pyI * S + pxI;
            const cand = hVal * ridge;
            if (cand > heightBuf[idx]) {
              heightBuf[idx] = cand;
              roughBuf[idx] = rVal;
            }
          }
        }
      }
    };

    // Tier 1: dense deep-emerald under-canopy blades (creates lush PES velvet fullness)
    for (let i = 0; i < 6500; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const ang = rand() * Math.PI * 2;
      const len = 5.5 + rand() * 8.5;
      const w = 1.15 + rand() * 0.9;
      const bend = (rand() - 0.5) * 4.5;
      drawBlade(
        x, y, ang, len, w, bend, 0.14, 0.46, 185,
        18 + Math.floor(rand() * 14), 48 + Math.floor(rand() * 20), 12 + Math.floor(rand() * 10),
        38 + Math.floor(rand() * 22), 88 + Math.floor(rand() * 28), 22 + Math.floor(rand() * 14),
      );
    }

    // Tier 2: crisp mid-height mowed ryegrass blades
    for (let i = 0; i < 5800; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const ang = rand() * Math.PI * 2;
      const len = 6.5 + rand() * 10.0;
      const w = 0.95 + rand() * 0.85;
      const bend = (rand() - 0.5) * 5.5;
      const isDry = rand() < 0.045;
      if (isDry) {
        drawBlade(
          x, y, ang, len * 0.85, w * 0.85, bend, 0.25, 0.65, 200,
          76, 72, 28,
          144, 134, 58,
        );
      } else {
        drawBlade(
          x, y, ang, len, w, bend, 0.28, 0.72, 156,
          28 + Math.floor(rand() * 18), 72 + Math.floor(rand() * 24), 18 + Math.floor(rand() * 12),
          64 + Math.floor(rand() * 28), 132 + Math.floor(rand() * 34), 32 + Math.floor(rand() * 18),
        );
      }
    }

    // Tier 3: sunlit upper blade tips & morning-dew highlights (pop sharply up close!)
    for (let i = 0; i < 2900; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const ang = rand() * Math.PI * 2;
      const len = 5.5 + rand() * 8.5;
      const w = 0.72 + rand() * 0.62;
      const bend = (rand() - 0.5) * 6.0;
      drawBlade(
        x, y, ang, len, w, bend, 0.48, 0.98, 114,
        52 + Math.floor(rand() * 20), 110 + Math.floor(rand() * 26), 26 + Math.floor(rand() * 12),
        106 + Math.floor(rand() * 34), 178 + Math.floor(rand() * 32), 48 + Math.floor(rand() * 22),
      );
    }

    // Build crisp seamless tangent-space normal & roughness DataTextures from blade heightfield
    const normData = new Uint8Array(S * S * 4);
    const roughData = new Uint8Array(S * S * 4);
    const strength = 4.6;
    for (let y = 0; y < S; y++) {
      const ym = ((y - 1 + S) % S) * S;
      const yp = ((y + 1) % S) * S;
      const row = y * S;
      for (let x = 0; x < S; x++) {
        const xm = (x - 1 + S) % S;
        const xp = (x + 1) % S;
        const hL = heightBuf[row + xm];
        const hR = heightBuf[row + xp];
        const hD = heightBuf[ym + x];
        const hU = heightBuf[yp + x];
        let nx = (hL - hR) * strength;
        let ny = (hD - hU) * strength;
        let nz = 1.0;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;
        const off = (row + x) * 4;
        normData[off] = Math.round((nx * 0.5 + 0.5) * 255);
        normData[off + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        normData[off + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        normData[off + 3] = 255;

        const rv = roughBuf[row + x];
        roughData[off] = rv;
        roughData[off + 1] = rv;
        roughData[off + 2] = rv;
        roughData[off + 3] = 255;
      }
    }

    const albedoTex = new THREE.CanvasTexture(albedoCanvas);
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    albedoTex.wrapS = THREE.RepeatWrapping;
    albedoTex.wrapT = THREE.RepeatWrapping;
    albedoTex.generateMipmaps = true;
    albedoTex.minFilter = THREE.LinearMipmapLinearFilter;
    albedoTex.magFilter = THREE.LinearFilter;
    albedoTex.anisotropy = Math.max(4, maxAnisotropy);

    const normalTex = new THREE.DataTexture(normData, S, S, THREE.RGBAFormat);
    normalTex.colorSpace = THREE.NoColorSpace;
    normalTex.wrapS = THREE.RepeatWrapping;
    normalTex.wrapT = THREE.RepeatWrapping;
    normalTex.repeat.set(42, 66);
    normalTex.generateMipmaps = true;
    normalTex.minFilter = THREE.LinearMipmapLinearFilter;
    normalTex.magFilter = THREE.LinearFilter;
    normalTex.anisotropy = Math.max(4, maxAnisotropy);
    normalTex.needsUpdate = true;

    const roughnessTex = new THREE.DataTexture(roughData, S, S, THREE.RGBAFormat);
    roughnessTex.colorSpace = THREE.NoColorSpace;
    roughnessTex.wrapS = THREE.RepeatWrapping;
    roughnessTex.wrapT = THREE.RepeatWrapping;
    roughnessTex.repeat.set(42, 66);
    roughnessTex.generateMipmaps = true;
    roughnessTex.minFilter = THREE.LinearMipmapLinearFilter;
    roughnessTex.magFilter = THREE.LinearFilter;
    roughnessTex.anisotropy = Math.max(4, maxAnisotropy);
    roughnessTex.needsUpdate = true;

    this.cachedGrassPbr = { albedoCanvas, albedoTex, normalTex, roughnessTex };
    return this.cachedGrassPbr;
  }

  private drawTurfComposite(
    canvas: HTMLCanvasElement,
    grassTile: HTMLCanvasElement | HTMLImageElement | null,
  ): void {
    const ctx = canvas.getContext('2d')!;
    const W = 2048;
    const H = 2048;
    const scaleRatio = canvas.width / 2048;
    ctx.save();
    ctx.setTransform(scaleRatio, 0, 0, scaleRatio, 0, 0);

    if (grassTile) {
      // Tile high-contrast PES ryegrass blade texture cleanly at crisp field scale
      const pattern = ctx.createPattern(grassTile, 'repeat');
      if (pattern) {
        ctx.save();
        ctx.scale(0.32, 0.32);
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, W / 0.32, H / 0.32);
        ctx.restore();
      } else {
        ctx.fillStyle = '#2d7021';
        ctx.fillRect(0, 0, W, H);
      }
      // Subtle warm stadium emerald balance (keeps real root depth & golden tips!)
      ctx.fillStyle = 'rgba(40, 108, 28, 0.06)';
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = '#296b1f';
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle organic pitch moisture & sunlight variation across stadium bowl
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 64; i++) {
      const px = rand() * W;
      const py = rand() * H;
      const pr = 90 + rand() * 210;
      const g = ctx.createRadialGradient(px, py, 8, px, py, pr);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(98, 178, 56, 0.075)' : 'rgba(12, 42, 12, 0.09)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }

    // Iconic PES 2021 bold alternating velvet stadium mowing stripes (18 cuts)
    const stripes = 18;
    const stripeH = H / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle =
        i % 2 === 0
          ? 'rgba(8, 30, 10, 0.19)' // rich deep velvet forest cut
          : 'rgba(146, 224, 92, 0.11)'; // warm sunlit lime-emerald cut
      ctx.fillRect(0, i * stripeH, W, stripeH + 1);
    }

    // Subtle secondary cross-cut mow pattern (Wembley/Camp Nou luxury weave)
    const vStripes = 12;
    const vW = W / vStripes;
    for (let i = 0; i < vStripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 0, 0, 0.025)' : 'rgba(205, 255, 165, 0.025)';
      ctx.fillRect(i * vW, 0, vW + 1, H);
    }

    // Pitch geometry metrics in 2048px space (aligned with turfWidth = WIDTH+8.5, turfLength = LENGTH+12.0)
    const padX = 132;
    const padY = 122;
    const pw = W - padX * 2;
    const ph = H - padY * 2;

    // Realistic penalty-box, goalmouth & center-spot cleat wear with stubble specks
    const drawWearPatch = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
      grad.addColorStop(0, `rgba(118, 96, 52, ${alpha})`);
      grad.addColorStop(0.55, `rgba(74, 88, 38, ${alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      for (let d = 0; d < 180; d++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand());
        const sx = cx + Math.cos(a) * rx * r * 0.9;
        const sy = cy + Math.sin(a) * ry * r * 0.9;
        ctx.fillStyle = d % 2 === 0 ? `rgba(138, 114, 62, ${alpha * 0.6})` : `rgba(38, 56, 20, ${alpha * 0.7})`;
        ctx.fillRect(sx, sy, 2.2, 1.5);
      }
    };
    drawWearPatch(W / 2, padY + 34, 155, 58, 0.28);
    drawWearPatch(W / 2, padY + ph - 34, 155, 58, 0.28);
    drawWearPatch(W / 2, padY + (this.pitch.PENALTY_SPOT_DIST / this.pitch.LENGTH) * ph, 44, 34, 0.16);
    drawWearPatch(W / 2, padY + ph - (this.pitch.PENALTY_SPOT_DIST / this.pitch.LENGTH) * ph, 44, 34, 0.16);
    drawWearPatch(W / 2, H / 2, 72, 72, 0.13);

    // Crisp 2048px FIFA chalk pitch lines (painted slightly translucent so blade tips poke through)
    ctx.strokeStyle = 'rgba(244, 248, 242, 0.88)';
    ctx.lineWidth = 7.5;

    ctx.strokeRect(padX, padY, pw, ph);

    ctx.beginPath();
    ctx.moveTo(padX, H / 2);
    ctx.lineTo(padX + pw, H / 2);
    ctx.stroke();

    const centerRadiusPx = (this.pitch.CENTER_CIRCLE_RADIUS / this.pitch.LENGTH) * ph;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, centerRadiusPx, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f5f8f3';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 10, 0, Math.PI * 2);
    ctx.fill();

    const penW = (this.pitch.PENALTY_AREA_WIDTH / this.pitch.WIDTH) * pw;
    const penD = (this.pitch.PENALTY_AREA_DEPTH / this.pitch.LENGTH) * ph;
    const goalBoxW = (this.pitch.GOAL_AREA_WIDTH / this.pitch.WIDTH) * pw;
    const goalBoxD = (this.pitch.GOAL_AREA_DEPTH / this.pitch.LENGTH) * ph;
    const penSpotD = (this.pitch.PENALTY_SPOT_DIST / this.pitch.LENGTH) * ph;

    ctx.strokeRect((W - penW) / 2, padY, penW, penD);
    ctx.strokeRect((W - goalBoxW) / 2, padY, goalBoxW, goalBoxD);
    ctx.beginPath();
    ctx.arc(W / 2, padY + penSpotD, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeRect((W - penW) / 2, padY + ph - penD, penW, penD);
    ctx.strokeRect((W - goalBoxW) / 2, padY + ph - goalBoxD, goalBoxW, goalBoxD);
    ctx.beginPath();
    ctx.arc(W / 2, padY + ph - penSpotD, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(W / 2, padY + penSpotD, centerRadiusPx * 0.72, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(W / 2, padY + ph - penSpotD, centerRadiusPx * 0.72, 1.22 * Math.PI, 1.78 * Math.PI);
    ctx.stroke();

    const cornerR = 36;
    const corners: [number, number, number, number][] = [
      [padX, padY, 0, Math.PI / 2],
      [padX + pw, padY, Math.PI / 2, Math.PI],
      [padX + pw, padY + ph, Math.PI, Math.PI * 1.5],
      [padX, padY + ph, Math.PI * 1.5, Math.PI * 2],
    ];
    corners.forEach(([cx, cy, a0, a1]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, cornerR, a0, a1);
      ctx.stroke();
    });

    // Organic green blade tips poking up through painted chalk lines
    const bleedCount = canvas.width <= 1024 ? 2200 : 5200;
    for (let i = 0; i < bleedCount; i++) {
      const lx = padX - 8 + rand() * (pw + 16);
      const ly = padY - 8 + rand() * (ph + 16);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(54, 118, 34, 0.12)' : 'rgba(26, 68, 18, 0.12)';
      ctx.fillRect(lx, ly, 1.6, 3.0);
    }
    ctx.restore();
  }

  private createTurfTexture(maxAnisotropy: number, grassTile: HTMLCanvasElement): THREE.CanvasTexture {
    const turfRes = 2048;

    const canvas = document.createElement('canvas');
    canvas.width = turfRes;
    canvas.height = turfRes;

    // Paint directly with our razor-sharp seamless PES ryegrass blade tile on frame 1 (zero delay!)
    this.drawTurfComposite(canvas, grassTile);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.max(4, maxAnisotropy);
    return tex;
  }

  private buildPitch(maxAnisotropy: number, assetLoader?: AssetLoader): void {
    const concreteTex = assetLoader?.loadRepeatedTexture(UPLOADED_ASSETS.concreteTex, 12, 14, true);

    // Concrete stadium floor apron
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(220, this.pitch.WIDTH * 3.0), Math.max(250, this.pitch.LENGTH * 2.45)),
      new THREE.MeshStandardMaterial({
        color: '#202833',
        map: concreteTex || null,
        roughness: 0.9,
        metalness: 0.05,
      }),
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.025;
    apron.receiveShadow = true;
    this.group.add(apron);

    // PES 2021 multi-layer turf deck: 2048px stripes/lines + razor-sharp world-space ryegrass PBR triad
    const turfWidth = this.pitch.WIDTH + 8.5;
    const turfLength = this.pitch.LENGTH + 12.0;
    const grassPbr = this.ensureGrassPbrTriad(maxAnisotropy);
    const turfTex = this.createTurfTexture(maxAnisotropy, grassPbr.albedoCanvas);

    // Match normal/roughness tile repeat to physical blade size (~2.6m per tile -> crisp close-up blades!)
    const repX = Math.max(20, Math.round(turfWidth / 2.65));
    const repZ = Math.max(30, Math.round(turfLength / 2.65));
    grassPbr.normalTex.repeat.set(repX, repZ);
    grassPbr.roughnessTex.repeat.set(repX, repZ);

    this.turfMaterial = new THREE.MeshStandardMaterial({
      map: turfTex,
      normalMap: grassPbr.normalTex,
      normalScale: new THREE.Vector2(1.85, 1.85),
      roughnessMap: grassPbr.roughnessTex,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.62,
    });

    this.turfMaterial.onBeforeCompile = (shader) => {
      const halfTurfLenStr = (turfLength * 0.5).toFixed(2);
      const turfLenStr = turfLength.toFixed(2);
      shader.uniforms.uGrassDetail = { value: grassPbr.albedoTex };

      shader.vertexShader =
        'varying vec3 vTurfWorldPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vTurfWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          `,
        );

      shader.fragmentShader =
        'uniform sampler2D uGrassDetail;\n' +
        'varying vec3 vTurfWorldPos;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
            #include <map_fragment>
            // Razor-sharp world-space ryegrass blade detail (250+ px/m up close, smooth far fade!)
            float camDistTurf = length(cameraPosition - vTurfWorldPos);
            float detailFade = 1.0 - smoothstep(14.0, 62.0, camDistTurf);
            vec2 bladeUv = vTurfWorldPos.xz * 0.42;
            vec3 bladeSample = texture2D(uGrassDetail, bladeUv).rgb;
            vec3 bladeSample2 = texture2D(uGrassDetail, vTurfWorldPos.xz * 1.15 + vec2(0.37, 0.71)).rgb;
            float bladeLum = dot(bladeSample, vec3(0.299, 0.587, 0.114));
            float fineLum = dot(bladeSample2, vec3(0.299, 0.587, 0.114));
            // Keep chalk lines crisp while etching sharp linear-calibrated grass blade relief into the turf
            float isChalk = smoothstep(0.55, 0.78, dot(diffuseColor.rgb, vec3(0.333)));
            float bladeContrast = smoothstep(0.022, 0.21, bladeLum * 0.72 + fineLum * 0.38);
            float microShade = mix(0.62, 1.44, bladeContrast);
            diffuseColor.rgb *= mix(1.0, microShade, detailFade * (1.0 - isChalk * 0.72));
            // Camera-angle-reactive Fox Engine mowing nap albedo shift!
            float gStripeWave = sin((vTurfWorldPos.z + ${halfTurfLenStr}) * (3.14159265 * 18.0 / ${turfLenStr}));
            float gMowDir = smoothstep(-0.14, 0.14, gStripeWave) * 2.0 - 1.0;
            vec3 gView = normalize(cameraPosition - vTurfWorldPos);
            float viewNap = clamp(gView.z * gMowDir * 0.85 + gMowDir * 0.25, -0.5, 0.65);
            diffuseColor.rgb *= mix(1.0, 1.0 + viewNap * 0.16, 1.0 - isChalk * 0.85);
            // Warm golden-emerald grass lift on mowed light cuts
            diffuseColor.rgb += vec3(0.018, 0.036, 0.004) * max(viewNap, 0.0) * (1.0 - isChalk);
            `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
            #include <roughnessmap_fragment>
            float rStripeWave = sin((vTurfWorldPos.z + ${halfTurfLenStr}) * (3.14159265 * 18.0 / ${turfLenStr}));
            float rMowNap = smoothstep(-0.18, 0.18, rStripeWave) * 2.0 - 1.0;
            vec3 turfViewDir = normalize(cameraPosition - vTurfWorldPos);
            float napSheen = clamp(dot(turfViewDir, vec3(0.0, 0.34, rMowNap)), -0.35, 0.65);
            roughnessFactor = clamp(roughnessFactor - napSheen * 0.15, 0.44, 0.96);
            `,
          )
          .replace(
            '#include <dithering_fragment>',
            `
            vec3 gViewDir = normalize(cameraPosition - vTurfWorldPos);
            float fresnelGrass = pow(1.0 - max(gViewDir.y, 0.0), 2.8);
            // Velvet backlit dew-kissed grass sheen under stadium floodlights & sun
            gl_FragColor.rgb += vec3(0.048, 0.105, 0.022) * fresnelGrass;
            #include <dithering_fragment>
            `,
          );
    };

    const turf = new THREE.Mesh(new THREE.PlaneGeometry(turfWidth, turfLength), this.turfMaterial);
    turf.rotation.x = -Math.PI / 2;
    turf.position.y = 0;
    turf.receiveShadow = true;
    this.group.add(turf);
  }

  private buildPitchGrassBlades(): void {
    // Lush 4-blade curved ryegrass clump (wraps seamlessly around the ball/action camera!)
    const bladeGeos: THREE.BufferGeometry[] = [];
    const bladesPerTuft = 4;
    const baseH = 0.056;
    const baseW = 0.0115;

    for (let b = 0; b < bladesPerTuft; b++) {
      const ang = (b / bladesPerTuft) * Math.PI * 2 + (b % 2 === 0 ? 0.25 : 0.62);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const ox = cos * (0.016 + (b % 2) * 0.01);
      const oz = sin * (0.016 + (b % 2) * 0.01);
      const h = baseH * (0.86 + (b % 3) * 0.14);
      const w = baseW * (0.9 + (b % 2) * 0.18);
      const lean = 0.024 + (b % 2) * 0.01;

      const positions = new Float32Array([
        ox - sin * w,       0,        oz + cos * w,
        ox + sin * w,       0,        oz - cos * w,
        ox - sin * w * 0.56 + cos * lean * 0.36, h * 0.52, oz + cos * w * 0.56 + sin * lean * 0.36,
        ox + sin * w * 0.56 + cos * lean * 0.36, h * 0.52, oz - cos * w * 0.56 + sin * lean * 0.36,
        ox + cos * lean,    h,        oz + sin * lean,
      ]);

      // Deep dark roots -> lush mid emerald -> sunlit golden-lime blade tip
      const colors = new Float32Array([
        0.30, 0.44, 0.18,
        0.30, 0.44, 0.18,
        0.64, 0.86, 0.38,
        0.64, 0.86, 0.38,
        0.96, 1.00, 0.68,
      ]);

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
      geo.computeVertexNormals();
      bladeGeos.push(geo);
    }

    const tuftGeo = BufferGeometryUtils.mergeGeometries(bladeGeos, false);
    bladeGeos.forEach((g) => g.dispose());

    const count = this.grassTuftMaxCount; // 9,600 clumps = 38,400 individual 3D blades in active play zone!
    const patchW = 24.0;
    const patchL = 20.0;
    const halfPatchW = patchW * 0.5;
    const halfPatchL = patchL * 0.5;

    const metaData = new Float32Array(count * 4);
    let seed = 4242;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      metaData[i * 4] = (rand() * 2 - 1) * halfPatchW;
      metaData[i * 4 + 1] = (rand() * 2 - 1) * halfPatchL;
      metaData[i * 4 + 2] = 0.78 + rand() * 0.58; // natural uneven height
      metaData[i * 4 + 3] = rand(); // subtle color/sway phase variation
    }
    tuftGeo.setAttribute('aGrassMeta', new THREE.InstancedBufferAttribute(metaData, 4));

    const padLength = this.pitch.LENGTH + 12.0;
    const boundX = this.pitch.HALF_WIDTH + 3.2;
    const boundZ = this.pitch.HALF_LENGTH + 4.8;

    this.grassTuftMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.02,
      side: THREE.DoubleSide,
      envMapIntensity: 0.55,
    });

    this.grassTuftMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uFocusXZ = { value: this.grassFocusXZ };
      shader.uniforms.uTramplers = { value: this.grassTramplers };
      this.grassTuftMat.userData.shader = shader;

      shader.vertexShader =
        `
        attribute vec4 aGrassMeta;
        uniform float uTime;
        uniform vec2 uFocusXZ;
        uniform vec4 uTramplers[5];
        varying float vStripeLight;
        varying float vTipGlow;
        varying float vHueVar;
        varying vec3 vBladeWorld;
        ` +
        shader.vertexShader
          .replace(
            '#include <project_vertex>',
            `
            vec2 patchSize = vec2(${patchW.toFixed(1)}, ${patchL.toFixed(1)});
            vec2 patchHalf = vec2(${halfPatchW.toFixed(1)}, ${halfPatchL.toFixed(1)});
            vec2 gRel = mod(aGrassMeta.xy - uFocusXZ + patchHalf, patchSize) - patchHalf;
            vec2 gWorldXZ = uFocusXZ + gRel;

            // Smooth fade-out at patch borders + hard trim outside stadium turf apron
            float edgeX = 1.0 - smoothstep(0.64, 0.99, abs(gRel.x) / patchHalf.x);
            float edgeZ = 1.0 - smoothstep(0.64, 0.99, abs(gRel.y) / patchHalf.y);
            float apronMask =
              step(abs(gWorldXZ.x), ${boundX.toFixed(2)}) *
              step(abs(gWorldXZ.y), ${boundZ.toFixed(2)});
            float hScale = aGrassMeta.z * edgeX * edgeZ * apronMask;

            float tipFactor = clamp(position.y / ${baseH.toFixed(3)}, 0.0, 1.0);
            float tipCurve = tipFactor * tipFactor;

            // Dual-harmonic rolling stadium breeze
            float gustPhase = uTime * 1.9 + gWorldXZ.x * 0.23 + gWorldXZ.y * 0.16 + aGrassMeta.w * 1.6;
            vec2 gWind = vec2(sin(gustPhase) * 0.018, cos(gustPhase * 0.78) * 0.012) * tipCurve;

            // Interactive physical bending under the ball & closest 4 players!
            vec2 gTrample = vec2(0.0);
            float gCrush = 0.0;
            for (int ti = 0; ti < 5; ti++) {
              vec4 tr = uTramplers[ti];
              if (tr.z > 0.01) {
                vec2 dv = gWorldXZ - tr.xy;
                float d = length(dv);
                float influence = (1.0 - smoothstep(0.0, tr.w, d)) * tr.z;
                if (influence > 0.001) {
                  vec2 pushDir = d > 0.001 ? dv / d : vec2(1.0, 0.0);
                  gTrample += pushDir * influence * 0.055 * tipFactor;
                  gCrush = max(gCrush, influence * 0.78);
                }
              }
            }

            // Local rotation/scale only (position is strictly locked to gWorldXZ!)
            vec4 grassLocal = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              grassLocal = instanceMatrix * grassLocal;
            #endif
            vec3 grassWorld = vec3(
              grassLocal.x + gWorldXZ.x + gWind.x + gTrample.x,
              max(0.0, grassLocal.y * hScale * (1.0 - gCrush)),
              grassLocal.z + gWorldXZ.y + gWind.y + gTrample.y
            );

            // Exact matching 18-stripe mowing pattern & subtle tip glow
            float gStripeW = sin((gWorldXZ.y + ${(padLength * 0.5).toFixed(2)}) * (3.14159265 * 18.0 / ${padLength.toFixed(2)}));
            vStripeLight = smoothstep(-0.18, 0.18, gStripeW);
            vTipGlow = tipFactor;
            vHueVar = aGrassMeta.w;
            vBladeWorld = grassWorld;

            vec4 mvPosition = modelViewMatrix * vec4(grassWorld, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            `,
          );

      shader.fragmentShader =
        `
        varying float vStripeLight;
        varying float vTipGlow;
        varying float vHueVar;
        varying vec3 vBladeWorld;
        ` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            // Match stadium mowed stripe tone in linear space + subtle organic clump variation
            vec3 darkCut = vec3(0.048, 0.165, 0.022);
            vec3 lightCut = vec3(0.092, 0.275, 0.040);
            vec3 baseCut = mix(darkCut, lightCut, vStripeLight);
            vec3 tintJitter = mix(vec3(0.90, 0.96, 0.86), vec3(1.12, 1.06, 0.90), vHueVar);
            diffuseColor.rgb *= baseCut * tintJitter * 1.65;
            `,
          )
          .replace(
            '#include <dithering_fragment>',
            `
            // Warm backlit subsurface translucency on sunlit blade tips
            vec3 bView = normalize(cameraPosition - vBladeWorld);
            float sss = pow(1.0 - max(bView.y, 0.0), 2.4) * vTipGlow;
            gl_FragColor.rgb += vec3(0.065, 0.135, 0.025) * sss;
            #include <dithering_fragment>
            `,
          );
    };

    this.grassTuftMesh = new THREE.InstancedMesh(tuftGeo, this.grassTuftMat, count);
    this.grassTuftMesh.receiveShadow = false;
    this.grassTuftMesh.castShadow = false;
    this.grassTuftMesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      // Pure rotation + scale at origin; world position wraps in vertex shader!
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const xzScale = 0.85 + rand() * 0.55;
      const yScale = 0.82 + rand() * 0.44;
      dummy.scale.set(xzScale, yScale, xzScale);
      dummy.updateMatrix();
      this.grassTuftMesh.setMatrixAt(i, dummy.matrix);
    }

    this.grassTuftMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.grassTuftMesh);
  }

  public updateGrassFocus(
    focusX: number,
    focusZ: number,
    ballX: number,
    ballZ: number,
    ballY: number,
    playerXZ?: Array<{ x: number; z: number }>,
  ): void {
    this.grassFocusXZ.set(focusX, focusZ);
    // Trampler 0: soccer ball parts blades right beneath it while rolling/bouncing low
    const ballNear = ballY < 0.45 ? THREE.MathUtils.clamp(1.0 - ballY / 0.45, 0, 1) : 0;
    this.grassTramplers[0].set(ballX, ballZ, ballNear * 0.95, 0.48);
    for (let i = 0; i < 4; i++) {
      const p = playerXZ && playerXZ[i];
      if (p) {
        this.grassTramplers[i + 1].set(p.x, p.z, 0.92, 0.68);
      } else {
        this.grassTramplers[i + 1].set(0, -100, 0, 0.68);
      }
    }
  }

  private buildPerimeterLED(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, 1024, 128);

    const banners = ['SL 27', 'MESSI · RONALDO · PELÉ', 'SOCCER LEGENDS 27', 'REAL-TIME PHYSICS'];
    banners.forEach((txt, idx) => {
      const x = idx * 256;
      ctx.fillStyle = idx % 2 === 0 ? '#c8ff29' : '#38bdf8';
      ctx.fillRect(x + 8, 12, 240, 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(txt, x + 128, 84);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    this.ledMaterials.push(mat);

    const boardH = 1.05;
    const sideOffsetX = this.pitch.HALF_WIDTH + 4.4;
    const endOffsetZ = this.pitch.HALF_LENGTH + 6.0;

    const sideGeo = new THREE.BoxGeometry(0.28, boardH, this.pitch.LENGTH + 10);
    const leftBoard = new THREE.Mesh(sideGeo, mat);
    leftBoard.position.set(-sideOffsetX, boardH / 2, 0);
    const rightBoard = new THREE.Mesh(sideGeo, mat);
    rightBoard.position.set(sideOffsetX, boardH / 2, 0);

    const endGeo = new THREE.BoxGeometry(this.pitch.WIDTH + 8, boardH, 0.28);
    const topBoard = new THREE.Mesh(endGeo, mat);
    topBoard.position.set(0, boardH / 2, -endOffsetZ);
    const botBoard = new THREE.Mesh(endGeo, mat);
    botBoard.position.set(0, boardH / 2, endOffsetZ);

    this.group.add(leftBoard, rightBoard, topBoard, botBoard);
  }

  private buildStandsAndRoof(assetLoader?: AssetLoader): void {
    const seatsTex = assetLoader?.loadRepeatedTexture(UPLOADED_ASSETS.seatsTex, 10, 2, true);
    const concreteTex = assetLoader?.loadRepeatedTexture(UPLOADED_ASSETS.concreteTex, 8, 2, true);
    this.concreteMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      emissive: new THREE.Color('#182436'),
      emissiveIntensity: 0.22,
      map: seatsTex || concreteTex || null,
      roughness: 0.85,
      metalness: 0.08,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.4, metalness: 0.68 });
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#28364a',
      roughness: 0.5,
      metalness: 0.5,
      side: THREE.DoubleSide,
    });

    const createStandBank = (
      width: number,
      x: number,
      z: number,
      rotY: number,
      tiers = 6,
    ) => {
      const bank = new THREE.Group();
      bank.position.set(x, 0, z);
      bank.rotation.y = rotY;

      for (let t = 0; t < tiers; t++) {
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(width, 1.35, 2.2),
          this.concreteMat,
        );
        step.position.set(0, 0.68 + t * 1.35, t * 1.9);
        step.receiveShadow = false;
        bank.add(step);
      }

      if (!this.compactStadiumMode) {
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(width + 2, 0.5, tiers * 2.1 + 4),
          roofMat,
        );
        roof.position.set(0, tiers * 1.4 + 4.5, tiers * 0.95);
        roof.rotation.x = 0.08;
        bank.add(roof);

        const fascia = new THREE.Mesh(
          new THREE.BoxGeometry(width + 2, 0.55, 0.55),
          steelMat,
        );
        fascia.position.set(0, tiers * 1.4 + 3.6, -1.8);
        bank.add(fascia);

        if (x > 0) {
          this.eastFallbackRoofParts.push(roof, fascia);
        } else if (x < 0) {
          this.westFallbackRoofParts.push(roof, fascia);
        }
      }

      this.fallbackStandsGroup.add(bank);
    };

    createStandBank(this.pitch.LENGTH + 20, -(this.pitch.HALF_WIDTH + 8.0), 0, -Math.PI / 2, 9);
    createStandBank(this.pitch.LENGTH + 20, this.pitch.HALF_WIDTH + 8.0, 0, Math.PI / 2, 9);
    createStandBank(this.pitch.WIDTH + 18, 0, -(this.pitch.HALF_LENGTH + 9.2), Math.PI, 9);
    createStandBank(this.pitch.WIDTH + 18, 0, this.pitch.HALF_LENGTH + 9.2, 0, 9);
    this.group.add(this.fallbackStandsGroup);
  }

  private buildAnimatedCrowd(): void {
    const seatsPerRowSide = this.pitch.LENGTH > 100 ? 60 : 52;
    const seatsPerRowEnd = this.pitch.LENGTH > 100 ? 44 : 38;
    const rows = 9;
    const totalSeats = (seatsPerRowSide * 2 + seatsPerRowEnd * 2) * rows;

    // 1. Seated fallback legs (hips at y=0, thighs forward +Z, shins/feet down onto step)
    const thighL = new THREE.BoxGeometry(0.11, 0.11, 0.34);
    thighL.translate(-0.085, 0.05, 0.14);
    const thighR = new THREE.BoxGeometry(0.11, 0.11, 0.34);
    thighR.translate(0.085, 0.05, 0.14);
    const shinL = new THREE.CylinderGeometry(0.055, 0.048, 0.42, 7);
    shinL.translate(-0.085, -0.18, 0.28);
    const shinR = new THREE.CylinderGeometry(0.055, 0.048, 0.42, 7);
    shinR.translate(0.085, -0.18, 0.28);
    const hipBridge = new THREE.BoxGeometry(0.28, 0.12, 0.20);
    hipBridge.translate(0, 0.06, 0.0);
    const legsGeo = BufferGeometryUtils.mergeGeometries([thighL, thighR, shinL, shinR, hipBridge], false);
    thighL.dispose(); thighR.dispose(); shinL.dispose(); shinR.dispose(); hipBridge.dispose();

    // 2. Seated sculpted human torso + broad shoulders + collar (origin at hip y=0)
    const chest = new THREE.CylinderGeometry(0.175, 0.142, 0.52, 10);
    chest.scale(1.22, 1.0, 0.72);
    chest.translate(0, 0.34, -0.02);
    const shoulderCapL = new THREE.SphereGeometry(0.082, 8, 6);
    shoulderCapL.translate(-0.20, 0.56, -0.02);
    const shoulderCapR = new THREE.SphereGeometry(0.082, 8, 6);
    shoulderCapR.translate(0.20, 0.56, -0.02);
    const torsoGeo = BufferGeometryUtils.mergeGeometries([chest, shoulderCapL, shoulderCapR], false);
    chest.dispose(); shoulderCapL.dispose(); shoulderCapR.dispose();

    // 3. Sculpted human head + neck + subtle nose bridge (seated height)
    const neck = new THREE.CylinderGeometry(0.050, 0.060, 0.12, 8);
    neck.translate(0, 0.65, -0.01);
    const cranium = new THREE.SphereGeometry(0.105, 12, 10);
    cranium.scale(0.88, 1.08, 0.96);
    cranium.translate(0, 0.79, 0.004);
    const nose = new THREE.ConeGeometry(0.018, 0.042, 5);
    nose.rotateX(Math.PI * 0.42);
    nose.translate(0, 0.785, 0.102);
    const headGeo = BufferGeometryUtils.mergeGeometries([neck, cranium, nose], false);
    neck.dispose(); cranium.dispose(); nose.dispose();

    // 4. Sculpted hair crown & hairline cap
    const hairGeo = new THREE.SphereGeometry(0.111, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
    hairGeo.scale(0.90, 1.02, 1.00);
    hairGeo.rotateX(-0.24);
    hairGeo.translate(0, 0.808, -0.01);

    // 5. Pivoted arm (origin at shoulder y=0, extending down y=-0.42)
    const upperArm = new THREE.CylinderGeometry(0.050, 0.040, 0.40, 7);
    upperArm.translate(0, -0.20, 0);
    const hand = new THREE.SphereGeometry(0.040, 6, 5);
    hand.translate(0, -0.41, 0.03);
    const armGeo = BufferGeometryUtils.mergeGeometries([upperArm, hand], false);
    upperArm.dispose(); hand.dispose();

    const clothMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 });
    const skinMat = new THREE.MeshStandardMaterial({ roughness: 0.64, metalness: 0.02 });
    const hairMat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.02 });

    this.crowdLegsMesh = new THREE.InstancedMesh(legsGeo, clothMat, totalSeats);
    this.crowdTorsoMesh = new THREE.InstancedMesh(torsoGeo, clothMat, totalSeats);
    this.crowdHeadMesh = new THREE.InstancedMesh(headGeo, skinMat, totalSeats);
    this.crowdHairMesh = new THREE.InstancedMesh(hairGeo, hairMat, totalSeats);
    this.crowdArmLMesh = new THREE.InstancedMesh(armGeo, clothMat, totalSeats);
    this.crowdArmRMesh = new THREE.InstancedMesh(armGeo, clothMat, totalSeats);

    const allParts = [
      this.crowdLegsMesh,
      this.crowdTorsoMesh,
      this.crowdHeadMesh,
      this.crowdHairMesh,
      this.crowdArmLMesh,
      this.crowdArmRMesh,
    ];
    allParts.forEach((m) => {
      m.castShadow = false;
      m.receiveShadow = false;
      m.frustumCulled = false;
      this.group.add(m);
    });

    this.crowdBaseX = new Float32Array(totalSeats);
    this.crowdBaseY = new Float32Array(totalSeats);
    this.crowdBaseZ = new Float32Array(totalSeats);
    this.crowdRotY = new Float32Array(totalSeats);
    this.crowdScale = new Float32Array(totalSeats);
    this.crowdPhase = new Float32Array(totalSeats);
    this.crowdCheerStyle = new Float32Array(totalSeats);
    this.crowdShirtChoice = new Uint8Array(totalSeats);

    const shirtPalette = [
      new THREE.Color('#a50044'), // Barca garnet
      new THREE.Color('#004d98'), // Barca navy-blue
      new THREE.Color('#5eb5f7'), // Argentina sky
      new THREE.Color('#f8fafc'), // Away crisp white
      new THREE.Color('#c81d25'), // Crimson
      new THREE.Color('#facc15'), // Brazil yellow
      new THREE.Color('#1e293b'), // Slate jacket
      new THREE.Color('#15803d'), // Emerald
    ];
    this.crowdShirtPaletteColors = shirtPalette;
    const trouserPalette = [
      new THREE.Color('#1e293b'),
      new THREE.Color('#111827'),
      new THREE.Color('#334155'),
      new THREE.Color('#27272a'),
      new THREE.Color('#3f3f46'),
    ];
    const skinPalette = [
      new THREE.Color('#fde0c8'),
      new THREE.Color('#f1c29d'),
      new THREE.Color('#e0aa84'),
      new THREE.Color('#c6865c'),
      new THREE.Color('#9c613d'),
      new THREE.Color('#704228'),
      new THREE.Color('#4d2c19'),
    ];
    const hairPalette = [
      new THREE.Color('#141110'),
      new THREE.Color('#2a1c13'),
      new THREE.Color('#4f311d'),
      new THREE.Color('#7d522c'),
      new THREE.Color('#c8a254'),
      new THREE.Color('#94a3b8'),
    ];

    let seed = 9001;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const dummy = new THREE.Object3D();
    let idx = 0;

    const addRow = (
      count: number,
      startX: number,
      startZ: number,
      stepX: number,
      stepZ: number,
      y: number,
      rotY: number,
    ) => {
      for (let i = 0; i < count; i++) {
        const px = startX + i * stepX + (rand() - 0.5) * 0.18;
        const pz = startZ + i * stepZ + (rand() - 0.5) * 0.18;
        const py = y;
        const s = 0.92 + rand() * 0.16;
        const yaw = rotY + (rand() - 0.5) * 0.18;

        this.crowdBaseX[idx] = px;
        this.crowdBaseY[idx] = py;
        this.crowdBaseZ[idx] = pz;
        this.crowdRotY[idx] = yaw;
        this.crowdScale[idx] = s;
        this.crowdPhase[idx] = rand() * Math.PI * 2;
        this.crowdCheerStyle[idx] = rand();

        dummy.position.set(px, py, pz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();

        this.crowdLegsMesh.setMatrixAt(idx, dummy.matrix);
        this.crowdTorsoMesh.setMatrixAt(idx, dummy.matrix);
        this.crowdHeadMesh.setMatrixAt(idx, dummy.matrix);
        this.crowdHairMesh.setMatrixAt(idx, dummy.matrix);

        const shirtIdx = Math.floor(rand() * shirtPalette.length);
        this.crowdShirtChoice[idx] = shirtIdx;
        const shirtCol = shirtPalette[shirtIdx];
        const legCol = trouserPalette[Math.floor(rand() * trouserPalette.length)];
        const skinCol = skinPalette[Math.floor(rand() * skinPalette.length)];
        const hairCol = hairPalette[Math.floor(rand() * hairPalette.length)];

        this.crowdLegsMesh.setColorAt(idx, legCol);
        this.crowdTorsoMesh.setColorAt(idx, shirtCol);
        this.crowdHeadMesh.setColorAt(idx, skinCol);
        // ~10% spectators closely buzzed / bald matching skin
        this.crowdHairMesh.setColorAt(idx, rand() < 0.10 ? skinCol : hairCol);
        this.crowdArmLMesh.setColorAt(idx, shirtCol);
        this.crowdArmRMesh.setColorAt(idx, shirtCol);

        idx++;
      }
    };

    // Align seated spectator rows cleanly onto PES stadium.glb st001_cncr001 stand tiers
    const bowlScale = this.pitch.HALF_LENGTH / PITCH.HALF_LENGTH;
    const sideSpanZ = 98 * bowlScale;
    const endSpanX = 76 * bowlScale;
    const sideStepZ = sideSpanZ / Math.max(1, seatsPerRowSide - 1);
    const endStepX = endSpanX / Math.max(1, seatsPerRowEnd - 1);
    for (let r = 0; r < rows; r++) {
      const tread = (2.15 * r) * bowlScale;
      const sideX = (50.5 + tread) * bowlScale;
      const endZ = (71.2 + tread) * bowlScale;
      const sideY = (2.15 + 0.82 * r) * bowlScale;
      const endY = (2.00 + 0.82 * r) * bowlScale;
      addRow(seatsPerRowSide, -sideX, -sideSpanZ * 0.5, 0, sideStepZ, sideY, Math.PI / 2);
      addRow(seatsPerRowSide, sideX, -sideSpanZ * 0.5, 0, sideStepZ, sideY, -Math.PI / 2);
      addRow(seatsPerRowEnd, -endSpanX * 0.5, -endZ, endStepX, 0, endY, 0);
      addRow(seatsPerRowEnd, -endSpanX * 0.5, endZ, endStepX, 0, endY, Math.PI);
    }

    this.crowdCount = idx;
    this.updateCrowdTransforms(0);
    allParts.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  }

  private applyCrowdDensityCounts(): void {
    const density = THREE.MathUtils.clamp(this.crowdDensity, 0, 1.0);
    const visible = density > 0.01;
    if (this.usingWebCrowd && this.crowdWebStandMesh && this.crowdWebCheerMesh) {
      this.crowdWebStandMesh.visible = visible;
      this.crowdWebCheerMesh.visible = visible;
      this.crowdWebStandMesh.count = visible
        ? Math.max(1, Math.floor(this.crowdWebStandIndices.length * density))
        : 0;
      this.crowdWebCheerMesh.count = visible
        ? Math.max(1, Math.floor(this.crowdWebCheerIndices.length * density))
        : 0;
      return;
    }
    const activeFallback = visible ? Math.max(1, Math.floor(this.crowdCount * density)) : 0;
    if (this.crowdLegsMesh) {
      this.crowdLegsMesh.visible = visible;
      this.crowdLegsMesh.count = activeFallback;
    }
    if (this.crowdTorsoMesh) {
      this.crowdTorsoMesh.visible = visible;
      this.crowdTorsoMesh.count = activeFallback;
    }
    if (this.crowdHeadMesh) {
      this.crowdHeadMesh.visible = visible;
      this.crowdHeadMesh.count = activeFallback;
    }
    if (this.crowdHairMesh) {
      this.crowdHairMesh.visible = visible;
      this.crowdHairMesh.count = activeFallback;
    }
    if (this.crowdArmLMesh) {
      this.crowdArmLMesh.visible = visible;
      this.crowdArmLMesh.count = activeFallback;
    }
    if (this.crowdArmRMesh) {
      this.crowdArmRMesh.visible = visible;
      this.crowdArmRMesh.count = activeFallback;
    }
  }

  public setPerformanceQuality(opts: {
    crowdDensity: number;
    grassBladesEnabled: boolean;
    crowdUpdateHz: number;
  }): void {
    this.crowdDensity = THREE.MathUtils.clamp(opts.crowdDensity, 0, 1.0);
    this.crowdUpdateHz = Math.max(4, opts.crowdUpdateHz);
    this.grassBladesEnabled = opts.grassBladesEnabled;
    if (this.grassTuftMesh) {
      this.grassTuftMesh.visible = opts.grassBladesEnabled;
      // Dynamically adjust blade density safely with ZERO buffer reallocation
      this.grassTuftMesh.count = opts.grassBladesEnabled
        ? opts.crowdDensity >= 0.85
          ? this.grassTuftMaxCount
          : Math.floor(this.grassTuftMaxCount * 0.55)
        : 0;
    }
    this.applyCrowdDensityCounts();
  }

  private updateCrowdTransforms(excitement: number): void {
    // Keep seated spectators anchored cleanly on bench steps with subtle seated sway/celebration bounce
    const bounceAmp = 0.012 + excitement * 0.075;
    const freq = 2.0 + excitement * 4.8;
    const phaseBase = this.crowdTime * freq;

    if (this.usingWebCrowd && this.crowdWebStandMesh && this.crowdWebCheerMesh) {
      const standArr = this.crowdWebStandMesh.instanceMatrix.array as Float32Array;
      const standLimit = Math.min(this.crowdWebStandIndices.length, this.crowdWebStandMesh.count);
      for (let k = 0; k < standLimit; k++) {
        const idx = this.crowdWebStandIndices[k];
        const wave = Math.sin(phaseBase + this.crowdPhase[idx] + idx * 0.13);
        const lift = wave > 0 ? wave * bounceAmp : 0;
        standArr[k * 16 + 13] = this.crowdBaseY[idx] + lift;
      }
      const cheerArr = this.crowdWebCheerMesh.instanceMatrix.array as Float32Array;
      const cheerLimit = Math.min(this.crowdWebCheerIndices.length, this.crowdWebCheerMesh.count);
      for (let k = 0; k < cheerLimit; k++) {
        const idx = this.crowdWebCheerIndices[k];
        const wave = Math.sin(phaseBase * 1.15 + this.crowdPhase[idx] + idx * 0.13);
        const lift = wave > 0 ? wave * (bounceAmp * 1.35 + excitement * 0.04) : 0;
        cheerArr[k * 16 + 13] = this.crowdBaseY[idx] + lift;
      }
      this.crowdWebStandMesh.instanceMatrix.needsUpdate = true;
      this.crowdWebCheerMesh.instanceMatrix.needsUpdate = true;
      return;
    }

    const legsArr = this.crowdLegsMesh.instanceMatrix.array as Float32Array;
    const torsoArr = this.crowdTorsoMesh.instanceMatrix.array as Float32Array;
    const headArr = this.crowdHeadMesh.instanceMatrix.array as Float32Array;
    const hairArr = this.crowdHairMesh.instanceMatrix.array as Float32Array;
    const armLArr = this.crowdArmLMesh.instanceMatrix.array as Float32Array;
    const armRArr = this.crowdArmRMesh.instanceMatrix.array as Float32Array;

    const fallbackLimit = Math.min(this.crowdCount, this.crowdLegsMesh.count);
    for (let i = 0; i < fallbackLimit; i++) {
      const ph = this.crowdPhase[i];
      const wave = Math.sin(phaseBase + ph + i * 0.13);
      const lift = wave > 0 ? wave * bounceAmp : 0;

      const px = this.crowdBaseX[i];
      const py = this.crowdBaseY[i] + lift;
      const pz = this.crowdBaseZ[i];
      const ry = this.crowdRotY[i];
      const s = this.crowdScale[i];

      const cy = Math.cos(ry);
      const sy = Math.sin(ry);
      const baseOff = i * 16;

      // Seated legs stay firmly planted on the bench step
      legsArr[baseOff + 13] = this.crowdBaseY[i];

      // Upper body & head rock gently while remaining seated
      torsoArr[baseOff + 13] = py;
      headArr[baseOff + 13] = py;
      hairArr[baseOff + 13] = py;

      // Arm shoulder world offset: local (±0.21, 0.56, -0.02) rotated by Y=ry and scaled by s
      const shY = py + 0.56 * s;
      const dxL = -0.21 * s;
      const dxR = 0.21 * s;
      const armLX = px + dxL * cy;
      const armLZ = pz - dxL * sy;
      const armRX = px + dxR * cy;
      const armRZ = pz - dxR * sy;

      // Arm cheer angle: relaxed down (0 rad), swings upward (PI * 0.82 rad) during goals/cheering
      const style = this.crowdCheerStyle[i];
      const activeCheer = Math.min(1, excitement * 0.85 + (style > 0.72 ? 0.35 : 0.04));
      const cheerWave = 0.5 + 0.5 * Math.sin(phaseBase * 1.3 + ph * 2.0);
      const raiseL = activeCheer * (1.2 + cheerWave * 1.45);
      const raiseR =
        style > 0.35
          ? activeCheer * (1.1 + (0.5 + 0.5 * Math.cos(phaseBase * 1.3 + ph * 2.0)) * 1.45)
          : 0.12;

      // Compose R_y(ry) * R_z(-raiseL) * scale(s) directly into 4x4 column-major matrix
      const czL = Math.cos(-raiseL);
      const szL = Math.sin(-raiseL);
      armLArr[baseOff + 0] = cy * czL * s;
      armLArr[baseOff + 1] = szL * s;
      armLArr[baseOff + 2] = -sy * czL * s;
      armLArr[baseOff + 3] = 0;
      armLArr[baseOff + 4] = -cy * szL * s;
      armLArr[baseOff + 5] = czL * s;
      armLArr[baseOff + 6] = sy * szL * s;
      armLArr[baseOff + 7] = 0;
      armLArr[baseOff + 8] = sy * s;
      armLArr[baseOff + 9] = 0;
      armLArr[baseOff + 10] = cy * s;
      armLArr[baseOff + 11] = 0;
      armLArr[baseOff + 12] = armLX;
      armLArr[baseOff + 13] = shY;
      armLArr[baseOff + 14] = armLZ;
      armLArr[baseOff + 15] = 1;

      const czR = Math.cos(raiseR);
      const szR = Math.sin(raiseR);
      armRArr[baseOff + 0] = cy * czR * s;
      armRArr[baseOff + 1] = szR * s;
      armRArr[baseOff + 2] = -sy * czR * s;
      armRArr[baseOff + 3] = 0;
      armRArr[baseOff + 4] = -cy * szR * s;
      armRArr[baseOff + 5] = czR * s;
      armRArr[baseOff + 6] = sy * szR * s;
      armRArr[baseOff + 7] = 0;
      armRArr[baseOff + 8] = sy * s;
      armRArr[baseOff + 9] = 0;
      armRArr[baseOff + 10] = cy * s;
      armRArr[baseOff + 11] = 0;
      armRArr[baseOff + 12] = armRX;
      armRArr[baseOff + 13] = shY;
      armRArr[baseOff + 14] = armRZ;
      armRArr[baseOff + 15] = 1;
    }

    if (excitement > 0.14 || !this.crowdIdleUploaded) {
      this.crowdLegsMesh.instanceMatrix.needsUpdate = true;
      this.crowdIdleUploaded = true;
    }
    this.crowdTorsoMesh.instanceMatrix.needsUpdate = true;
    this.crowdHeadMesh.instanceMatrix.needsUpdate = true;
    this.crowdHairMesh.instanceMatrix.needsUpdate = true;
    this.crowdArmLMesh.instanceMatrix.needsUpdate = true;
    this.crowdArmRMesh.instanceMatrix.needsUpdate = true;
  }

  private buildFloodlights(): void {
    const pylonMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.75 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#fffbeb' });
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#fef9c3',
      transparent: true,
      opacity: 0.032,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const pad = this.pitch.LENGTH > 100 ? 19 : 16;
    const corners: [number, number][] = [
      [-this.pitch.HALF_WIDTH - pad, -this.pitch.HALF_LENGTH - pad],
      [this.pitch.HALF_WIDTH + pad, -this.pitch.HALF_LENGTH - pad],
      [-this.pitch.HALF_WIDTH - pad, this.pitch.HALF_LENGTH + pad],
      [this.pitch.HALF_WIDTH + pad, this.pitch.HALF_LENGTH + pad],
    ];

    // Soft radial floodlight halo sprite shared by all 4 stadium towers
    const flareCanvas = document.createElement('canvas');
    flareCanvas.width = 128;
    flareCanvas.height = 128;
    const fctx = flareCanvas.getContext('2d')!;
    const fgrad = fctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    fgrad.addColorStop(0, 'rgba(255, 253, 235, 0.95)');
    fgrad.addColorStop(0.28, 'rgba(254, 240, 138, 0.45)');
    fgrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    fctx.fillStyle = fgrad;
    fctx.fillRect(0, 0, 128, 128);
    const flareTex = new THREE.CanvasTexture(flareCanvas);
    flareTex.colorSpace = THREE.SRGBColorSpace;
    const flareMat = new THREE.SpriteMaterial({
      map: flareTex,
      color: '#fffbeb',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    corners.forEach(([x, z]) => {
      const tower = new THREE.Group();
      tower.position.set(x, 0, z);
      tower.lookAt(0, 0, 0);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.92, 36, 10), pylonMat);
      pole.position.y = 18;
      tower.add(pole);

      const rack = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 0.6), pylonMat);
      rack.position.set(0, 36, 0);
      rack.rotation.x = 0.42;
      tower.add(rack);

      const face = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.3), bulbMat);
      face.position.set(0, 36, 0.34);
      face.rotation.x = 0.42;
      tower.add(face);

      const halo = new THREE.Sprite(flareMat);
      halo.position.set(0, 36.2, 0.56);
      halo.scale.set(12.5, 12.5, 1);
      tower.add(halo);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(12.0, 38, 16, 1, true), beamMat);
      cone.position.set(0, 21, 14);
      cone.rotation.x = -1.05;
      tower.add(cone);
      this.floodlightBeams.push(cone);

      this.group.add(tower);
    });
  }

  private buildCornerFlags(): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 });
    const finialMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.85 });
    const flagMat = new THREE.MeshStandardMaterial({ color: '#c8ff29', roughness: 0.55, side: THREE.DoubleSide });

    const pts: [number, number][] = [
      [-this.pitch.HALF_WIDTH, -this.pitch.HALF_LENGTH],
      [this.pitch.HALF_WIDTH, -this.pitch.HALF_LENGTH],
      [-this.pitch.HALF_WIDTH, this.pitch.HALF_LENGTH],
      [this.pitch.HALF_WIDTH, this.pitch.HALF_LENGTH],
    ];

    pts.forEach(([x, z]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 8), poleMat);
      pole.position.set(x, 0.675, z);
      this.group.add(pole);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), finialMat);
      cap.position.set(x, 1.36, z);
      this.group.add(cap);

      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.3, 6, 2), flagMat);
      flag.position.set(x + (x < 0 ? 0.22 : -0.22), 1.2, z);
      this.group.add(flag);
      this.cornerFlags.push(flag);
    });
  }

  private buildGoal(side: TeamSide, goalLineZ: number): DynamicGoalNet {
    const dir = side === 'away' ? -1 : 1; // Away goal extends toward -Z, Home goal extends toward +Z
    const gw = this.pitch.GOAL_WIDTH;
    const hw = this.pitch.GOAL_HALF_WIDTH;
    const h = this.pitch.GOAL_HEIGHT;
    const d = this.pitch.GOAL_DEPTH;
    const r = Math.max(0.068, this.pitch.POST_RADIUS);

    // PES 2021 European Box Stadium Goal materials
    const postMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.24,
      metalness: 0.35,
    });
    const jointMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.32,
      metalness: 0.55,
    });
    const stanchionMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.34,
      metalness: 0.72,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.72,
      metalness: 0.25,
    });
    const netClipMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.55,
      metalness: 0.2,
    });

    const goalGroup = new THREE.Group();
    goalGroup.name = `pes2021_goal_${side}`;
    goalGroup.position.set(0, 0, goalLineZ);
    this.group.add(goalGroup);

    const frameGroup = new THREE.Group();
    goalGroup.add(frameGroup);
    this.goalContainers[side] = { group: goalGroup, frameGroup };

    // Front Goalposts & Crossbar (thick white enamel European regulation tube)
    const postGeo = new THREE.CylinderGeometry(r, r, h, 20);
    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(-hw, h / 2, 0);
    leftPost.castShadow = true;
    leftPost.receiveShadow = true;

    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(hw, h / 2, 0);
    rightPost.castShadow = true;
    rightPost.receiveShadow = true;

    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(r, r, gw, 20), postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, h, 0);
    crossbar.castShadow = true;
    crossbar.receiveShadow = true;

    // Smooth spherical corner elbow caps (seamless PES 2021 crossbar/post join)
    const cornerCapGeo = new THREE.SphereGeometry(r * 1.015, 16, 12);
    const capL = new THREE.Mesh(cornerCapGeo, postMat);
    capL.position.set(-hw, h, 0);
    capL.castShadow = true;
    const capR = new THREE.Mesh(cornerCapGeo, postMat);
    capR.position.set(hw, h, 0);
    capR.castShadow = true;

    // Subtle metallic elbow collar rings just below/inside crossbar corners
    const collarGeo = new THREE.TorusGeometry(r * 1.02, r * 0.12, 8, 16);
    const collarL = new THREE.Mesh(collarGeo, jointMat);
    collarL.rotation.x = Math.PI / 2;
    collarL.position.set(-hw, h - r * 1.4, 0);
    const collarR = new THREE.Mesh(collarGeo, jointMat);
    collarR.rotation.x = Math.PI / 2;
    collarR.position.set(hw, h - r * 1.4, 0);

    // Recessed ground anchor sleeves where front posts meet the turf
    const sleeveGeo = new THREE.CylinderGeometry(r * 1.32, r * 1.44, 0.08, 16);
    const sleeveL = new THREE.Mesh(sleeveGeo, sleeveMat);
    sleeveL.position.set(-hw, 0.03, 0);
    const sleeveR = new THREE.Mesh(sleeveGeo, sleeveMat);
    sleeveR.position.set(hw, 0.03, 0);

    // Anodized aluminum European box stanchions (slightly inset back pocket depth)
    const sr = r * 0.48;
    const backBend = 0.22;
    const stanchionOutX = hw + sr * 1.15;
    const stanchionBackZ = dir * (d + sr * 1.35);
    const stanchionTopY = h + sr * 0.65;

    const addBarBetween = (a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material, cast = false) => {
      const delta = new THREE.Vector3().subVectors(b, a);
      const len = delta.length();
      if (len < 0.001) return;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mat);
      bar.position.copy(a).addScaledVector(delta, 0.5);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      bar.castShadow = cast;
      frameGroup.add(bar);
    };

    // Vertical rear stanchions + horizontal top depth arms + diagonal side tension braces
    [-1, 1].forEach((sx) => {
      const x = sx * stanchionOutX;
      const postX = sx * hw;
      // Rear vertical column
      addBarBetween(
        new THREE.Vector3(x, 0.03, stanchionBackZ),
        new THREE.Vector3(x, stanchionTopY - backBend, stanchionBackZ),
        sr,
        stanchionMat,
        true,
      );
      // Curved top-rear stanchion corner elbow
      const elbow = new THREE.Mesh(
        new THREE.TorusGeometry(backBend, sr, 8, 12, Math.PI / 2),
        stanchionMat,
      );
      elbow.rotation.y = Math.PI / 2;
      if (dir > 0) {
        elbow.rotation.z = 0;
        elbow.position.set(x, stanchionTopY - backBend, stanchionBackZ - dir * backBend);
      } else {
        elbow.rotation.z = Math.PI / 2;
        elbow.position.set(x, stanchionTopY - backBend, stanchionBackZ - dir * backBend);
      }
      frameGroup.add(elbow);
      // Top side depth arm from rear corner to back of front post
      addBarBetween(
        new THREE.Vector3(x, stanchionTopY, stanchionBackZ - dir * backBend),
        new THREE.Vector3(postX, stanchionTopY - sr * 0.65, dir * (r * 0.55)),
        sr * 0.92,
        stanchionMat,
        true,
      );
      // Rear base ground rail along side
      addBarBetween(
        new THREE.Vector3(postX, 0.035, dir * (r * 0.6)),
        new THREE.Vector3(x, 0.035, stanchionBackZ),
        sr * 0.85,
        stanchionMat,
      );
      // Diagonal European box side tension strut
      addBarBetween(
        new THREE.Vector3(x, 0.04, dir * (d * 0.42)),
        new THREE.Vector3(x, stanchionTopY * 0.68, stanchionBackZ),
        sr * 0.56,
        stanchionMat,
      );
      // Rear ground anchor cap
      const rearFoot = new THREE.Mesh(
        new THREE.CylinderGeometry(sr * 1.45, sr * 1.65, 0.07, 10),
        sleeveMat,
      );
      rearFoot.position.set(x, 0.03, stanchionBackZ);
      frameGroup.add(rearFoot);
      // Front side ground anchor cap
      const midFoot = new THREE.Mesh(
        new THREE.CylinderGeometry(sr * 1.25, sr * 1.4, 0.06, 8),
        sleeveMat,
      );
      midFoot.position.set(x, 0.025, dir * (d * 0.42));
      frameGroup.add(midFoot);
    });

    // Rear top crossbar tension rod & bottom ground weighting bar (outside the net plane)
    addBarBetween(
      new THREE.Vector3(-stanchionOutX, stanchionTopY, stanchionBackZ),
      new THREE.Vector3(stanchionOutX, stanchionTopY, stanchionBackZ),
      sr * 0.78,
      stanchionMat,
    );
    addBarBetween(
      new THREE.Vector3(-stanchionOutX, 0.038, stanchionBackZ),
      new THREE.Vector3(stanchionOutX, 0.038, stanchionBackZ),
      sr * 0.92,
      stanchionMat,
    );
    // Low secondary back bumper rail (signature PES 2021 stadium goal detail)
    addBarBetween(
      new THREE.Vector3(-stanchionOutX, h * 0.22, stanchionBackZ),
      new THREE.Vector3(stanchionOutX, h * 0.22, stanchionBackZ),
      sr * 0.44,
      stanchionMat,
    );
    // Two dark vertical net-tension anchor clips along the rear bottom bar
    const clipCount = 9;
    const clipGeo = new THREE.CylinderGeometry(sr * 1.28, sr * 1.28, 0.045, 8);
    clipGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < clipCount; i++) {
      const t = i / (clipCount - 1);
      const cx = THREE.MathUtils.lerp(-hw * 0.94, hw * 0.94, t);
      const clip = new THREE.Mesh(clipGeo, netClipMat);
      clip.position.set(cx, 0.04, stanchionBackZ);
      frameGroup.add(clip);
    }

    frameGroup.add(leftPost, rightPost, crossbar, capL, capR, collarL, collarR, sleeveL, sleeveR);

    // High-subdivision reactive PES 2021 box net strictly fitted INSIDE the posts & crossbar
    const netW = Math.max(1, gw - r * 1.5);
    const netHW = netW / 2;
    const netTopY = h - r * 0.78;
    const netD = d - 0.03;

    const netPositions: number[] = [];
    const netUVs: number[] = [];
    const netIndices: number[] = [];
    // Role tag per vertex: 0 = pinned, 1 = back net, 2 = top roof net, 3 = side net
    const vertexRoles: number[] = [];
    let vertexOffset = 0;

    const appendPlane = (
      plane: THREE.PlaneGeometry,
      pos: THREE.Vector3,
      rot: THREE.Euler,
      role: number,
      sagFn?: (lx: number, ly: number, lz: number) => [number, number, number],
    ) => {
      const m = new THREE.Matrix4().compose(
        pos,
        new THREE.Quaternion().setFromEuler(rot),
        new THREE.Vector3(1, 1, 1),
      );
      plane.applyMatrix4(m);
      const p = plane.attributes.position;
      const u = plane.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        let vx = p.getX(i);
        let vy = p.getY(i);
        let vz = p.getZ(i);
        if (sagFn) {
          [vx, vy, vz] = sagFn(vx, vy, vz);
        }
        // Always clamp initial resting geometry strictly inside crossbar & posts
        vy = THREE.MathUtils.clamp(vy, 0.015, netTopY);
        vx = THREE.MathUtils.clamp(vx, -netHW, netHW);
        netPositions.push(vx, vy, vz);
        netUVs.push(u.getX(i), u.getY(i));
        const isFront = Math.abs(vz) < 0.09;
        const isFloor = vy < 0.055;
        vertexRoles.push(isFront || isFloor ? 0 : role);
      }
      const idx = plane.index!;
      for (let i = 0; i < idx.count; i++) {
        netIndices.push(idx.getX(i) + vertexOffset);
      }
      vertexOffset += p.count;
      plane.dispose();
    };

    // Back net (subtle inward resting slack near center, pinned at top/bottom/sides)
    appendPlane(
      new THREE.PlaneGeometry(netW, netTopY - 0.015, 28, 14),
      new THREE.Vector3(0, (netTopY + 0.015) / 2, dir * netD),
      new THREE.Euler(0, dir < 0 ? 0 : Math.PI, 0),
      1,
      (vx, vy, vz) => {
        const nx = 1 - Math.abs(vx) / Math.max(0.01, netHW);
        const ny = Math.sin((vy / Math.max(0.01, netTopY)) * Math.PI);
        return [vx, vy, vz - dir * nx * ny * 0.045];
      },
    );
    // Top roof net (sags slightly DOWN only — never rises above crossbar!)
    appendPlane(
      new THREE.PlaneGeometry(netW, netD, 28, 10),
      new THREE.Vector3(0, netTopY, dir * (netD / 2)),
      new THREE.Euler(Math.PI / 2, 0, 0),
      2,
      (vx, vy, vz) => {
        const nx = Math.cos((vx / Math.max(0.01, netHW)) * (Math.PI * 0.5));
        const nz = Math.sin((Math.abs(vz) / Math.max(0.01, netD)) * Math.PI);
        return [vx, vy - nx * nz * 0.05, vz];
      },
    );
    // Left side net
    appendPlane(
      new THREE.PlaneGeometry(netD, netTopY - 0.015, 10, 14),
      new THREE.Vector3(-netHW, (netTopY + 0.015) / 2, dir * (netD / 2)),
      new THREE.Euler(0, Math.PI / 2, 0),
      3,
    );
    // Right side net
    appendPlane(
      new THREE.PlaneGeometry(netD, netTopY - 0.015, 10, 14),
      new THREE.Vector3(netHW, (netTopY + 0.015) / 2, dir * (netD / 2)),
      new THREE.Euler(0, -Math.PI / 2, 0),
      3,
    );

    const combinedNetGeo = new THREE.BufferGeometry();
    combinedNetGeo.setAttribute('position', new THREE.Float32BufferAttribute(netPositions, 3));
    combinedNetGeo.setAttribute('uv', new THREE.Float32BufferAttribute(netUVs, 2));
    combinedNetGeo.setIndex(netIndices);
    combinedNetGeo.computeVertexNormals();
    combinedNetGeo.userData.vertexRoles = new Uint8Array(vertexRoles);

    // Fallback diamond mesh canvas texture until PES 2021 EvoWeb hexagonal texture attaches
    const netCanvas = document.createElement('canvas');
    netCanvas.width = 64;
    netCanvas.height = 64;
    const nctx = netCanvas.getContext('2d')!;
    nctx.strokeStyle = 'rgba(241, 245, 249, 0.88)';
    nctx.lineWidth = 4;
    nctx.beginPath();
    nctx.moveTo(0, 0);
    nctx.lineTo(64, 64);
    nctx.moveTo(64, 0);
    nctx.lineTo(0, 64);
    nctx.stroke();

    const netTex = new THREE.CanvasTexture(netCanvas);
    netTex.wrapS = THREE.RepeatWrapping;
    netTex.wrapT = THREE.RepeatWrapping;
    netTex.repeat.set(16, 7);

    const netMesh = new THREE.Mesh(
      combinedNetGeo,
      new THREE.MeshBasicMaterial({
        map: netTex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    netMesh.name = `pes2021_net_${side}`;
    goalGroup.add(netMesh);

    if (this.cachedGoalAsset) {
      this.applyPesNetMaterial(netMesh, this.cachedGoalAsset);
    }

    return {
      mesh: netMesh,
      basePositions: new Float32Array(netPositions),
      ripples: [],
    };
  }

  private applyPesNetMaterial(
    netMesh: THREE.Mesh,
    asset: { netAlbedo: THREE.Texture; netNormal: THREE.Texture },
  ): void {
    const prevMat = netMesh.material as THREE.MeshBasicMaterial;
    if (prevMat && prevMat.map && prevMat.map !== asset.netAlbedo) {
      prevMat.map.userData.disposed = true;
      prevMat.map.dispose();
    }
    if (prevMat) prevMat.dispose();

    netMesh.material = new THREE.MeshStandardMaterial({
      map: asset.netAlbedo,
      normalMap: asset.netNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      color: 0xffffff,
      transparent: true,
      alphaTest: 0.14,
      roughness: 0.42,
      metalness: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }

  public attachGoalAsset(asset: {
    netAlbedo: THREE.Texture;
    netNormal: THREE.Texture;
  }): void {
    this.cachedGoalAsset = {
      netAlbedo: asset.netAlbedo,
      netNormal: asset.netNormal,
    };
    this.attachGoalAssetInternal(this.cachedGoalAsset);
  }

  private attachGoalAssetInternal(asset: {
    netAlbedo: THREE.Texture;
    netNormal: THREE.Texture;
  }): void {
    const sides: TeamSide[] = ['away', 'home'];
    for (const side of sides) {
      const netObj = this.nets?.[side];
      if (!netObj) continue;
      this.applyPesNetMaterial(netObj.mesh, asset);
    }
  }

  public setHighCameraClearance(enabled: boolean, side: 'east' | 'west' = 'east'): void {
    this.highCameraClearance = enabled;
    this.highCameraSide = side;
    const hideEast = enabled && side === 'east';
    const hideWest = enabled && side === 'west';
    for (let i = 0; i < this.eastFallbackRoofParts.length; i++) {
      this.eastFallbackRoofParts[i].visible = !hideEast;
    }
    for (let i = 0; i < this.eastCanopyMeshes.length; i++) {
      this.eastCanopyMeshes[i].visible = !hideEast;
    }
    for (let i = 0; i < this.westFallbackRoofParts.length; i++) {
      this.westFallbackRoofParts[i].visible = !hideWest;
    }
    for (let i = 0; i < this.westCanopyMeshes.length; i++) {
      this.westCanopyMeshes[i].visible = !hideWest;
    }
  }

  public setAtmosphere(atmosphere: StadiumAtmosphere): void {
    this.currentAtmosphere = atmosphere;
    const isNight = atmosphere === 'night';
    this.floodlightBeams.forEach((cone) => {
      cone.visible = !this.compactStadiumMode && (isNight || atmosphere === 'sunset');
      (cone.material as THREE.MeshBasicMaterial).opacity = isNight ? 0.042 : 0.022;
    });
    this.ledMaterials.forEach((mat) => {
      mat.emissiveIntensity = isNight ? 0.95 : 0.45;
    });
  }

  private goalLightFlash = 0;

  public triggerGoalLightPulse(intensity = 1): void {
    this.goalLightFlash = Math.min(1.5, Math.max(this.goalLightFlash, intensity));
  }

  public triggerCrowdExcitement(amount = 1): void {
    this.crowdExcitement = Math.min(1.65, this.crowdExcitement + amount);
  }

  public triggerNetRipple(side: TeamSide, worldHit: THREE.Vector3, strength: number): void {
    const goalZ = side === 'away' ? -this.pitch.HALF_LENGTH : this.pitch.HALF_LENGTH;
    const localHit = new THREE.Vector3(worldHit.x, worldHit.y, worldHit.z - goalZ);
    const net = this.nets[side];
    net.ripples.push({
      impactLocal: localHit,
      age: 0,
      strength: THREE.MathUtils.clamp(strength, 0.35, 1.58),
    });
  }

  public update(dt: number, elapsed: number): void {
    this.crowdTime += dt;
    this.crowdExcitement = Math.max(0, this.crowdExcitement - dt * 0.38);

    if (this.goalLightFlash > 0) {
      this.goalLightFlash = Math.max(0, this.goalLightFlash - dt * 0.72);
      const baseLed = this.currentAtmosphere === 'night' ? 0.95 : 0.45;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 22);
      const boost = this.goalLightFlash * (0.55 + pulse * 0.85);
      for (let i = 0; i < this.ledMaterials.length; i++) {
        this.ledMaterials[i].emissiveIntensity = baseLed + boost;
      }
      const baseBeam = this.currentAtmosphere === 'night' ? 0.08 : 0.035;
      for (let i = 0; i < this.floodlightBeams.length; i++) {
        const cone = this.floodlightBeams[i];
        if (cone.visible) {
          (cone.material as THREE.MeshBasicMaterial).opacity =
            baseBeam + this.goalLightFlash * 0.055 * (0.6 + pulse * 0.4);
        }
      }
    }

    // Update 3D grass wind sway shader uniform
    if (this.grassTuftMat.userData.shader) {
      this.grassTuftMat.userData.shader.uniforms.uTime.value = elapsed;
    }

    // Scroll LED ad boards subtly
    if (this.ledMaterials[0]?.map) {
      this.ledMaterials[0].map.offset.x = (elapsed * 0.03) % 1;
    }

    // Sway corner flags
    this.cornerFlags.forEach((flag, idx) => {
      flag.rotation.y = Math.sin(elapsed * 4.5 + idx) * 0.25;
    });

    // Throttle spectator crowd updates to device performance budget
    this.crowdUpdateAccum += dt;
    const baseHz = this.crowdExcitement > 0.25 ? Math.max(this.crowdUpdateHz, 16) : this.crowdUpdateHz;
    const crowdInterval = 1 / Math.max(4, baseHz);
    if (this.crowdUpdateAccum >= crowdInterval) {
      this.crowdUpdateAccum = 0;
      this.updateCrowdTransforms(this.crowdExcitement);
    }

    // Update dynamic PES 2021 goal net ripples — super reactive & strictly clamped inside frame!
    const netPostR = Math.max(0.068, this.pitch.POST_RADIUS);
    const maxNetY = this.pitch.GOAL_HEIGHT - netPostR * 0.78;
    const minNetY = 0.015;
    const maxNetX = this.pitch.GOAL_HALF_WIDTH - netPostR * 0.75;
    const maxNetBackZ = this.pitch.GOAL_DEPTH + 0.62;

    (['away', 'home'] as TeamSide[]).forEach((side) => {
      const net = this.nets[side];
      if (net.ripples.length === 0) return;

      const posAttr = net.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const roles = net.mesh.geometry.userData.vertexRoles as Uint8Array | undefined;
      arr.set(net.basePositions);

      const dirZ = side === 'away' ? -1 : 1;
      let anyActive = false;

      for (let r = net.ripples.length - 1; r >= 0; r--) {
        const rip = net.ripples[r];
        rip.age += dt;
        if (rip.age > 1.85) {
          net.ripples.splice(r, 1);
          continue;
        }
        anyActive = true;
        // Punchy initial pocket billow followed by crisp multi-oscillation nylon snap-back
        const envelope = Math.exp(-rip.age * 2.45) * rip.strength;
        const waveMain = Math.sin(Math.min(Math.PI * 0.65, rip.age * 22)) * 0.55 + Math.cos(rip.age * 16.5) * 0.58;
        const decay = envelope * waveMain;
        const waveRadius = 0.45 + rip.age * 4.6;

        for (let v = 0; v < arr.length; v += 3) {
          const vi = v / 3;
          const role = roles ? roles[vi] : 1;
          if (role === 0) continue; // Strictly pinned at posts, crossbar front edge, and turf!

          const vx = net.basePositions[v];
          const vy = net.basePositions[v + 1];
          const vz = net.basePositions[v + 2];

          const dx = vx - rip.impactLocal.x;
          const dy = vy - rip.impactLocal.y;
          const dz = vz - rip.impactLocal.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

          // Core pocket push + secondary traveling ring wave across the hexagonal mesh
          const core = Math.exp(-dist * dist * 0.34);
          const ring = Math.exp(-Math.pow(dist - waveRadius, 2) * 1.4) * 0.42;
          const influence = core + ring;

          // Fade smoothly to 0 near top edge & side post edges so seams stay glued to the frame
          const edgeFadeTop = THREE.MathUtils.clamp((maxNetY - vy) / 0.22, 0, 1);
          const edgeFadeBot = THREE.MathUtils.clamp((vy - minNetY) / 0.16, 0, 1);
          const edgeFadeFront = THREE.MathUtils.clamp((Math.abs(vz) - 0.08) / 0.25, 0, 1);
          const edgeFadeSide = THREE.MathUtils.clamp((maxNetX - Math.abs(vx)) / 0.18, 0, 1);

          if (role === 1) {
            // Back net: big satisfying deep billow + gentle lateral spread
            const weight = influence * edgeFadeTop * edgeFadeBot * edgeFadeSide;
            arr[v + 2] += dirZ * weight * decay * 0.72;
            arr[v] += Math.sign(dx || 1) * Math.min(1, Math.abs(dx) * 0.4) * weight * decay * 0.09;
            // Subtle vertical settle (strictly clamped below crossbar below!)
            arr[v + 1] -= Math.abs(weight * decay) * 0.06;
          } else if (role === 2) {
            // Top roof net: ONLY dips/ripples downward inside the goal — NEVER rises above crossbar!
            const weight = influence * edgeFadeFront * edgeFadeSide;
            const downwardWave = Math.abs(weight * decay) * 0.24;
            arr[v + 1] -= downwardWave;
            arr[v + 2] += dirZ * weight * decay * 0.16;
          } else if (role === 3) {
            // Side nets: reactive lateral billow strictly behind the front post
            const sideSign = vx < 0 ? -1 : 1;
            const weight = influence * edgeFadeFront * edgeFadeTop * edgeFadeBot;
            arr[v] += sideSign * weight * decay * 0.26;
            arr[v + 2] += dirZ * weight * decay * 0.22;
          }
        }
      }

      // Final HARD CLAMP: net can NEVER go above crossbar or below turf!
      for (let v = 0; v < arr.length; v += 3) {
        const vi = v / 3;
        const role = roles ? roles[vi] : 1;
        if (arr[v + 1] > maxNetY) arr[v + 1] = maxNetY;
        if (arr[v + 1] < minNetY) arr[v + 1] = minNetY;
        if (role === 1) {
          arr[v] = THREE.MathUtils.clamp(arr[v], -maxNetX, maxNetX);
          if (side === 'home') {
            arr[v + 2] = THREE.MathUtils.clamp(arr[v + 2], this.pitch.GOAL_DEPTH - 0.18, maxNetBackZ);
          } else {
            arr[v + 2] = THREE.MathUtils.clamp(arr[v + 2], -maxNetBackZ, -this.pitch.GOAL_DEPTH + 0.18);
          }
        } else if (role === 2) {
          arr[v] = THREE.MathUtils.clamp(arr[v], -maxNetX, maxNetX);
          arr[v + 1] = Math.min(arr[v + 1], maxNetY - 0.005);
        }
      }

      posAttr.needsUpdate = true;
      if (anyActive) {
        net.mesh.geometry.computeVertexNormals();
      }
    });
  }

  public dispose(): void {
    const disposedMats = new Set<THREE.Material>();
    this.group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry) {
        m.geometry.dispose();
      }
      const mats = Array.isArray((obj as THREE.Mesh).material)
        ? ((obj as THREE.Mesh).material as THREE.Material[])
        : [(obj as THREE.Mesh).material as THREE.Material | undefined];
      mats.forEach((mat) => {
        if (!mat || disposedMats.has(mat)) return;
        disposedMats.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.normalMap?.dispose();
        std.roughnessMap?.dispose();
        std.emissiveMap?.dispose();
        mat.dispose();
      });
    });
    if (this.cachedGrassPbr) {
      this.cachedGrassPbr.albedoTex.dispose();
      this.cachedGrassPbr.normalTex.dispose();
      this.cachedGrassPbr.roughnessTex.dispose();
      this.cachedGrassPbr = null;
    }
  }
}
