import { useEffect, useState } from 'react';
import { Check, Download, X } from 'lucide-react';
import { ExportOptions } from '../utils/canvasRender';
import { ExportScaleId, computeExportDimensions } from '../utils/imageProcessing';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultFilename: string;
  croppedWidth: number;
  croppedHeight: number;
  onConfirmExport: (options: ExportOptions) => Promise<boolean>;
  isExporting: boolean;
}

export function ExportModal({
  isOpen,
  onClose,
  defaultFilename,
  croppedWidth,
  croppedHeight,
  onConfirmExport,
  isExporting,
}: ExportModalProps) {
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [quality, setQuality] = useState(95);
  const [scaleId, setScaleId] = useState<ExportScaleId>('native');
  const [filename, setFilename] = useState(defaultFilename);
  const [exportResult, setExportResult] = useState<'idle' | 'success' | 'error'>('idle');

  useEffect(() => {
    if (!isOpen) return;
    setFilename(defaultFilename);
    setScaleId('native');
    setExportResult('idle');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, defaultFilename, onClose]);

  if (!isOpen) return null;

  const targetDims = computeExportDimensions(croppedWidth, croppedHeight, scaleId);
  const resolutionText = `${targetDims.width} × ${targetDims.height} px`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExportResult('idle');
    const success = await onConfirmExport({
      format,
      quality: quality / 100,
      filename,
      scaleId,
    });
    setExportResult(success ? 'success' : 'error');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-xl bg-[#141416] border border-white/[0.1] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 id="export-modal-title" className="font-display text-2xl font-medium text-[#F2F1EE]">
            Export Clean Photo
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="p-1.5 rounded-md text-[#9B9892] hover:text-[#F2F1EE] hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* File Name */}
          <div className="space-y-1.5">
            <label htmlFor="export-filename" className="block text-xs font-medium text-[#D8D6D0]">
              File Name
            </label>
            <input
              id="export-filename"
              type="text"
              value={filename}
              onChange={(e) => {
                setFilename(e.target.value);
                setExportResult('idle');
              }}
              required
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0B0C] border border-white/[0.12] text-sm text-[#F2F1EE] font-mono focus:outline-none focus:border-[#E5A93C]"
            />
          </div>

          {/* Format Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#D8D6D0]">File Format</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={format === 'image/jpeg'}
                onClick={() => {
                  setFormat('image/jpeg');
                  setExportResult('idle');
                }}
                className={`py-2.5 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  format === 'image/jpeg'
                    ? 'border-[#E5A93C] bg-[#E5A93C]/12 text-[#F2F1EE]'
                    : 'border-white/[0.1] bg-[#0B0B0C] text-[#9B9892] hover:text-[#F2F1EE]'
                }`}
              >
                High-Quality JPEG
              </button>
              <button
                type="button"
                aria-pressed={format === 'image/png'}
                onClick={() => {
                  setFormat('image/png');
                  setExportResult('idle');
                }}
                className={`py-2.5 px-3 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  format === 'image/png'
                    ? 'border-[#E5A93C] bg-[#E5A93C]/12 text-[#F2F1EE]'
                    : 'border-white/[0.1] bg-[#0B0B0C] text-[#9B9892] hover:text-[#F2F1EE]'
                }`}
              >
                Lossless PNG
              </button>
            </div>
          </div>

          {/* Output Size Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#D8D6D0]">Output Size</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'native', label: 'Native' },
                  { id: '2x', label: '2× High-Res' },
                  { id: 'print', label: 'Print 4K' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={scaleId === opt.id}
                  onClick={() => {
                    setScaleId(opt.id);
                    setExportResult('idle');
                  }}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                    scaleId === opt.id
                      ? 'border-[#E5A93C] bg-[#E5A93C]/12 text-[#F2F1EE]'
                      : 'border-white/[0.1] bg-[#0B0B0C] text-[#9B9892] hover:text-[#F2F1EE]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* JPEG Quality */}
          {format === 'image/jpeg' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="export-quality" className="text-xs font-medium text-[#D8D6D0]">
                  JPEG Quality
                </label>
                <span className="font-mono text-xs text-[#E5A93C] tabular-nums">{quality}%</span>
              </div>
              <input
                id="export-quality"
                type="range"
                min={80}
                max={100}
                step={1}
                value={quality}
                onChange={(e) => {
                  setQuality(Number(e.target.value));
                  setExportResult('idle');
                }}
                className="darkroom-slider"
              />
            </div>
          )}

          {/* Clean Output Summary */}
          <dl className="divide-y divide-white/[0.08] border-y border-white/[0.08] text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <dt className="text-[#8E8C87]">Output Resolution</dt>
              <dd className="font-mono text-[#E5E3DD] tabular-nums">{resolutionText}</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <dt className="text-[#8E8C87]">Watermark</dt>
              <dd className="text-[#E5E3DD]">None — pure clean image</dd>
            </div>
          </dl>

          {exportResult === 'success' && (
            <p
              role="status"
              className="text-xs text-[#7DD3A0] flex items-center gap-1.5 font-medium"
            >
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Image download started.</span>
            </p>
          )}

          {exportResult === 'error' && (
            <p role="alert" className="text-xs text-red-300">
              Could not export this photo. Try a smaller resolution or another format.
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-white/[0.12] text-xs font-medium text-[#C8C5BE] hover:bg-white/[0.05] transition-colors"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isExporting}
              className="px-5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB955] text-[#0B0B0C] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExporting ? 'Exporting…' : 'Download File'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

