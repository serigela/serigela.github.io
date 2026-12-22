/* Small, dependency-free progressive enhancement for liquid glass. */
(() => {
  "use strict";
  const root = document.documentElement;
  const header = document.querySelector(".site-header");
  const nav = header?.querySelector("nav");
  const lens = nav?.querySelector(".nav-lens");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const items = Array.from(nav?.querySelectorAll('a[href^="#"]') || [])
    .map(link => ({ link, target: document.getElementById(link.hash.slice(1)), top: 0 }))
    .filter(item => item.target);
  let active = null;
  let frame = 0;

  function moveLens(next) {
    if (!lens || !nav) return;
    for (const item of items) {
      if (item === next) item.link.setAttribute("aria-current", "location");
      else item.link.removeAttribute("aria-current");
    }
    if (!next) {
      lens.classList.remove("is-active");
      return;
    }
    const box = next.link.getBoundingClientRect();
    const base = nav.getBoundingClientRect();
    lens.style.setProperty("--lens-x", `${box.left - base.left}px`);
    lens.style.setProperty("--lens-y", `${box.top - base.top}px`);
    lens.style.setProperty("--lens-width", `${box.width}px`);
    lens.style.setProperty("--lens-height", `${box.height}px`);
    lens.classList.add("is-active");
  }

  function updateScroll() {
    frame = 0;
    const y = Math.max(0, window.scrollY);
    const available = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    root.style.setProperty("--read-progress", String(Math.min(1, y / available)));
    if (!reducedMotion.matches) root.style.setProperty("--scene-shift", `${Math.min(112, y * .065)}px`);
    else root.style.setProperty("--scene-shift", "0px");
    header?.classList.toggle("is-scrolled", y > 12);

    const threshold = y + Math.min(260, window.innerHeight * .37);
    let next = null;
    for (const item of items) if (item.top <= threshold) next = item;
    if (next !== active) {
      active = next;
      moveLens(next);
    }
  }

  function scheduleScroll() {
    if (!frame) frame = requestAnimationFrame(updateScroll);
  }

  function measure() {
    for (const item of items) item.top = item.target.getBoundingClientRect().top + window.scrollY;
    moveLens(active);
    scheduleScroll();
  }

  // Measure only when needed; passive scroll listener does no layout reads.
  window.addEventListener("scroll", scheduleScroll, { passive: true });
  window.addEventListener("resize", measure, { passive: true });
  window.addEventListener("pageshow", measure);
  document.fonts?.ready.then(measure);
  measure();

  // The pointer glint runs only when the device can hover; it never intercepts input.
  document.querySelectorAll(".project-card, .background-card, .contact-panel").forEach(card => {
    let pending = 0;
    let x = 0, y = 0;
    card.addEventListener("pointermove", event => {
      if (!finePointer.matches || reducedMotion.matches) return;
      x = event.clientX;
      y = event.clientY;
      if (pending) return;
      pending = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--glint-x", `${x - rect.left}px`);
        card.style.setProperty("--glint-y", `${y - rect.top}px`);
        pending = 0;
      });
    }, { passive: true });
    card.addEventListener("pointerleave", () => {
      if (pending) cancelAnimationFrame(pending);
      pending = 0;
      card.style.removeProperty("--glint-x");
      card.style.removeProperty("--glint-y");
    });
  });

  const revealTargets = Array.from(document.querySelectorAll(
    ".section-heading, .project-card, .more-work, .experience-row, .background-card, .community, .contact-panel"
  ));
  let observer;
  function revealAll() {
    observer?.disconnect();
    root.classList.remove("motion-ready");
    for (const element of revealTargets) {
      element.classList.remove("reveal-pending", "reveal-visible");
      element.style.removeProperty("--reveal-delay");
    }
  }

  function initReveals() {
    if (reducedMotion.matches || !("IntersectionObserver" in window)) return;
    root.classList.add("motion-ready");
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("reveal-pending");
        entry.target.classList.add("reveal-visible");
        observer.unobserve(entry.target);
      }
    }, { threshold: .08, rootMargin: "0px 0px -24px 0px" });

    for (const element of revealTargets) {
      // Content already visible at startup never flashes out.
      if (element.getBoundingClientRect().top < window.innerHeight - 10) continue;
      element.style.setProperty("--reveal-delay", element.matches(".project-card:nth-child(even), .background-card:nth-child(even)") ? "85ms" : "0ms");
      element.classList.add("reveal-pending");
      observer.observe(element);
      element.addEventListener("focusin", () => {
        element.classList.remove("reveal-pending");
        element.classList.add("reveal-visible");
        observer?.unobserve(element);
      }, { once: true });
    }
  }

  initReveals();
  reducedMotion.addEventListener?.("change", () => {
    revealAll();
    scheduleScroll();
  });
})();
