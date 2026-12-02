import { VIRIDIS_RGB as VIRIDIS_LUT } from './depth-palette.js?v=1';
import { liftAboveBase } from './gel-bottom-guard.js?v=pad-base-1';
import {BondedNormalReadout,spherePreset,replaceCertifiedCap} from './contact-refinements.js?v=full-sphere-170';
/**
 * RoboTac Real-Time Browser Physics & Analytical Optics Engine
 * Ported directly from RoboTac (mechanics.py, packed.cpp, slip.cpp, pressure_overlay.py, engine.py).
 * Pure ES6 + TypedArrays, zero external dependencies.
 */

function buildInvGammaLUT() {
  const lut = new Uint8ClampedArray(4097);
  const invG = 1.0 / 2.2;
  for (let i = 0; i <= 4096; i++) {
    lut[i] = Math.round(255 * Math.pow(i / 4096, invG));
  }
  return lut;
}

const INV_GAMMA_LUT = buildInvGammaLUT();

function buildEulerMatrix(rxDeg, ryDeg, rzDeg) {
  const deg = Math.PI / 180;
  const ax = rxDeg * deg;
  const ay = ryDeg * deg;
  const az = rzDeg * deg;
  const cx = Math.cos(ax), sx = Math.sin(ax);
  const cy = Math.cos(ay), sy = Math.sin(ay);
  const cz = Math.cos(az), sz = Math.sin(az);
  // R = Rz * Ry * Rx (row-major 3x3)
  return [
    cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
    -sy,     cy * sx,                cy * cx,
  ];
}

function solveLinearSystem(A, b, n) {
  // Gaussian elimination with partial pivoting on small (66x66) Float64 matrix
  const M = new Float64Array(n * n);
  M.set(A);
  const x = new Float64Array(n);
  x.set(b);
  for (let i = 0; i < n; i++) {
    let pivot = i;
    let maxVal = Math.abs(M[i * n + i]);
    for (let r = i + 1; r < n; r++) {
      const v = Math.abs(M[r * n + i]);
      if (v > maxVal) {
        maxVal = v;
        pivot = r;
      }
    }
    if (pivot !== i) {
      for (let c = i; c < n; c++) {
        const tmp = M[i * n + c];
        M[i * n + c] = M[pivot * n + c];
        M[pivot * n + c] = tmp;
      }
      const tmpB = x[i];
      x[i] = x[pivot];
      x[pivot] = tmpB;
    }
    const diag = M[i * n + i] || 1e-12;
    for (let r = i + 1; r < n; r++) {
      const factor = M[r * n + i] / diag;
      if (factor === 0) continue;
      for (let c = i; c < n; c++) {
        M[r * n + c] -= factor * M[i * n + c];
      }
      x[r] -= factor * x[i];
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    let sum = x[i];
    for (let c = i + 1; c < n; c++) {
      sum -= M[i * n + c] * x[c];
    }
    x[i] = sum / (M[i * n + i] || 1e-12);
  }
  return x;
}

/**
 * Exact ray-indenter lower envelope height in local coordinates.
 * Ray origin (ox, oy, 0) along +Z direction d = (dx, dy, dz) (dz > 0).
 * Returns minimum t where ray hits the indenter body, or +Infinity if no hit.
 */
function intersectBoxLocal(ox, oy, oz, dx, dy, dz, hx, hy, zMin, zMax) {
  let tMin = -Infinity;
  let tMax = Infinity;
  const axes = [
    [ox, dx, -hx, hx],
    [oy, dy, -hy, hy],
    [oz, dz, zMin, zMax],
  ];
  for (let a = 0; a < 3; a++) {
    const [o, d, b0, b1] = axes[a];
    if (Math.abs(d) < 1e-12) {
      if (o < b0 || o > b1) return Infinity;
    } else {
      let t1 = (b0 - o) / d;
      let t2 = (b1 - o) / d;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      if (tMin > tMax) return Infinity;
    }
  }
  return tMin;
}

function intersectCylinderXLocal(ox, oy, oz, dx, dy, dz, hx, cy, r) {
  // Cylinder axis along X, cross-section circle in (Y, Z) centered at (cy, r), tip at z=0
  if (Math.abs(dx) < 1e-12) {
    if (ox < -hx || ox > hx) return Infinity;
  }
  const dy2 = dy * dy + dz * dz;
  if (dy2 < 1e-12) return Infinity;
  const ry = oy - cy;
  const rz = oz - r;
  const b = ry * dy + rz * dz;
  const c = ry * ry + rz * rz - r * r;
  const disc = b * b - dy2 * c;
  if (disc < 0) return Infinity;
  const sq = Math.sqrt(disc);
  const t0 = (-b - sq) / dy2;
  const t1 = (-b + sq) / dy2;
  const x0 = ox + t0 * dx;
  if (x0 >= -hx && x0 <= hx) return t0;
  // End-cap plane hits
  let best = Infinity;
  if (Math.abs(dx) >= 1e-12) {
    for (const capX of [-hx, hx]) {
      const tc = (capX - ox) / dx;
      const yy = oy + tc * dy - cy;
      const zz = oz + tc * dz - r;
      if (yy * yy + zz * zz <= r * r) best = Math.min(best, tc);
    }
  }
  return (t0 <= t1 && best < Infinity) ? best : Infinity;
}

function intersectSphereLocal(ox, oy, oz, dx, dy, dz, r) {
  // Sphere centered at (0, 0, r) with tip at z=0
  const rz = oz - r;
  const b = ox * dx + oy * dy + rz * dz;
  const c = ox * ox + oy * oy + rz * rz - r * r;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  return -b - Math.sqrt(disc);
}

function evalIndenterZWorld(geometry, R, tx, ty, tz, gx, gy) {
  // World point (gx, gy, z_w). We want ray p(z_w) = (gx, gy, z_w) -> local p_l = R^T (p - t)
  // Let o_l = R^T (gx - tx, gy - ty, -tz), d_l = R^T (0, 0, 1) = [R[2], R[5], R[8]]
  const wx = gx - tx;
  const wy = gy - ty;
  const wz = -tz;
  const ox = R[0] * wx + R[3] * wy + R[6] * wz;
  const oy = R[1] * wx + R[4] * wy + R[7] * wz;
  const oz = R[2] * wx + R[5] * wy + R[8] * wz;
  const dx = R[2];
  const dy = R[5];
  const dz = R[8];

  let tHit = Infinity;
  if (geometry === 'cylinder') {
    tHit = intersectCylinderXLocal(ox, oy, oz, dx, dy, dz, 0.0068, 0.0, 0.0026);
  } else if (geometry === 'triple_cylinder') {
    for (const cy of [-0.0032, 0.0, 0.0032]) {
      const th = intersectCylinderXLocal(ox, oy, oz, dx, dy, dz, 0.0065, cy, 0.00125);
      if (th < tHit) tHit = th;
    }
  } else if (geometry === 'sphere') {
    tHit = intersectSphereLocal(ox, oy, oz, dx, dy, dz, 0.0052);
  } else if (geometry === 'sharp_box') {
    tHit = intersectBoxLocal(ox, oy, oz, dx, dy, dz, 0.0045, 0.0040, 0.0, 0.0040);
  } else if (geometry === 'cross') {
    const t1 = intersectBoxLocal(ox, oy, oz, dx, dy, dz, 0.0062, 0.00135, 0.0, 0.0040);
    const t2 = intersectBoxLocal(ox, oy, oz, dx, dy, dz, 0.00135, 0.0062, 0.0, 0.0040);
    tHit = Math.min(t1, t2);
  } else if (geometry === 'ring') {
    // Intersect slab z in [0, 0.004], then filter annulus r in [rIn, rOut] with tiny bevel
    if (Math.abs(dz) > 1e-12) {
      const tPlane = -oz / dz;
      const lx = ox + tPlane * dx;
      const ly = oy + tPlane * dy;
      const rad = Math.hypot(lx, ly);
      const rIn = 0.0030, rOut = 0.0054;
      if (rad >= rIn && rad <= rOut) {
        // Subtle 0.22mm edge chamfer so highlights match physical machined ring
        const edgeDist = Math.min(rad - rIn, rOut - rad);
        const bevel = edgeDist < 0.00025 ? (0.00025 - edgeDist) * 0.45 : 0.0;
        tHit = tPlane + bevel;
      }
    }
  } else if (geometry === 'u_notch') {
    // U-shaped block: left wall + right wall + back bridge forming concave U-slot
    const tLeft = intersectBoxLocal(ox, oy, oz, dx, dy, dz, 0.0052, 0.0014, 0.0, 0.0040);
    // Offset left/right walls in Y and back bridge in X
    const tA = intersectBoxLocal(ox, oy + 0.0026, oz, dx, dy, dz, 0.0050, 0.0014, 0.0, 0.0040);
    const tB = intersectBoxLocal(ox, oy - 0.0026, oz, dx, dy, dz, 0.0050, 0.0014, 0.0, 0.0040);
    const tC = intersectBoxLocal(ox + 0.0034, oy, oz, dx, dy, dz, 0.0016, 0.0040, 0.0, 0.0040);
    tHit = Math.min(tA, tB, tC, Math.max(tLeft, Infinity));
  }
  return tHit;
}

export const GEOMETRIES = [
  { id: 'cylinder', label: 'Cylinder' },
  { id: 'triple_cylinder', label: 'Triple Cyl' },
  { id: 'sphere', label: 'Sphere' },
  { id: 'ring', label: 'Ring' },
  { id: 'cross', label: 'Cross' },
  { id: 'sharp_box', label: 'Sharp Box' },
  { id: 'u_notch', label: 'U-Notch' },
];

export class RoboTacEngine {
  constructor(calib, blankRgbData, markerlessRgbData) {
    this.nx = 101;
    this.ny = 83;
    this.n = this.nx * this.ny;
    this.dx = 0.00025; // 0.25 mm (matches ElasticLayer in mechanics.py)
    this.dy = 0.00025;

    // Elastomer mechanics constants (mechanics.py)
    this.young = 300000.0;
    this.nu = 0.45;
    this.thickness = 0.0045;
    this.length = this.thickness / 8.0; // 0.5625 mm
    this.kn = this.young / this.thickness;
    this.kt = this.young / (2 * (1 + this.nu) * this.thickness);
    this.friction = 0.20;
    this.ratio = (this.length / this.dx) ** 2; // 5.0625
    this.weight = 1.0 / (4.0 + 1.0 / this.ratio);
    this.omega = 1.55;
    this.pressureReadout = null;
    this.smoothCapActive = false;

    // State buffers
    this.u = new Float32Array(this.n);
    this.prevU = new Float32Array(this.n);
    this.floor = new Float32Array(this.n);
    this.pressure = new Float32Array(this.n);
    this.slipX = new Float32Array(this.n);
    this.slipY = new Float32Array(this.n);
    this.blurTmpX = new Float32Array(this.n);
    this.blurTmpY = new Float32Array(this.n);
    this.fieldX = new Float32Array(this.n);
    this.fieldY = new Float32Array(this.n);

    // 320x240 image-space buffers
    this.imgW = 320;
    this.imgH = 240;
    this.depthImg = new Float32Array(this.imgW * this.imgH);
    this.zScaled = new Float32Array(this.imgW * this.imgH);

    // Calibration data
    this.m0 = calib.m0; // 63 x [x, y]
    this.C = calib.feats_coeff; // 7 x 3
    this.cfg = calib.config;
    this.optScale = this.cfg.research_optical_units_per_meter / this.cfg.training_global_scale;

    // Precompute linearized RGB reference buffers
    this.refMarked = this._linearizeRGBA(blankRgbData);
    this.refMarkerless = this._linearizeRGBA(markerlessRgbData);

    // Precompute marker pixel->grid mapping coordinates
    this.markerGridX = new Float32Array(63);
    this.markerGridY = new Float32Array(63);
    for (let k = 0; k < 63; k++) {
      this.markerGridX[k] = (this.m0[k][0] - 159.5) / 14000 / this.dx + 50;
      this.markerGridY[k] = (this.m0[k][1] - 119.5) / 14000 / this.dy + 41;
    }

    // Current marker state
    this.markerDisp = new Float32Array(63 * 2); // dx, dy in px
    this.markerSliding = new Uint8Array(63);
    this.force = [0, 0, 0];
    this.peakDepthUm = 0;
    this.maxMarkerPx = 0;
    this.slipFraction = 0;
    this.lastSolveMs = 0;

    // Separable Gaussian kernel for sigma = length / dx = 2.25
    this.gaussKernel = this._makeGaussianKernel(this.length / this.dx);

    // Precompute 48x64 coarse TPS sample coordinates
    this.coarseW = 64;
    this.coarseH = 48;
    this.coarseShiftX = new Float32Array(this.coarseW * this.coarseH);
    this.coarseShiftY = new Float32Array(this.coarseW * this.coarseH);

    // Performance / device-adaptive mode ("Lower visual detail (helps if slow)")
    this.lowDetail = false;
    this._lowCanvas = null;
    this._lowImg = null;

    // Custom uploaded / real CAD mesh buffers (surface.cpp style lower-envelope raster)
    this.customMesh = null;
    this.entryMask = new Uint8Array(this.n);
    this.belowBuf = new Float32Array(this.n);

    this.geometry = 'ring';
    this.pose = { x: 0, y: 0, indent: -0.15, rx: 0, ry: 0, rz: 0 };
    this.prevMat = null;
    this.reset(this.pose);
  }

  _linearizeRGBA(rgba) {
    const out = new Float32Array(this.imgW * this.imgH * 3);
    for (let i = 0, p = 0; i < this.imgW * this.imgH; i++, p += 4) {
      out[i * 3 + 0] = Math.pow(rgba[p + 0] / 255.0, 2.2);
      out[i * 3 + 1] = Math.pow(rgba[p + 1] / 255.0, 2.2);
      out[i * 3 + 2] = Math.pow(rgba[p + 2] / 255.0, 2.2);
    }
    return out;
  }

  _makeGaussianKernel(sigma) {
    const radius = Math.ceil(sigma * 3);
    const k = new Float32Array(radius * 2 + 1);
    let sum = 0;
    for (let i = -radius; i <= radius; i++) {
      const v = Math.exp(-(i * i) / (2 * sigma * sigma));
      k[i + radius] = v;
      sum += v;
    }
    for (let i = 0; i < k.length; i++) k[i] /= sum;
    return { k, radius };
  }

  _poseToMatrix(p) {
    const R = buildEulerMatrix(p.rx, p.ry, p.rz);
    return {
      R,
      tx: p.x * 0.001,
      ty: p.y * 0.001,
      tz: -p.indent * 0.001,
    };
  }

  _computeFloorFromMesh(mat, outFloor) {
    const { R, tx, ty, tz } = mat;
    const nx = this.nx, ny = this.ny, dx = this.dx, dy = this.dy;
    const x0 = -50 * dx, y0 = -41 * dy;
    const tris = this.customMesh.trisMeters;
    const triCount = this.customMesh.triCount;
    const entry = this.entryMask;
    const below = this.belowBuf;
    entry.fill(0);

    const r00 = R[0], r01 = R[1], r02 = R[2];
    const r10 = R[3], r11 = R[4], r12 = R[5];
    const r20 = R[6], r21 = R[7], r22 = R[8];

    let anyContact = false;
    for (let i = 0; i < triCount; i++) {
      const b = i * 9;
      const ax = tris[b + 0], ay = tris[b + 1], az = tris[b + 2];
      const bx = tris[b + 3], by = tris[b + 4], bz = tris[b + 5];
      const cx = tris[b + 6], cy = tris[b + 7], cz = tris[b + 8];

      const z0 = r20 * ax + r21 * ay + r22 * az + tz;
      const z1 = r20 * bx + r21 * by + r22 * bz + tz;
      const z2 = r20 * cx + r21 * cy + r22 * cz + tz;
      if (z0 > 0 && z1 > 0 && z2 > 0) continue;

      const xA = (r00 * ax + r01 * ay + r02 * az + tx - x0) / dx;
      const yA = (r10 * ax + r11 * ay + r12 * az + ty - y0) / dy;
      const xB = (r00 * bx + r01 * by + r02 * bz + tx - x0) / dx;
      const yB = (r10 * bx + r11 * by + r12 * bz + ty - y0) / dy;
      const xC = (r00 * cx + r01 * cy + r02 * cz + tx - x0) / dx;
      const yC = (r10 * cx + r11 * cy + r12 * cz + ty - y0) / dy;

      const cross = (xB - xA) * (yC - yA) - (xC - xA) * (yB - yA);
      if (Math.abs(cross) < 1e-11) continue;

      const i0 = Math.max(0, Math.ceil(Math.min(xA, xB, xC) - 1e-9));
      const i1 = Math.min(nx - 1, Math.floor(Math.max(xA, xB, xC) + 1e-9));
      const j0 = Math.max(0, Math.ceil(Math.min(yA, yB, yC) - 1e-9));
      const j1 = Math.min(ny - 1, Math.floor(Math.max(yA, yB, yC) + 1e-9));
      if (i0 > i1 || j0 > j1) continue;

      const invCross = 1.0 / cross;
      for (let v = j0; v <= j1; v++) {
        for (let u = i0; u <= i1; u++) {
          const wa = ((u - xA) * (yC - yA) - (v - yA) * (xC - xA)) * invCross;
          const wb = ((v - yA) * (xB - xA) - (u - xA) * (yB - yA)) * invCross;
          if (wa < -1e-6 || wb < -1e-6 || wa + wb > 1 + 1e-6) continue;
          const z = z0 + wa * (z1 - z0) + wb * (z2 - z0);
          const k = v * nx + u;
          if (z <= 0 && (!entry[k] || z < below[k])) {
            below[k] = z;
            entry[k] = 1;
          }
        }
      }
    }

    for (let k = 0; k < this.n; k++) {
      if (entry[k]) {
        outFloor[k] = -below[k];
        anyContact = true;
      } else {
        outFloor[k] = 0;
      }
    }
    return anyContact;
  }

  _computeFloor(mat, outFloor) {
    if (this.geometry === 'custom' && this.customMesh) {
      const contact=this._computeFloorFromMesh(mat,outFloor);
      const refined=replaceCertifiedCap(this,mat,outFloor,this.customMesh.cap);
      this.smoothCapActive=refined!==null;
      return refined??contact;
    }
    this.smoothCapActive=false;
    const { R, tx, ty, tz } = mat;
    const nx = this.nx, ny = this.ny, dx = this.dx, dy = this.dy;
    let anyContact = false;
    for (let j = 0; j < ny; j++) {
      const gy = (j - 41) * dy;
      for (let i = 0; i < nx; i++) {
        const gx = (i - 50) * dx;
        const zWorld = evalIndenterZWorld(this.geometry, R, tx, ty, tz, gx, gy);
        if (zWorld < 0 && zWorld >= -.0045) {
          outFloor[j * nx + i] = -zWorld;
          anyContact = true;
        } else {
          outFloor[j * nx + i] = 0;
        }
      }
    }
    return anyContact;
  }

  _solveNormalPSOR(maxSweeps = 70, tol = 1e-7) {
    const u = this.u;
    const floor = this.floor;
    const nx = this.nx, ny = this.ny;
    const w = this.weight, omega = this.omega;
    for (let sweep = 0; sweep < maxSweeps; sweep++) {
      let change = 0;
      for (let color = 0; color < 2; color++) {
        for (let y = 0; y < ny; y++) {
          const yUp = y > 0 ? y - 1 : 0;
          const yDn = y + 1 < ny ? y + 1 : ny - 1;
          const row = y * nx;
          const startX = (color + y) & 1;
          for (let x = startX; x < nx; x += 2) {
            const k = row + x;
            const old = u[k];
            const left = u[row + (x > 0 ? x - 1 : 0)];
            const right = u[row + (x + 1 < nx ? x + 1 : nx - 1)];
            const up = u[yUp * nx + x];
            const dn = u[yDn * nx + x];
            const target = w * (left + right + up + dn);
            let next = old + omega * (target - old);
            if (next < floor[k]) next = floor[k];
            u[k] = next;
            const d = Math.abs(next - old);
            if (d > change) change = d;
          }
        }
      }
      if (change < tol) break;
    }
  }

  _stepCoulomb(prevMat, currMat) {
    const nx = this.nx, ny = this.ny, dx = this.dx, dy = this.dy;
    const u = this.u, prevU = this.prevU, floor = this.floor;
    const slipX = this.slipX, slipY = this.slipY, pressure = this.pressure;
    const ratio = this.ratio;
    const frictionLen = this.friction * (this.kn / this.kt);

    // Incremental rigid transform delta: R_delta = R_curr * R_prev^T
    const Rp = prevMat.R, Rc = currMat.R;
    const Rd00 = Rc[0]*Rp[0] + Rc[1]*Rp[1] + Rc[2]*Rp[2];
    const Rd01 = Rc[0]*Rp[3] + Rc[1]*Rp[4] + Rc[2]*Rp[5];
    const Rd02 = Rc[0]*Rp[6] + Rc[1]*Rp[7] + Rc[2]*Rp[8];
    const Rd10 = Rc[3]*Rp[0] + Rc[4]*Rp[1] + Rc[5]*Rp[2];
    const Rd11 = Rc[3]*Rp[3] + Rc[4]*Rp[4] + Rc[5]*Rp[5];
    const Rd12 = Rc[3]*Rp[6] + Rc[4]*Rp[7] + Rc[5]*Rp[8];

    const t0 = currMat.tx - (Rd00 * prevMat.tx + Rd01 * prevMat.ty + Rd02 * prevMat.tz);
    const t1 = currMat.ty - (Rd10 * prevMat.tx + Rd11 * prevMat.ty + Rd12 * prevMat.tz);

    const A00 = Rd00 - 1, A01 = Rd01, A02 = Rd02, A03 = t0;
    const A10 = Rd10, A11 = Rd11 - 1, A12 = Rd12, A13 = t1;

    let contactCount = 0;
    let slidingCount = 0;

    for (let j = 0; j < ny; j++) {
      const y = (j - 41) * dy;
      const yUp = j > 0 ? j - 1 : 0;
      const yDn = j + 1 < ny ? j + 1 : ny - 1;
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (floor[k] <= 0 || u[k] > floor[k] + 1e-8) {
          slipX[k] = 0;
          slipY[k] = 0;
          pressure[k] = 0;
          continue;
        }
        contactCount++;
        const xLeft = i > 0 ? i - 1 : 0;
        const xRight = i + 1 < nx ? i + 1 : nx - 1;
        const around = u[j * nx + xLeft] + u[j * nx + xRight] + u[yUp * nx + i] + u[yDn * nx + i];
        const pTerm = Math.max(0, u[k] - ratio * (around - 4 * u[k]));
        pressure[k] = this.kn * pTerm;
        const limit = frictionLen * pTerm;

        const x = (i - 50) * dx;
        const z = -prevU[k];
        let sx = slipX[k] + A00 * x + A01 * y + A02 * z + A03;
        let sy = slipY[k] + A10 * x + A11 * y + A12 * z + A13;
        const sq = sx * sx + sy * sy;
        if (sq > limit * limit) {
          const s = limit / Math.sqrt(sq);
          sx *= s;
          sy *= s;
          slidingCount++;
        }
        slipX[k] = sx;
        slipY[k] = sy;
      }
    }
    this.slipFraction = contactCount > 0 ? slidingCount / contactCount : 0;
  }

  _readout() {
    const nx = this.nx, ny = this.ny, dx = this.dx, dy = this.dy;
    const u = this.u, slipX = this.slipX, slipY = this.slipY, pressure = this.pressure;
    const { k: ker, radius } = this.gaussKernel;

    // 1. Separable Gaussian blur of slip field
    for (let j = 0; j < ny; j++) {
      const row = j * nx;
      for (let i = 0; i < nx; i++) {
        let sx = 0, sy = 0;
        for (let r = -radius; r <= radius; r++) {
          const ii = Math.min(Math.max(i + r, 0), nx - 1);
          const w = ker[r + radius];
          sx += slipX[row + ii] * w;
          sy += slipY[row + ii] * w;
        }
        this.blurTmpX[row + i] = sx;
        this.blurTmpY[row + i] = sy;
      }
    }


    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        let sx = 0, sy = 0;
        for (let r = -radius; r <= radius; r++) {
          const jj = Math.min(Math.max(j + r, 0), ny - 1);
          const w = ker[r + radius];
          sx += this.blurTmpX[jj * nx + i] * w;
          sy += this.blurTmpY[jj * nx + i] * w;
        }
        const idx = j * nx + i;
        this.fieldX[idx] = sx;
        this.fieldY[idx] = sy;
      }
    }

    // 2. Sample 63 markers & compute resultant force
    let sumFx = 0, sumFy = 0, sumP = 0, maxU = 0;
    for (let idx = 0; idx < this.n; idx++) {
      sumFx += this.kt * slipX[idx];
      sumFy += this.kt * slipY[idx];
      sumP += pressure[idx];
      if (u[idx] > maxU) maxU = u[idx];
    }
    const cellArea = dx * dy;
    this.force = [sumFx * cellArea, sumFy * cellArea, -sumP * cellArea];
    this.peakDepthUm = maxU * 1e6;

    const normal = maxU>0 ? (this.pressureReadout??=new BondedNormalReadout(dx,dy))
      .displacement(this,this.markerGridX,this.markerGridY) : null;
    let maxM = 0;
    for (let m = 0; m < 63; m++) {
      const gx = Math.min(Math.max(this.markerGridX[m], 0), nx - 1.001);
      const gy = Math.min(Math.max(this.markerGridY[m], 0), ny - 1.001);
      const x0 = Math.floor(gx), y0 = Math.floor(gy);
      const fx = gx - x0, fy = gy - y0;
      const i00 = y0 * nx + x0, i10 = i00 + 1, i01 = i00 + nx, i11 = i01 + 1;
      const dxPx = ((this.fieldX[i00] * (1 - fx) + this.fieldX[i10] * fx) * (1 - fy) +
                    (this.fieldX[i01] * (1 - fx) + this.fieldX[i11] * fx) * fy) * 14000;
      const dyPx = ((this.fieldY[i00] * (1 - fx) + this.fieldY[i10] * fx) * (1 - fy) +
                    (this.fieldY[i01] * (1 - fx) + this.fieldY[i11] * fx) * fy) * 14000;
      const mx=dxPx+(normal?.[m*2]??0), my=dyPx+(normal?.[m*2+1]??0);
      this.markerDisp[m*2]=mx;this.markerDisp[m*2+1]=my;
      const mag=Math.hypot(mx,my);
      if (mag > maxM) maxM = mag;
    }
    this.maxMarkerPx = maxM;

    // 3. Upsample depth to 320x240 camera grid
    for (let py = 0; py < this.imgH; py++) {
      const gy = Math.min(Math.max((py - 119.5) / 14000 / dy + 41, 0), ny - 1.001);
      const y0 = Math.floor(gy), fy = gy - y0;
      const rowOff = py * this.imgW;
      for (let px = 0; px < this.imgW; px++) {
        const gx = Math.min(Math.max((px - 159.5) / 14000 / dx + 50, 0), nx - 1.001);
        const x0 = Math.floor(gx), fx = gx - x0;
        const i00 = y0 * nx + x0;
        this.depthImg[rowOff + px] =
          (u[i00] * (1 - fx) + u[i00 + 1] * fx) * (1 - fy) +
          (u[i00 + nx] * (1 - fx) + u[i00 + nx + 1] * fx) * fy;
      }
    }
  }

  setGeometry(geom) {
    this.geometry = geom;
    if (geom !== 'custom') this.customMesh = null;
    if (this.prevMat) {
      this.resetMatrix(this.prevMat);
    } else {
      this.reset(this.pose);
    }
  }

  setCustomMesh(trisMeters, presetId=null) {
    this.customMesh = {
      trisMeters,
      triCount: Math.floor(trisMeters.length / 9),
      cap: spherePreset(trisMeters,presetId),
    };
    this.geometry = 'custom';
    if (this.prevMat) {
      this.resetMatrix(this.prevMat);
    } else {
      this.reset(this.pose);
    }
  }

  _orthonormalize(R) {
    // Gram-Schmidt orthonormalization on 3x3 row-major matrix
    let x0 = R[0], x1 = R[3], x2 = R[6];
    const lx = Math.hypot(x0, x1, x2) || 1;
    x0 /= lx; x1 /= lx; x2 /= lx;

    let y0 = R[1], y1 = R[4], y2 = R[7];
    const d = x0 * y0 + x1 * y1 + x2 * y2;
    y0 -= d * x0; y1 -= d * x1; y2 -= d * x2;
    const ly = Math.hypot(y0, y1, y2) || 1;
    y0 /= ly; y1 /= ly; y2 /= ly;

    // z = x cross y
    const z0 = x1 * y2 - x2 * y1;
    const z1 = x2 * y0 - x0 * y2;
    const z2 = x0 * y1 - x1 * y0;
    return [x0, y0, z0, x1, y1, z1, x2, y2, z2];
  }

  resetMatrix(matRel) {
    const mat = {
      R: this._orthonormalize(matRel.R),
      tx: matRel.tx,
      ty: matRel.ty,
      tz: matRel.tz,
    };
    this.u.fill(0);
    this.prevU.fill(0);
    this.slipX.fill(0);
    this.slipY.fill(0);
    this.pressure.fill(0);
    this._computeFloor(mat, this.floor);
    this._solveNormalPSOR(120, 1e-8);
    this.prevMat = mat;
    this.prevU.set(this.u);
    this._readout();
  }

  stepMatrix(targetMatRel, substeps = 2) {
    const tStart = performance.now();
    const m0 = this.prevMat || targetMatRel;
    const m1 = {
      R: this._orthonormalize(targetMatRel.R),
      tx: targetMatRel.tx,
      ty: targetMatRel.ty,
      tz: targetMatRel.tz,
    };
    for (let s = 1; s <= substeps; s++) {
      const a = s / substeps;
      const b = 1 - a;
      const Rmix = [
        b * m0.R[0] + a * m1.R[0], b * m0.R[1] + a * m1.R[1], b * m0.R[2] + a * m1.R[2],
        b * m0.R[3] + a * m1.R[3], b * m0.R[4] + a * m1.R[4], b * m0.R[5] + a * m1.R[5],
        b * m0.R[6] + a * m1.R[6], b * m0.R[7] + a * m1.R[7], b * m0.R[8] + a * m1.R[8],
      ];
      let currMat = {
        R: this._orthonormalize(Rmix),
        tx: b * m0.tx + a * m1.tx,
        ty: b * m0.ty + a * m1.ty,
        tz: b * m0.tz + a * m1.tz,
      };
      if(this.customMesh) currMat=liftAboveBase(currMat,this.customMesh.trisMeters).pose;
      const any = this._computeFloor(currMat, this.floor);
      if (any || this.peakDepthUm > 0.01) {
        this._solveNormalPSOR(this.lowDetail ? 26 : 65, this.lowDetail ? 5e-7 : 1e-7);
        this._stepCoulomb(this.prevMat, currMat);
      } else {
        this.u.fill(0);
        this.slipX.fill(0);
        this.slipY.fill(0);
        this.pressure.fill(0);
        this.slipFraction = 0;
      }
      this.prevMat = currMat;
      this.prevU.set(this.u);
    }
    this._readout();
    this.lastSolveMs = performance.now() - tStart;
  }

  reset(pose) {
    this.pose = { ...pose };
    this.resetMatrix(this._poseToMatrix(this.pose));
  }

  stepPose(targetPose, substeps = 2) {
    this.stepMatrix(this._poseToMatrix(targetPose), substeps);
    this.pose = { ...targetPose };
  }

  renderDepthCanvas(ctx) {
    const img = ctx.createImageData(this.imgW, this.imgH);
    const data = img.data;
    const maxUm=this.depthDisplayUm=Math.max(600,Math.ceil(this.peakDepthUm/300)*300);
    const denom = Math.log1p(maxUm / 2.5);
    for (let i = 0; i < this.imgW * this.imgH; i++) {
      const dUm = Math.min(Math.max(this.depthImg[i] * 1e6, 0), maxUm);
      const idx = Math.min(Math.round((Math.log1p(dUm / 2.5) / denom) * 255), 255) * 3;
      const p = i * 4;
      data[p + 0] = VIRIDIS_LUT[idx + 0];
      data[p + 1] = VIRIDIS_LUT[idx + 1];
      data[p + 2] = VIRIDIS_LUT[idx + 2];
      data[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  renderMarkerCanvas(ctx, arrowScale = 5.0) {
    const W = this.imgW, H = this.imgH;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    for (let m = 0; m < 63; m++) {
      const x0 = this.m0[m][0];
      const y0 = this.m0[m][1];
      const dx = this.markerDisp[m * 2 + 0];
      const dy = this.markerDisp[m * 2 + 1];
      const mag = Math.hypot(dx, dy);

      if (mag > 0.04) {
        const x1 = x0 + dx * arrowScale;
        const y1 = y0 + dy * arrowScale;
        ctx.strokeStyle = '#ff3333';
        ctx.fillStyle = '#ff3333';
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        const ang = Math.atan2(y1 - y0, x1 - x0);
        const head = Math.min(6.5, Math.hypot(x1 - x0, y1 - y0) * 0.45 + 2);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 - head * Math.cos(ang - 0.45), y1 - head * Math.sin(ang - 0.45));
        ctx.lineTo(x1 - head * Math.cos(ang + 0.45), y1 - head * Math.sin(ang + 0.45));
        ctx.closePath();
        ctx.fill();
      }

      // One white reference dot per marker. The red vector shows its displacement.
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x0, y0, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _computeCoarseTPSWarp() {
    // Exact 63-point Thin-Plate Spline (RBF kernel r^2 log r + affine 1, x, y, smoothing=0.08)
    const K = 63;
    const N = K + 3;
    const A = new Float64Array(N * N);
    const bx = new Float64Array(N);
    const by = new Float64Array(N);

    const px = new Float64Array(K);
    const py = new Float64Array(K);
    for (let i = 0; i < K; i++) {
      px[i] = this.m0[i][0] + this.markerDisp[i * 2 + 0];
      py[i] = this.m0[i][1] + this.markerDisp[i * 2 + 1];
      bx[i] = -this.markerDisp[i * 2 + 0];
      by[i] = -this.markerDisp[i * 2 + 1];
    }

    for (let i = 0; i < K; i++) {
      A[i * N + i] = 0.08;
      for (let j = i + 1; j < K; j++) {
        const dx = px[i] - px[j];
        const dy = py[i] - py[j];
        const r2 = dx * dx + dy * dy;
        const v = r2 > 1e-12 ? r2 * 0.5 * Math.log(r2) : 0;
        A[i * N + j] = v;
        A[j * N + i] = v;
      }
      A[i * N + K + 0] = 1;
      A[i * N + K + 1] = px[i];
      A[i * N + K + 2] = py[i];
      A[(K + 0) * N + i] = 1;
      A[(K + 1) * N + i] = px[i];
      A[(K + 2) * N + i] = py[i];
    }

    const wx = solveLinearSystem(A, bx, N);
    const wy = solveLinearSystem(A, by, N);

    for (let gy = 0; gy < this.coarseH; gy++) {
      const y = gy * 5;
      for (let gx = 0; gx < this.coarseW; gx++) {
        const x = gx * 5;
        let sx = wx[K] + wx[K + 1] * x + wx[K + 2] * y;
        let sy = wy[K] + wy[K + 1] * x + wy[K + 2] * y;
        for (let i = 0; i < K; i++) {
          const dx = x - px[i];
          const dy = y - py[i];
          const r2 = dx * dx + dy * dy;
          if (r2 > 1e-12) {
            const phi = r2 * 0.5 * Math.log(r2);
            sx += wx[i] * phi;
            sy += wy[i] * phi;
          }
        }
        const idx = gy * this.coarseW + gx;
        this.coarseShiftX[idx] = sx;
        this.coarseShiftY[idx] = sy;
      }
    }
  }

  renderRGBCanvas(ctx, { markers = true } = {}) {
    const t0 = performance.now();
    const W = this.imgW, H = this.imgH;
    const z = this.zScaled;
    const scale = this.optScale;
    const unitNormal=this.customMesh?.cap ? 14000/(5*scale) : 0;

    // 1. Scale depth and estimate border median (quick sampling of 12-px frame)
    let borderSamples = [];
    for (let y = 0; y < H; y++) {
      const row = y * W;
      const inYBorder = y < 12 || y >= H - 12;
      for (let x = 0; x < W; x++) {
        const val = this.depthImg[row + x] * scale;
        z[row + x] = val;
        if ((inYBorder || x < 12 || x >= W - 12) && ((x + y) & 3) === 0) {
          borderSamples.push(val);
        }
      }
    }
    borderSamples.sort((a, b) => a - b);
    const zBias = borderSamples[Math.floor(borderSamples.length / 2)] || 0;
    if (zBias !== 0) {
      for (let i = 0; i < W * H; i++) z[i] -= zBias;
    }

    // 2. TPS warp weights if markers are enabled and displaced
    const hasDisp = markers && this.maxMarkerPx > 0.01;
    if (hasDisp) this._computeCoarseTPSWarp();

    const refBase = markers ? this.refMarked : this.refMarkerless;
    // RGB always stays on the calibrated 320 × 240 raster, even with low 3D detail.
    this._rgbImage ??= ctx.createImageData(W,H);
    const img = this._rgbImage;
    const out = img.data;
    const C = this.C;

    const c00 = C[0][0], c01 = C[0][1], c02 = C[0][2];
    const c10 = C[1][0], c11 = C[1][1], c12 = C[1][2];
    const c20 = C[2][0], c21 = C[2][1], c22 = C[2][2];
    const c30 = C[3][0], c31 = C[3][1], c32 = C[3][2];
    const c40 = C[4][0], c41 = C[4][1], c42 = C[4][2];
    const c50 = C[5][0], c51 = C[5][1], c52 = C[5][2];
    const c60 = C[6][0], c61 = C[6][1], c62 = C[6][2];

    for (let y = 0; y < H; y++) {
      const ym = y > 0 ? y - 1 : 1;
      const yp = y + 1 < H ? y + 1 : H - 2;
      const row = y * W;
      const rM = ym * W;
      const rP = yp * W;
      const outRow = row;

      // Coarse TPS row interpolation
      const gyF = y / 5.0;
      const gy0 = Math.min(Math.floor(gyF), this.coarseH - 2);
      const wy = gyF - gy0;

      for (let x = 0; x < W; x++) {
        const xm = x > 0 ? x - 1 : 1;
        const xp = x + 1 < W ? x + 1 : W - 2;

        // OpenCV Sobel ksize=3, scale=0.625
        let gx = ((z[rM + xp] + 2 * z[row + xp] + z[rP + xp]) - (z[rM + xm] + 2 * z[row + xm] + z[rP + xm])) * 0.625;
        let gy = ((z[rP + xm] + 2 * z[rP + x] + z[rP + xp]) - (z[rM + xm] + 2 * z[rM + x] + z[rM + xp])) * 0.625;
        if(unitNormal){
          const p=gx*unitNormal,q=gy*unitNormal,f=1/Math.sqrt(1+p*p+q*q);
          gx*=f;gy*=f;
        }
        const zv = z[row + x];
        const gx2 = gx * gx, gy2 = gy * gy, gxy = gx * gy, zv2 = zv * zv;

        let l0 = gx * c00 + gy * c10 + gx2 * c20 + gy2 * c30 + gxy * c40 + zv * c50 + zv2 * c60;
        let l1 = gx * c01 + gy * c11 + gx2 * c21 + gy2 * c31 + gxy * c41 + zv * c51 + zv2 * c61;
        let l2 = gx * c02 + gy * c12 + gx2 * c22 + gy2 * c32 + gxy * c42 + zv * c52 + zv2 * c62;
        if (l0 < -1.1) l0 = -1.1; else if (l0 > 1.1) l0 = 1.1;
        if (l1 < -1.1) l1 = -1.1; else if (l1 > 1.1) l1 = 1.1;
        if (l2 < -1.1) l2 = -1.1; else if (l2 > 1.1) l2 = 1.1;

        let rRef, gRef, bRef;
        if (hasDisp) {
          const gxF = x / 5.0;
          const gx0 = Math.min(Math.floor(gxF), this.coarseW - 2);
          const wx = gxF - gx0;
          const cIdx = gy0 * this.coarseW + gx0;
          const sx = (this.coarseShiftX[cIdx] * (1 - wx) + this.coarseShiftX[cIdx + 1] * wx) * (1 - wy) +
                     (this.coarseShiftX[cIdx + this.coarseW] * (1 - wx) + this.coarseShiftX[cIdx + this.coarseW + 1] * wx) * wy;
          const sy = (this.coarseShiftY[cIdx] * (1 - wx) + this.coarseShiftY[cIdx + 1] * wx) * (1 - wy) +
                     (this.coarseShiftY[cIdx + this.coarseW] * (1 - wx) + this.coarseShiftY[cIdx + this.coarseW + 1] * wx) * wy;
          const srcX = Math.min(Math.max(x + sx, 0), W - 1.001);
          const srcY = Math.min(Math.max(y + sy, 0), H - 1.001);
          const ix0 = Math.floor(srcX), iy0 = Math.floor(srcY);
          const fx = srcX - ix0, fy = srcY - iy0;
          const p00 = (iy0 * W + ix0) * 3;
          const p10 = p00 + 3;
          const p01 = p00 + W * 3;
          const p11 = p01 + 3;
          rRef = (refBase[p00 + 0] * (1 - fx) + refBase[p10 + 0] * fx) * (1 - fy) + (refBase[p01 + 0] * (1 - fx) + refBase[p11 + 0] * fx) * fy;
          gRef = (refBase[p00 + 1] * (1 - fx) + refBase[p10 + 1] * fx) * (1 - fy) + (refBase[p01 + 1] * (1 - fx) + refBase[p11 + 1] * fx) * fy;
          bRef = (refBase[p00 + 2] * (1 - fx) + refBase[p10 + 2] * fx) * (1 - fy) + (refBase[p01 + 2] * (1 - fx) + refBase[p11 + 2] * fx) * fy;
        } else {
          const p = (row + x) * 3;
          rRef = refBase[p + 0];
          gRef = refBase[p + 1];
          bRef = refBase[p + 2];
        }

        const rLin = Math.min(Math.max((rRef + 0.002) * Math.exp(l0) - 0.002, 0), 1);
        const gLin = Math.min(Math.max((gRef + 0.002) * Math.exp(l1) - 0.002, 0), 1);
        const bLin = Math.min(Math.max((bRef + 0.002) * Math.exp(l2) - 0.002, 0), 1);

        const o = (outRow + x) * 4;
        out[o + 0] = INV_GAMMA_LUT[Math.round(rLin * 4096)];
        out[o + 1] = INV_GAMMA_LUT[Math.round(gLin * 4096)];
        out[o + 2] = INV_GAMMA_LUT[Math.round(bLin * 4096)];
        out[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return performance.now() - t0;
  }
}

export function sampleMacroPose(macroName, tSec) {
  if (macroName === 'press') {
    const ph = (tSec % 4.0) / 4.0;
    const indent = ph < 0.45 ? -0.10 + (ph / 0.45) * 0.58 : ph < 0.65 ? 0.48 : 0.48 - ((ph - 0.65) / 0.35) * 0.58;
    return { x: 0, y: 0, indent, rx: 0, ry: 0, rz: 0 };
  }
  if (macroName === 'slide_reverse') {
    const ph = (tSec % 6.0) / 6.0;
    let indent = 0.40, x = 0;
    if (ph < 0.15) {
      indent = -0.05 + (ph / 0.15) * 0.45;
    } else if (ph < 0.40) {
      x = ((ph - 0.15) / 0.25) * 1.5;
    } else if (ph < 0.72) {
      x = 1.5 - ((ph - 0.40) / 0.32) * 3.0;
    } else if (ph < 0.88) {
      x = -1.5 + ((ph - 0.72) / 0.16) * 1.5;
    } else {
      indent = 0.40 - ((ph - 0.88) / 0.12) * 0.48;
    }
    return { x, y: 0, indent, rx: 0, ry: 0, rz: 0 };
  }
  if (macroName === 'twist') {
    const ph = (tSec % 5.0) / 5.0;
    let indent = 0.40, rz = 0;
    if (ph < 0.15) indent = -0.05 + (ph / 0.15) * 0.45;
    else if (ph < 0.50) rz = Math.sin(((ph - 0.15) / 0.35) * Math.PI * 0.5) * 28;
    else if (ph < 0.85) rz = Math.cos(((ph - 0.50) / 0.35) * Math.PI) * 28;
    else { rz = -28 * (1 - (ph - 0.85) / 0.15); indent = 0.40 - ((ph - 0.85) / 0.15) * 0.45; }
    return { x: 0, y: 0, indent, rx: 0, ry: 0, rz };
  }
  if (macroName === 'orbit') {
    const ph = (tSec % 5.0) / 5.0;
    const ang = ph * Math.PI * 2;
    return {
      x: 1.25 * Math.cos(ang),
      y: 1.05 * Math.sin(ang),
      indent: 0.38,
      rx: 2.0 * Math.sin(ang),
      ry: 2.0 * Math.cos(ang),
      rz: 10 * Math.sin(ang * 0.5),
    };
  }
  return null;
}

export async function loadRoboTacAssets(basePath = './assets/data') {
  const [calib, blankImg, markerlessImg] = await Promise.all([
    fetch(`${basePath}/calibration.json`).then((r) => r.json()),
    loadImagePixels(`${basePath}/blank.png`),
    loadImagePixels(`${basePath}/blank_markerless.png`),
  ]);
  return { calib, blankImg, markerlessImg };
}

function loadImagePixels(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 240;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 320, 240);
      resolve(ctx.getImageData(0, 0, 320, 240).data);
    };
    img.onerror = reject;
    img.src = url;
  });
}
