(() => {
  "use strict";

  const grid = document.getElementById("nativeShopGrid");
  const status = document.getElementById("nativeShopStatus");
  const filters = document.querySelectorAll("[data-shop-category]");

  if (!grid || !status) return;

  const detail = document.getElementById("nativeShopDetail");
  const back = document.getElementById("nativeShopBack");
  const filterBar = document.querySelector(".native-shop-filters");
  const colorFilter = document.getElementById("nativeShopColor");
  const shopHeading = document.querySelector("#nativeShopScreen > .my-heading");
  const memberCollections = document.getElementById("nativeShopMemberCollections");
  const memberEntry = document.querySelector("#nativeShopScreen .native-shop-member-entry");

  function showCollection() {
    detail.hidden = true;
    grid.hidden = false;
    filterBar.hidden = false;
    if (colorFilter) colorFilter.parentElement.hidden = false;
    if (shopHeading) shopHeading.hidden = false;
    if (memberEntry) memberEntry.hidden = false;
    if (memberCollections) memberCollections.hidden = true;
  }

  function openProduct(product) {
    if (!detail) return;

    const image = document.getElementById("nativeShopDetailImage");
    image.src = "https://thegallaspy.com" + product.image;
    image.alt = product.name + " — " + product.color;

    document.getElementById("nativeShopDetailName").textContent = product.name;
    document.getElementById("nativeShopDetailColor").textContent = product.color;
    document.getElementById("nativeShopDetailPrice").textContent = product.price;

    const sizeSelect = document.getElementById("nativeShopSize");
    const quantitySelect = document.getElementById("nativeShopQuantity");
    const addButton = document.getElementById("nativeShopAddToBag");

    if (sizeSelect) {
      sizeSelect.replaceChildren();

      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "SELECT YOUR SIZE";
      placeholder.disabled = true;
      placeholder.selected = true;
      sizeSelect.append(placeholder);

      for (const size of product.sizes || []) {
        const option = document.createElement("option");
        option.value = size;
        option.textContent = size;
        sizeSelect.append(option);
      }

      if (product.sizes?.length === 1) {
        sizeSelect.value = product.sizes[0];
      }
    }

    if (quantitySelect) {
      quantitySelect.value = "1";
    }

    if (addButton) {
      addButton.disabled = true;
      addButton.textContent = "ADD TO BAG";

      const updateButton = () => {
        addButton.disabled = !(
          sizeSelect?.value &&
          product.sizes?.includes(sizeSelect.value)
        );
      };

      sizeSelect.onchange = () => {
        addButton.textContent = "ADD TO BAG";
        updateButton();
      };

      if (quantitySelect) {
        quantitySelect.onchange = () => {
          addButton.textContent = "ADD TO BAG";
          updateButton();
        };
      }

      addButton.onclick = () => {
        const size = sizeSelect?.value;
        const quantity = Number(quantitySelect?.value);

        if (!product.sizes?.includes(size)) return;

        const added = window.gallaspyShopBag?.addItem(
          product,
          size,
          quantity
        );

        if (added) {
          addButton.textContent = "ADDED TO BAG ✓";
        } else {
          addButton.textContent = "UNABLE TO ADD ITEM";
        }
      };

      updateButton();
    }

    grid.hidden = true;
    filterBar.hidden = true;
    if (colorFilter) colorFilter.parentElement.hidden = true;
    if (shopHeading) shopHeading.hidden = true;
    if (memberEntry) memberEntry.hidden = true;
    if (memberCollections) memberCollections.hidden = true;
    detail.hidden = false;
    detail.scrollIntoView({ behavior: "instant", block: "start" });
    back.focus({ preventScroll: true });
  }

  back?.addEventListener("click", () => {
    showCollection();
    document.getElementById("nativeShopCatalog")
      ?.scrollIntoView({ behavior: "instant", block: "start" });
    grid.querySelector("[data-shop-selected]")
      ?.focus({ preventScroll: true });
  });

  const screen = grid.closest("#nativeShopScreen");
  const landingStatus = document.createElement("p");
  landingStatus.setAttribute("role", "status");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "Retry collection";
  retry.hidden = true;
  const landingRetry = retry.cloneNode(true);
  status.after(retry);
  screen.querySelector(".shop-landing-categories").after(landingStatus, landingRetry);

  let catalogState = "idle";
  let products = [];
  let category = "men";

  function render() {
    if (catalogState !== "ready") return;
    grid.replaceChildren();

    const selected = products.filter(
      product => product.collection === category && (!colorFilter || colorFilter.value === "all" || product.color === colorFilter.value)
    );

    for (const product of selected) {
      const card = document.createElement("article");
      card.className = "native-shop-product";

      const image = document.createElement("img");
      image.className = "native-shop-cutout";
      image.src = "https://thegallaspy.com" + product.image;
      image.alt = product.name + " — " + product.color;
      image.loading = "lazy";

      const info = document.createElement("div");
      info.className = "native-shop-product-info";

      const name = document.createElement("h4");
      name.textContent = product.name;

      const color = document.createElement("p");
      color.textContent = product.color;

      const price = document.createElement("strong");
      price.textContent = product.price;

      info.append(name, color, price);
      card.append(image, info);
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", "View " + product.color + " " + product.name);

      card.addEventListener("click", () => {
        grid.querySelectorAll("[data-shop-selected]").forEach(item => {
          item.removeAttribute("data-shop-selected");
        });
        card.setAttribute("data-shop-selected", "");
        openProduct(product);
      });

      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          card.click();
        }
      });

      grid.append(card);
    }

    status.textContent = selected.length
      ? selected.length + " products"
      : "No products match these filters.";
  }

  filters.forEach(button => {
    button.addEventListener("click", () => {
      category = button.dataset.shopCategory;

      filters.forEach(filter => {
        filter.setAttribute(
          "aria-pressed",
          String(filter === button)
        );
      });

      render();
    });
  });
  colorFilter?.addEventListener("change", render);

  async function loadCatalog() {
    if (catalogState === "loading" || catalogState === "ready") return;
    catalogState = "loading";
    screen.dataset.catalogLoading = "";
    grid.setAttribute("aria-busy", "true");
    retry.hidden = landingRetry.hidden = true;
    status.textContent = landingStatus.textContent = "Loading The Gallaspy Collection…";
    grid.innerHTML = ('<article class="native-shop-product shop-card-skeleton" aria-hidden="true">' +
      '<div class="shop-skeleton-photo"></div><div class="native-shop-product-info">' +
      '<span></span><span></span><span></span></div></article>').repeat(4);

    try {
      const response = await fetch("./data/apparel-catalog.json");

      if (!response.ok) {
        throw new Error("Catalog unavailable.");
      }

      const catalog = await response.json();

      if (!Array.isArray(catalog.products)) {
        throw new Error("Invalid catalog.");
      }

      products = catalog.products;
      catalogState = "ready";
      landingStatus.textContent = "";
      render();
    } catch (error) {
      catalogState = "error";
      grid.replaceChildren();
      retry.hidden = landingRetry.hidden = false;
      status.textContent = landingStatus.textContent =
        "Unable to load the collection. Check your connection and retry.";
      console.error("Native shop catalog:", error);
    } finally {
      delete screen.dataset.catalogLoading;
      grid.removeAttribute("aria-busy");
    }
  }


  document.getElementById("nativeShopOpenCollection")
    ?.addEventListener("click", () => {
      showCollection();
      document.getElementById("nativeShopCatalog")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

  retry.addEventListener("click", loadCatalog);
  landingRetry.addEventListener("click", loadCatalog);

  window.gallaspyShopCatalog = {
    load() {
      if (catalogState === "idle") void loadCatalog();
    },
    open(productSlug) {
      const product = products.find(item => item.slug === productSlug);
      if (!product) return false;
      openProduct(product);
      return true;
    }
  };

  loadCatalog();
})();
