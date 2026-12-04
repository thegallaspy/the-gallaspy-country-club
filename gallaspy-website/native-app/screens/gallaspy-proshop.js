(() => {
  "use strict";
  const screen = document.getElementById("nativeShopScreen");
  const content = document.getElementById("nativeContent");
  if (!screen || !content) return;
  screen.dataset.proshopReady = "true";

  let entered = false;
  let entranceVisible = false;
  window.playGallaspyShopEntrance = () => {
    if (entered || entranceVisible || screen.hidden) return;
    entranceVisible = true;

    const entrance = document.createElement("div");
    entrance.className = "shop-entrance";
    entrance.setAttribute("aria-label", "Pro Shop entrance");
    entrance.innerHTML = `
      <div class="shop-entrance-doorway" aria-hidden="true">
        <div class="shop-entrance-panel shop-entrance-panel-left"></div>
        <div class="shop-entrance-panel shop-entrance-panel-right"></div>
      </div>
      <img src="./assets/falcon-G.png" alt="" class="shop-entrance-crest">
      <button type="button" class="shop-entrance-enter">Enter Pro Shop <span aria-hidden="true">→</span></button>
    `;

    const enterButton = entrance.querySelector("button");
    let fallback;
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
      const restoreFocus = !screen.hidden && document.activeElement === enterButton;
      clearTimeout(fallback);
      entranceVisible = false;
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("pagehide", finish);
      entrance.remove();
      screen.inert = wasInert;
      if (restoreFocus) {
        const heading = screen.querySelector(".native-shop-heading-row h2");
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
      }
    }

    screen.inert = true;
    position();
    content.after(entrance);
    observer.observe(screen, { attributes: true, attributeFilter: ["hidden"] });
    window.addEventListener("resize", position);
    window.addEventListener("pagehide", finish, { once: true });
    enterButton.focus({ preventScroll: true });
    enterButton.addEventListener("click", () => {
      entered = true;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finish();
        return;
      }
      enterButton.setAttribute("aria-disabled", "true");
      entrance.dataset.opening = "";
      fallback = setTimeout(finish, 1270);
    }, { once: true });
    entrance.addEventListener("animationend", event => {
      if (event.target === entrance) finish();
    });
  };
})();
