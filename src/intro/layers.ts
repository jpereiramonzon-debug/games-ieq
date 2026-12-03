/** Layers cut from the title art (public/media/imagens/abertura): [x, y, w, h] in art pixels (1672x941). */
export const ART_W = 1672;
export const ART_H = 941;
export const LAYERS = {
  logo: [440, 40, 810, 330],
  dove1: [325, 31, 86, 82],
  dove2: [1205, 70, 94, 81],
  jesus: [26, 354, 224, 337],
  pedro: [235, 396, 190, 304],
  noe: [422, 394, 188, 306],
  ester: [600, 403, 175, 297],
  golias: [759, 365, 237, 340],
  tentador: [917, 412, 253, 297],
  jose: [1115, 413, 180, 292],
  davi: [1280, 400, 140, 305],
  rei: [1415, 360, 235, 345],
  lion: [98, 691, 286, 235],
  bear: [353, 726, 294, 201],
  camel: [1173, 726, 376, 215],
} as const;
export type LayerId = keyof typeof LAYERS;
