import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADJUSTMENTS,
  applyAdjustmentsToBuffer,
  clampByte,
  computeCropRect,
  computeExportDimensions,
  computeHistogram,
  formatAdjustmentValue,
  hasPixelAdjustments,
  isDefaultAdjustments,
} from './imageProcessing';

test('clampByte restricts values cleanly to 0..255', () => {
  assert.equal(clampByte(-25), 0);
  assert.equal(clampByte(0), 0);
  assert.equal(clampByte(127.6), 128);
  assert.equal(clampByte(255), 255);
  assert.equal(clampByte(412), 255);
});

test('default adjustment detection flags any non-zero change or crop', () => {
  assert.equal(isDefaultAdjustments(DEFAULT_ADJUSTMENTS), true);
  assert.equal(hasPixelAdjustments(DEFAULT_ADJUSTMENTS), false);

  const croppedOnly = { ...DEFAULT_ADJUSTMENTS, cropRatio: '4:5' as const };
  assert.equal(isDefaultAdjustments(croppedOnly), false);
  assert.equal(hasPixelAdjustments(croppedOnly), false);

  const exposed = { ...DEFAULT_ADJUSTMENTS, exposure: 0.5 };
  assert.equal(isDefaultAdjustments(exposed), false);
  assert.equal(hasPixelAdjustments(exposed), true);
});

test('computeCropRect preserves source on original and centers vertical/horizontal crops', () => {
  assert.deepEqual(computeCropRect(2268, 4032, 'original'), {
    sx: 0,
    sy: 0,
    sw: 2268,
    sh: 4032,
  });

  // 9:16 source cropped to 1:1 square
  const sq = computeCropRect(900, 1600, '1:1');
  assert.equal(sq.sw, 900);
  assert.equal(sq.sh, 900);
  assert.equal(sq.sx, 0);
  assert.ok(sq.sy >= 0 && sq.sy + sq.sh <= 1600);

  // Landscape 1600x900 cropped to 4:5 portrait
  const portrait = computeCropRect(1600, 900, '4:5');
  assert.equal(portrait.sw, 720);
  assert.equal(portrait.sh, 900);
  assert.equal(portrait.sx, 440);
  assert.equal(portrait.sy, 0);
});

test('applyAdjustmentsToBuffer applies positive exposure and warmth predictably', () => {
  const buf = new Uint8ClampedArray([100, 100, 100, 255]);
  applyAdjustmentsToBuffer(buf, 1, 1, {
    ...DEFAULT_ADJUSTMENTS,
    exposure: 1.0,
  });
  assert.equal(buf[0], 200);
  assert.equal(buf[1], 200);
  assert.equal(buf[2], 200);
  assert.equal(buf[3], 255);

  const warmBuf = new Uint8ClampedArray([120, 120, 120, 255]);
  applyAdjustmentsToBuffer(warmBuf, 1, 1, {
    ...DEFAULT_ADJUSTMENTS,
    temperature: 20,
  });
  assert.ok(warmBuf[0] > 120, 'red channel increases with positive warmth');
  assert.ok(warmBuf[2] < 120, 'blue channel decreases with positive warmth');
});

test('computeHistogram populates bins and finds non-zero maxPeak', () => {
  const buf = new Uint8ClampedArray([
    10, 20, 30, 255,
    120, 140, 160, 255,
    120, 140, 160, 255,
    240, 230, 220, 255,
  ]);
  const hist = computeHistogram(buf, 16, 1);
  assert.equal(hist.r.length, 16);
  assert.equal(hist.luma.reduce((a, b) => a + b, 0), 4);
  assert.ok(hist.maxPeak >= 2);
});

test('formatAdjustmentValue formats EV with two decimals and signed integers', () => {
  assert.equal(formatAdjustmentValue('exposure', 0.35), '+0.35');
  assert.equal(formatAdjustmentValue('exposure', -0.5), '-0.50');
  assert.equal(formatAdjustmentValue('exposure', 0), '0.00');
  assert.equal(formatAdjustmentValue('contrast', 14), '+14');
  assert.equal(formatAdjustmentValue('contrast', -8), '-8');
  assert.equal(formatAdjustmentValue('vignette', 0), '0');
});

test('computeExportDimensions scales native, 2x, and print resolutions accurately', () => {
  assert.deepEqual(computeExportDimensions(768, 1376, 'native'), { width: 768, height: 1376 });
  assert.deepEqual(computeExportDimensions(768, 1376, '2x'), { width: 1536, height: 2752 });
  const printDims = computeExportDimensions(768, 1376, 'print');
  assert.equal(printDims.height, 4032);
  assert.ok(printDims.width >= 2248 && printDims.width <= 2254);
});

