export const SATYA_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

export const SPRING_SEAL = {
  type: "spring" as const,
  stiffness: 260,
  damping: 24,
  mass: 1.15,
};

export const SPRING_GENTLE = {
  type: "spring" as const,
  stiffness: 180,
  damping: 26,
};
