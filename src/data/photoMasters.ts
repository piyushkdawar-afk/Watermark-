export interface PhotoMaster {
  id: string;
  indexLabel: string;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  src: string;
  isOriginal?: boolean;
  toneSummary: string;
}

export const ORIGINAL_PHOTO_SRC = '/assets/aistudio/PXL_20261003_071819861_101c6373.jpg';

export const PHOTO_MASTERS: PhotoMaster[] = [
  {
    id: 'editorial-master',
    indexLabel: '01.',
    name: 'Editorial Master',
    shortName: 'Editorial',
    subtitle: 'Natural Clarity · Balanced Dynamic Range',
    description:
      'True-to-life landscape retouch with foreground litter removed, midday rock highlights recovered, polarized sky depth, and luminous emerald plunge-pool clarity.',
    src: '/src/assets/images/pro_edit_editorial_master_1797510332090.jpg',
    toneSummary: 'Clean natural balance',
  },
  {
    id: 'moody-cinema',
    indexLabel: '02.',
    name: 'Moody Cinema',
    shortName: 'Moody',
    subtitle: 'Deep Moss · Atmospheric Mist',
    description:
      'Medium-format forest grade featuring deepened wet granite contrast, subdued yellow highlights, soft atmospheric cascade mist, and rich teal-emerald water.',
    src: '/src/assets/images/pro_edit_moody_cinema_1797510334119.jpg',
    toneSummary: 'Cool forest contrast',
  },
  {
    id: 'golden-hour',
    indexLabel: '03.',
    name: 'Golden Hour',
    shortName: 'Golden',
    subtitle: 'Warm Directional Light · Amber Highlights',
    description:
      'Late-afternoon sunlight sculpted across the upper sandstone strata and falling water spray, paired with warm pool reflections and deep cool foliage shadows.',
    src: '/src/assets/images/pro_edit_golden_hour_1797510334990.jpg',
    toneSummary: 'Warm sunlit glow',
  },
  {
    id: 'original-raw',
    indexLabel: '04.',
    name: 'Original Capture',
    shortName: 'Original',
    subtitle: 'Unedited Source · Google Pixel 7 Pro',
    description:
      'Direct unedited source photograph captured at midday, ready for custom non-destructive grading from scratch inside the darkroom rail.',
    src: ORIGINAL_PHOTO_SRC,
    isOriginal: true,
    toneSummary: 'Unedited source file',
  },
];

export interface RetouchStepNote {
  number: string;
  title: string;
  detail: string;
}

export const RETOUCH_NOTES: RetouchStepNote[] = [
  {
    number: '01.',
    title: 'Foreground Debris & Litter Cleanup',
    detail:
      'Removed the stray yellow plastic wrapper near the foreground boulder and scattered white debris flecks in the lower foliage while preserving natural soil and stone grain.',
  },
  {
    number: '02.',
    title: 'Midday Dynamic Range Recovery',
    detail:
      'Tamed harsh noon specular highlights across the upper sunlit granite and lifted shadow separation inside the overhanging canopy without flattening tonal depth.',
  },
  {
    number: '03.',
    title: 'Cascade Clarity & Emerald Water Grading',
    detail:
      'Sculpted local micro-contrast along the terraced wet rock face, sharpened the falling water veil, and shifted the murky pool reflection toward clear natural emerald-jade.',
  },
  {
    number: '04.',
    title: 'Clean Watermark-Free Mastering',
    detail:
      'Every master and custom darkroom export renders straight to raw image pixels with zero corner logos, zero attribution stamps, and zero artificial overlays.',
  },
];

export const SOURCE_CAPTURE_SPECS = [
  { label: 'Camera', value: 'Google Pixel 7 Pro' },
  { label: 'Source Resolution', value: '2268 × 4032 px' },
  { label: 'Orientation', value: '9:16 Vertical Portrait' },
  { label: 'Capture Date', value: 'Oct 3, 2026 · 12:48' },
  { label: 'Color Space', value: 'sRGB IEC61966-2.1' },
  { label: 'Watermark Policy', value: 'None — Pure Pixel Export' },
];
