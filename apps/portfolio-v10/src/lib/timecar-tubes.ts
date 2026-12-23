/**
 * The film's glowing bands, along the tubes and cables the car's photo has
 * them on: the emitter round the nose, the cables down both sides, the twin
 * tubes over the roof and those that run on to the tail. The desk's car lights
 * them over its photo, and its 3D self in space, from the same points.
 */

/** In the photo, px; and how near that point is to its camera, metres. */
type TubePoint = readonly [x: number, y: number, near: number];

interface Tube {
  group: number;
  points: readonly TubePoint[];
}

/** Which come on together, in the order they strike (tube-light.glsl). */
const GROUP = { nose: 0, roof: 2, side: 1, tail: 3 } as const;

export const TUBES: readonly Tube[] = [
  {
    group: GROUP.nose,
    points: [
      [14, 18.5, 0.08],
      [8.5, 20, 0.09],
      [5.2, 25, 0.12],
      [4.3, 45, 0.3],
      [4, 68, 0.49],
      [4.6, 90, 0.62],
      [6, 96.5, 0.72],
      [13.5, 103, 0.71],
    ],
  },
  {
    group: GROUP.side,
    points: [
      [30, 16.5, 0.11],
      [42, 16, 0.18],
      [54, 14, 0.21],
      [78, 13.5, 0.31],
      [100, 13, 0.34],
      [130, 12.8, 0.3],
      [156, 13, 0.29],
    ],
  },
  {
    group: GROUP.side,
    points: [
      [33, 99.5, 0.81],
      [41, 99, 0.84],
      [52, 96, 0.94],
      [62, 98, 0.93],
      [71, 104, 0.77],
      [85, 107.5, 0.55],
      [110, 107.5, 0.55],
      [139, 107.5, 0.54],
      [161, 107, 0.64],
      [168, 102, 0.87],
      [171, 93, 1],
    ],
  },
  {
    group: GROUP.roof,
    points: [
      [165.5, 13, 0.62],
      [165.5, 20, 0.81],
      [165.5, 28, 0.92],
      [165.5, 40, 1.07],
      [165.5, 55, 1.15],
      [165.5, 70, 1.22],
      [165.5, 80, 1.19],
      [165.5, 90, 1.09],
    ],
  },
  {
    group: GROUP.roof,
    points: [
      [169.7, 13, 0.64],
      [169.7, 20, 0.8],
      [169.7, 28, 0.9],
      [169.7, 40, 1.06],
      [169.7, 55, 1.14],
      [169.7, 70, 1.22],
      [169.7, 80, 1.19],
      [169.7, 90, 1.08],
    ],
  },
  {
    group: GROUP.tail,
    points: [
      [172, 12.5, 0.38],
      [190, 12.5, 0.34],
      [205, 12.5, 0.34],
      [219, 15.5, 0.24],
    ],
  },
  {
    group: GROUP.tail,
    points: [
      [167.5, 95, 1.03],
      [180, 94.5, 1.01],
      [206, 93, 1.03],
      [215, 94.5, 1],
      [223, 102, 0.76],
    ],
  },
];

/** All of them in a row, for a shader: a piece joins two of the same tube. */
export const TUBE_POINTS = TUBES.flatMap(({ group, points }, tube) =>
  points.map(([x, y, near]) => ({ group, near, tube, x, y }))
);
