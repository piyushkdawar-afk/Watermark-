import {
  DarkroomAdjustments,
  ExportScaleId,
  HistogramData,
  applyAdjustmentsToBuffer,
  computeCropRect,
  computeExportDimensions,
  computeHistogram,
  hasPixelAdjustments,
} from './imageProcessing';

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      reject(new Error(`Unable to load image: ${src}`));
    };
    img.src = src;
  });

  imageCache.set(src, promise);
  return promise;
}

export interface RenderedFrameResult {
  width: number;
  height: number;
  histogram: HistogramData;
}

/**
 * Renders an image into the target canvas with crop and non-destructive adjustments.
 * Caps internal working resolution for smooth interactive preview while preserving sharpness.
 */
export function renderAdjustedCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  adjustments: DarkroomAdjustments,
  maxDimension = 1280
): RenderedFrameResult {
  const crop = computeCropRect(img.naturalWidth, img.naturalHeight, adjustments.cropRatio);
  const longestSide = Math.max(crop.sw, crop.sh);
  const scale = maxDimension > 0 && longestSide > maxDimension ? maxDimension / longestSide : 1;

  const outW = Math.max(1, Math.round(crop.sw * scale));
  const outH = Math.max(1, Math.round(crop.sh * scale));

  if (canvas.width !== outW || canvas.height !== outH) {
    canvas.width = outW;
    canvas.height = outH;
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      width: outW,
      height: outH,
      histogram: { r: [], g: [], b: [], luma: [], maxPeak: 1 },
    };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);

  const imageData = ctx.getImageData(0, 0, outW, outH);
  if (hasPixelAdjustments(adjustments)) {
    applyAdjustmentsToBuffer(imageData.data, outW, outH, adjustments);
    ctx.putImageData(imageData, 0, 0);
  }

  const stride = Math.max(1, Math.floor((outW * outH) / 60000));
  const histogram = computeHistogram(imageData.data, 64, stride);

  return { width: outW, height: outH, histogram };
}

export interface ExportOptions {
  format: 'image/jpeg' | 'image/png';
  quality: number; // 0.8 to 1.0
  filename: string;
  scaleId?: ExportScaleId;
}

/**
 * Exports full-resolution clean pixels directly to a downloadable file with zero watermarks.
 */
export async function exportCleanImage(
  src: string,
  adjustments: DarkroomAdjustments,
  options: ExportOptions
): Promise<{ width: number; height: number; byteSize: number }> {
  const img = await loadImageElement(src);
  const crop = computeCropRect(img.naturalWidth, img.naturalHeight, adjustments.cropRatio);
  const target = computeExportDimensions(crop.sw, crop.sh, options.scaleId ?? 'native');

  const offscreen = document.createElement('canvas');
  offscreen.width = Math.max(1, target.width);
  offscreen.height = Math.max(1, target.height);

  const ctx = offscreen.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas context unavailable for clean export');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, offscreen.width, offscreen.height);

  if (hasPixelAdjustments(adjustments)) {
    const imageData = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
    applyAdjustmentsToBuffer(imageData.data, offscreen.width, offscreen.height, adjustments);
    ctx.putImageData(imageData, 0, 0);
  }

  const width = offscreen.width;
  const height = offscreen.height;

  const blob = await new Promise<Blob>((resolve, reject) => {
    offscreen.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode clean image export'));
      },
      options.format,
      options.format === 'image/jpeg' ? options.quality : undefined
    );
  });

  const ext = options.format === 'image/png' ? 'png' : 'jpg';
  const safeBase = options.filename
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'edited-photo';
  const finalName = safeBase.toLowerCase().endsWith(`.${ext}`) ? safeBase : `${safeBase}.${ext}`;

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = finalName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

  return { width, height, byteSize: blob.size };
}

