import { RETOUCH_NOTES, SOURCE_CAPTURE_SPECS } from '../data/photoMasters';
import { formatCoordinates } from '../utils/exifGps';
import { ShootLocationPin } from './ShootLocationMapSection';

interface RetouchNotesSectionProps {
  pinnedLocation: ShootLocationPin | null;
}

export function RetouchNotesSection({ pinnedLocation }: RetouchNotesSectionProps) {
  const specs = pinnedLocation
    ? [
        ...SOURCE_CAPTURE_SPECS,
        {
          label: 'Pinned Shoot Location',
          value: `${pinnedLocation.label} (${formatCoordinates(
            pinnedLocation.lat,
            pinnedLocation.lng
          )})`,
        },
      ]
    : SOURCE_CAPTURE_SPECS;

  return (
    <section
      id="notes"
      aria-labelledby="retouch-notes-heading"
      className="max-w-[1360px] mx-auto px-6 py-20 border-t border-white/[0.08]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
        {/* Left: Retouching Breakdown */}
        <div className="lg:col-span-7">
          <p className="text-xs font-medium text-[#E5A93C] mb-2">Retouching Breakdown</p>
          <h2
            id="retouch-notes-heading"
            className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#F2F1EE] mb-10"
          >
            What Changed From Raw Capture to Master Print
          </h2>

          <ol className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {RETOUCH_NOTES.map((step) => (
              <li key={step.number} className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                <div className="sm:col-span-5 flex items-baseline gap-2.5">
                  <span className="font-mono text-xs text-[#E5A93C] tabular-nums">
                    {step.number}
                  </span>
                  <h3 className="text-sm font-semibold text-[#F2F1EE]">{step.title}</h3>
                </div>
                <p className="sm:col-span-7 text-sm text-[#A3A19C] leading-relaxed">
                  {step.detail}
                </p>
              </li>
            ))}
          </ol>
        </div>

        {/* Right: Source Capture Metadata Sheet */}
        <div className="lg:col-span-5 lg:pt-14">
          <h3 className="text-sm font-semibold text-[#F2F1EE] mb-4">Source Capture Sheet</h3>
          <dl className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {specs.map((row) => (
              <div key={row.label} className="py-3.5 flex items-baseline justify-between gap-4">
                <dt className="text-xs text-[#8E8C87] shrink-0">{row.label}</dt>
                <dd className="font-mono text-xs text-[#E5E3DD] tabular-nums text-right">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-xs text-[#8E8C87] leading-relaxed">
            All exports are rendered directly from the browser canvas buffer using native image
            dimensions. No invisible overlays, corner badges, or attribution marks are added to your
            downloaded files.
          </p>
        </div>
      </div>
    </section>
  );
}

