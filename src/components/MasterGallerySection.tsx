import { Download, Sliders } from 'lucide-react';
import { PhotoMaster } from '../data/photoMasters';

interface MasterGallerySectionProps {
  masters: PhotoMaster[];
  activeMasterId: string;
  onSelectMaster: (masterId: string) => void;
  onDirectDownload: (master: PhotoMaster) => void;
  downloadingId: string | null;
}

export function MasterGallerySection({
  masters,
  activeMasterId,
  onSelectMaster,
  onDirectDownload,
  downloadingId,
}: MasterGallerySectionProps) {
  const editedMasters = masters.filter((m) => !m.isOriginal);

  return (
    <section
      id="masters"
      aria-labelledby="masters-heading"
      className="max-w-[1360px] mx-auto px-6 py-20 border-t border-white/[0.08]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-[#E5A93C] mb-2">Curated Editions</p>
          <h2
            id="masters-heading"
            className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#F2F1EE]"
          >
            Three Master Grades, Ready Without Watermarks
          </h2>
        </div>
        <p className="text-sm text-[#9B9892] max-w-md leading-relaxed">
          Each edition preserves the exact rock geometry and cascade flow while cleaning foreground
          litter and balancing midday contrast. Load any master into the darkroom or download
          directly.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {editedMasters.map((master) => {
          const isCurrent = master.id === activeMasterId;
          const isBusy = downloadingId === master.id;

          return (
            <article key={master.id} className="flex flex-col">
              <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-[#141416] border border-white/[0.08] mb-5">
                <img
                  src={master.src}
                  alt={`${master.name} professionally edited waterfall photograph`}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex items-baseline justify-between gap-3 mb-1.5">
                <h3 className="font-display text-2xl font-medium text-[#F2F1EE]">
                  {master.indexLabel} {master.name}
                </h3>
                {isCurrent && (
                  <span className="text-xs font-medium text-[#E5A93C] whitespace-nowrap">
                    Loaded
                  </span>
                )}
              </div>

              <p className="text-xs text-[#8E8C87] mb-3">{master.subtitle}</p>
              <p className="text-sm text-[#B8B5AE] leading-relaxed mb-6 flex-1">
                {master.description}
              </p>

              <div className="flex items-center gap-2.5 pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    onSelectMaster(master.id);
                    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="flex-1 py-2 px-3.5 rounded-lg border border-white/[0.12] hover:bg-white/[0.06] text-xs font-medium text-[#F2F1EE] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Sliders className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Open in Studio</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onDirectDownload(master)}
                  aria-label={`Download ${master.name} cleanly without watermark`}
                  className="py-2 px-3.5 rounded-lg bg-[#E5A93C] hover:bg-[#EEB955] text-[#0B0B0C] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isBusy ? 'Saving…' : 'Download'}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
