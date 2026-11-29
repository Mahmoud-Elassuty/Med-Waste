import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { server } from '../mocks/server';
import { resetMockApi } from '../mocks/handlers';
import { setAuthToken } from '../lib/api';

const testNow = process.env.TEST_NOW ? new Date(process.env.TEST_NOW) : null;
if (testNow && !Number.isNaN(testNow.valueOf())) {
  vi.useFakeTimers();
  vi.setSystemTime(testNow);
}

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
beforeEach(() => vi.stubEnv('VITE_USE_MOCK', 'true'));
afterEach(() => {
  server.resetHandlers();
  resetMockApi();
  setAuthToken(null);
  if (testNow && !Number.isNaN(testNow.valueOf())) vi.useRealTimers();
});
afterAll(() => server.close());

class TestIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '0px';
  readonly thresholds = [0];

  constructor(private readonly callback: IntersectionObserverCallback) {}

  observe(target: Element) {
    this.callback([{
      target,
      isIntersecting: true,
      intersectionRatio: 1,
    } as IntersectionObserverEntry], this);
  }

  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] { return []; }
}

Object.defineProperty(globalThis, 'IntersectionObserver', {
  configurable: true,
  value: TestIntersectionObserver,
});

Object.defineProperty(HTMLMediaElement.prototype, 'play', {
  configurable: true,
  value: () => Promise.resolve(),
});

Object.defineProperties(HTMLElement.prototype, {
  hasPointerCapture: { configurable: true, value: () => false },
  setPointerCapture: { configurable: true, value: () => undefined },
  releasePointerCapture: { configurable: true, value: () => undefined },
});
