export interface ExifGpsResult {
  lat: number;
  lng: number;
}

function readUint16(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint16(offset, littleEndian);
}

function readUint32(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint32(offset, littleEndian);
}

function readDmsRational(
  view: DataView,
  tiffStart: number,
  valueOffset: number,
  littleEndian: boolean
): number | null {
  if (tiffStart + valueOffset + 24 > view.byteLength) return null;
  const degNum = readUint32(view, tiffStart + valueOffset, littleEndian);
  const degDen = readUint32(view, tiffStart + valueOffset + 4, littleEndian);
  const minNum = readUint32(view, tiffStart + valueOffset + 8, littleEndian);
  const minDen = readUint32(view, tiffStart + valueOffset + 12, littleEndian);
  const secNum = readUint32(view, tiffStart + valueOffset + 16, littleEndian);
  const secDen = readUint32(view, tiffStart + valueOffset + 20, littleEndian);

  if (degDen === 0 || minDen === 0 || secDen === 0) return null;
  const decimal = degNum / degDen + minNum / minDen / 60 + secNum / secDen / 3600;
  return Number.isFinite(decimal) ? decimal : null;
}

/**
 * Extracts GPS latitude/longitude coordinates from a JPEG ArrayBuffer's EXIF APP1 segment.
 * Returns null if the image has no EXIF GPS IFD or empty coordinates.
 */
export function extractExifGpsFromJpeg(buffer: ArrayBuffer): ExifGpsResult | null {
  if (buffer.byteLength < 12) return null;
  const view = new DataView(buffer);

  // Verify JPEG SOI marker (0xFFD8)
  if (view.getUint16(0, false) !== 0xffd8) {
    return null;
  }

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    if (view.getUint8(offset) !== 0xff) break;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xda || marker === 0xd9) break; // SOS or EOI

    const segmentLength = view.getUint16(offset + 2, false);
    if (segmentLength < 2 || offset + 2 + segmentLength > view.byteLength) break;

    if (
      marker === 0xe1 &&
      offset + 10 <= view.byteLength &&
      view.getUint32(offset + 4, false) === 0x45786966 && // "Exif"
      view.getUint16(offset + 8, false) === 0x0000
    ) {
      const tiffStart = offset + 10;
      if (tiffStart + 8 > view.byteLength) return null;

      const byteOrder = view.getUint16(tiffStart, false);
      const littleEndian = byteOrder === 0x4949;
      if (!littleEndian && byteOrder !== 0x4d4d) return null;

      const ifd0Offset = readUint32(view, tiffStart + 4, littleEndian);
      if (tiffStart + ifd0Offset + 2 > view.byteLength) return null;

      const entryCount = readUint16(view, tiffStart + ifd0Offset, littleEndian);
      let gpsIfdOffset: number | null = null;

      for (let i = 0; i < entryCount; i++) {
        const entryOffset = tiffStart + ifd0Offset + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) break;
        const tag = readUint16(view, entryOffset, littleEndian);
        if (tag === 0x8825) {
          gpsIfdOffset = readUint32(view, entryOffset + 8, littleEndian);
          break;
        }
      }

      if (gpsIfdOffset === null || tiffStart + gpsIfdOffset + 2 > view.byteLength) {
        return null;
      }

      const gpsCount = readUint16(view, tiffStart + gpsIfdOffset, littleEndian);
      let latRef = 'N';
      let lngRef = 'E';
      let latVal: number | null = null;
      let lngVal: number | null = null;

      for (let i = 0; i < gpsCount; i++) {
        const entryOffset = tiffStart + gpsIfdOffset + 2 + i * 12;
        if (entryOffset + 12 > view.byteLength) break;
        const tag = readUint16(view, entryOffset, littleEndian);

        if (tag === 0x0001) {
          const ch = String.fromCharCode(view.getUint8(entryOffset + 8));
          if (ch === 'N' || ch === 'S') latRef = ch;
        } else if (tag === 0x0002) {
          const valOff = readUint32(view, entryOffset + 8, littleEndian);
          latVal = readDmsRational(view, tiffStart, valOff, littleEndian);
        } else if (tag === 0x0003) {
          const ch = String.fromCharCode(view.getUint8(entryOffset + 8));
          if (ch === 'E' || ch === 'W') lngRef = ch;
        } else if (tag === 0x0004) {
          const valOff = readUint32(view, entryOffset + 8, littleEndian);
          lngVal = readDmsRational(view, tiffStart, valOff, littleEndian);
        }
      }

      if (latVal === null || lngVal === null) return null;
      const lat = latRef === 'S' ? -latVal : latVal;
      const lng = lngRef === 'W' ? -lngVal : lngVal;

      if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
      return {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
    }

    offset += 2 + segmentLength;
  }

  return null;
}

export function formatCoordinates(lat: number, lng: number): string {
  const latHem = lat >= 0 ? 'N' : 'S';
  const lngHem = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latHem}, ${Math.abs(lng).toFixed(5)}° ${lngHem}`;
}
