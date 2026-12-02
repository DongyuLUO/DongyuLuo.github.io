import { makeUMDMarkMaterials,applyUMDFaceUV } from './umd-mark.js?v=1';
import {STOCK_MINI,readStockMiniParts,makeStockMiniGeometry,makeStockMiniMaterials,expandStockMiniPart} from './mini-stock.js?v=1';
import { liftAboveBase } from './gel-bottom-guard.js?v=pad-base-1';
import {makeCadStage} from './cad-stage.js?v=mini-panel-1';
import { bindRGBPreview } from './rgb-preview.js?v=mac-native-v1';
import * as THREE from '../assets/vendor/three.module.js';
import { OrbitControls } from '../assets/vendor/OrbitControls.js';
import { TransformControls } from '../assets/vendor/TransformControls.js';
import {
  RoboTacEngine,
  GEOMETRIES,
  sampleMacroPose,
  loadRoboTacAssets,
} from './robotac-engine.js?v=full-sphere-170';
import {
  parseMeshFile,
  parseMeshBuffer,
  normalizeUploadedMesh,
} from './mesh-loader.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const FALLBACK_CATALOG = GEOMETRIES.map((g) => ({
  id: g.id,
  label: g.label,
  group: 'Analytic Shapes',
  file: null,
  defaultIndentMm: 0.40,
  desc: 'Analytical rigid indenter shape.',
}));

let cadNormals;
function getCadNormals(tris) { cadNormals ??= makeCadStage().normals; return cadNormals(tris); }

function trisToBufferGeometry(trisMm) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(trisMm, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(getCadNormals(trisMm),3));
  return geo;
}

function buildAnalyticIndenterGroup(geomId, mat) {
  const group = new THREE.Group();
  const addMesh = (geo, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.kind = 'object';
    group.add(m);
    return m;
  };
  if (geomId === 'cylinder') {
    addMesh(new THREE.CylinderGeometry(2.6, 2.6, 13.6, 40), 0, 0, 2.6, 0, 0, Math.PI / 2);
  } else if (geomId === 'triple_cylinder') {
    for (const cy of [-3.2, 0, 3.2]) {
      addMesh(new THREE.CylinderGeometry(1.25, 1.25, 13.0, 28), 0, cy, 1.25, 0, 0, Math.PI / 2);
    }
    addMesh(new THREE.BoxGeometry(13.0, 9.2, 2.6), 0, 0, 3.5);
  } else if (geomId === 'sphere') {
    addMesh(new THREE.SphereGeometry(5.2, 32, 24), 0, 0, 5.2);
  } else if (geomId === 'cross') {
    addMesh(new THREE.BoxGeometry(12.4, 2.7, 4.0), 0, 0, 2.0);
    addMesh(new THREE.BoxGeometry(2.7, 12.4, 4.0), 0, 0, 2.0);
  } else if (geomId === 'sharp_box') {
    addMesh(new THREE.BoxGeometry(9.0, 8.0, 4.0), 0, 0, 2.0);
  } else if (geomId === 'u_notch') {
    addMesh(new THREE.BoxGeometry(10.0, 2.8, 4.0), 0, 2.6, 2.0);
    addMesh(new THREE.BoxGeometry(10.0, 2.8, 4.0), 0, -2.6, 2.0);
    addMesh(new THREE.BoxGeometry(3.2, 8.0, 4.0), -3.4, 0, 2.0);
  } else {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 5.4, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 3.0, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    addMesh(new THREE.ExtrudeGeometry(shape, { depth: 4.0, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.14, bevelThickness: 0.14, curveSegments: 40 }), 0, 0, 0.14);
  }
  return group;
}

function getRelativeEngineMatrix(sensorObj, objectObj) {
  sensorObj.updateMatrixWorld(true);
  objectObj.updateMatrixWorld(true);
  const invSensor = new THREE.Matrix4().copy(sensorObj.matrixWorld).invert();
  const rel = new THREE.Matrix4().multiplyMatrices(invSensor, objectObj.matrixWorld);
  const e = rel.elements;
  return {
    R: [
       e[0], -e[4],  e[8],
      -e[1],  e[5], -e[9],
       e[2], -e[6],  e[10],
    ],
    tx:  e[12] * 0.001,
    ty: -e[13] * 0.001,
    tz:  e[14] * 0.001,
  };
}

function detectWeakHardware(renderer) {
  try {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const lowCores = (navigator.hardwareConcurrency || 8) <= 4;
    let swGpu = false;
    if (renderer) {
      const gl = renderer.getContext();
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      const rName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
      swGpu = /swiftshader|llvmpipe|software|basic render/i.test(String(rName));
    }
    return Boolean(coarse || lowCores || swGpu);
  } catch {
    return false;
  }
}

export async function mountRoboTacStudio(container, { fullscreen = false, dataPath = './assets/data', meshesPath = './assets/meshes' } = {}) {
  container.innerHTML = `
    <div class="rt-studio ${fullscreen ? 'rt-studio--full' : ''}">
        <aside class="rt-sidebar rt-sidebar-simple" aria-label="Demo controls">
          <div class="rt-side-group">
            <label class="rt-side-label" for="rt-geom-sel">Object</label>
            <select id="rt-geom-sel" aria-label="Object" class="rt-side-select" data-el="geometry"></select>
          </div>
          <div class="rt-side-group">
            <input type="file" accept=".stl,.obj,.ply" data-el="fileInput" hidden>
            <button type="button" class="rt-btn-outline rt-btn-upload-light" data-el="uploadBtn" aria-label="Upload object (.stl, .obj, or .ply)">Upload object</button>
            <p class="rt-upload-error" data-el="uploadError" role="alert" hidden></p>
          </div>
          <div class="rt-seg" role="group" aria-label="Transform mode">
            <button type="button" class="is-active" data-mode="translate" aria-pressed="true" title="Translate (W)">Move</button>
            <button type="button" data-mode="rotate" aria-pressed="false" title="Rotate (E)">Rotate</button>
          </div>
          <div class="rt-side-group rt-simple-actions">
            <button type="button" class="rt-btn-play" data-el="playMainBtn">Run</button>
            <button type="button" class="rt-btn-reset" data-el="reset">Reset</button>
          </div>
        </aside>
        <div class="rt-viewport" data-el="viewport" tabindex="0" aria-label="Interactive 3D GelSight Mini and Object Scene">
          <div class="rt-drop-overlay" data-el="dropOverlay">Drop .STL, .OBJ, or .PLY file to touch with GelSight Mini</div>
          <div class="rt-vp-top-left">
            <span class="rt-vp-badge"><i class="rt-dot"></i> <span data-el="selectedLabel">OBJECT · Drive Ring</span></span>
          </div>
          <div class="rt-vp-top-right">
            <button type="button" data-cam="home" title="Home view (F)">Home</button>
            <button type="button" data-cam="top">Top</button>
            <button type="button" data-cam="front">Front</button>
            <button type="button" data-cam="side">Side</button>
          </div>
          <div class="rt-vp-bottom">
            <span class="rt-vp-hint">Drag Object or Sensor handles · Click to switch target · Gel base prevents pass-through</span>
          </div>
          <div class="rt-vp-loading" data-el="loading">Loading real GelSight Mini CAD &amp; RoboTac physics…</div>
        </div>


      <!-- Live sensor outputs share the scene row. -->
      <div class="rt-outputs">
        <article class="rt-out-card">
          <div class="rt-out-head">
            <div class="rt-out-title"><b>Depth</b></div>

          </div>
          <button type="button" class="rt-canvas-wrap rt-readout-inspect" data-el="depthInspect" aria-label="Enlarge depth" title="Enlarge depth">
            <canvas width="320" height="240" data-el="depthCanvas"></canvas>
            <span class="rt-inspect-badge" aria-hidden="true">Enlarge ↗</span>
          </button>
          <div class="rt-scale-wrap">
            <div class="rt-viridis-bar"></div>
            <div class="rt-scale-labels"><span>0 µm</span><span data-el="depthScaleMid">36 µm</span><span data-el="depthScaleMax">600 µm</span></div>
          </div>
        </article>

        <article class="rt-out-card">
          <div class="rt-out-head">
            <div class="rt-out-title"><b>Markers</b></div>
            <div class="rt-out-controls">
              <label><span class="rt-arrow-label">Arrows</span>
                <select data-el="arrowScale" aria-label="Marker arrow scale">
                  <option value="1">1×</option>
                  <option value="2">2×</option>
                  <option value="5" selected>5×</option>
                  <option value="10">10×</option>
                </select>
              </label>

            </div>
          </div>
          <button type="button" class="rt-canvas-wrap rt-readout-inspect" data-el="markerInspect" aria-label="Enlarge marker motion" title="Enlarge marker motion">
            <canvas width="320" height="240" data-el="markerCanvas"></canvas>
            <span class="rt-inspect-badge" aria-hidden="true">Enlarge ↗</span>
          </button>

        </article>

        <article class="rt-out-card">
          <div class="rt-out-head">
            <div class="rt-out-title"><b>Tactile RGB</b></div>
            <div class="rt-out-controls">
              <select class="rt-rgb-markers" data-el="markersMode" aria-label="Tactile RGB marker mode">
                <option value="w" aria-label="With markers">w/</option>
                <option value="wo" aria-label="Without markers">w/o</option>
              </select>
            </div>
          </div>
          <button type="button" class="rt-canvas-wrap rt-rgb-inspect" data-el="rgbInspect"
            aria-label="Enlarge tactile RGB" title="Enlarge tactile RGB">
            <canvas width="320" height="240" data-el="rgbCanvas"></canvas>
            <span class="rt-inspect-badge" aria-hidden="true">Enlarge ↗</span>
          </button>
          <div class="rt-out-foot rt-mono">
            <span data-el="forceVal">F = (0.00, 0.00, 0.00) N</span>
            <span data-el="perfVal" class="rt-timing">— ms</span>
          </div>
        </article>
      </div>
<dialog class="rt-rgb-dialog" data-el="rgbDialog" aria-label="Inspect tactile RGB">
  <form method="dialog" class="rt-rgb-dialog-head"><strong>Tactile RGB</strong><button type="submit" class="rt-pill-mini" aria-label="Close tactile RGB">Close</button></form>
  <label class="rt-rgb-mode">View <select data-el="rgbMode"><option value="clear">Clear 2×</option><option value="standard">Standard 2×</option><option value="native">Original 1× (320 × 240)</option></select></label>
  <canvas width="640" height="480" data-el="rgbDetail"></canvas>
  <small>Clear 2× is a display treatment, not higher-resolution simulation. Original and exports retain the unfiltered frame.</small>
</dialog>
<dialog class="rt-rgb-dialog rt-readout-dialog" data-el="readoutDialog" aria-label="Enlarged tactile readout">
  <form method="dialog" class="rt-rgb-dialog-head"><strong data-el="readoutTitle">Tactile readout</strong><button type="submit" class="rt-pill-mini">Close</button></form>
  <canvas width="320" height="240" data-el="readoutDetail"></canvas>
</dialog>

    </div>
  `;

  const q = (sel) => container.querySelector(sel);
  const qAll = (sel) => Array.from(container.querySelectorAll(sel));

  const viewport = q('[data-el="viewport"]');
  const loadingEl = q('[data-el="loading"]');
  const geomSelect = q('[data-el="geometry"]');
  const depthCanvas = q('[data-el="depthCanvas"]');
  const markerCanvas = q('[data-el="markerCanvas"]');
  const rgbCanvas = q('[data-el="rgbCanvas"]');
  const readoutDialog=q('[data-el="readoutDialog"]');
  const readoutDetail=q('[data-el="readoutDetail"]');
  for(const [name,label,source] of [['depth','Depth',depthCanvas],['marker','Marker motion',markerCanvas]]){
    const trigger=q(`[data-el="${name}Inspect"]`);
    trigger.addEventListener('click',()=>{
      if(readoutDialog.open)return;
      q('[data-el="readoutTitle"]').textContent=label;
      readoutDialog.setAttribute('aria-label',`Enlarged ${label.toLowerCase()}`);
      readoutDetail.width=source.width;readoutDetail.height=source.height;
      readoutDetail.getContext('2d').drawImage(source,0,0);
      readoutDialog.showModal();
      readoutDialog.addEventListener('close',()=>trigger.focus(),{once:true});
    });
  }
  readoutDialog.addEventListener('click',e=>{
    if(e.target!==readoutDialog)return;
    const r=readoutDialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)readoutDialog.close();
  });
  const depthCtx = depthCanvas.getContext('2d');
  const markerCtx = markerCanvas.getContext('2d');
  const { target: rgbCtx, setClarity } = bindRGBPreview(
    rgbCanvas, q('[data-el="rgbInspect"]'), q('[data-el="rgbDialog"]'),
    q('[data-el="rgbDetail"]'), q('[data-el="rgbMode"]'));

  const uploadError = q('[data-el="uploadError"]');
  const clearUploadError = () => { uploadError.hidden = true; uploadError.textContent = ''; };
  const showUploadError = (err) => { uploadError.textContent = err?.message || 'Could not read the 3D file.'; uploadError.hidden = false; };
  const fileInput = q('[data-el="fileInput"]');
  const applyModeButtons = (mode) => qAll('[data-mode]').forEach((b) => {
    const on = b.dataset.mode === mode;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  function showUploadedOption(name) {
    let opt = geomSelect.querySelector('option[value="custom"]');
    if (!opt) { opt = document.createElement('option'); opt.value = 'custom'; geomSelect.append(opt); }
    opt.textContent = name; geomSelect.value = 'custom';
  }

  let assets;
  try {
    assets = await loadRoboTacAssets(dataPath);
  } catch {
    loadingEl.textContent = 'Failed to load tactile calibration assets.';
    return;
  }

  let catalog = FALLBACK_CATALOG;
  try {
    const catResp = await fetch(`${meshesPath}/objects/catalog.json?v=umd-m`);
    if (catResp.ok) {
      const catJson = await catResp.json();
      if (Array.isArray(catJson.objects) && catJson.objects.length) {
        catalog = catJson.objects;
      }
    }
  } catch {}

  const catalogById = new Map(catalog.map((c) => [c.id, c]));
  const groups = new Map();
  for (const item of catalog) {
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push(item);
  }
  for (const [grpName, items] of groups.entries()) {
    const og = document.createElement('optgroup');
    og.label = grpName;
    for (const item of items) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.label;
      if (item.id === (catalogById.has('umd_m') ? 'umd_m' : catalogById.has('drive_ring') ? 'drive_ring' : catalog[0].id)) opt.selected = true;
      og.appendChild(opt);
    }
    geomSelect.appendChild(og);
  }

  const engine = new RoboTacEngine(assets.calib, assets.blankImg, assets.markerlessImg);
  let showMarkersRGB = true;
  let arrowScale = 5;
  let selected = 'object';
  const chosenMacro = 'slide_reverse';
  let activeMacro = null;
  let macroStart = 0;
  let customUpload = null;
  let currentId = catalogById.has('umd_m') ? 'umd_m' : catalogById.has('drive_ring') ? 'drive_ring' : catalog[0].id;
  let lastSolveTime = 0;
  const meshCache = new Map();

  const fetchStlTrisMm = async (url) => {
    if (meshCache.has(url)) return meshCache.get(url);
    const buf = await fetch(url).then((r) => { if (!r.ok) throw new Error(`Unavailable CAD: ${url}`); return r.arrayBuffer(); });
    const trisMm = parseMeshBuffer(buf, url);
    meshCache.set(url, trisMm);
    return trisMm;
  };

  let renderer = null;
  let webglAvailable = true;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.domElement.style.touchAction = 'none';
    viewport.prepend(renderer.domElement);
  } catch {
    webglAvailable = false;
  }

  const autoWeak = detectWeakHardware(renderer);
  let lowDetail = autoWeak;
  engine.lowDetail = lowDetail;
  let nativeAdapter = null, nativeFrame = null, redrawGel = null, recoverBrowser = null, nativeIssue = null;
  let modeShown = '';
  const updateMode = (mode) => {
    if (modeShown === mode) return;
    modeShown = mode;
    viewport.dataset.engine = mode;
  };
  updateMode('browser');

  function requestNative(mat, reset, recover) {
    if (!nativeAdapter) return false;
    if (recover) recoverBrowser = recover;
    const ok = nativeAdapter.submit({
      geometry: currentId, mat, reset, custom: !!customUpload,
      markers: showMarkersRGB, friction: engine.friction,
    });
    if (ok) {
      setClarity(false);
      viewport.dataset.nativeSettled = 'false';
      if (reset) nativeFrame = null;
    } else {
      nativeFrame = null;
      engine.m0 = assets.calib.m0;
    }
    return ok;
  }

  // The Maryland M has a fixed 180-degree presentation alignment to match the
  // recorded sensor view. Camera movement never changes this screen transform,
  // and solver readouts and exported RGB remain in the native sensor frame.
  const initialObjectYawDeg=()=>currentId==='umd_m'&&!customUpload?180:0;
  const updateOutputOrientation=()=>{
    q('.rt-studio').dataset.outputOrientation=initialObjectYawDeg()===180?'turned':'native';
  };
  const renderOutputs = () => {
    updateOutputOrientation();
    if (nativeAdapter?.active && !nativeFrame) return;
    engine.renderDepthCanvas(depthCtx);
    const depthMax=engine.depthDisplayUm||600;
    q('[data-el="depthScaleMid"]').textContent=Math.round(Math.sqrt(depthMax*2.5+6.25)-2.5)+' µm';
    q('[data-el="depthScaleMax"]').textContent=depthMax+' µm';
    engine.renderMarkerCanvas(markerCtx, arrowScale);
    let optMs = 0;
    if (nativeFrame) rgbCtx.putImageData(nativeFrame.rgb,0,0);
    else optMs = engine.renderRGBCanvas(rgbCtx, { markers: showMarkersRGB });

    const [fx, fy, fz] = engine.force;
    q('[data-el="forceVal"]').textContent = `F = (${fx.toFixed(2)}, ${fy.toFixed(2)}, ${fz.toFixed(2)}) N`;
    q('[data-el="perfVal"]').textContent = `${(nativeFrame ? nativeFrame.elapsed_ms : engine.lastSolveMs + optMs).toFixed(1)} ms`;


  };

  const stockParts=await readStockMiniParts(`${meshesPath}/gsmini-stock.bin?v=1`).catch(()=>null);
  viewport.dataset.opticalCad=stockParts?'official-stock':'unavailable';
  if(!stockParts){
    const flag=document.createElement('span');flag.className='rt-vp-badge';
    flag.style.cssText='position:absolute;left:12px;bottom:45px;z-index:3';
    flag.textContent='Official GelSight Mini CAD unavailable';viewport.append(flag);
  }
  if (webglAvailable) {
    const world = new THREE.Scene();
    world.background = new THREE.Color(STOCK_MINI.world);
    world.fog = new THREE.Fog(STOCK_MINI.world, 115, 265);

    const camera = new THREE.PerspectiveCamera(36, 16 / 10, 0.2, 600);
    camera.up.set(0, 0, 1);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.12;
    orbit.minDistance = 24;
    orbit.maxDistance = 160;
    orbit.maxPolarAngle = Math.PI * 0.92;

    const setCameraView = (pos, target = [0, 0, -7]) => {
      camera.position.set(...pos);
      orbit.target.set(...target);
      orbit.update();
    };
    const referenceCamera=[-36.6,70,17.7], referenceTarget=[0,0,-11.6];
    setCameraView(referenceCamera,referenceTarget);

    world.add(new THREE.HemisphereLight(0xf5f9ff, 0x929ca6, 1.95));
    const keyLight = new THREE.DirectionalLight(0xfff7eb, 1.75);
    keyLight.position.set(-35,-48,85); world.add(keyLight);
    const fill = new THREE.DirectionalLight(0xe3edff, .67);
    fill.position.set(43,-16,37); world.add(fill);
    const rim = new THREE.DirectionalLight(0xe9f4ff, 1.12);
    rim.position.set(12,60,44); world.add(rim);

    const floorZ = -28.3;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(460,460),
      new THREE.MeshStandardMaterial({color:STOCK_MINI.floor,roughness:.93}));
    floor.position.z=floorZ; world.add(floor);

    // Soft laboratory contact shadows (no hard-edged sun shadow or CAD self-shadow artifacts).
    const shadowCanvas=document.createElement('canvas');
    shadowCanvas.width=shadowCanvas.height=128;
    const sh=shadowCanvas.getContext('2d');
    const grad=sh.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'rgba(32,42,53,.7)');grad.addColorStop(.52,'rgba(32,42,53,.38)');grad.addColorStop(1,'rgba(32,42,53,0)');
    sh.fillStyle=grad;sh.fillRect(0,0,128,128);
    const shadowTexture=new THREE.CanvasTexture(shadowCanvas);
    function contactShadow(w,h,opacity){
      return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({
        map:shadowTexture,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
      }));
    }
    const stageShadow=contactShadow(52,47,.87);
    world.add(stageShadow);
    stageShadow.position.z=floorZ+.027;
    const stockHigh=makeStockMiniMaterials(THREE),stockLow=makeStockMiniMaterials(THREE,true);
    const matHigh = {
      umdMark:makeUMDMarkMaterials(THREE,false,`${meshesPath}/objects/umd-m-face.png?v=1`),
      stockMini:stockHigh,
      brass: new THREE.MeshStandardMaterial({ color: 0xc7a36f, metalness: 0.62, roughness: 0.28, side: THREE.DoubleSide }),
      steel: new THREE.MeshStandardMaterial({ color: 0xc5cdd3, metalness: 0.17, roughness: 0.35, side: THREE.DoubleSide }),
    };
    const matLow = {
      umdMark:makeUMDMarkMaterials(THREE,true,`${meshesPath}/objects/umd-m-face.png?v=1`),
      stockMini:stockLow,
      brass: new THREE.MeshLambertMaterial({ color: 0xc7a36f, side: THREE.DoubleSide }),
      steel: new THREE.MeshLambertMaterial({ color: 0xc5cdd3, side: THREE.DoubleSide }),
    };

    const sensorGroup = new THREE.Group();
    world.add(sensorGroup);
    const selectable = [];
    const sensorParts=(stockParts||[]).map((part,i)=>{
      const m=new THREE.Mesh(makeStockMiniGeometry(THREE,part),(lowDetail?matLow:matHigh).stockMini[i]);
      m.userData.kind='sensor';
      sensorGroup.add(m);selectable.push(m);return m;
    });

    const objectGroup = new THREE.Group();
    world.add(objectGroup);
    const indenterHolder = new THREE.Group();
    objectGroup.add(indenterHolder);
    let activeGuardTris = null;
    let activeObjMatKey = 'steel';

    const loadIndenterMesh = (geomId, trisMm = null) => {
      while (indenterHolder.children.length) {
        const child = indenterHolder.children[0];
        indenterHolder.remove(child);
        child.traverse?.((c) => { if (c.geometry) c.geometry.dispose(); });
      }
      for (let i = selectable.length - 1; i >= 0; i--) {
        if (selectable[i].userData.kind === 'object') selectable.splice(i, 1);
      }
      activeObjMatKey = geomId === 'umd_m' ? 'umdMark' : geomId === 'key' ? 'brass' : 'steel';
      const objMat = lowDetail ? matLow[activeObjMatKey] : matHigh[activeObjMatKey];

      let meshGroup;
      if (trisMm) {
        meshGroup = new THREE.Group();
        const geo=trisToBufferGeometry(trisMm);
        if(geomId==='umd_m')applyUMDFaceUV(THREE,geo);
        const m = new THREE.Mesh(geo, objMat);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData.kind = 'object';
        meshGroup.add(m);
      } else {
        meshGroup = buildAnalyticIndenterGroup(geomId, objMat);
      }
      indenterHolder.add(meshGroup);
      // Same CAD as the solver, or tessellate the built-in fallback scene.
      if(trisMm) activeGuardTris=Float32Array.from(trisMm,(v,i)=>v*(i%3===1?-.001:.001));
      else {
        const packed=[]; const point=new THREE.Vector3();
        meshGroup.updateMatrixWorld(true);
        const inv=new THREE.Matrix4().copy(objectGroup.matrixWorld).invert();
        meshGroup.traverse(m=>{
          if(!m.isMesh) return;
          const a=m.geometry.getAttribute('position'),idx=m.geometry.index;
          for(let i=0;i<(idx?idx.count:a.count);i++){
            point.fromBufferAttribute(a,idx?idx.getX(i):i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
            packed.push(.001*point.x,-.001*point.y,.001*point.z);
          }
        });
        activeGuardTris=Float32Array.from(packed);
      }
      meshGroup.traverse((c) => {
        if (c.isMesh) {
          c.userData.kind = 'object';
          selectable.push(c);
        }
      });
    };

    const gizmo = new TransformControls(camera, renderer.domElement);
    gizmo.setSize(0.95);
    gizmo.setSpace('world');
    gizmo.setSize(.68);
    world.add(gizmo.getHelper());

    const selectTarget = (kind) => {
      selected = kind;
      gizmo.attach(kind === 'object' ? objectGroup : sensorGroup);
      qAll('[data-select]').forEach((b) => b.classList.toggle('is-active', b.dataset.select === kind));
      const catItem = catalogById.get(currentId);
      const label = customUpload ? customUpload.name : (catItem ? catItem.label : currentId);
      q('[data-el="selectedLabel"]').textContent = `${kind.toUpperCase()} · ${label}`;
    };

    const setGizmoMode = (mode) => {
      gizmo.setMode(mode);
      applyModeButtons(mode);
    };

    const applyLowDetailMode = (low) => {
      lowDetail = Boolean(low);
      engine.lowDetail = lowDetail;
      renderer.setPixelRatio(lowDetail ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = false;

      const bank = lowDetail ? matLow : matHigh;
      sensorParts.forEach((part,i)=>part.material=bank.stockMini[i]);

      indenterHolder.traverse((c) => {
        if (c.isMesh) c.material = bank[activeObjMatKey];
      });
      renderOutputs();
    };

    const applyGelBaseGuard = () => {
      const rel=getRelativeEngineMatrix(sensorGroup,objectGroup);
      const {lift,pose}=liftAboveBase(rel,activeGuardTris);
      viewport.dataset.baseStop=lift>1e-8?'active':'clear';
      const hint=viewport.querySelector('.rt-vp-hint');
      hint.textContent=lift>1e-8?'Gel base reached · lift to continue':'Drag Object or Sensor handles · Click to switch target · Orbit: drag empty space';
      if(lift>0){
        const worldUp=new THREE.Vector3(0,0,lift*1000).applyQuaternion(sensorGroup.quaternion);
        if(selected==='sensor'&&!activeMacro) sensorGroup.position.sub(worldUp);
        else objectGroup.position.add(worldUp);
      }
      return pose;
    };

    const solveFromScene = ({ resetHistory = false, skipNative = false } = {}) => {
      const now = performance.now();
      if (!resetHistory && lowDetail && now - lastSolveTime < 42) return;
      lastSolveTime = now;
      const matRel = applyGelBaseGuard();
      if (!skipNative && requestNative(matRel, resetHistory, ()=>solveFromScene({resetHistory:true,skipNative:true}))) return;
      if (resetHistory) engine.resetMatrix(matRel);
      else engine.stepMatrix(matRel, 2);
      renderOutputs();
    };

    const playBtn = q('[data-el="playMainBtn"]');
    const updatePlayBtn = () => {
      playBtn.textContent = activeMacro ? 'Pause' : 'Run';
      playBtn.classList.toggle('is-playing', Boolean(activeMacro));
    };

    const getDefaultIndent = () => {
      if (customUpload) return 0.42;
      return catalogById.get(currentId)?.defaultIndentMm || 0.40;
    };

    const setInitialPressedState = () => {
      activeMacro = null;
      updatePlayBtn();
      const targetIndent = getDefaultIndent();
      sensorGroup.position.set(0, 0, 0);
      sensorGroup.rotation.set(0, 0, 0);
      objectGroup.position.set(0, 0, 0.15);
      objectGroup.rotation.set(0,0,THREE.MathUtils.degToRad(initialObjectYawDeg()));
      updateOutputOrientation();
      solveFromScene({ resetHistory: true });
      for (const frac of [0.35, 0.72, 1.0]) {
        objectGroup.position.set(0, 0, -targetIndent * frac);
        lastSolveTime = 0;
        solveFromScene();
      }
    };

    const loadCatalogObject = async (id) => {
      currentId = id;
      customUpload = null;
      clearUploadError();
      const customOpt = geomSelect.querySelector('option[value="custom"]');
      if (customOpt) customOpt.remove();
      geomSelect.value = id;
      qAll('[data-qp]').forEach((b) => b.classList.toggle('is-active', b.dataset.qp === id));

      const item = catalogById.get(id);
      if (item && item.file) {
        loadingEl.textContent = `Loading ${item.label}…`;
        loadingEl.style.display = 'grid';
        try {
          const trisMm = await fetchStlTrisMm(item.file);
          const trisMeters = new Float32Array(trisMm.length);
          for (let i = 0; i < trisMm.length; i++) trisMeters[i] = trisMm[i] * (i % 3 === 1 ? -0.001 : 0.001);
          if (id !== currentId) return;
          engine.setCustomMesh(trisMeters,id);
          loadIndenterMesh(id, trisMm);
        } catch {
          engine.setGeometry('ring');
          loadIndenterMesh('ring');
        }
        loadingEl.style.display = 'none';
      } else {
        engine.setGeometry(id);
        loadIndenterMesh(id);
      }
      setInitialPressedState();
      selectTarget('object');
    };

    gizmo.addEventListener('dragging-changed', (e) => {
      orbit.enabled = !e.value;
      if (e.value && activeMacro) {
        activeMacro = null;
        updatePlayBtn();
      }
    });
    gizmo.addEventListener('objectChange', () => solveFromScene());

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let ptrDown = null;
    renderer.domElement.addEventListener('pointerdown', (e) => {
      ptrDown = { x: e.clientX, y: e.clientY, button: e.button };
      if (!fullscreen) viewport.focus({ preventScroll: true });
    });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (!ptrDown || ptrDown.button !== 0 || Math.hypot(e.clientX - ptrDown.x, e.clientY - ptrDown.y) > 5 || gizmo.axis) {
        ptrDown = null;
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(selectable, false);
      if (hits.length) {
        const kind = hits[0].object.userData.kind;
        if (kind === 'object' || kind === 'sensor') selectTarget(kind);
      }
      ptrDown = null;
    });

    qAll('[data-select]').forEach((btn) => btn.addEventListener('click', () => selectTarget(btn.dataset.select)));
    qAll('[data-mode]').forEach((btn) => btn.addEventListener('click', () => setGizmoMode(btn.dataset.mode)));
    qAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = btn.dataset.cam;
        if (c === 'home') setCameraView(referenceCamera,referenceTarget);
        else if (c === 'top') setCameraView([0, -0.01, 68], [0, 0, -2]);
        else if (c === 'front') setCameraView([0,68,-2], [0,0,-7]);
        else if (c === 'side') setCameraView([68, 0, -2], [0, 0, -7]);
      });
    });

    const applyCustomMeshState = () => {
      if (!customUpload) return;
      const norm = normalizeUploadedMesh(customUpload.rawTris, {
        scaleMode: customUpload.scaleMode,
        rotXDeg: customUpload.rotXDeg,
        rotYDeg: customUpload.rotYDeg,
      });
      activeMacro = null; updatePlayBtn();
      showUploadedOption(customUpload.name);
      engine.setCustomMesh(norm.trisMeters);
      loadIndenterMesh('custom', norm.trisMm);
      setInitialPressedState();
      selectTarget('object');
    };

    const handleRawMesh = (rawTris, name) => {
      customUpload = { name, rawTris, rotXDeg: 0, rotYDeg: 0, scaleMode: 'auto' };
      applyCustomMeshState();
    };
    const handleFileUpload = async (file) => {
      if (!file) return;
      clearUploadError();
      try {
        const rawTris = await parseMeshFile(file);
        handleRawMesh(rawTris, file.name);
      } catch (err) {
        showUploadError(err);
      }
    };
    q('[data-el="uploadBtn"]').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      if (fileInput.files?.[0]) handleFileUpload(fileInput.files[0]);
      fileInput.value = '';
    });
    viewport.addEventListener('dragover', (e) => { e.preventDefault(); viewport.classList.add('is-dragover'); });
    viewport.addEventListener('dragleave', () => viewport.classList.remove('is-dragover'));
    viewport.addEventListener('drop', (e) => {
      e.preventDefault();
      viewport.classList.remove('is-dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleFileUpload(file);
    });

    geomSelect.addEventListener('change', () => {
      if (geomSelect.value !== 'custom') loadCatalogObject(geomSelect.value);
    });

    playBtn.addEventListener('click', () => {
      if (activeMacro) { activeMacro = null; updatePlayBtn(); renderOutputs(); return; }
      activeMacro = chosenMacro;
      macroStart = performance.now();
      sensorGroup.position.set(0, 0, 0); sensorGroup.rotation.set(0, 0, 0);
      objectGroup.position.set(0, 0, 0.1); objectGroup.rotation.set(0,0,THREE.MathUtils.degToRad(initialObjectYawDeg()));
      solveFromScene({ resetHistory: true });
      updatePlayBtn();
    });

    q('[data-el="reset"]').addEventListener('click', () => setInitialPressedState());
    q('[data-el="arrowScale"]').addEventListener('change', (e) => { arrowScale = Number(e.target.value); engine.renderMarkerCanvas(markerCtx, arrowScale); });
    q('[data-el="markersMode"]').addEventListener('change', (e) => {
      showMarkersRGB = e.target.value === 'w';
      if (!nativeAdapter?.show(showMarkersRGB)) engine.renderRGBCanvas(rgbCtx, { markers: showMarkersRGB });
    });

    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (!fullscreen && !container.contains(document.activeElement) && !container.matches(':hover')) return;
      const k = e.key.toLowerCase();
      if (k === 'w') setGizmoMode('translate');
      else if (k === 'e') setGizmoMode('rotate');
      else if (k === 'f') setCameraView(referenceCamera,referenceTarget);
      else if (k === 'r') setInitialPressedState();
    });

    const resizeObserver = new ResizeObserver(() => {
      const w = viewport.clientWidth || 720;
      const h = viewport.clientHeight || 460;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    resizeObserver.observe(viewport);

    applyLowDetailMode(lowDetail);
    await loadCatalogObject(currentId);
    loadingEl.style.display = 'none';

    const animate = () => {
      requestAnimationFrame(animate);
      if (activeMacro) {
        const t = (performance.now() - macroStart) / 1000;
        const p = sampleMacroPose(activeMacro, t);
        if (p) {
          objectGroup.position.set(p.x, -p.y, -p.indent);
          objectGroup.rotation.set(THREE.MathUtils.degToRad(p.rx), THREE.MathUtils.degToRad(p.ry), THREE.MathUtils.degToRad(p.rz+initialObjectYawDeg()), 'ZYX');
          solveFromScene();
        }
      }
      stageShadow.position.set(sensorGroup.position.x+.5,sensorGroup.position.y+.45,floorZ+.027);
      stageShadow.material.opacity=.87*Math.exp(-Math.max(0,sensorGroup.position.z)/3.4);
      orbit.update();
      renderer.render(world, camera);
    };
    animate();
  } else {
    // Zero-WebGL Canvas2D interactive fallback for non-GPU environments
    const cv = document.createElement('canvas');
    cv.width = 760; cv.height = 460;
    cv.style.touchAction = 'none';
    viewport.prepend(cv);
    const ctx2 = cv.getContext('2d');
    lowDetail = true; engine.lowDetail = true;

    let objTris=null;
    const cad=makeCadStage();
    const stock2d=(stockParts||[]).map(expandStockMiniPart);
    const stockColors=STOCK_MINI.colors.map(c=>[c>>16&255,c>>8&255,c&255]);

    let yaw = 0.65, pitch = 0.48, dist = 62;
    const objState = { x: 0, y: 0, indent: 0.40, rx: 0, ry: 0, rz: 0 };
    const senState = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
    let gizmoMode = 'translate';

    const rotEuler = (rxD, ryD, rzD) => {
      const rx = rxD * Math.PI / 180, ry = ryD * Math.PI / 180, rz = rzD * Math.PI / 180;
      const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      return [cz*cy, cz*sy*sx - sz*cx, cz*sy*cx + sz*sx, sz*cy, sz*sy*sx + cz*cx, sz*sy*cx - cz*sx, -sy, cy*sx, cy*cx];
    };
    const proj = (x, y, z) => {
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const x1 = x * cy - y * sy, y1 = x * sy + y * cy;
      const y2 = y1 * sp + z * cp, depth = y1 * cp - z * sp + dist;
      const f = (cv.height * 1.15) / Math.max(depth, 10);
      return [cv.width * 0.5 + x1 * f, cv.height * 0.52 - y2 * f, depth, f];
    };
    const drawStage = () => {
      const g = ctx2.createLinearGradient(0, 0, 0, cv.height);
      g.addColorStop(0, '#c4cdd3'); g.addColorStop(1, '#e7e9e9');
      ctx2.fillStyle = g; ctx2.fillRect(0,0,cv.width,cv.height);
      const [sx,sy]=cad.begin(cv.width,cv.height,lowDetail);
      const P=p=>{ const r=proj(...p);return [r[0]*sx,r[1]*sy,r[2]]; };
      const Rs = rotEuler(senState.rx, senState.ry, senState.rz);
      const Ro = rotEuler(objState.rx, objState.ry, objState.rz);
      const rotate=(R,v)=>[R[0]*v[0]+R[1]*v[1]+R[2]*v[2],R[3]*v[0]+R[4]*v[1]+R[5]*v[2],R[6]*v[0]+R[7]*v[1]+R[8]*v[2]];
      const sp=p=>rotate(Rs,p).map((v,i)=>v+[senState.x,senState.y,senState.z][i]);
      const op=p=>rotate(Ro,p).map((v,i)=>v+[objState.x,objState.y,-objState.indent][i]);
      stock2d.forEach((p,i)=>cad.solid(p.vertices,sp,n=>rotate(Rs,n),P,stockColors[i],p.normals));
      if(objTris)cad.solid(objTris,op,n=>rotate(Ro,n),P,[199,207,213]);
      cad.paint(ctx2,cv.width,cv.height);

      const tPos = selected === 'object' ? [objState.x, objState.y, -objState.indent + 2] : [senState.x, senState.y, senState.z];
      const o = proj(...tPos);
      const axColors = { x: '#ef4444', y: '#22c55e', z: '#3b82f6' };
      const dirs = { x: [10, 0, 0], y: [0, 10, 0], z: [0, 0, 10] };
      for (const [k, d] of Object.entries(dirs)) {
        const end = proj(tPos[0] + d[0], tPos[1] + d[1], tPos[2] + d[2]);
        ctx2.strokeStyle = axColors[k]; ctx2.lineWidth = 3;
        ctx2.beginPath(); ctx2.moveTo(o[0], o[1]); ctx2.lineTo(end[0], end[1]); ctx2.stroke();
        ctx2.fillStyle = axColors[k]; ctx2.beginPath(); ctx2.arc(end[0], end[1], 6, 0, Math.PI * 2); ctx2.fill();
      }
    };

    redrawGel = drawStage;
    const step2D = (resetH = false, skipNative = false) => {
      let mat = { R: rotEuler(objState.rx - senState.rx, objState.ry - senState.ry, objState.rz - senState.rz), tx: (objState.x - senState.x) * 0.001, ty: -(objState.y - senState.y) * 0.001, tz: -(objState.indent - senState.z) * 0.001 };
      const guarded=liftAboveBase(mat,engine.customMesh?.trisMeters);
      mat=guarded.pose;objState.indent-=1000*guarded.lift;
      viewport.dataset.baseStop=guarded.lift>1e-8?'active':'clear';
      if (!skipNative && requestNative(mat, resetH, ()=>step2D(true,true))) { drawStage(); return; }
      if (resetH) engine.resetMatrix(mat);
      else engine.stepMatrix(mat, 2);
      renderOutputs();
      drawStage();
    };

    const load2DObj = async (id) => {
      currentId = id; geomSelect.value = id;
      customUpload = null;
      geomSelect.querySelector('option[value="custom"]')?.remove();
      clearUploadError();
      const item = catalogById.get(id);
      if (item && item.file) {
        objTris = await fetchStlTrisMm(item.file);
        const tm = new Float32Array(objTris.length);
        for (let i = 0; i < objTris.length; i++) tm[i] = objTris[i] * (i % 3 === 1 ? -0.001 : 0.001);
        engine.setCustomMesh(tm,id);
      } else { engine.setGeometry(id); objTris = null; }
      reset2D(item?.defaultIndentMm || .40);
    };

    const playBtn = q('[data-el="playMainBtn"]');
    let runFrame=0,lastStep=0;
    function pause2D(){
      activeMacro=null;playBtn.textContent='Run';playBtn.classList.remove('is-playing');
      if(runFrame)cancelAnimationFrame(runFrame);
      runFrame=0;
    }
    function reset2D(indent){
      Object.assign(senState,{x:0,y:0,z:0,rx:0,ry:0,rz:0});
      Object.assign(objState,{x:0,y:0,indent:-0.15,rx:0,ry:0,rz:initialObjectYawDeg()});
      step2D(true);objState.indent=indent;step2D();
    }
    function run2D(t){
      if(!activeMacro)return;
      if(t-lastStep>=40){
        lastStep=t;
        const pose=sampleMacroPose(chosenMacro,(t-macroStart)/1000);
        if(pose){Object.assign(objState,pose,{rz:pose.rz+initialObjectYawDeg()});step2D();}
      }
      runFrame=requestAnimationFrame(run2D);
    }
    playBtn.addEventListener('click',()=>{
      if(activeMacro){pause2D();return;}
      activeMacro=chosenMacro;macroStart=performance.now();lastStep=0;
      Object.assign(senState,{x:0,y:0,z:0,rx:0,ry:0,rz:0});
      Object.assign(objState,{x:0,y:0,indent:-0.15,rx:0,ry:0,rz:initialObjectYawDeg()});step2D(true);
      playBtn.textContent='Pause';playBtn.classList.add('is-playing');
      runFrame=requestAnimationFrame(run2D);
    });
    qAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{gizmoMode=b.dataset.mode;applyModeButtons(gizmoMode);}));
    const upload2D=async(file)=>{
      if(!file)return;
      pause2D();clearUploadError();
      try{
        const raw=await parseMeshFile(file);
        const norm=normalizeUploadedMesh(raw,{scaleMode:'auto',rotXDeg:0,rotYDeg:0});
        customUpload={name:file.name};showUploadedOption(file.name);
        objTris=norm.trisMm;engine.setCustomMesh(norm.trisMeters);
        reset2D(.42);
      }catch(err){showUploadError(err);}
    };
    q('[data-el="uploadBtn"]').addEventListener('click',()=>fileInput.click());
    fileInput.addEventListener('change',()=>{upload2D(fileInput.files?.[0]);fileInput.value='';});
    viewport.addEventListener('dragover',e=>{e.preventDefault();viewport.classList.add('is-dragover');});
    viewport.addEventListener('dragleave',()=>viewport.classList.remove('is-dragover'));
    viewport.addEventListener('drop',e=>{e.preventDefault();viewport.classList.remove('is-dragover');upload2D(e.dataTransfer?.files?.[0]);});
    let dragStart = null;
    cv.addEventListener('pointerdown', e => { pause2D();dragStart={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if(!dragStart)return;
      const dx=e.clientX-dragStart.x,dy=e.clientY-dragStart.y;
      dragStart={x:e.clientX,y:e.clientY};
      if(e.altKey){yaw+=dx*.008;pitch=clamp(pitch+dy*.008,.1,1.35);drawStage();return;}
      if(gizmoMode==='rotate'){objState.rz+=dx*.4;objState.rx+=dy*.3;}
      else if(e.shiftKey)objState.indent+=dy*.008;
      else{objState.x+=dx*.03;objState.y+=dy*.03;}
      step2D();
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(event,()=>{dragStart=null;});
    geomSelect.addEventListener('change',()=>{if(geomSelect.value!=='custom'){pause2D();load2DObj(geomSelect.value).catch(showUploadError);}});
    q('[data-el="reset"]').addEventListener('click',()=>{pause2D();clearUploadError();reset2D(customUpload?.name?.length ? .42 : (catalogById.get(currentId)?.defaultIndentMm||.40));});
    q('[data-el="arrowScale"]').addEventListener('change',e=>{arrowScale=Number(e.target.value);engine.renderMarkerCanvas(markerCtx,arrowScale);});
    viewport.querySelector('.rt-vp-hint').textContent='Drag to move or rotate · Shift + drag to press · Alt + drag to orbit';
    q('[data-el="markersMode"]').addEventListener('change', (e) => {
      showMarkersRGB = e.target.value === 'w';
      if (!nativeAdapter?.show(showMarkersRGB)) engine.renderRGBCanvas(rgbCtx, { markers: showMarkersRGB });
    });
    await load2DObj(currentId);
    loadingEl.style.display = 'none';
  }
}
