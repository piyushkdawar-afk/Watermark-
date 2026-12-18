import { useEffect, useRef } from 'react';
import { HistogramData } from '../utils/imageProcessing';

interface HistogramViewProps {
  histogram: HistogramData | null;
  resolutionText: string;
  aspectLabel: string;
}

export function HistogramView({ histogram, resolutionText, aspectLabel }: HistogramViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !histogram || histogram.luma.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    // Subtle tonal vertical grid lines (shadows / midtones / highlights)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const x = Math.round((width / 4) * i) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    const drawChannel = (bins: number[], fill: string, stroke: string) => {
      const count = bins.length;
      if (count < 2) return;
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let i = 0; i < count; i++) {
        const x = (i / (count - 1)) * width;
        const normalized = Math.min(1, bins[i] / histogram.maxPeak);
        const y = height - normalized * (height - 6);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    ctx.globalCompositeOperation = 'screen';
    drawChannel(histogram.r, 'rgba(224, 92, 92, 0.24)', 'rgba(224, 92, 92, 0.55)');
    drawChannel(histogram.g, 'rgba(82, 186, 128, 0.24)', 'rgba(82, 186, 128, 0.55)');
    drawChannel(histogram.b, 'rgba(92, 152, 232, 0.24)', 'rgba(92, 152, 232, 0.55)');
    ctx.globalCompositeOperation = 'source-over';
    drawChannel(histogram.luma, 'rgba(242, 241, 238, 0.14)', 'rgba(242, 241, 238, 0.45)');
  }, [histogram]);

  return (
    <div className="px-5 pt-5 pb-4 border-b border-white/[0.08]">
      <div className="flex items-baseline justify-between mb-2.5">
        <span className="text-xs font-medium text-[#A3A19C]">RGB Histogram</span>
        <span className="font-mono text-[11px] text-[#7A7873] tabular-nums">
          {resolutionText}
        </span>
      </div>
      <div className="relative h-20 w-full rounded bg-[#0B0B0C] border border-white/[0.06] overflow-hidden">
        <canvas
          ref={canvasRef}
          width={320}
          height={80}
          className="w-full h-full block"
          aria-label="Live RGB tonal histogram"
        />
      </div>
      <div className="mt-2.5 flex items-center gap-2 text-xs text-[#8E8C87]">
        <span>{aspectLabel}</span>
        <span aria-hidden="true">·</span>
        <span>sRGB</span>
        <span aria-hidden="true">·</span>
        <span>No watermark</span>
      </div>
    </div>
  );
}
