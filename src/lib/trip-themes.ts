export type TripTheme = {
  key: string;
  gradient: [string, string];
  accent: string;
  softAccent: string;
};

export const TRIP_THEMES: TripTheme[] = [
  {
    key: 'forest',
    gradient: ['#22362A', '#101B14'],
    accent: '#D8F26B',
    softAccent: 'rgba(216, 242, 107, 0.16)',
  },
  {
    key: 'plum',
    gradient: ['#302743', '#171223'],
    accent: '#CBB8FF',
    softAccent: 'rgba(203, 184, 255, 0.16)',
  },
  {
    key: 'teal',
    gradient: ['#12383A', '#071E21'],
    accent: '#8FE3D1',
    softAccent: 'rgba(143, 227, 209, 0.16)',
  },
  {
    key: 'clay',
    gradient: ['#432B20', '#21130D'],
    accent: '#FFC19F',
    softAccent: 'rgba(255, 193, 159, 0.16)',
  },
];

export const getTripTheme = (seed: string): TripTheme => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 33 + seed.charCodeAt(i)) % 9973;
  }
  return TRIP_THEMES[hash % TRIP_THEMES.length];
};
