import { animate, inView, press } from "https://cdn.jsdelivr.net/npm/motion@12.23.24/+esm";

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
    inView(groups, element => {
      const index = groups.indexOf(element);
      animate(element, { opacity: [0, 1], y: [12, 0], scale: [.99, 1] }, {
        duration: .46,
        delay: Math.max(0, index) * .045,
        easing: [0.22, 1, 0.36, 1]
      });
      element.classList.add("ui-in-view");
    }, { amount: .12 });
  } else {
    groups.forEach(group => group.classList.add("ui-in-view"));
  }

  // Press feedback starts immediately on pointer-down, then releases softly.
  const wiredButtons = new WeakSet();
  const wirePress = root => {
    root.querySelectorAll("#sidebar button").forEach(button => {
      if (wiredButtons.has(button) || button.disabled) return;
      wiredButtons.add(button);
      press(button, () => {
        animate(button, { scale: .965, y: 1.5 }, {
          duration: .09,
          easing: [0.2, 0.8, 0.2, 1]
        });
        return () => animate(button, { scale: 1, y: 0 }, {
          duration: .19,
          easing: [0.22, 1, 0.36, 1]
        });
      });
    });
  };
  const sidebarForPress = document.getElementById("sidebar");
  if (sidebarForPress) {
    wirePress(sidebarForPress);
    const buttonObserver = new MutationObserver(() => wirePress(sidebarForPress));
    buttonObserver.observe(sidebarForPress, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"]
    });
  }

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
        animate(button, { scale: [.985, 1] }, { duration: .18, easing: [0.22, 1, 0.36, 1] });
      }
    }
  });
  const sidebar = document.getElementById("sidebar");
  if (sidebar) {
    selectionObserver.observe(sidebar, {
      attributes: true,
      attributeFilter: ["class"],
      subtree: true
    });
  }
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
