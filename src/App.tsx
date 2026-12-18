import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Aperture, Check, Download, ImagePlus } from 'lucide-react';
import {
  ORIGINAL_PHOTO_SRC,
  PHOTO_MASTERS,
  PhotoMaster,
} from './data/photoMasters';
import {
  DEFAULT_ADJUSTMENTS,
  DarkroomAdjustments,
  HistogramData,
  computeCropRect,
} from './utils/imageProcessing';
import { ExportOptions, exportCleanImage } from './utils/canvasRender';
import { extractExifGpsFromJpeg } from './utils/exifGps';
import {
  DarkroomCanvasStage,
  StageViewMode,
} from './components/DarkroomCanvasStage';
import { AdjustmentRail } from './components/AdjustmentRail';
import { MasterGallerySection } from './components/MasterGallerySection';
import {
  ShootLocationMapSection,
  ShootLocationPin,
} from './components/ShootLocationMapSection';
import { RetouchNotesSection } from './components/RetouchNotesSection';
import { LightboxModal } from './components/LightboxModal';
import { ExportModal } from './components/ExportModal';

export default function App() {
  const [activeMasterId, setActiveMasterId] = useState<string>(PHOTO_MASTERS[0].id);
  const [adjustments, setAdjustments] = useState<DarkroomAdjustments>(DEFAULT_ADJUSTMENTS);
  const [viewMode, setViewMode] = useState<StageViewMode>('split');
  const [splitPercent, setSplitPercent] = useState<number>(48);
  const [isHoldingOriginal, setIsHoldingOriginal] = useState<boolean>(false);

  const [histogram, setHistogram] = useState<HistogramData | null>(null);
  const [sourceDimensions, setSourceDimensions] = useState<{ width: number; height: number }>({
    width: 2268,
    height: 4032,
  });

  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [downloadingMasterId, setDownloadingMasterId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{ message: string; isError: boolean } | null>(null);

  // Google Maps Platform quota defense state (Case A)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);
  const [pinnedLocation, setPinnedLocation] = useState<ShootLocationPin | null>(null);
  const [exifStatusMessage, setExifStatusMessage] = useState<string | null>(
    'This capture does not contain embedded GPS coordinates—search or click on the map to pin its location.'
  );

  // Optional custom user photo upload
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);
  const [customPhotoName, setCustomPhotoName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoRequestRef = useRef(0);
  const closeExportModal = useCallback(() => setIsExportOpen(false), []);

  const activeMaster: PhotoMaster =
    PHOTO_MASTERS.find((m) => m.id === activeMasterId) ?? PHOTO_MASTERS[0];

  const editedSrc = customPhotoUrl ?? activeMaster.src;
  const originalSrc = customPhotoUrl ?? ORIGINAL_PHOTO_SRC;

  const showTransientNotice = useCallback((message: string, isError = false) => {
    const notice = { message, isError };
    setStatusNotice(notice);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === notice ? null : prev));
    }, isError ? 5500 : 3200);
  }, []);

  // Listen to global Google Maps quota-exceeded event (Tier 1 & Tier 2)
  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  // Keyboard shortcut: hold backslash (\) to compare original
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '\\' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setIsHoldingOriginal(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === '\\') {
        setIsHoldingOriginal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (customPhotoUrl) {
        URL.revokeObjectURL(customPhotoUrl);
      }
    };
  }, [customPhotoUrl]);

  const handleChangeAdjustment = useCallback(
    <K extends keyof DarkroomAdjustments>(key: K, value: DarkroomAdjustments[K]) => {
      setAdjustments((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleResetAll = useCallback(() => {
    setAdjustments(DEFAULT_ADJUSTMENTS);
  }, []);

  const handleFrameRendered = useCallback(
    (info: { width: number; height: number; histogram: HistogramData }) => {
      setSourceDimensions({ width: info.width, height: info.height });
      setHistogram(info.histogram);
    },
    []
  );

  const croppedDims = computeCropRect(
    sourceDimensions.width,
    sourceDimensions.height,
    adjustments.cropRatio
  );
  const resolutionText = `${croppedDims.sw} × ${croppedDims.sh}`;

  const defaultExportFilename = customPhotoName
    ? `${customPhotoName.replace(/\.[^.]+$/, '')}-edited`
    : `waterfall-${activeMaster.id}`;

  const handleExportWithOptions = useCallback(
    async (options: ExportOptions) => {
      setIsExporting(true);
      try {
        await exportCleanImage(editedSrc, adjustments, options);
        showTransientNotice('Image download started.');
        return true;
      } catch {
        showTransientNotice('Export failed. Try a smaller resolution.', true);
        return false;
      } finally {
        setIsExporting(false);
      }
    },
    [editedSrc, adjustments, showTransientNotice]
  );

  const handleQuickDownload = useCallback(async () => {
    await handleExportWithOptions({
      format: 'image/jpeg',
      quality: 0.95,
      filename: defaultExportFilename,
      scaleId: 'native',
    });
  }, [handleExportWithOptions, defaultExportFilename]);

  const handleDirectMasterDownload = useCallback(
    async (master: PhotoMaster) => {
      setDownloadingMasterId(master.id);
      try {
        await exportCleanImage(master.src, DEFAULT_ADJUSTMENTS, {
          format: 'image/jpeg',
          quality: 0.96,
          filename: `waterfall-${master.id}`,
          scaleId: 'native',
        });
        showTransientNotice(`Download started for ${master.name}.`);
      } catch {
        showTransientNotice(`Could not export ${master.name}. Please try again.`, true);
      } finally {
        setDownloadingMasterId(null);
      }
    },
    [showTransientNotice]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const requestId = ++photoRequestRef.current;
    setPinnedLocation(null);
    setExifStatusMessage('Checking this photo for GPS coordinates…');
    if (customPhotoUrl) {
      URL.revokeObjectURL(customPhotoUrl);
    }
    const nextUrl = URL.createObjectURL(file);
    setCustomPhotoUrl(nextUrl);
    setCustomPhotoName(file.name);
    setAdjustments(DEFAULT_ADJUSTMENTS);
    setViewMode('edited');
    e.target.value = '';

    try {
      const buffer = await file.arrayBuffer();
      if (requestId !== photoRequestRef.current) return;
      const gps = extractExifGpsFromJpeg(buffer);
      if (gps) {
        setPinnedLocation({
          lat: gps.lat,
          lng: gps.lng,
          label: `${file.name} (EXIF GPS)`,
          source: 'exif',
        });
        setExifStatusMessage(
          `Loaded GPS coordinates directly from ${file.name} EXIF metadata.`
        );
      } else {
        setExifStatusMessage(
          `No GPS coordinates found in ${file.name}—search or click on the map to pin it.`
        );
      }
    } catch {
      if (requestId !== photoRequestRef.current) return;
      setExifStatusMessage('Search or click on the map to pin this photo location.');
    }
  };

  const handleRestoreWaterfall = () => {
    ++photoRequestRef.current;
    setPinnedLocation(null);
    if (customPhotoUrl) {
      URL.revokeObjectURL(customPhotoUrl);
    }
    setCustomPhotoUrl(null);
    setCustomPhotoName(null);
    setAdjustments(DEFAULT_ADJUSTMENTS);
    setViewMode('split');
    setExifStatusMessage(
      'This capture does not contain embedded GPS coordinates—search or click on the map to pin its location.'
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0B0C] text-[#F2F1EE]">
      {/* Required Google Maps Platform Quota Exceeded Banner (Case A) */}
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Hidden Custom Photo Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => void handleFileChange(e)}
        className="sr-only"
        aria-label="Upload another photo to edit"
      />

      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 min-h-16 px-3 sm:px-6 bg-[#100e0d]/95 backdrop-blur-sm border-b border-[#E5A93C]/20 flex items-center justify-between gap-3">
        <a href="#studio" className="flex min-w-0 items-center gap-2.5 text-[#F5EFE6]">
          <span className="hidden sm:grid size-9 shrink-0 place-items-center rounded-xl border border-[#E5A93C]/30 bg-[#E5A93C]/10 text-[#F0BE65]">
            <Aperture className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-display text-xl font-semibold sm:text-2xl">Atelier Darkroom</span>
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#A3A19C]"
        >
          <a
            href="#studio"
            className="hover:text-[#F2F1EE] transition-colors whitespace-nowrap shrink-0"
          >
            Studio
          </a>
          <a
            href="#masters"
            className="hover:text-[#F2F1EE] transition-colors whitespace-nowrap shrink-0"
          >
            Master Grades
          </a>
          <a
            href="#location"
            className="hover:text-[#F2F1EE] transition-colors whitespace-nowrap shrink-0"
          >
            Location
          </a>
          <a
            href="#notes"
            className="hover:text-[#F2F1EE] transition-colors whitespace-nowrap shrink-0"
          >
            Retouch Log
          </a>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button type="button" onClick={() => fileInputRef.current?.click()} aria-label="Open Photo"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 px-3 text-xs font-semibold text-[#F5EFE6] hover:bg-white/10">
            <ImagePlus className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Open Photo</span>
          </button>
          <button type="button" onClick={() => setIsExportOpen(true)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#EFC16F] px-3 text-xs font-bold text-[#211609] shadow-[0_3px_16px_#e5a93c30] hover:bg-[#F8D492] sm:px-4">
            <Download className="size-4" aria-hidden="true" />
            Export
          </button>
        </div>
      </header>

      <main id="studio" className="flex-1">
        <div className="studio-shell mx-auto max-w-[1480px] p-2 sm:p-5 lg:p-7">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-2 pt-2 sm:mb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F0BE65]">Photo studio</p>
              <h1 className="font-display text-[clamp(1.85rem,4vw,3rem)] font-semibold leading-none text-[#F6EFE6]">The Darkroom</h1>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-white/10 bg-black/30 px-3 py-2 font-mono text-[10px] text-[#DDD2C4]">{resolutionText}</span>
              <a href="#adjustments" className="rounded-full border border-[#E5A93C]/25 px-3 py-2 text-[10px] font-semibold text-[#F0BE65] lg:hidden">Adjust photo ↓</a>
            </div>
          </div>
          <div className="grid min-w-0 grid-cols-1 overflow-hidden rounded-2xl border border-white/10 shadow-2xl lg:grid-cols-[minmax(0,1fr)_340px]">
          <DarkroomCanvasStage
            editedSrc={editedSrc}
            originalSrc={originalSrc}
            activeMaster={activeMaster}
            masters={PHOTO_MASTERS}
            onSelectMaster={(id) => {
              setActiveMasterId(id);
              if (id === 'original-raw' && viewMode === 'split') {
                setViewMode('edited');
              }
            }}
            adjustments={adjustments}
            viewMode={viewMode}
            onChangeViewMode={setViewMode}
            splitPercent={splitPercent}
            onChangeSplitPercent={setSplitPercent}
            isHoldingOriginal={isHoldingOriginal}
            onHoldOriginalChange={setIsHoldingOriginal}
            onOpenLightbox={() => setIsLightboxOpen(true)}
            onFrameRendered={handleFrameRendered}
            isCustomPhoto={Boolean(customPhotoUrl)}
            customPhotoName={customPhotoName}
            onRestoreWaterfall={handleRestoreWaterfall}
            onOpenPhotoClick={() => fileInputRef.current?.click()}
          />

          <AdjustmentRail
            adjustments={adjustments}
            onChangeAdjustment={handleChangeAdjustment}
            onResetAll={handleResetAll}
            onQuickDownload={handleQuickDownload}
            onOpenExportModal={() => setIsExportOpen(true)}
            histogram={histogram}
            resolutionText={resolutionText}
            activeMasterName={
              customPhotoName ? customPhotoName : activeMaster.name
            }
            isExporting={isExporting}
          />
          </div>
        </div>

        {/* Curated Master Grades Showcase */}
        <MasterGallerySection
          masters={PHOTO_MASTERS}
          activeMasterId={activeMasterId}
          onSelectMaster={(id) => {
            if (customPhotoUrl) handleRestoreWaterfall();
            setActiveMasterId(id);
            setAdjustments(DEFAULT_ADJUSTMENTS);
          }}
          onDirectDownload={handleDirectMasterDownload}
          downloadingId={downloadingMasterId}
        />

        {/* Google Maps Platform Location & Scouting Map */}
        <ShootLocationMapSection
          pinnedLocation={pinnedLocation}
          onPinLocation={setPinnedLocation}
          onClearPin={() => setPinnedLocation(null)}
          exifStatusMessage={exifStatusMessage}
        />

        {/* Editorial Retouching Notes & EXIF Capture Sheet */}
        <RetouchNotesSection pinnedLocation={pinnedLocation} />
      </main>

      {/* Clean Minimal Footer with Required Google Maps End-User Terms Link */}
      <footer className="border-t border-white/[0.08] py-8 px-6">
        <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#7A7873]">
          <p>
            Atelier Darkroom · Watermark-free photo mastering · Map features subject to{' '}
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#D8D6D0]"
            >
              Google Maps Terms
            </a>{' '}
            &amp;{' '}
            <a
              href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#D8D6D0]"
            >
              Privacy Policy
            </a>
          </p>
          <div className="flex items-center gap-6">
            <a href="#studio" className="hover:text-[#D8D6D0] transition-colors">
              Back to Studio
            </a>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hover:text-[#D8D6D0] transition-colors"
            >
              Open Another Photo
            </button>
          </div>
        </div>
      </footer>

      {/* Quiet Download Confirmation Toast */}
      {statusNotice && (
        <div
          role={statusNotice.isError ? 'alert' : 'status'}
          className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-lg bg-[#1A1A1E] border border-white/[0.12] text-xs font-medium text-[#F2F1EE] shadow-xl flex items-center gap-2"
        >
          {statusNotice.isError ? (
            <AlertCircle className="w-4 h-4 text-red-300 shrink-0" aria-hidden="true" />
          ) : (
            <Check className="w-4 h-4 text-[#7DD3A0] shrink-0" aria-hidden="true" />
          )}
          <span>{statusNotice.message}</span>
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      <LightboxModal
        isOpen={isLightboxOpen}
        onClose={() => setIsLightboxOpen(false)}
        editedSrc={editedSrc}
        originalSrc={originalSrc}
        adjustments={adjustments}
        activeMaster={activeMaster}
        masters={PHOTO_MASTERS}
        onSelectMaster={(id) => setActiveMasterId(id)}
        onDownload={handleQuickDownload}
        isCustomPhoto={Boolean(customPhotoUrl)}
        customPhotoName={customPhotoName}
      />

      {/* Watermark-Free Export Dialog */}
      <ExportModal
        isOpen={isExportOpen}
        onClose={closeExportModal}
        defaultFilename={defaultExportFilename}
        croppedWidth={croppedDims.sw}
        croppedHeight={croppedDims.sh}
        onConfirmExport={handleExportWithOptions}
        isExporting={isExporting}
      />
    </div>
  );
}
