/**
 * Pure-JS Client-Side 3D Mesh Loader (.stl binary/ASCII, .obj, .ply)
 * Zero dependencies; normalizes arbitrary meshes to RoboTac sensor coordinates (mm & m).
 */

function parseBinarySTL(buffer) {
  const view = new DataView(buffer);
  const triCount = view.getUint32(80, true);
  const tris = new Float32Array(triCount * 9);
  let off = 84;
  for (let i = 0; i < triCount; i++) {
    const base = i * 9;
    // Skip 12-byte normal; read 3 vertices (each 3 float32s)
    const vOff = off + 12;
    for (let k = 0; k < 9; k++) {
      tris[base + k] = view.getFloat32(vOff + k * 4, true);
    }
    off += 50;
  }
  return tris;
}

function parseAsciiSTL(text) {
  const verts = [];
  const re = /vertex\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    verts.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
  }
  const triCount = Math.floor(verts.length / 9);
  return new Float32Array(verts.slice(0, triCount * 9));
}

function parseOBJ(text) {
  const positions = [];
  const tris = [];
  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('v ')) {
      const parts = line.split(/\s+/);
      if (parts.length >= 4) {
        positions.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
      }
    } else if (line.startsWith('f ')) {
      const parts = line.split(/\s+/).slice(1);
      const idxs = [];
      for (const tok of parts) {
        const vi = parseInt(tok.split('/')[0], 10);
        if (Number.isNaN(vi)) continue;
        const posIdx = vi < 0 ? (positions.length / 3) + vi : vi - 1;
        if (posIdx >= 0 && posIdx * 3 + 2 < positions.length) idxs.push(posIdx);
      }
      for (let i = 1; i + 1 < idxs.length; i++) {
        const a = idxs[0] * 3, b = idxs[i] * 3, c = idxs[i + 1] * 3;
        tris.push(
          positions[a], positions[a + 1], positions[a + 2],
          positions[b], positions[b + 1], positions[b + 2],
          positions[c], positions[c + 1], positions[c + 2]
        );
      }
    }
  }
  return new Float32Array(tris);
}

function parsePLY(buffer) {
  const bytes = new Uint8Array(buffer);
  // Locate end_header
  const headerDecoder = new TextDecoder('ascii');
  const probe = headerDecoder.decode(bytes.subarray(0, Math.min(bytes.length, 8192)));
  const endMarker = 'end_header';
  const endIdx = probe.indexOf(endMarker);
  if (endIdx < 0) throw new Error('Invalid PLY header');
  let headerEndByte = endIdx + endMarker.length;
  if (bytes[headerEndByte] === 13) headerEndByte++;
  if (bytes[headerEndByte] === 10) headerEndByte++;

  const headerLines = probe.slice(0, endIdx).split(/\r?\n/);
  let format = 'ascii';
  let vertexCount = 0;
  let faceCount = 0;
  let currentElem = '';
  const vertexProps = [];
  let faceCountType = 'uchar';
  let faceIndexType = 'int';

  const typeSize = {
    char: 1, int8: 1, uchar: 1, uint8: 1,
    short: 2, int16: 2, ushort: 2, uint16: 2,
    int: 4, int32: 4, uint: 4, uint32: 4, float: 4, float32: 4,
    double: 8, float64: 8,
  };

  for (const raw of headerLines) {
    const p = raw.trim().split(/\s+/);
    if (p[0] === 'format') format = p[1];
    else if (p[0] === 'element') {
      currentElem = p[1];
      if (currentElem === 'vertex') vertexCount = parseInt(p[2], 10);
      else if (currentElem === 'face') faceCount = parseInt(p[2], 10);
    } else if (p[0] === 'property') {
      if (currentElem === 'vertex') {
        vertexProps.push({ type: p[1], name: p[2] });
      } else if (currentElem === 'face' && p[1] === 'list') {
        faceCountType = p[2];
        faceIndexType = p[3];
      }
    }
  }

  const positions = new Float32Array(vertexCount * 3);
  const tris = [];

  if (format === 'ascii') {
    const body = new TextDecoder('utf-8').decode(bytes.subarray(headerEndByte)).trim().split(/\r?\n/);
    const ix = vertexProps.findIndex((p) => p.name === 'x');
    const iy = vertexProps.findIndex((p) => p.name === 'y');
    const iz = vertexProps.findIndex((p) => p.name === 'z');
    let linePtr = 0;
    for (let i = 0; i < vertexCount && linePtr < body.length; i++, linePtr++) {
      const cols = body[linePtr].trim().split(/\s+/);
      positions[i * 3 + 0] = parseFloat(cols[ix >= 0 ? ix : 0]);
      positions[i * 3 + 1] = parseFloat(cols[iy >= 0 ? iy : 1]);
      positions[i * 3 + 2] = parseFloat(cols[iz >= 0 ? iz : 2]);
    }
    for (let i = 0; i < faceCount && linePtr < body.length; i++, linePtr++) {
      const cols = body[linePtr].trim().split(/\s+/).map(Number);
      const cnt = cols[0];
      for (let k = 1; k + 1 < cnt; k++) {
        const a = cols[1] * 3, b = cols[1 + k] * 3, c = cols[2 + k] * 3;
        tris.push(
          positions[a], positions[a + 1], positions[a + 2],
          positions[b], positions[b + 1], positions[b + 2],
          positions[c], positions[c + 1], positions[c + 2]
        );
      }
    }
    return new Float32Array(tris);
  }

  if (format === 'binary_little_endian') {
    const view = new DataView(buffer, headerEndByte);
    const readVal = (off, t) => {
      switch (t) {
        case 'char': case 'int8': return view.getInt8(off);
        case 'uchar': case 'uint8': return view.getUint8(off);
        case 'short': case 'int16': return view.getInt16(off, true);
        case 'ushort': case 'uint16': return view.getUint16(off, true);
        case 'int': case 'int32': return view.getInt32(off, true);
        case 'uint': case 'uint32': return view.getUint32(off, true);
        case 'float': case 'float32': return view.getFloat32(off, true);
        case 'double': case 'float64': return view.getFloat64(off, true);
        default: return 0;
      }
    };
    let off = 0;
    for (let i = 0; i < vertexCount; i++) {
      let vx = 0, vy = 0, vz = 0;
      for (const prop of vertexProps) {
        const val = readVal(off, prop.type);
        if (prop.name === 'x') vx = val;
        else if (prop.name === 'y') vy = val;
        else if (prop.name === 'z') vz = val;
        off += typeSize[prop.type] || 4;
      }
      positions[i * 3 + 0] = vx;
      positions[i * 3 + 1] = vy;
      positions[i * 3 + 2] = vz;
    }
    const cntSz = typeSize[faceCountType] || 1;
    const idxSz = typeSize[faceIndexType] || 4;
    for (let i = 0; i < faceCount; i++) {
      const cnt = readVal(off, faceCountType);
      off += cntSz;
      const idxs = [];
      for (let k = 0; k < cnt; k++) {
        idxs.push(readVal(off, faceIndexType));
        off += idxSz;
      }
      for (let k = 1; k + 1 < idxs.length; k++) {
        const a = idxs[0] * 3, b = idxs[k] * 3, c = idxs[k + 1] * 3;
        tris.push(
          positions[a], positions[a + 1], positions[a + 2],
          positions[b], positions[b + 1], positions[b + 2],
          positions[c], positions[c + 1], positions[c + 2]
        );
      }
    }
    return new Float32Array(tris);
  }

  throw new Error(`Unsupported PLY format: ${format}`);
}

export function parseMeshBuffer(buffer, filename = 'object.stl') {
  const ext = filename.split('.').pop().toLowerCase();
  if (ext === 'stl') {
    if (buffer.byteLength >= 84) {
      const view = new DataView(buffer);
      const triCount = view.getUint32(80, true);
      if (84 + triCount * 50 === buffer.byteLength) {
        return parseBinarySTL(buffer);
      }
    }
    return parseAsciiSTL(new TextDecoder('utf-8').decode(buffer));
  }
  if (ext === 'obj') {
    return parseOBJ(new TextDecoder('utf-8').decode(buffer));
  }
  if (ext === 'ply') {
    return parsePLY(buffer);
  }
  throw new Error(`Unsupported file extension ".${ext}". Please upload .stl, .obj, or .ply.`);
}

export async function parseMeshFile(file) {
  const buffer = await file.arrayBuffer();
  const tris = parseMeshBuffer(buffer, file.name);
  if (!tris || tris.length < 9) {
    throw new Error('No valid triangles found in uploaded mesh.');
  }
  return tris;
}

export function normalizeUploadedMesh(rawTris, { scaleMode = 'auto', rotXDeg = 0, rotYDeg = 0 } = {}) {
  const count = Math.floor(rawTris.length / 9);
  const rotated = new Float32Array(count * 9);

  const rx = (rotXDeg * Math.PI) / 180;
  const ry = (rotYDeg * Math.PI) / 180;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (let i = 0; i < count * 3; i++) {
    const x0 = rawTris[i * 3 + 0];
    const y0 = rawTris[i * 3 + 1];
    const z0 = rawTris[i * 3 + 2];
    // Rotate X then Y
    const y1 = y0 * cx - z0 * sx;
    const z1 = y0 * sx + z0 * cx;
    const x2 = x0 * cy + z1 * sy;
    const z2 = -x0 * sy + z1 * cy;
    rotated[i * 3 + 0] = x2;
    rotated[i * 3 + 1] = y1;
    rotated[i * 3 + 2] = z2;
    if (x2 < minX) minX = x2; if (x2 > maxX) maxX = x2;
    if (y1 < minY) minY = y1; if (y1 > maxY) maxY = y1;
    if (z2 < minZ) minZ = z2; if (z2 > maxZ) maxZ = z2;
  }

  const rawDx = maxX - minX || 1;
  const rawDy = maxY - minY || 1;
  const rawDz = maxZ - minZ || 1;
  const maxXY = Math.max(rawDx, rawDy);

  let scaleToMm = 1.0;
  let appliedScaleLabel = '1:1 mm';
  if (scaleMode === 'auto') {
    if (maxXY < 0.1) {
      scaleToMm = 1000.0;
      appliedScaleLabel = 'm → mm (×1000)';
    } else if (maxXY > 20.0) {
      scaleToMm = 12.0 / maxXY;
      appliedScaleLabel = `Auto-fit 12 mm`;
    } else if (maxXY < 3.0) {
      scaleToMm = 10.0 / maxXY;
      appliedScaleLabel = `Auto-fit 10 mm`;
    }
  } else if (scaleMode === 'fit12') {
    scaleToMm = 12.0 / maxXY;
    appliedScaleLabel = 'Fit 12 mm';
  } else if (scaleMode === 'mm') {
    scaleToMm = 1.0;
    appliedScaleLabel = '1:1 mm';
  } else if (scaleMode === 'half') {
    scaleToMm = 0.5;
    appliedScaleLabel = '0.5× mm';
  } else if (scaleMode === 'double') {
    scaleToMm = 2.0;
    appliedScaleLabel = '2× mm';
  }

  const centerX = 0.5 * (minX + maxX);
  const centerY = 0.5 * (minY + maxY);
  const trisMm = new Float32Array(count * 9);
  const trisMeters = new Float32Array(count * 9);

  for (let i = 0; i < count * 3; i++) {
    const xMm = (rotated[i * 3 + 0] - centerX) * scaleToMm;
    const yMm = (rotated[i * 3 + 1] - centerY) * scaleToMm;
    const zMm = (rotated[i * 3 + 2] - minZ) * scaleToMm;
    trisMm[i * 3 + 0] = xMm;
    trisMm[i * 3 + 1] = yMm;
    trisMm[i * 3 + 2] = zMm;

    // Engine space uses (x, -y, z) in meters
    trisMeters[i * 3 + 0] = xMm * 0.001;
    trisMeters[i * 3 + 1] = -yMm * 0.001;
    trisMeters[i * 3 + 2] = zMm * 0.001;
  }

  return {
    trisMm,
    trisMeters,
    triCount: count,
    sizeMm: [rawDx * scaleToMm, rawDy * scaleToMm, rawDz * scaleToMm],
    appliedScaleLabel,
  };
}
