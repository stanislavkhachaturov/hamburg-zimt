import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

// Одно signature-движение: «слои» Franzbrötchen. Плюс плавный скролл Lenis.
// При prefers-reduced-motion, без JS, уже 1024 px и ниже 860 px всё показано статично.
export function initMotion() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches) return;

  gsap.registerPlugin(ScrollTrigger);

  const lenis = new Lenis({ lerp: 0.1 });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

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

  const mm = gsap.matchMedia();
  mm.add("(min-width: 1024px) and (min-height: 860px)", () => {
    const section = document.querySelector<HTMLElement>("[data-layers]");
    if (!section) return;
    const frame = section.querySelector<HTMLElement>("[data-layers-frame]");
    const layers = gsap.utils.toArray<HTMLElement>("[data-layer]", section);

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: section,
        start: "top top",
        end: "+=160%",
        pin: true,
        scrub: 0.6,
      },
    });

    tl.fromTo(frame, { clipPath: "inset(44% 0% 44% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1 }, 0);
    tl.fromTo(layers, { opacity: 0.62 }, { opacity: 1, duration: 0.25, stagger: 0.25 }, 0.05);
  });
}
