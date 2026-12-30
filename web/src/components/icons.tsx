const paths = {
  pin: <><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.3" /></>,
  calendar: <path d="M4 6h16v14H4zM4 10.5h16M8 3.5V8M16 3.5V8" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></>,
  people: <><circle cx="9" cy="8.5" r="3" /><path d="M3 19c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M15.5 5.7a3 3 0 0 1 0 5.6M17 13.8c2.5.6 4 2.4 4 5.2" /></>,
  route: <><circle cx="6" cy="18" r="2" /><circle cx="18" cy="6" r="2" /><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" /></>,
  bag: <path d="M5 8h14v12H5zM9 8V4.5h6V8M9 12v4M15 12v4" />,
  plane: <path d="M12 3c1 0 1.5 1 1.5 2.5V10l7 4v2l-7-2v4l2 1.5V21L12 20l-3.5 1v-1.5l2-1.5v-4l-7 2v-2l7-4V5.5C10.5 4 11 3 12 3Z" />,
  mail: <path d="M3.5 6h17v12h-17zM4 6.5l8 6.5 8-6.5" />,
  phone: <path d="M5 4h4l1.5 4.5L8 10.5c1 2.5 3 4.5 5.5 5.5l2-2.5L20 15v4c0 .6-.4 1-1 1C10.7 20 4 13.3 4 5c0-.6.4-1 1-1Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  arrow: <path d="M4 12h16M14 6l6 6-6 6" />,
  menu: <path d="M3 8h18M3 16h18" />,
  close: <path d="M5 5l14 14M19 5 5 19" />,
  check: <path d="M5 12.5 10 17.5 19.5 7" />,
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 22, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className ?? ""}`}>
      {paths[name]}
    </svg>
  );
}

export function Monogram({ height = 28, className }: { height?: number; className?: string }) {
  return (
    <svg width={height * 1.32} height={height} viewBox="4 10 58 44" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true" className={className}>
      <path d="M60 16H17L9 24L17 32H27L35 40L27 48H8M48 16V50" />
    </svg>
  );
}
