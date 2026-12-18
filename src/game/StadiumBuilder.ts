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
  private currentAtmosphere: StadiumAtmosphere = 'night';
  private cachedCrowdAsset: {
    standingGeo: THREE.BufferGeometry;
    cheeringGeo: THREE.BufferGeometry;
    map: THREE.Texture | null;
  } | null = null;
  private cachedBowlModelTemplate: THREE.Group | null = null;
  private cachedGoalAsset: {
    model: THREE.Group;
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
      collectRetained(this.cachedGoalAsset.model);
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

  private drawTurfComposite(
    canvas: HTMLCanvasElement,
    grassPhoto: HTMLImageElement | null,
  ): void {
    const ctx = canvas.getContext('2d')!;
    const W = 2048;
    const H = 2048;
    const scaleRatio = canvas.width / 2048;
    ctx.save();
    ctx.setTransform(scaleRatio, 0, 0, scaleRatio, 0, 0);

    if (grassPhoto && grassPhoto.naturalWidth > 0) {
      // Tile authentic PES pitch turf photograph cleanly at crisp field scale
      const pattern = ctx.createPattern(grassPhoto, 'repeat');
      if (pattern) {
        ctx.save();
        ctx.scale(0.28, 0.28);
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, W / 0.28, H / 0.28);
        ctx.restore();
      } else {
        ctx.fillStyle = '#256c32';
        ctx.fillRect(0, 0, W, H);
      }
      // Subtle sunlit stadium grass pop while preserving authentic PES blade detail
      ctx.fillStyle = 'rgba(26, 94, 38, 0.08)';
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = '#185c22';
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle organic pitch variation (gentle tonal shifts across pitch)
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 48; i++) {
      const px = rand() * W;
      const py = rand() * H;
      const pr = 95 + rand() * 200;
      const g = ctx.createRadialGradient(px, py, 8, px, py, pr);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(72, 166, 62, 0.055)' : 'rgba(6, 40, 14, 0.075)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }

    // Alternating mowed directional turf stripes (18 rich crisp broadcast cuts across length)
    const stripes = 18;
    const stripeH = H / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(4, 28, 10, 0.14)' : 'rgba(116, 214, 88, 0.065)';
      ctx.fillRect(0, i * stripeH, W, stripeH + 1);
    }

    // Subtle secondary cross-cut mow pattern
    const vStripes = 12;
    const vW = W / vStripes;
    for (let i = 0; i < vStripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 0, 0, 0.015)' : 'rgba(255, 255, 255, 0.015)';
      ctx.fillRect(i * vW, 0, vW + 1, H);
    }

    // Fine directional mow glint over PES grass
    const speckCount = canvas.width <= 1024 ? 6000 : 16000;
    for (let i = 0; i < speckCount; i++) {
      const x = rand() * W;
      const y = rand() * H;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(198, 240, 148, 0.025)'
          : i % 3 === 1
          ? 'rgba(12, 34, 14, 0.030)'
          : 'rgba(92, 148, 62, 0.022)';
      ctx.fillRect(x, y, 1.5, 3.6);
    }

    // Pitch geometry metrics in 2048px space (aligned with turfWidth = WIDTH+8.5, turfLength = LENGTH+12.0)
    const padX = 132;
    const padY = 122;
    const pw = W - padX * 2;
    const ph = H - padY * 2;

    // Realistic penalty-box, goalmouth & center-spot cleat wear patches
    const drawWearPatch = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
      grad.addColorStop(0, `rgba(116, 98, 56, ${alpha})`);
      grad.addColorStop(0.55, `rgba(74, 92, 46, ${alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawWearPatch(W / 2, padY + 34, 160, 62, 0.28);
    drawWearPatch(W / 2, padY + ph - 34, 160, 62, 0.28);
    drawWearPatch(W / 2, padY + (this.pitch.PENALTY_SPOT_DIST / this.pitch.LENGTH) * ph, 46, 36, 0.16);
    drawWearPatch(W / 2, padY + ph - (this.pitch.PENALTY_SPOT_DIST / this.pitch.LENGTH) * ph, 46, 36, 0.16);
    drawWearPatch(W / 2, H / 2, 74, 74, 0.14);

    // Crisp 2048px FIFA chalk pitch lines
    ctx.strokeStyle = 'rgba(246, 250, 248, 0.90)';
    ctx.lineWidth = 7;

    // Touchlines & Goal lines
    ctx.strokeRect(padX, padY, pw, ph);

    // Halfway line & Center circle
    ctx.beginPath();
    ctx.moveTo(padX, H / 2);
    ctx.lineTo(padX + pw, H / 2);
    ctx.stroke();

    const centerRadiusPx = (this.pitch.CENTER_CIRCLE_RADIUS / this.pitch.LENGTH) * ph;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, centerRadiusPx, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 10, 0, Math.PI * 2);
    ctx.fill();

    // Penalty Boxes & Goal Boxes
    const penW = (this.pitch.PENALTY_AREA_WIDTH / this.pitch.WIDTH) * pw;
    const penD = (this.pitch.PENALTY_AREA_DEPTH / this.pitch.LENGTH) * ph;
    const goalBoxW = (this.pitch.GOAL_AREA_WIDTH / this.pitch.WIDTH) * pw;
    const goalBoxD = (this.pitch.GOAL_AREA_DEPTH / this.pitch.LENGTH) * ph;
    const penSpotD = (this.pitch.PENALTY_SPOT_DIST / this.pitch.LENGTH) * ph;

    // Top (-Z) Penalty Area
    ctx.strokeRect((W - penW) / 2, padY, penW, penD);
    ctx.strokeRect((W - goalBoxW) / 2, padY, goalBoxW, goalBoxD);
    ctx.beginPath();
    ctx.arc(W / 2, padY + penSpotD, 8, 0, Math.PI * 2);
    ctx.fill();

    // Bottom (+Z) Penalty Area
    ctx.strokeRect((W - penW) / 2, padY + ph - penD, penW, penD);
    ctx.strokeRect((W - goalBoxW) / 2, padY + ph - goalBoxD, goalBoxW, goalBoxD);
    ctx.beginPath();
    ctx.arc(W / 2, padY + ph - penSpotD, 8, 0, Math.PI * 2);
    ctx.fill();

    // Penalty Arcs
    ctx.beginPath();
    ctx.arc(W / 2, padY + penSpotD, centerRadiusPx * 0.72, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(W / 2, padY + ph - penSpotD, centerRadiusPx * 0.72, 1.22 * Math.PI, 1.78 * Math.PI);
    ctx.stroke();

    // 4 Corner Quarter-Circle Chalk Arcs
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

    // Organic turf bleed over chalk lines so lines look painted onto real grass blades
    const bleedCount = canvas.width <= 1024 ? 1800 : 4500;
    for (let i = 0; i < bleedCount; i++) {
      const lx = padX - 8 + rand() * (pw + 16);
      const ly = padY - 8 + rand() * (ph + 16);
      ctx.fillStyle = 'rgba(34, 88, 38, 0.08)';
      ctx.fillRect(lx, ly, 2, 3);
    }
    ctx.restore();
  }

  private createTurfTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const turfRes = 2048;

    const canvas = document.createElement('canvas');
    canvas.width = turfRes;
    canvas.height = turfRes;

    // Immediate crisp base before grass photo finishes decoding
    this.drawTurfComposite(canvas, null);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.max(4, maxAnisotropy);

    // Composite Poly Haven realistic grass photograph (/textures/grass/diff.jpg) once loaded
    const img = new Image();
    img.src = UPLOADED_ASSETS.grassDiff;
    img.onload = () => {
      if (tex.userData?.disposed) return;
      this.drawTurfComposite(canvas, img);
      tex.needsUpdate = true;
    };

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

    // Emerald turf deck with Poly Haven PBR leafy_grass diff/normal/roughness detail + mowed chalk lines
    const turfWidth = this.pitch.WIDTH + 8.5;
    const turfLength = this.pitch.LENGTH + 12.0;
    const turfTex = this.createTurfTexture(maxAnisotropy);
    const grassNor = assetLoader?.loadRepeatedTexture(UPLOADED_ASSETS.grassNor, 38, 60, false);
    const grassRough = assetLoader?.loadRepeatedTexture(UPLOADED_ASSETS.grassRough, 38, 60, false);
    if (grassNor) grassNor.anisotropy = maxAnisotropy;
    if (grassRough) grassRough.anisotropy = maxAnisotropy;

    this.turfMaterial = new THREE.MeshStandardMaterial({
      map: turfTex,
      normalMap: grassNor || null,
      normalScale: new THREE.Vector2(1.42, 1.42),
      roughnessMap: grassRough || null,
      roughness: 0.88,
      metalness: 0.01,
      envMapIntensity: 0.52,
    });

    this.turfMaterial.onBeforeCompile = (shader) => {
      const halfTurfLenStr = (turfLength * 0.5).toFixed(2);
      const turfLenStr = turfLength.toFixed(2);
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
        'varying vec3 vTurfWorldPos;\n' +
        shader.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            `
            #include <roughnessmap_fragment>
            float stripeWave = sin((vTurfWorldPos.z + ${halfTurfLenStr}) * (3.14159265 * 18.0 / ${turfLenStr}));
            float mowNap = smoothstep(-0.18, 0.18, stripeWave) * 2.0 - 1.0;
            vec3 turfViewDir = normalize(cameraPosition - vTurfWorldPos);
            float napSheen = clamp(dot(turfViewDir, vec3(0.0, 0.32, mowNap)), -0.3, 0.6);
            roughnessFactor = clamp(roughnessFactor - napSheen * 0.10, 0.56, 0.96);
            `,
          )
          .replace(
            '#include <dithering_fragment>',
            `
            vec3 gViewDir = normalize(cameraPosition - vTurfWorldPos);
            float fresnelGrass = pow(1.0 - max(gViewDir.y, 0.0), 3.2);
            gl_FragColor.rgb += vec3(0.025, 0.068, 0.020) * fresnelGrass;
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
    // 3-blade curved 3D grass tuft with root-to-tip vertex shading
    const bladeGeos: THREE.BufferGeometry[] = [];
    const bladesPerTuft = 3;
    const h = 0.036;
    const w = 0.011;

    for (let b = 0; b < bladesPerTuft; b++) {
      const ang = (b / bladesPerTuft) * Math.PI * 2 + 0.35;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const ox = cos * 0.009;
      const oz = sin * 0.009;
      const lean = 0.013;

      const positions = new Float32Array([
        ox - sin * w,       0,        oz + cos * w,
        ox + sin * w,       0,        oz - cos * w,
        ox - sin * w * 0.55 + cos * lean * 0.35, h * 0.54, oz + cos * w * 0.55 + sin * lean * 0.35,
        ox + sin * w * 0.55 + cos * lean * 0.35, h * 0.54, oz - cos * w * 0.55 + sin * lean * 0.35,
        ox + cos * lean,    h,        oz + sin * lean,
      ]);

      const colors = new Float32Array([
        0.52, 0.68, 0.36,
        0.52, 0.68, 0.36,
        0.80, 0.94, 0.60,
        0.80, 0.94, 0.60,
        0.98, 1.00, 0.84,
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

    this.grassTuftMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    this.grassTuftMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      this.grassTuftMat.userData.shader = shader;
      shader.vertexShader =
        'uniform float uTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float tipFactor = pow(clamp(position.y / 0.036, 0.0, 1.0), 1.5);
          #ifdef USE_INSTANCING
            vec3 instWorld = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
          #else
            vec3 instWorld = vec3(0.0);
          #endif
          float breeze = sin(uTime * 2.1 + instWorld.x * 0.32 + instWorld.z * 0.22);
          transformed.x += breeze * 0.011 * tipFactor;
          transformed.z += cos(uTime * 1.7 + instWorld.z * 0.28) * 0.007 * tipFactor;
          `,
        );
    };

    const count = this.pitch.LENGTH > 100 ? 5200 : 4200;
    this.grassTuftMesh = new THREE.InstancedMesh(tuftGeo, this.grassTuftMat, count);
    this.grassTuftMesh.receiveShadow = false;
    this.grassTuftMesh.castShadow = false;
    this.grassTuftMesh.frustumCulled = false;

    const turfWidth = this.pitch.WIDTH + 7.8;
    const turfLength = this.pitch.LENGTH + 11.2;
    const halfW = turfWidth * 0.5;
    const halfL = turfLength * 0.5;
    const padLength = this.pitch.LENGTH + 12.0;

    let seed = 4242;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const dummy = new THREE.Object3D();
    const darkStripeColor = new THREE.Color('#276c23');
    const lightStripeColor = new THREE.Color('#3d9233');
    const borderColor = new THREE.Color('#2f782a');
    const tempColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      // First 1400 tufts concentrated along perimeter & touchlines/goal aprons; remaining across the pitch
      let x: number;
      let z: number;
      const inPerimeter = i < 1400;
      if (inPerimeter) {
        if (i % 2 === 0) {
          x = (i % 4 === 0 ? -1 : 1) * (this.pitch.HALF_WIDTH + 0.2 + rand() * 3.5);
          z = (rand() * 2 - 1) * halfL;
        } else {
          x = (rand() * 2 - 1) * halfW;
          z = (i % 4 === 1 ? -1 : 1) * (this.pitch.HALF_LENGTH + 0.2 + rand() * 5.0);
        }
      } else {
        x = (rand() * 2 - 1) * this.pitch.HALF_WIDTH;
        z = (rand() * 2 - 1) * this.pitch.HALF_LENGTH;
      }

      const stripeIndex = Math.floor(((z + padLength * 0.5) / padLength) * 18);
      const isLightStripe = stripeIndex % 2 === 1;

      dummy.position.set(x, 0.0, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const xzScale = inPerimeter ? 1.25 + rand() * 0.45 : 1.02 + rand() * 0.42;
      const yScale = inPerimeter ? 0.95 + rand() * 0.35 : 0.66 + rand() * 0.28;
      dummy.scale.set(xzScale, yScale, xzScale);
      dummy.updateMatrix();
      this.grassTuftMesh.setMatrixAt(i, dummy.matrix);

      tempColor.copy(inPerimeter ? borderColor : isLightStripe ? lightStripeColor : darkStripeColor);
      tempColor.offsetHSL((rand() - 0.5) * 0.02, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.05);
      this.grassTuftMesh.setColorAt(i, tempColor);
    }

    this.grassTuftMesh.instanceMatrix.needsUpdate = true;
    if (this.grassTuftMesh.instanceColor) this.grassTuftMesh.instanceColor.needsUpdate = true;
    this.group.add(this.grassTuftMesh);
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
    const hw = this.pitch.GOAL_HALF_WIDTH;
    const h = this.pitch.GOAL_HEIGHT;
    const d = this.pitch.GOAL_DEPTH;
    const r = this.pitch.POST_RADIUS;

    const postMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.22,
      metalness: 0.72,
    });
    const stanchionMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.35,
      metalness: 0.65,
    });

    const goalGroup = new THREE.Group();
    goalGroup.position.set(0, 0, goalLineZ);
    this.group.add(goalGroup);

    const frameGroup = new THREE.Group();
    goalGroup.add(frameGroup);
    this.goalContainers[side] = { group: goalGroup, frameGroup };

    // Posts & Crossbar (temporary until /models/goal.glb attaches)
    const postGeo = new THREE.CylinderGeometry(r, r, h, 16);
    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(-hw, h / 2, 0);
    leftPost.castShadow = true;

    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(hw, h / 2, 0);
    rightPost.castShadow = true;

    const crossbar = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, PITCH.GOAL_WIDTH + r * 2, 16),
      postMat,
    );
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, h, 0);
    crossbar.castShadow = true;

    // Back stanchions
    const backPostGeo = new THREE.CylinderGeometry(r * 0.6, r * 0.6, h, 10);
    const backL = new THREE.Mesh(backPostGeo, stanchionMat);
    backL.position.set(-hw, h / 2, dir * d);
    const backR = new THREE.Mesh(backPostGeo, stanchionMat);
    backR.position.set(hw, h / 2, dir * d);

    const topArmGeo = new THREE.CylinderGeometry(r * 0.6, r * 0.6, d, 10);
    const topL = new THREE.Mesh(topArmGeo, stanchionMat);
    topL.rotation.x = Math.PI / 2;
    topL.position.set(-hw, h, dir * (d / 2));
    const topR = new THREE.Mesh(topArmGeo, stanchionMat);
    topR.rotation.x = Math.PI / 2;
    topR.position.set(hw, h, dir * (d / 2));

    const groundBar = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.55, r * 0.55, PITCH.GOAL_WIDTH, 10),
      stanchionMat,
    );
    groundBar.rotation.z = Math.PI / 2;
    groundBar.position.set(0, 0.04, dir * d);

    frameGroup.add(leftPost, rightPost, crossbar, backL, backR, topL, topR, groundBar);

    // Unified subdivided net box open at the front (z=0) & bottom (y=0) for vertex ripples
    const netGeo = new THREE.BoxGeometry(PITCH.GOAL_WIDTH, h, d, 16, 8, 8);
    // Remove front face vertices? Keep all faces transparent wireframe grid except front:
    // Actually building 4 subdivided planes (back, top, left, right) merged into one BufferGeometry is super clean!
    const netPositions: number[] = [];
    const netUVs: number[] = [];
    const netIndices: number[] = [];
    let vertexOffset = 0;

    const appendPlane = (plane: THREE.PlaneGeometry, pos: THREE.Vector3, rot: THREE.Euler) => {
      const m = new THREE.Matrix4().compose(
        pos,
        new THREE.Quaternion().setFromEuler(rot),
        new THREE.Vector3(1, 1, 1),
      );
      plane.applyMatrix4(m);
      const p = plane.attributes.position;
      const u = plane.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        netPositions.push(p.getX(i), p.getY(i), p.getZ(i));
        netUVs.push(u.getX(i), u.getY(i));
      }
      const idx = plane.index!;
      for (let i = 0; i < idx.count; i++) {
        netIndices.push(idx.getX(i) + vertexOffset);
      }
      vertexOffset += p.count;
      plane.dispose();
    };

    // Back net
    appendPlane(
      new THREE.PlaneGeometry(PITCH.GOAL_WIDTH, h, 18, 8),
      new THREE.Vector3(0, h / 2, dir * d),
      new THREE.Euler(0, dir < 0 ? 0 : Math.PI, 0),
    );
    // Top roof net
    appendPlane(
      new THREE.PlaneGeometry(PITCH.GOAL_WIDTH, d, 18, 6),
      new THREE.Vector3(0, h, dir * (d / 2)),
      new THREE.Euler(Math.PI / 2, 0, 0),
    );
    // Left side net
    appendPlane(
      new THREE.PlaneGeometry(d, h, 6, 8),
      new THREE.Vector3(-hw, h / 2, dir * (d / 2)),
      new THREE.Euler(0, Math.PI / 2, 0),
    );
    // Right side net
    appendPlane(
      new THREE.PlaneGeometry(d, h, 6, 8),
      new THREE.Vector3(hw, h / 2, dir * (d / 2)),
      new THREE.Euler(0, -Math.PI / 2, 0),
    );

    const combinedNetGeo = new THREE.BufferGeometry();
    combinedNetGeo.setAttribute('position', new THREE.Float32BufferAttribute(netPositions, 3));
    combinedNetGeo.setAttribute('uv', new THREE.Float32BufferAttribute(netUVs, 2));
    combinedNetGeo.setIndex(netIndices);
    combinedNetGeo.computeVertexNormals();

    // Procedural diamond mesh texture for realistic stadium nylon net
    const netCanvas = document.createElement('canvas');
    netCanvas.width = 64;
    netCanvas.height = 64;
    const nctx = netCanvas.getContext('2d')!;
    nctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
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
    netTex.repeat.set(14, 6);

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
    goalGroup.add(netMesh);
    netGeo.dispose();

    return {
      mesh: netMesh,
      basePositions: new Float32Array(netPositions),
      ripples: [],
    };
  }

  public attachGoalAsset(asset: {
    model: THREE.Group;
    netAlbedo: THREE.Texture;
    netNormal: THREE.Texture;
  }): void {
    this.cachedGoalAsset = {
      model: asset.model.clone(),
      netAlbedo: asset.netAlbedo,
      netNormal: asset.netNormal,
    };
    this.attachGoalAssetInternal(this.cachedGoalAsset);
  }

  private attachGoalAssetInternal(asset: {
    model: THREE.Group;
    netAlbedo: THREE.Texture;
    netNormal: THREE.Texture;
  }): void {
    const sides: TeamSide[] = ['away', 'home'];
    for (const side of sides) {
      const entry = this.goalContainers[side];
      if (!entry) continue;
      // Remove and dispose old procedural goal frame cylinders completely
      const disposedMats = new Set<THREE.Material>();
      while (entry.frameGroup.children.length > 0) {
        const ch = entry.frameGroup.children[0];
        entry.frameGroup.remove(ch);
        ch.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mt) => {
              if (mt && !disposedMats.has(mt)) {
                disposedMats.add(mt);
                mt.dispose();
              }
            });
          }
        });
      }

      const goalClone = asset.model.clone();
      goalClone.rotation.y = side === 'away' ? Math.PI : 0;
      goalClone.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = true;
          m.receiveShadow = true;
        }
      });
      entry.frameGroup.add(goalClone);

      // Upgrade net material to PES 2021 Definitive Custom Nets EvoWeb hexagonal mesh
      const netObj = this.nets?.[side];
      if (netObj) {
        const prevMat = netObj.mesh.material as THREE.MeshBasicMaterial;
        if (prevMat.map) {
          prevMat.map.userData.disposed = true;
          prevMat.map.dispose();
        }
        prevMat.dispose();
        netObj.mesh.material = new THREE.MeshStandardMaterial({
          map: asset.netAlbedo,
          normalMap: asset.netNormal,
          normalScale: new THREE.Vector2(0.55, 0.55),
          color: 0xffffff,
          transparent: true,
          alphaTest: 0.14,
          roughness: 0.45,
          metalness: 0.05,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
      }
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

    // Update dynamic goal net ripples
    (['away', 'home'] as TeamSide[]).forEach((side) => {
      const net = this.nets[side];
      if (net.ripples.length === 0) return;

      const posAttr = net.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      arr.set(net.basePositions);

      for (let r = net.ripples.length - 1; r >= 0; r--) {
        const rip = net.ripples[r];
        rip.age += dt;
        if (rip.age > 1.35) {
          net.ripples.splice(r, 1);
          continue;
        }
        const decay = Math.exp(-rip.age * 3.1) * Math.cos(rip.age * 18) * rip.strength;
        const dirZ = side === 'away' ? -1 : 1;

        for (let v = 0; v < arr.length; v += 3) {
          const vx = net.basePositions[v];
          const vy = net.basePositions[v + 1];
          const vz = net.basePositions[v + 2];
          // Pin front posts & ground floor
          if (Math.abs(vz) < 0.08 || vy < 0.05) continue;

          const dx = vx - rip.impactLocal.x;
          const dy = vy - rip.impactLocal.y;
          const dz = vz - rip.impactLocal.z;
          const distSq = dx * dx + dy * dy + dz * dz;
          const influence = Math.exp(-distSq * 0.42);
          arr[v + 2] += dirZ * influence * decay * 0.52;
          arr[v + 1] += influence * decay * 0.14;
        }
      }
      posAttr.needsUpdate = true;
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
  }
}
