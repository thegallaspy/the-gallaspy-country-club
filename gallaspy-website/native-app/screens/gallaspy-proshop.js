(() => {
  "use strict";
  const screen = document.getElementById("nativeShopScreen");
  const content = document.getElementById("nativeContent");
  if (!screen || !content) return;
  screen.dataset.proshopReady = "true";

  let played = false;
  window.playGallaspyShopEntrance = () => {
    if (played || screen.hidden) return;
    played = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const entrance = document.createElement("div");
    entrance.className = "shop-entrance";
    entrance.setAttribute("aria-hidden", "true");
    entrance.innerHTML = `
      <div class="shop-entrance-doorway">
        <div class="shop-entrance-panel shop-entrance-panel-left"></div>
        <div class="shop-entrance-panel shop-entrance-panel-right"></div>
      </div>
      <img src="./assets/falcon-G.png" alt="" class="shop-entrance-crest">
    `;

    const wasInert = screen.inert;
    const observer = new MutationObserver(() => {
      if (screen.hidden) finish();
    });

    function position() {
      const bounds = content.getBoundingClientRect();
      entrance.style.top = bounds.top + "px";
      entrance.style.left = bounds.left + "px";
      entrance.style.width = bounds.width + "px";
      entrance.style.height = bounds.height + "px";
    }

    function finish() {
      clearTimeout(fallback);
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("pagehide", finish);
      entrance.remove();
      screen.inert = wasInert;
    }

    screen.inert = true;
    position();
    content.after(entrance);
    observer.observe(screen, { attributes: true, attributeFilter: ["hidden"] });
    window.addEventListener("resize", position);
    window.addEventListener("pagehide", finish, { once: true });
    const fallback = setTimeout(finish, 660);
    entrance.addEventListener("animationend", event => {
      if (event.target === entrance) finish();
    });
  };
})();
