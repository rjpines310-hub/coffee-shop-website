export type Particle = 'bean' | 'drop' | 'sparkle' | 'leaf' | 'chunk';

export interface Flavor {
  productId: string;
  name: string;
  tagline: string;
  description: string;
  emblem: string;
  liquid: string;
  foam: string;
  sleeve: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  particle: Particle;
  foamDepth: number; // 0..1 how much foam layer sits on top
  hot: number; // 0..1 steam
  iced: number; // 0..1 ice cubes + straw
}

export const FLAVORS: Flavor[] = [
  {
    productId: 'p1',
    name: 'Espresso',
    tagline: 'Bold. Dark. Pure.',
    description: 'A single, intense shot pulled from our house blend, crowned with tiger-striped crema.',
    emblem: 'ES',
    liquid: '#2a160d',
    foam: '#b8743d',
    sleeve: '#c9a27a',
    bgFrom: '#120a06',
    bgTo: '#3b2418',
    accent: '#e8a86a',
    particle: 'bean',
    foamDepth: 0.15,
    hot: 1,
    iced: 0,
  },
  {
    productId: 'p4',
    name: 'Caramel Macchiato',
    tagline: 'Golden. Silky. Sweet.',
    description: 'Vanilla, velvety milk and espresso, finished with a slow drizzle of buttery caramel.',
    emblem: 'CM',
    liquid: '#a8622c',
    foam: '#f3d9b1',
    sleeve: '#f6e3c4',
    bgFrom: '#2a1205',
    bgTo: '#9a531c',
    accent: '#ffc07a',
    particle: 'drop',
    foamDepth: 0.45,
    hot: 1,
    iced: 0,
  },
  {
    productId: 'p3',
    name: 'Spanish Latte',
    tagline: 'Creamy. Rich. Comforting.',
    description: 'Espresso folded into steamed milk and sweet condensed milk — a hug in a cup.',
    emblem: 'SL',
    liquid: '#c99a6b',
    foam: '#fff3e0',
    sleeve: '#7a4a2a',
    bgFrom: '#2b1a10',
    bgTo: '#a77b52',
    accent: '#ffe3bf',
    particle: 'sparkle',
    foamDepth: 0.5,
    hot: 1,
    iced: 0,
  },
  {
    productId: 'p5',
    name: 'Matcha Latte',
    tagline: 'Earthy. Bright. Calm.',
    description: 'Ceremonial-grade Uji matcha whisked smooth and poured over cold, creamy milk.',
    emblem: 'MA',
    liquid: '#7fa648',
    foam: '#e9f3d6',
    sleeve: '#f1f6e4',
    bgFrom: '#0b1a0c',
    bgTo: '#3f6b2a',
    accent: '#c8e88f',
    particle: 'leaf',
    foamDepth: 0.3,
    hot: 0,
    iced: 1,
  },
  {
    productId: 'p6',
    name: 'Iced Chocolate',
    tagline: 'Deep. Cold. Decadent.',
    description: 'Dark Belgian cocoa shaken over ice with fresh milk. Dessert, but make it a drink.',
    emblem: 'IC',
    liquid: '#4a2418',
    foam: '#8b5a3c',
    sleeve: '#f7d6d0',
    bgFrom: '#1a0b0e',
    bgTo: '#6a2c2c',
    accent: '#f2a0a0',
    particle: 'chunk',
    foamDepth: 0.2,
    hot: 0,
    iced: 1,
  },
];
