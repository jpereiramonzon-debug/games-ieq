/** Light of each place, for the fighters and the camera: matches the 3D scenery in public/media/arena/hd/places. */
import type { StageId } from '../fighters';

type RGB = readonly [number, number, number];
export interface Place {
  /** Multiplies the fighters' own light, and lights their edges. */
  tint: RGB;
  rim: RGB;
  /** Light on the things of the specials (stones, columns, fish). */
  key: number;
  /** How much the floor mirrors them (polished stone or sand). */
  mirror: number;
  /** Direction and length of the shadows. */
  sun: [number, number];
  /** Flames: x and y in the picture (480 units wide) and size; from the same scene. */
  fires: readonly (readonly [number, number, number])[];
  /** What floats in the air. */
  air: 'dust' | 'embers' | 'fireflies' | 'ash' | 'sand' | 'motes';
  /** Shafts of light through the haze: x (0..1), lean and strength. */
  shafts: readonly (readonly [number, number, number])[];
  shaft: RGB;
  heat: number;
}

export const PLACES: Record<StageId, Place> = {
  ela: { tint: [1.02, 0.99, 0.93], rim: [0.5, 0.44, 0.3], key: 1, mirror: 0, sun: [0.5, 0.16], fires: [], air: 'motes', shafts: [[0.06, 0.5, 0.1], [0.2, 0.5, 0.07]], shaft: [1, 0.9, 0.65], heat: 0 },
  egito: { tint: [1.04, 0.95, 0.82], rim: [0.7, 0.48, 0.2], key: 0.9, mirror: 0.3, sun: [-0.45, 0.14], fires: [[132.8, 114.8, 0.77], [347.2, 114.8, 0.77]], air: 'dust', shafts: [[0.72, -0.55, 0.2], [0.56, -0.55, 0.14], [0.88, -0.55, 0.14]], shaft: [1, 0.8, 0.48], heat: 0.5 },
  carmelo: { tint: [0.84, 0.84, 0.92], rim: [0.6, 0.32, 0.16], key: 0.62, mirror: 0.06, sun: [0.1, 0.18], fires: [[240.0, 100.6, 1.03]], air: 'ash', shafts: [], shaft: [1, 0.7, 0.4], heat: 0.4 },
  jerusalem: { tint: [1.03, 0.93, 0.83], rim: [0.75, 0.46, 0.22], key: 0.9, mirror: 0.2, sun: [0.45, 0.15], fires: [[120.8, 120.8, 0.65], [359.2, 120.8, 0.65]], air: 'dust', shafts: [[0.3, 0.45, 0.16], [0.44, 0.45, 0.1]], shaft: [1, 0.76, 0.46], heat: 0.2 },
  babilonia: { tint: [0.93, 0.84, 0.84], rim: [0.85, 0.36, 0.12], key: 0.6, mirror: 0.34, sun: [0, 0.2], fires: [[141.5, 114.9, 0.75], [338.5, 114.9, 0.75]], air: 'embers', shafts: [], shaft: [1, 0.5, 0.2], heat: 1 },
  dagom: { tint: [0.9, 0.8, 0.74], rim: [0.8, 0.34, 0.12], key: 0.42, mirror: 0.3, sun: [0, 0.18], fires: [[146.0, 113.4, 0.8], [183.6, 107.9, 0.63], [334.0, 113.4, 0.8], [296.4, 107.9, 0.63]], air: 'dust', shafts: [], shaft: [1, 0.5, 0.25], heat: 0.8 },
  sombras: { tint: [0.76, 0.88, 0.95], rim: [0.3, 0.52, 0.58], key: 0.5, mirror: 0.05, sun: [-0.3, 0.2], fires: [], air: 'fireflies', shafts: [[0.74, -0.35, 0.13], [0.62, -0.35, 0.09]], shaft: [0.6, 0.88, 1], heat: 0 },
  abismo: { tint: [0.84, 0.74, 0.92], rim: [0.72, 0.2, 0.3], key: 0.5, mirror: 0.16, sun: [0, 0.16], fires: [], air: 'embers', shafts: [], shaft: [0.7, 0.3, 1], heat: 1.2 },
  deserto: { tint: [1.05, 0.96, 0.84], rim: [0.75, 0.5, 0.26], key: 1, mirror: 0, sun: [-0.55, 0.15], fires: [], air: 'sand', shafts: [[0.82, -0.6, 0.08]], shaft: [1, 0.82, 0.55], heat: 0.8 },
};
