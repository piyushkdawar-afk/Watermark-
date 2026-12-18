import { useState } from 'react';
import { Download, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  CropRatioId,
  DarkroomAdjustments,
  HistogramData,
  formatAdjustmentValue,
  isDefaultAdjustments,
} from '../utils/imageProcessing';
import { HistogramView } from './HistogramView';

type RailTab = 'light' | 'color' | 'detail';

interface SliderConfig {
  key: keyof Omit<DarkroomAdjustments, 'cropRatio'>;
  label: string;
  min: number;
  max: number;
  step: number;
}

const LIGHT_SLIDERS: SliderConfig[] = [
  { key: 'exposure', label: 'Exposure', min: -2, max: 2, step: 0.05 },
  { key: 'contrast', label: 'Contrast', min: -50, max: 50, step: 1 },
  { key: 'highlights', label: 'Highlights', min: -100, max: 100, step: 1 },
  { key: 'shadows', label: 'Shadows', min: -100, max: 100, step: 1 },
  { key: 'blacks', label: 'Blacks', min: -50, max: 50, step: 1 },
];

const COLOR_SLIDERS: SliderConfig[] = [
  { key: 'temperature', label: 'Warmth', min: -50, max: 50, step: 1 },
  { key: 'tint', label: 'Tint', min: -50, max: 50, step: 1 },
  { key: 'vibrance', label: 'Vibrance', min: -50, max: 50, step: 1 },
  { key: 'saturation', label: 'Saturation', min: -50, max: 50, step: 1 },
];

const DETAIL_SLIDERS: SliderConfig[] = [
  { key: 'clarity', label: 'Clarity', min: 0, max: 60, step: 1 },
  { key: 'vignette', label: 'Vignette', min: 0, max: 80, step: 1 },
  { key: 'grain', label: 'Fine Grain', min: 0, max: 40, step: 1 },
];

const CROP_OPTIONS: { id: CropRatioId; label: string }[] = [
  { id: 'original', label: 'Original' },
  { id: '9:16', label: '9:16' },
  { id: '4:5', label: '4:5' },
  { id: '3:4', label: '3:4' },
  { id: '1:1', label: '1:1' },
];

interface AdjustmentRailProps {
  adjustments: DarkroomAdjustments;
  onChangeAdjustment: <K extends keyof DarkroomAdjustments>(
    key: K,
    value: DarkroomAdjustments[K]
  ) => void;
  onResetAll: () => void;
  onQuickDownload: () => void;
  onOpenExportModal: () => void;
  histogram: HistogramData | null;
  resolutionText: string;
  activeMasterName: string;
  isExporting: boolean;
}

export function AdjustmentRail({
  adjustments,
  onChangeAdjustment,
  onResetAll,
  onQuickDownload,
  onOpenExportModal,
  histogram,
  resolutionText,
  activeMasterName,
  isExporting,
}: AdjustmentRailProps) {
  const [activeTab, setActiveTab] = useState<RailTab>('light');
  const isClean = isDefaultAdjustments(adjustments);

  const sliders =
    activeTab === 'light'
      ? LIGHT_SLIDERS
      : activeTab === 'color'
      ? COLOR_SLIDERS
      : DETAIL_SLIDERS;

  const aspectLabel =
    adjustments.cropRatio === 'original' ? 'Original aspect' : `${adjustments.cropRatio} Crop`;

  return (
    <aside
      id="adjustments"
      aria-label="Darkroom adjustment controls"
      className="flex min-w-0 scroll-mt-20 flex-col justify-between border-t border-white/10 bg-[#151313] lg:border-l lg:border-t-0"
    >
      <div>
        <HistogramView
          histogram={histogram}
          resolutionText={resolutionText}
          aspectLabel={aspectLabel}
        />

        {/* Active Grade Summary */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-[#8E8C87]">Active Grade</p>
            <p className="text-sm font-medium text-[#F2F1EE] truncate">{activeMasterName}</p>
          </div>
          <button
            type="button"
            onClick={onResetAll}
            disabled={isClean}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-white/[0.1] text-[#D8D6D0] hover:bg-white/[0.05] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        {/* Control Category Tabs */}
        <div
          role="tablist"
          aria-label="Adjustment categories"
          className="mx-4 mt-4 grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-black/25 p-1"
        >
          {(
            [
              { id: 'light', label: 'Light' },
              { id: 'color', label: 'Color' },
              { id: 'detail', label: 'Detail & Crop' },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-11 rounded-lg px-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#E5A93C]/15 text-[#FFD58A]'
                    : 'text-[#ACA29B] hover:bg-white/5 hover:text-[#F2F1EE]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Sliders Panel */}
        <div className="px-5 py-5 space-y-5" role="tabpanel">
          {sliders.map((slider) => {
            const value = adjustments[slider.key];
            const isModified = value !== 0;
            const inputId = `slider-${slider.key}`;

            return (
              <div key={slider.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={inputId}
                    className="text-xs font-medium text-[#D8D6D0] select-none"
                  >
                    {slider.label}
                  </label>
                  <button
                    type="button"
                    onClick={() => onChangeAdjustment(slider.key, 0)}
                    title={`Reset ${slider.label} to 0`}
                    aria-label={`Reset ${slider.label} (current value ${formatAdjustmentValue(
                      slider.key,
                      value
                    )})`}
                    className={`font-mono text-xs tabular-nums transition-colors ${
                      isModified
                        ? 'text-[#E5A93C] hover:text-[#F2C36B]'
                        : 'text-[#7A7873] hover:text-[#A3A19C]'
                    }`}
                  >
                    {formatAdjustmentValue(slider.key, value)}
                  </button>
                </div>
                <input
                  id={inputId}
                  type="range"
                  min={slider.min}
                  max={slider.max}
                  step={slider.step}
                  value={value}
                  onChange={(e) => onChangeAdjustment(slider.key, parseFloat(e.target.value))}
                  onDoubleClick={() => onChangeAdjustment(slider.key, 0)}
                  className="darkroom-slider"
                />
              </div>
            );
          })}

          {/* Crop Ratio Selector inside Detail & Crop tab */}
          {activeTab === 'detail' && (
            <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#D8D6D0]">Crop Aspect Ratio</span>
                <span className="font-mono text-[11px] text-[#8E8C87] tabular-nums">
                  {adjustments.cropRatio === 'original' ? 'Full frame' : adjustments.cropRatio}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {CROP_OPTIONS.map((opt) => {
                  const active = adjustments.cropRatio === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeAdjustment('cropRatio', opt.id)}
                      aria-pressed={active}
                      className={`py-2 px-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#E5A93C] text-[#0B0B0C]'
                          : 'bg-white/[0.04] text-[#B8B5AE] hover:bg-white/[0.08] hover:text-[#F2F1EE]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className="pt-1 text-[11px] leading-relaxed text-[#7A7873]">
            Double-click any slider or click its value to reset. Hold <kbd className="font-mono text-[#A3A19C]">\</kbd> to compare with the original.
          </p>
        </div>
      </div>

      {/* Export Footer */}
      <div className="p-5 border-t border-white/[0.08] space-y-2.5 bg-[#0F0F11]">
        <button
          type="button"
          onClick={onQuickDownload}
          disabled={isExporting}
          className="w-full py-2.5 px-4 rounded-lg bg-[#E5A93C] hover:bg-[#EEB955] text-[#0B0B0C] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>{isExporting ? 'Rendering Clean File…' : 'Download Clean JPEG'}</span>
        </button>
        <button
          type="button"
          onClick={onOpenExportModal}
          className="w-full py-2 px-4 rounded-lg border border-white/[0.1] hover:bg-white/[0.05] text-[#D8D6D0] text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Format & Resolution Options</span>
        </button>
      </div>
    </aside>
  );
}
