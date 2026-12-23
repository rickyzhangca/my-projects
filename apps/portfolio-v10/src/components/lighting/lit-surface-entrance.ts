export const smoothstep = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
