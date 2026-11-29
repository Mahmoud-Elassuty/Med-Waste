export const motionEase = [0.22, 1, 0.36, 1] as const;
export const motionViewport = { once: true, amount: 0.25, margin: '0px 0px -80px 0px' } as const;
export const motionDuration = 0.58;
export const motionStagger = 0.07;

export function revealDistance() {
  return typeof window !== 'undefined' && window.innerWidth < 640 ? 10 : 20;
}
