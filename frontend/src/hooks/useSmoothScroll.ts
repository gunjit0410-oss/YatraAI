import { useEffect } from 'react';
import Lenis from 'lenis';

function isInsideScrollableContainer(node: HTMLElement | null): boolean {
  let current: HTMLElement | null = node;
  while (current && current !== document.body && current !== document.documentElement) {
    if (current.hasAttribute('data-lenis-prevent')) {
      return true;
    }
    const style = window.getComputedStyle(current);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      current.scrollHeight > current.clientHeight + 1
    ) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

export function useSmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      prevent: (node) => isInsideScrollableContainer(node as HTMLElement),
    });

    let rafId = 0;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }

    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);
}
