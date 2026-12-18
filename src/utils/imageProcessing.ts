export type CropRatioId = 'original' | '9:16' | '4:5' | '3:4' | '1:1';

export interface DarkroomAdjustments {
  exposure: number; // -2.0 to +2.0 EV
  contrast: number; // -50 to +50
  highlights: number; // -100 to +100
  shadows: number; // -100 to +100
  blacks: number; // -50 to +50
  temperature: number; // -50 to +50
  tint: number; // -50 to +50
  vibrance: number; // -50 to +50
  saturation: number; // -50 to +50
  clarity: number; // 0 to +60
  vignette: number; // 0 to +80
  grain: number; // 0 to +40
  cropRatio: CropRatioId;
}

export const DEFAULT_ADJUSTMENTS: DarkroomAdjustments = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  blacks: 0,
  temperature: 0,
  tint: 0,
  vibrance: 0,
  saturation: 0,
  clarity: 0,
  vignette: 0,
  grain: 0,
  cropRatio: 'original',
};

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface HistogramData {
  r: number[];
  g: number[];
  b: number[];
  luma: number[];
  maxPeak: number;
}

export function clampByte(value: number): number {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

export function isDefaultAdjustments(adj: DarkroomAdjustments): boolean {
  return (
    adj.exposure === 0 &&
    adj.contrast === 0 &&
    adj.highlights === 0 &&
    adj.shadows === 0 &&
    adj.blacks === 0 &&
    adj.temperature === 0 &&
    adj.tint === 0 &&
    adj.vibrance === 0 &&
    adj.saturation === 0 &&
    adj.clarity === 0 &&
    adj.vignette === 0 &&
    adj.grain === 0 &&
    adj.cropRatio === 'original'
  );
}

export function hasPixelAdjustments(adj: DarkroomAdjustments): boolean {
  return (
    adj.exposure !== 0 ||
    adj.contrast !== 0 ||
    adj.highlights !== 0 ||
    adj.shadows !== 0 ||
    adj.blacks !== 0 ||
    adj.temperature !== 0 ||
    adj.tint !== 0 ||
    adj.vibrance !== 0 ||
    adj.saturation !== 0 ||
    adj.clarity !== 0 ||
    adj.vignette !== 0 ||
    adj.grain !== 0
  );
}

export function getTargetAspectRatio(ratio: CropRatioId): number | null {
  switch (ratio) {
    case '9:16':
      return 9 / 16;
    case '4:5':
      return 4 / 5;
    case '3:4':
      return 3 / 4;
    case '1:1':
      return 1;
    case 'original':
    default:
      return null;
  }
}

export function computeCropRect(
  sourceWidth: number,
  sourceHeight: number,
  cropRatio: CropRatioId
): CropRect {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return { sx: 0, sy: 0, sw: 0, sh: 0 };
  }
  const targetRatio = getTargetAspectRatio(cropRatio);
  if (targetRatio === null) {
    return { sx: 0, sy: 0, sw: sourceWidth, sh: sourceHeight };
  }

  const currentRatio = sourceWidth / sourceHeight;
  if (Math.abs(currentRatio - targetRatio) < 0.001) {
    return { sx: 0, sy: 0, sw: sourceWidth, sh: sourceHeight };
  }

  if (currentRatio > targetRatio) {
    // Source is wider than target -> crop horizontally, centered
    const sw = Math.round(sourceHeight * targetRatio);
    const sx = Math.round((sourceWidth - sw) / 2);
    return { sx, sy: 0, sw, sh: sourceHeight };
  } else {
    // Source is taller than target -> crop vertically, slightly favoring the waterfall upper-center
    const sh = Math.round(sourceWidth / targetRatio);
    const sy = Math.round((sourceHeight - sh) * 0.42);
    return { sx: 0, sy, sw: sourceWidth, sh };
  }
}

/**
 * Deterministic lightweight hash for subtle organic film grain without Math.random jitter.
 */
function deterministicGrain(index: number): number {
  let x = (index + 1) * 374761393;
  x = (x ^ (x >> 13)) * 1274126177;
  x = x ^ (x >> 16);
  return ((x & 0xffff) / 0xffff) * 2 - 1;
}

/**
 * Applies non-destructive Lightroom-style tonal, color, clarity, vignette, and grain grading
 * to a flat RGBA Uint8ClampedArray in-place.
 */
export function applyAdjustmentsToBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  adj: DarkroomAdjustments
): void {
  if (!hasPixelAdjustments(adj) || width <= 0 || height <= 0) {
    return;
  }

  const exposureMult = Math.pow(2, adj.exposure);
  const contrastFactor = (100 + adj.contrast * 1.15) / 100;
  const highlightsAmt = adj.highlights / 100;
  const shadowsAmt = adj.shadows / 100;
  const blacksOffset = adj.blacks * 0.45;
  const tempShift = adj.temperature * 0.65;
  const tintShift = adj.tint * 0.45;
  const satFactor = 1 + adj.saturation / 100;
  const vibAmt = adj.vibrance / 100;
  const clarityAmt = adj.clarity / 100;
  const vignetteStrength = adj.vignette / 100;
  const grainStrength = adj.grain * 0.45;

  const invHalfW = 2 / width;
  const invHalfH = 2 / height;

  for (let y = 0; y < height; y++) {
    const ny = y * invHalfH - 1;
    const ny2 = ny * ny;

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      let r = data[idx];
      let g = data[idx + 1];
      let b = data[idx + 2];

      // 1. Exposure (linear gain)
      if (adj.exposure !== 0) {
        r *= exposureMult;
        g *= exposureMult;
        b *= exposureMult;
      }

      // 2. Temperature & Tint
      if (adj.temperature !== 0 || adj.tint !== 0) {
        r += tempShift + tintShift * 0.5;
        g -= tintShift;
        b -= tempShift - tintShift * 0.5;
      }

      // 3. Highlights, Shadows & Blacks tonal recovery
      if (adj.highlights !== 0 || adj.shadows !== 0 || adj.blacks !== 0) {
        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const clampedLuma = Math.max(0, Math.min(1, luma));

        if (adj.highlights !== 0 && clampedLuma > 0.45) {
          const highlightWeight = Math.pow((clampedLuma - 0.45) / 0.55, 1.5);
          const delta = highlightsAmt * 62 * highlightWeight;
          r += delta;
          g += delta;
          b += delta;
        }

        if (adj.shadows !== 0 && clampedLuma < 0.55) {
          const shadowWeight = Math.pow((0.55 - clampedLuma) / 0.55, 1.5);
          const delta = shadowsAmt * 68 * shadowWeight;
          r += delta;
          g += delta;
          b += delta;
        }

        if (adj.blacks !== 0 && clampedLuma < 0.35) {
          const blackWeight = 1 - clampedLuma / 0.35;
          const delta = blacksOffset * blackWeight;
          r += delta;
          g += delta;
          b += delta;
        }
      }

      // 4. Midtone Contrast + Clarity micro-contrast curve
      if (adj.contrast !== 0 || adj.clarity !== 0) {
        const combinedContrast = contrastFactor + clarityAmt * 0.32;
        r = (r - 128) * combinedContrast + 128;
        g = (g - 128) * combinedContrast + 128;
        b = (b - 128) * combinedContrast + 128;

        // Subtle S-curve punch for clarity
        if (adj.clarity !== 0) {
          const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const midWeight = 4 * l * (1 - l); // peaks at 0.5 midtones
          const sCurve = Math.sin((l - 0.5) * Math.PI) * clarityAmt * 18 * midWeight;
          r += sCurve;
          g += sCurve;
          b += sCurve;
        }
      }

      // 5. Saturation & Vibrance (protects already saturated tones)
      if (adj.saturation !== 0 || adj.vibrance !== 0) {
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        let effectiveSat = satFactor;

        if (adj.vibrance !== 0) {
          const maxCh = Math.max(r, g, b);
          const minCh = Math.min(r, g, b);
          const satEstimate = maxCh > 0 ? (maxCh - minCh) / maxCh : 0;
          effectiveSat += vibAmt * (1 - satEstimate);
        }

        r = gray + (r - gray) * effectiveSat;
        g = gray + (g - gray) * effectiveSat;
        b = gray + (b - gray) * effectiveSat;
      }

      // 6. Optical Vignette
      if (adj.vignette > 0) {
        const nx = x * invHalfW - 1;
        const distSq = nx * nx + ny2;
        if (distSq > 0.35) {
          const falloff = Math.min(1, (distSq - 0.35) / 1.45);
          const vigFactor = 1 - vignetteStrength * 0.72 * falloff * falloff;
          r *= vigFactor;
          g *= vigFactor;
          b *= vigFactor;
        }
      }

      // 7. Subtle Fine Film Grain
      if (adj.grain > 0) {
        const noise = deterministicGrain(idx >> 2) * grainStrength;
        r += noise;
        g += noise;
        b += noise;
      }

      data[idx] = clampByte(r);
      data[idx + 1] = clampByte(g);
      data[idx + 2] = clampByte(b);
    }
  }
}

/**
 * Computes a 64-bin RGB and luminance histogram from RGBA image data.
 */
export function computeHistogram(
  data: Uint8ClampedArray,
  bins = 64,
  stride = 4
): HistogramData {
  const r = new Array<number>(bins).fill(0);
  const g = new Array<number>(bins).fill(0);
  const b = new Array<number>(bins).fill(0);
  const luma = new Array<number>(bins).fill(0);

  const scale = (bins - 1) / 255;
  const step = Math.max(1, stride) * 4;

  for (let i = 0; i < data.length; i += step) {
    const rv = data[i];
    const gv = data[i + 1];
    const bv = data[i + 2];
    const lv = Math.round(0.299 * rv + 0.587 * gv + 0.114 * bv);

    r[Math.round(rv * scale)]++;
    g[Math.round(gv * scale)]++;
    b[Math.round(bv * scale)]++;
    luma[Math.round(lv * scale)]++;
  }

  let maxPeak = 1;
  // Ignore extreme clipping bins 0 and bins-1 when scaling peaks so midtones remain legible
  const startBin = bins > 4 ? 1 : 0;
  const endBin = bins > 4 ? bins - 1 : bins;
  for (let i = startBin; i < endBin; i++) {
    if (r[i] > maxPeak) maxPeak = r[i];
    if (g[i] > maxPeak) maxPeak = g[i];
    if (b[i] > maxPeak) maxPeak = b[i];
    if (luma[i] > maxPeak) maxPeak = luma[i];
  }

  return { r, g, b, luma, maxPeak };
}

export function formatAdjustmentValue(
  key: keyof Omit<DarkroomAdjustments, 'cropRatio'>,
  value: number
): string {
  if (key === 'exposure') {
    const formatted = value.toFixed(2);
    return value > 0 ? `+${formatted}` : formatted;
  }
  return value > 0 ? `+${Math.round(value)}` : `${Math.round(value)}`;
}

export type ExportScaleId = 'native' | '2x' | 'print';

export function computeExportDimensions(
  croppedWidth: number,
  croppedHeight: number,
  scaleId: ExportScaleId
): { width: number; height: number } {
  if (croppedWidth <= 0 || croppedHeight <= 0) {
    return { width: 0, height: 0 };
  }
  if (scaleId === 'native') {
    return { width: croppedWidth, height: croppedHeight };
  }
  if (scaleId === '2x') {
    return { width: Math.round(croppedWidth * 2), height: Math.round(croppedHeight * 2) };
  }
  // 'print': match original 4032px long edge (or keep native if already larger)
  const longest = Math.max(croppedWidth, croppedHeight);
  const targetLongest = Math.max(longest, 4032);
  const ratio = targetLongest / longest;
  return {
    width: Math.round(croppedWidth * ratio),
    height: Math.round(croppedHeight * ratio),
  };
}

