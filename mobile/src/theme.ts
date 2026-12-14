export const C = {
  cream: '#fffaf3',
  pageBg: '#fdf8f1',
  line: '#e6d0aa',
  lineSoft: '#f0e2c8',
  amber100: '#fff3de',
  amber200: '#fde4b8',
  amber300: '#fbd08a',
  amber400: '#ffb84d',
  amber500: '#ff9f1c',
  amber600: '#f08a00',
  amber700: '#c26a00',
  ink: '#1d1a16',
  ink2: '#2f2a23',
  muted: '#8a8174',
  success: '#1f9d55',
  danger: '#ef4444',
  info: '#3b82f6',
  surface: '#ffffff',
  track: '#f3ece0',
  rowBg: '#f7f4f0',
  btnA: '#ffb12a',
  btnB: '#f68a05',
} as const;

export const GRAD = [C.btnA, C.btnB] as const;

export const shadow = {
  shadowColor: '#b46e14',
  shadowOpacity: 0.16,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 0,
} as const;

export const priorityMeta = {
  urgent: { label: 'Urgent', bg: '#ffe3e1', fg: '#e5392f', dot: '#e5392f' },
  high: { label: 'High', bg: '#ffe9c7', fg: '#e07a00', dot: '#e07a00' },
  medium: { label: 'Medium', bg: '#ffecc2', fg: '#c47a00', dot: '#c47a00' },
  low: { label: 'Normal', bg: '#f1eeea', fg: '#2f2a23', dot: '#a39b86' },
} as const;
