import test from 'node:test';
import assert from 'node:assert/strict';
import { extractExifGpsFromJpeg, formatCoordinates } from './exifGps';

function buildMinimalExifJpegWithGps(latDeg: number, latRef: 'N' | 'S', lngDeg: number, lngRef: 'E' | 'W'): ArrayBuffer {
  const buf = new ArrayBuffer(256);
  const view = new DataView(buf);
  let p = 0;

  // SOI
  view.setUint16(p, 0xffd8, false); p += 2;
  // APP1 marker + length placeholder
  view.setUint16(p, 0xffe1, false); p += 2;
  const app1LenPos = p;
  view.setUint16(p, 0, false); p += 2;
  // "Exif\0\0"
  view.setUint32(p, 0x45786966, false); p += 4;
  view.setUint16(p, 0x0000, false); p += 2;

  const tiffStart = p;
  // Little endian "II", 42, IFD0 offset = 8
  view.setUint16(tiffStart, 0x4949, false);
  view.setUint16(tiffStart + 2, 42, true);
  view.setUint32(tiffStart + 4, 8, true);

  // IFD0 at tiffStart + 8: 1 entry (0x8825 GPS IFD pointer)
  const ifd0 = 8;
  view.setUint16(tiffStart + ifd0, 1, true);
  view.setUint16(tiffStart + ifd0 + 2, 0x8825, true);
  view.setUint16(tiffStart + ifd0 + 4, 4, true); // LONG
  view.setUint32(tiffStart + ifd0 + 6, 1, true);
  const gpsIfdOffset = 26;
  view.setUint32(tiffStart + ifd0 + 10, gpsIfdOffset, true);
  view.setUint32(tiffStart + ifd0 + 14, 0, true);

  // GPS IFD at tiffStart + 26: 4 entries
  view.setUint16(tiffStart + gpsIfdOffset, 4, true);
  const dataStart = gpsIfdOffset + 2 + 4 * 12 + 4;

  // Entry 0: LatRef
  let e = tiffStart + gpsIfdOffset + 2;
  view.setUint16(e, 0x0001, true);
  view.setUint16(e + 2, 2, true);
  view.setUint32(e + 4, 2, true);
  view.setUint8(e + 8, latRef.charCodeAt(0));

  // Entry 1: Lat DMS
  e += 12;
  const latDataOffset = dataStart;
  view.setUint16(e, 0x0002, true);
  view.setUint16(e + 2, 5, true);
  view.setUint32(e + 4, 3, true);
  view.setUint32(e + 8, latDataOffset, true);

  // Entry 2: LngRef
  e += 12;
  view.setUint16(e, 0x0003, true);
  view.setUint16(e + 2, 2, true);
  view.setUint32(e + 4, 2, true);
  view.setUint8(e + 8, lngRef.charCodeAt(0));

  // Entry 3: Lng DMS
  e += 12;
  const lngDataOffset = dataStart + 24;
  view.setUint16(e, 0x0004, true);
  view.setUint16(e + 2, 5, true);
  view.setUint32(e + 4, 3, true);
  view.setUint32(e + 8, lngDataOffset, true);

  // Write DMS rationals (whole degrees for deterministic test)
  view.setUint32(tiffStart + latDataOffset, latDeg, true);
  view.setUint32(tiffStart + latDataOffset + 4, 1, true);
  view.setUint32(tiffStart + latDataOffset + 8, 30, true);
  view.setUint32(tiffStart + latDataOffset + 12, 1, true);
  view.setUint32(tiffStart + latDataOffset + 16, 0, true);
  view.setUint32(tiffStart + latDataOffset + 20, 1, true);

  view.setUint32(tiffStart + lngDataOffset, lngDeg, true);
  view.setUint32(tiffStart + lngDataOffset + 4, 1, true);
  view.setUint32(tiffStart + lngDataOffset + 8, 15, true);
  view.setUint32(tiffStart + lngDataOffset + 12, 1, true);
  view.setUint32(tiffStart + lngDataOffset + 16, 0, true);
  view.setUint32(tiffStart + lngDataOffset + 20, 1, true);

  view.setUint16(app1LenPos, 256 - 4, false);
  return buf;
}

test('extractExifGpsFromJpeg returns null for non-JPEG buffers', () => {
  const empty = new ArrayBuffer(16);
  assert.equal(extractExifGpsFromJpeg(empty), null);
});

test('extractExifGpsFromJpeg parses valid EXIF GPS DMS coordinates with hemisphere sign', () => {
  const jpeg = buildMinimalExifJpegWithGps(37, 'N', 122, 'W');
  const coords = extractExifGpsFromJpeg(jpeg);
  assert.deepEqual(coords, { lat: 37.5, lng: -122.25 });
});

test('formatCoordinates formats N/S and E/W hemispheres clearly', () => {
  assert.equal(formatCoordinates(28.6139, 77.209), '28.61390° N, 77.20900° E');
  assert.equal(formatCoordinates(-33.86882, -151.2093), '33.86882° S, 151.20930° W');
});
