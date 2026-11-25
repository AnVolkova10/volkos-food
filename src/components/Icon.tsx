import type { SVGProps } from 'react';

const paths = {
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  'arrow-right': 'M5 12h14m-6-6 6 6-6 6',
  'arrow-left': 'M19 12H5m6-6-6 6 6 6',
  search: 'M21 21l-4.3-4.3M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0',
  sort: 'M7 4.5v15m0 0-3.5-3.5M7 19.5l3.5-3.5M17 19.5v-15m0 0-3.5 3.5M17 4.5l3.5 3.5',
  table: 'M3 9h18M3 9l2-4h14l2 4M5 9v10M19 9v10M9 9v4h6V9',
  book: 'M12 6C8.5 3.5 5 4 2.5 5v14c3.5-1.5 6.5-1 9.5 1 3-2 6-2.5 9.5-1V5c-2.5-1-6-1.5-9.5 1Zm0 0v14',
  bag: 'M5 8h14l1 13H4L5 8Zm3 0V6a4 4 0 0 1 8 0v2',
  check: 'm5 12.5 4.5 4.5L19 6.5',
  clock: 'M12 7.5V12l3 2M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0',
  close: 'm6 6 12 12M6 18 18 6',
  'chevron-down': 'm6 9 6 6 6-6',
  refresh: 'M20.5 4.5v5h-5M3.5 19.5v-5h5M19 9.5A8 8 0 0 0 5.3 7.2L3.5 9.5m17 5-1.8 2.3A8 8 0 0 1 5 14.5',
  settings: 'M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1M15 4v4M9 10v4M17 16v4',
  pencil: 'm4 20 1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5 4 20Zm10.5-13.5 3 3',
  copy: 'M10 8.5h8.5a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H10a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 10 8.5ZM15.5 8.5V5.5A1.5 1.5 0 0 0 14 4H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3',
  pot: 'M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6Zm-2 1h2m16 0h2M9 6.5c0-1.5 1.5-1.5 1.5-3M14 6.5c0-1.5 1.5-1.5 1.5-3',
  users: 'M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19m16 0v-1.5a3.5 3.5 0 0 0-2.5-3.3M10 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm5-6.8a3.5 3.5 0 0 1 0 6.6',
  pin: 'M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  alert: 'M12 8.5v4.5m0 3.5v.1M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  image: 'M4 5h16v14H4V5Zm0 11 4.5-4.5 3.5 3.5 3-3 5 5M9 9.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  trash: 'M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, ...props }: SVGProps<SVGSVGElement> & { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d={paths[name]} />
    </svg>
  );
}
