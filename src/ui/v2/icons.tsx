import type { SVGProps } from 'react';

/** 24px stroke icons (paths from the approved mockup plus a few UI glyphs). Decorative: always aria-hidden. */
export const ICON_PATHS = {
  tick: 'M3.5 13.2 9 19 20.5 4.6',
  cross: 'M5 5l14 14M19 5 5 19',
  wave: 'M2 15c3-5 5-5 7 0s4 5 6 0 4-5 7 0',
  pen: 'M4 20l1.2-4.4L16.8 4a2 2 0 0 1 2.8 2.8L8 18.4 4 20zM14.5 6.5l3 3',
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  coin: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M9.5 10.5h4a1.5 1.5 0 0 1 0 3h-3',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-6 8-6s7 2 8 6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  auto: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  alert: 'M12 3 2 20h20zM12 10v4M12 17h.01',
  close: 'M6 6l12 12M18 6 6 18',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  queue: 'M4 6h16M4 12h16M4 18h10',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c1-3.5 3.5-5 7-5s6 1.5 7 5M17 4.5a3.5 3.5 0 0 1 0 6.5M18 15c2 .6 3.4 2 4 5',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2.2.4-1.4-1.4L16.8 4l-3-1-1 2h-1.6l-1-2-3 1 .4 2.2L6.2 7.6 4 7.2 3 10.2l2 1v1.6l-2 1 1 3 2.2-.4 1.4 1.4L7.2 20l3 1 1-2h1.6l1 2 3-1-.4-2.2 1.4-1.4 2.2.4 1-3-2-1z',
} as const;
export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name, size = 22, strokeWidth = 2, ...rest }: { name: IconName; size?: number; strokeWidth?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
