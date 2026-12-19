import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Плавный скролл Lenis. При prefers-reduced-motion не запускается.
export function initMotion() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches) return;

  gsap.registerPlugin(ScrollTrigger);

  const lenis = new Lenis({ lerp: 0.1 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  // Корзина открыта — страница под ней не прокручивается.
  document.addEventListener("scroll-lock", (e) => ((e as CustomEvent<boolean>).detail ? lenis.stop() : lenis.start()));

  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"], a[href^="/#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const href = a.getAttribute("href") ?? "";
      if (href.startsWith("/#") && location.pathname !== "/") return;
      const id = href.replace(/^\//, "");
      if (!id || id === "#") return;
      const target = document.querySelector<HTMLElement>(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -16 });
      target.focus({ preventScroll: true });
    });
  });
}
