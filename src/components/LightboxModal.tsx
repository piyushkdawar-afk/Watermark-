import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { PhotoMaster } from '../data/photoMasters';
import { DEFAULT_ADJUSTMENTS, DarkroomAdjustments } from '../utils/imageProcessing';
import { loadImageElement, renderAdjustedCanvas } from '../utils/canvasRender';

interface LightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  editedSrc: string;
  originalSrc: string;
  adjustments: DarkroomAdjustments;
  activeMaster: PhotoMaster;
  masters: PhotoMaster[];
  onSelectMaster: (id: string) => void;
  onDownload: () => void;
  isCustomPhoto: boolean;
  customPhotoName: string | null;
}

export function LightboxModal({
  isOpen,
  onClose,
  editedSrc,
  originalSrc,
  adjustments,
  activeMaster,
  masters,
  onSelectMaster,
  onDownload,
  isCustomPhoto,
  customPhotoName,
}: LightboxModalProps) {
  const [inspectOriginal, setInspectOriginal] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setInspectOriginal(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const srcToLoad = inspectOriginal ? originalSrc : editedSrc;
    const adjToApply: DarkroomAdjustments = inspectOriginal
      ? { ...DEFAULT_ADJUSTMENTS, cropRatio: adjustments.cropRatio }
      : adjustments;

    loadImageElement(srcToLoad)
      .then((img) => {
        if (cancelled || !canvasRef.current) return;
        renderAdjustedCanvas(canvasRef.current, img, adjToApply, 1600);
      })
      .catch(() => {
        // Fallback handled silently
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, inspectOriginal, editedSrc, originalSrc, adjustments]);

  if (!isOpen) return null;

  const displayTitle = inspectOriginal
    ? 'Original Capture'
    : isCustomPhoto
    ? customPhotoName || 'Custom Photo'
    : activeMaster.name;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen photo inspection lightbox"
      className="fixed inset-0 z-50 bg-[#050505]/96 backdrop-blur-sm flex flex-col"
    >
      {/* Lightbox Header */}
      <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-4 min-w-0">
          <h2 className="font-display text-xl font-medium text-[#F2F1EE] truncate">
            {displayTitle}
          </h2>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#161618] border border-white/[0.08]">
            <button
              type="button"
              aria-pressed={!inspectOriginal}
              onClick={() => setInspectOriginal(false)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                !inspectOriginal ? 'bg-[#28282D] text-[#F2F1EE]' : 'text-[#9B9892] hover:text-[#F2F1EE]'
              }`}
            >
              Edited
            </button>
            <button
              type="button"
              aria-pressed={inspectOriginal}
              onClick={() => setInspectOriginal(true)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                inspectOriginal ? 'bg-[#28282D] text-[#F2F1EE]' : 'text-[#9B9892] hover:text-[#F2F1EE]'
              }`}
            >
              Original
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onDownload}
            className="px-3.5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB955] text-[#0B0B0C] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download Clean</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fullscreen lightbox"
            className="p-2 rounded-lg border border-white/[0.12] text-[#F2F1EE] hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Unobstructed Full-Height Live Canvas Photo */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 overflow-hidden">
        <canvas
          ref={canvasRef}
          aria-label={displayTitle}
          className="max-h-full max-w-full w-auto h-auto object-contain rounded shadow-2xl"
        />
      </div>

      {/* Bottom Master Switcher */}
      {!isCustomPhoto && (
        <div className="px-6 py-3.5 border-t border-white/[0.08] flex items-center justify-center gap-2 overflow-x-auto">
          {masters
            .filter((m) => !m.isOriginal)
            .map((master) => {
              const active = !inspectOriginal && master.id === activeMaster.id;
              return (
                <button
                  key={master.id}
                  type="button"
                  onClick={() => {
                    setInspectOriginal(false);
                    onSelectMaster(master.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#E5A93C] text-[#0B0B0C]'
                      : 'text-[#B8B5AE] hover:bg-white/[0.06] hover:text-[#F2F1EE]'
                  }`}
                >
                  {master.name}
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
}

