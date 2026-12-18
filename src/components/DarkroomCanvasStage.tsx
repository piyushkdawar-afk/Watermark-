import React, { useEffect, useRef, useState } from 'react';
import { Columns2, Eye, ImagePlus, Maximize2, MoveHorizontal, SplitSquareHorizontal } from 'lucide-react';
import { PhotoMaster } from '../data/photoMasters';
import {
  DEFAULT_ADJUSTMENTS,
  DarkroomAdjustments,
  HistogramData,
} from '../utils/imageProcessing';
import { loadImageElement, renderAdjustedCanvas } from '../utils/canvasRender';

export type StageViewMode = 'split' | 'edited' | 'original' | 'side-by-side';

interface DarkroomCanvasStageProps {
  editedSrc: string;
  originalSrc: string;
  activeMaster: PhotoMaster;
  masters: PhotoMaster[];
  onSelectMaster: (masterId: string) => void;
  adjustments: DarkroomAdjustments;
  viewMode: StageViewMode;
  onChangeViewMode: (mode: StageViewMode) => void;
  splitPercent: number;
  onChangeSplitPercent: (value: number) => void;
  isHoldingOriginal: boolean;
  onHoldOriginalChange: (holding: boolean) => void;
  onOpenLightbox: () => void;
  onFrameRendered: (info: { width: number; height: number; histogram: HistogramData }) => void;
  isCustomPhoto: boolean;
  customPhotoName: string | null;
  onRestoreWaterfall: () => void;
  onOpenPhotoClick: () => void;
}

export function DarkroomCanvasStage({
  editedSrc,
  originalSrc,
  activeMaster,
  masters,
  onSelectMaster,
  adjustments,
  viewMode,
  onChangeViewMode,
  splitPercent,
  onChangeSplitPercent,
  isHoldingOriginal,
  onHoldOriginalChange,
  onOpenLightbox,
  onFrameRendered,
  isCustomPhoto,
  customPhotoName,
  onRestoreWaterfall,
  onOpenPhotoClick,
}: DarkroomCanvasStageProps) {
  const editedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sideEditedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sideOriginalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [hasRenderedOnce, setHasRenderedOnce] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  const onFrameRenderedRef = useRef(onFrameRendered);
  onFrameRenderedRef.current = onFrameRendered;

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);

    Promise.all([loadImageElement(editedSrc), loadImageElement(originalSrc)])
      .then(([editedImg, originalImg]) => {
        if (cancelled) return;

        const originalCropOnly: DarkroomAdjustments = {
          ...DEFAULT_ADJUSTMENTS,
          cropRatio: adjustments.cropRatio,
        };

        if (viewMode === 'side-by-side') {
          if (sideOriginalCanvasRef.current) {
            renderAdjustedCanvas(sideOriginalCanvasRef.current, originalImg, originalCropOnly, 1100);
          }
          if (sideEditedCanvasRef.current) {
            const res = renderAdjustedCanvas(
              sideEditedCanvasRef.current,
              editedImg,
              adjustments,
              1100
            );
            onFrameRenderedRef.current({
              width: editedImg.naturalWidth,
              height: editedImg.naturalHeight,
              histogram: res.histogram,
            });
          }
        } else {
          if (originalCanvasRef.current) {
            renderAdjustedCanvas(originalCanvasRef.current, originalImg, originalCropOnly, 1280);
          }
          if (editedCanvasRef.current) {
            const res = renderAdjustedCanvas(
              editedCanvasRef.current,
              editedImg,
              adjustments,
              1280
            );
            onFrameRenderedRef.current({
              width: editedImg.naturalWidth,
              height: editedImg.naturalHeight,
              histogram: res.histogram,
            });
          }
        }

        setIsLoading(false);
        setHasRenderedOnce(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to render image');
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editedSrc, originalSrc, adjustments, viewMode]);

  const updateSplitFromClientX = (clientX: number) => {
    const el = splitContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(0, Math.min(100, Math.round(raw)));
    onChangeSplitPercent(clamped);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'split') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSplit(true);
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplit) return;
    updateSplitFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplit) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDraggingSplit(false);
  };

  const effectiveEditedLabel = isCustomPhoto
    ? customPhotoName || 'Custom Edit'
    : activeMaster.name;

  const showOriginalOnly = viewMode === 'original' || isHoldingOriginal;

  return (
    <section
      aria-label="Darkroom photo viewport"
      className="flex flex-col min-w-0 bg-[#0B0B0C]"
    >
      {/* Workspace Mode Toolbar */}
      <div className="px-4 sm:px-6 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#0E0E10]">
        <div
          role="group"
          aria-label="Comparison view mode"
          className="flex max-w-full items-center overflow-x-auto rounded-xl border border-white/10 bg-[#181617] p-0.5"
        >
          {(
            [
              { id: 'split', label: 'Split', icon: SplitSquareHorizontal },
              { id: 'edited', label: 'Edited', icon: null },
              { id: 'original', label: 'Original', icon: null },
              { id: 'side-by-side', label: 'Side by Side', icon: Columns2 },
            ] as const
          ).map((item) => {
            const active = viewMode === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeViewMode(item.id)}
                className={`min-h-10 px-2.5 sm:px-3 text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#E5A93C]/15 text-[#FFD58A]'
                    : 'text-[#9B9892] hover:text-[#F2F1EE]'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => onHoldOriginalChange(true)}
            onPointerUp={() => onHoldOriginalChange(false)}
            onPointerLeave={() => onHoldOriginalChange(false)}
            onPointerCancel={() => onHoldOriginalChange(false)}
            onBlur={() => onHoldOriginalChange(false)}
            aria-pressed={isHoldingOriginal}
            className={`min-h-10 px-2.5 sm:px-3 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              isHoldingOriginal
                ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#E5A93C]'
                : 'border-white/[0.1] text-[#C8C5BE] hover:bg-white/[0.05]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hold Original</span>
          </button>

          <button
            type="button"
            onClick={onOpenPhotoClick}
            className="min-h-10 px-2.5 sm:px-3 text-xs font-medium rounded-lg border border-white/[0.1] text-[#C8C5BE] hover:bg-white/[0.05] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Photo</span>
          </button>

          <button
            type="button"
            onClick={onOpenLightbox}
            aria-label="Inspect photo in fullscreen lightbox"
            className="min-h-10 px-2.5 sm:px-3 text-xs font-medium rounded-lg border border-white/[0.1] text-[#C8C5BE] hover:bg-white/[0.05] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lightbox</span>
          </button>
        </div>
      </div>

      {/* Main Canvas Stage */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 min-h-[340px] sm:min-h-[420px] lg:min-h-[560px] relative select-none overflow-hidden bg-[radial-gradient(ellipse_at_center,#27201a_0%,#0b0b0c_68%)]">
        {loadError ? (
          <div className="max-w-sm text-center space-y-2 p-6 rounded-xl bg-[#141416] border border-white/[0.08]">
            <p className="text-sm font-medium text-[#F2F1EE]">Could not render image frame</p>
            <p className="text-xs text-[#9B9892]">{loadError}</p>
          </div>
        ) : viewMode === 'side-by-side' ? (
          <div
            data-testid="side-by-side-stage"
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 items-center justify-items-center w-full max-w-4xl"
          >
            <figure className="flex flex-col items-center gap-2.5 w-full">
              <div className="relative rounded-lg overflow-hidden bg-[#141416] border border-white/[0.08] max-h-[60vh] flex items-center justify-center">
                <canvas
                  ref={sideOriginalCanvasRef}
                  data-testid="original-canvas-side"
                  className="max-h-[60vh] w-auto max-w-full object-contain block"
                  aria-label="Original unedited photograph"
                />
              </div>
              <figcaption className="text-xs text-[#8E8C87]">Original Capture</figcaption>
            </figure>

            <figure className="flex flex-col items-center gap-2.5 w-full">
              <div className="relative rounded-lg overflow-hidden bg-[#141416] border border-white/[0.08] max-h-[60vh] flex items-center justify-center">
                <canvas
                  ref={sideEditedCanvasRef}
                  data-testid="edited-canvas-side"
                  className="max-h-[60vh] w-auto max-w-full object-contain block"
                  aria-label={`Professionally edited photograph: ${effectiveEditedLabel}`}
                />
              </div>
              <figcaption className="text-xs text-[#F2F1EE] font-medium">
                {effectiveEditedLabel}
              </figcaption>
            </figure>
          </div>
        ) : (
          <div className="relative flex flex-col items-center justify-center w-full">
            <div
              ref={splitContainerRef}
              data-testid="darkroom-stage-frame"
              data-view-mode={showOriginalOnly ? 'original' : viewMode}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className={`relative rounded-lg overflow-hidden bg-[#141416] border border-white/[0.08] shadow-2xl ${
                viewMode === 'split' && !isHoldingOriginal ? 'cursor-ew-resize' : 'cursor-default'
              }`}
            >
              {/* Edited Canvas (Base Layer) */}
              <canvas
                ref={editedCanvasRef}
                data-testid="edited-canvas"
                className="max-h-[62vh] lg:max-h-[66vh] w-auto max-w-full block object-contain"
                aria-label={`Edited photograph using ${effectiveEditedLabel}`}
              />

              {/* Original Canvas (Overlay Layer, clipped in Split mode or full in Original mode) */}
              <canvas
                ref={originalCanvasRef}
                data-testid="original-canvas"
                aria-hidden={!showOriginalOnly && viewMode !== 'split'}
                style={{
                  clipPath: showOriginalOnly
                    ? 'inset(0 0 0 0)'
                    : viewMode === 'split'
                    ? `inset(0 ${100 - splitPercent}% 0 0)`
                    : 'inset(0 100% 0 0)',
                }}
                className="absolute inset-0 w-full h-full object-contain pointer-events-none"
              />

              {/* Split Curtain Hairline & Handle */}
              {viewMode === 'split' && !isHoldingOriginal && (
                <>
                  <div
                    aria-hidden="true"
                    style={{ left: `${splitPercent}%` }}
                    className="absolute top-0 bottom-0 w-px bg-white/85 pointer-events-none shadow-[0_0_12px_rgba(0,0,0,0.9)]"
                  />
                  <div
                    aria-hidden="true"
                    style={{ left: `${splitPercent}%` }}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0B0B0C]/85 border border-white/80 text-[#F2F1EE] flex items-center justify-center pointer-events-none shadow-lg backdrop-blur-xs"
                  >
                    <MoveHorizontal className="w-4 h-4" />
                  </div>
                </>
              )}

              {/* Clean Scrim Overlay Labels (Never baked into exported canvas) */}
              {viewMode === 'split' && !isHoldingOriginal && (
                <>
                  <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded text-[11px] font-medium text-[#F2F1EE] bg-black/65 backdrop-blur-xs">
                    Original
                  </span>
                  <span className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded text-[11px] font-medium text-[#F2F1EE] bg-black/65 backdrop-blur-xs">
                    {effectiveEditedLabel}
                  </span>
                </>
              )}

              {showOriginalOnly && (
                <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded text-[11px] font-medium text-[#F2F1EE] bg-black/70 backdrop-blur-xs">
                  Original Capture
                </span>
              )}

              {isLoading && !hasRenderedOnce && (
                <div className="absolute inset-0 bg-[#0B0B0C]/60 flex items-center justify-center">
                  <span className="text-xs text-[#C8C5BE] font-medium">Developing frame…</span>
                </div>
              )}
            </div>

            {/* Accessible Keyboard Slider for Split Position */}
            {viewMode === 'split' && !isHoldingOriginal && (
              <div className="mt-3 w-full max-w-xs flex items-center gap-3">
                <span className="text-[11px] text-[#8E8C87] whitespace-nowrap">Before</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={splitPercent}
                  aria-label="Before and after comparison position"
                  onChange={(e) => onChangeSplitPercent(Number(e.target.value))}
                  className="darkroom-slider"
                />
                <span className="text-[11px] text-[#8E8C87] whitespace-nowrap">After</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Master Filmstrip */}
      <div className="px-4 sm:px-6 py-3.5 border-t border-white/[0.08] bg-[#0E0E10]">
        {isCustomPhoto ? (
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#F2F1EE] truncate">
                Editing uploaded photo: {customPhotoName || 'Untitled'}
              </p>
              <p className="text-[11px] text-[#8E8C87]">
                All darkroom sliders and watermark-free export work directly on your file.
              </p>
            </div>
            <button
              type="button"
              onClick={onRestoreWaterfall}
              className="min-h-10 px-2.5 sm:px-3 text-xs font-medium rounded-lg border border-white/[0.12] text-[#F2F1EE] hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
            >
              Return to Waterfall Masters
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 overflow-x-auto snap-x snap-mandatory">
            <div className="flex items-center gap-2.5 min-w-max" role="group" aria-label="Select master grade">
              {masters.map((master) => {
                const selected = master.id === activeMaster.id;
                return (
                  <button
                    key={master.id}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Select ${master.name} grade`}
                    onClick={() => onSelectMaster(master.id)}
                    className={`group snap-start flex items-center gap-2.5 pr-3.5 pl-1.5 py-1.5 rounded-lg border transition-colors text-left shrink-0 ${
                      selected
                        ? 'border-[#E5A93C] bg-[#1A1814]'
                        : 'border-white/[0.08] bg-[#141416] hover:border-white/[0.2]'
                    }`}
                  >
                    <img
                      src={master.src}
                      alt={master.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-12 rounded object-cover bg-[#1E1E22] shrink-0"
                    />
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-medium whitespace-nowrap ${
                          selected ? 'text-[#F2F1EE]' : 'text-[#C8C5BE] group-hover:text-[#F2F1EE]'
                        }`}
                      >
                        {master.name}
                      </p>
                      <p className="text-[11px] text-[#8E8C87] whitespace-nowrap">
                        {master.toneSummary}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
