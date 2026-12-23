import { animate, inView, stagger } from "https://cdn.jsdelivr.net/npm/motion@12.23.24/+esm";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function setupLottie() {
  const host = document.getElementById("uiLottie");
  if (!host || !window.lottie || reduceMotion) return;
  window.lottie.loadAnimation({
    container: host,
    renderer: "svg",
    loop: true,
    autoplay: true,
    path: "animations/ui-accent.json"
  });
}

function setupMotion() {
  const title = document.querySelector("#tittle h1");
  const display = document.querySelector(".ledFrame");
  const groups = [...document.querySelectorAll("#buttonGroup > div:not(#cursorLabel):not(#cursorLabel2):not(#cursorLabel3)")];

  if (reduceMotion) {
    groups.forEach(group => group.classList.add("ui-in-view"));
    return;
  }

  if (title) {
    animate(title, { opacity: [0, 1], y: [-10, 0] }, { duration: .7, easing: [0.22, 1, 0.36, 1] });
  }
  if (display) {
    animate(display, { opacity: [0, 1], scale: [.985, 1] }, { duration: .8, delay: .08, easing: [0.22, 1, 0.36, 1] });
  }

  if ("IntersectionObserver" in window) {
    inView(groups, elements => {
      animate(elements, { opacity: [0, 1], y: [14, 0] }, {
        duration: .48,
        delay: stagger(.055),
        easing: [0.22, 1, 0.36, 1]
      });
      elements.forEach(element => element.classList.add("ui-in-view"));
    }, { amount: .12 });
  } else {
    groups.forEach(group => group.classList.add("ui-in-view"));
  }

  document.addEventListener("pointerover", event => {
    const button = event.target.closest("#sidebar button");
    if (!button || button.disabled || button.contains(event.relatedTarget)) return;
    animate(button, { y: -2, scale: 1.015 }, { duration: .18, easing: "ease-out" });
  });
  document.addEventListener("pointerout", event => {
    const button = event.target.closest("#sidebar button");
    if (!button || button.contains(event.relatedTarget)) return;
    animate(button, { y: 0, scale: 1 }, { duration: .22, easing: [0.22, 1, 0.36, 1] });
  });

  groups.forEach(group => {
    group.addEventListener("pointermove", event => {
      const rect = group.getBoundingClientRect();
      group.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
      group.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
    }, { passive: true });
  });

  const selectionObserver = new MutationObserver(records => {
    for (const record of records) {
      if (record.type !== "attributes" || record.attributeName !== "class") continue;
      const button = record.target;
      if (button.classList.contains("selected")) {
        animate(button, { scale: [.96, 1.035, 1] }, { duration: .36, easing: [0.22, 1, 0.36, 1] });
      }
    }
  });
  document.querySelectorAll("#sidebar .buttonGroup button, #sidebar .selectGroup button").forEach(button => {
    selectionObserver.observe(button, { attributes: true, attributeFilter: ["class"] });
  });
}

function init() {
  setupLottie();
  setupMotion();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
