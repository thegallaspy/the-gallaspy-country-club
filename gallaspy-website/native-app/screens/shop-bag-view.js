(() => {
  "use strict";

  const viewButton = document.getElementById("nativeShopViewBag");
  const bagSection = document.getElementById("nativeShopBag");
  const itemsContainer = document.getElementById("nativeShopBagItems");
  const subtotalElement = document.getElementById("nativeShopBagSubtotal");
  const message = document.getElementById("nativeShopBagMessage");
  const checkoutButton = document.getElementById("nativeShopCheckout");

  if (!viewButton || !bagSection || !itemsContainer) return;

  let catalog = [];
  let checkoutInProgress = false;

  const countElement = document.getElementById("nativeShopBagCount");

  function updateBagCount() {
    const items = window.gallaspyShopBag?.getBag() || [];
    const count = items.reduce(
      (total, item) => total + (Number(item.quantity) || 0), 0
    );

    if (countElement) {
      countElement.textContent = String(count);
      countElement.hidden = count === 0;
    }

    viewButton.setAttribute(
      "aria-label",
      count ? `Open shopping bag, ${count} items` : "Open shopping bag"
    );
  }

  updateBagCount();

  const money = amount => "$" + amount.toFixed(2);

  async function loadCatalog() {
    const response = await fetch("./data/apparel-catalog.json");
    if (!response.ok) throw new Error("Catalog unavailable");
    const data = await response.json();
    if (!Array.isArray(data.products)) {
      throw new Error("Invalid catalog");
    }
    catalog = data.products;
  }

  function renderBag() {
    itemsContainer.replaceChildren();

    const items = window.gallaspyShopBag?.getBag() || [];
    let subtotal = 0;

    if (checkoutButton) {
      checkoutButton.disabled =
        checkoutInProgress || items.length === 0;
    }

    if (!items.length) {
      const empty = document.createElement("p");
      empty.textContent = "Your shopping bag is empty.";
      itemsContainer.append(empty);
    }

    for (const item of items) {
      const product = catalog.find(p => p.slug === item.slug);

      const normalizedSize =
        item.size === "OneSize" ? "One Size" : item.size;

      const validSize =
        product?.sizes?.includes(item.size) ||
        product?.sizes?.includes(normalizedSize);

      if (!product || !validSize) {
        const unavailable = document.createElement("div");
        unavailable.className = "native-shop-bag-item";

        const notice = document.createElement("p");
        notice.textContent =
          "This item is no longer available in the selected size.";

        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "REMOVE ITEM";
        remove.onclick = () => {
          window.gallaspyShopBag.updateQuantity(
            item.slug, item.size, 0
          );
          renderBag();
        };

        unavailable.append(notice, remove);
        itemsContainer.append(unavailable);
        if (checkoutButton) checkoutButton.disabled = true;
        continue;
      }

      const price = Number(product.price.replace(/[^0-9.]/g, ""));
      if (!Number.isFinite(price)) continue;

      subtotal += price * item.quantity;

      const row = document.createElement("article");
      row.className = "native-shop-bag-item";

      const image = document.createElement("img");
      image.src = "https://thegallaspy.com" + product.image;
      image.alt = product.name;

      const details = document.createElement("div");

      const name = document.createElement("strong");
      name.textContent = product.name;

      const variant = document.createElement("p");
      variant.textContent = product.color + " · " + normalizedSize;

      const total = document.createElement("p");
      total.textContent = money(price * item.quantity);

      const quantity = document.createElement("div");
      quantity.className = "gg335-quantity";
      quantity.setAttribute("role", "group");
      quantity.setAttribute("aria-label", "Quantity for " + product.name);
      const count = document.createElement("span");
      count.textContent = String(item.quantity);
      count.setAttribute("aria-label", "Quantity " + item.quantity);
      function step(delta, label, symbol) {
        const control = document.createElement("button");
        control.type = "button";
        control.textContent = symbol;
        control.setAttribute("aria-label", label + " " + product.name);
        const next = item.quantity + delta;
        control.disabled = next < 1 || next > 10;
        control.onclick = () => {
          if (control.disabled) return;
          if (!window.gallaspyShopBag.updateQuantity(item.slug, item.size, next)) {
            message.textContent = "Unable to update quantity.";
          }
          renderBag();
        };
        return control;
      }
      quantity.append(step(-1, "Decrease quantity for", "−"), count, step(1, "Increase quantity for", "+"));

      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "REMOVE";
      remove.onclick = () => {
        window.gallaspyShopBag.updateQuantity(item.slug, item.size, 0);
      };

      details.append(name, variant, total, quantity, remove);
      row.append(image, details);
      itemsContainer.append(row);
    }

    subtotalElement.textContent = money(subtotal);
  }

  function prepareCheckoutItems() {
    const bag = window.gallaspyShopBag?.getBag() || [];
    if (!bag.length) throw new Error("Your shopping bag is empty.");

    return bag.map(item => {
      const product = catalog.find(p => p.slug === item.slug);
      const size = item.size === "OneSize" ? "One Size" : item.size;
      const validSize = product?.sizes?.includes(item.size) ||
        product?.sizes?.includes(size);

      if (!product || !validSize ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 || item.quantity > 10) {
        throw new Error("Review the items in your shopping bag.");
      }

      return { slug: item.slug, size, quantity: item.quantity };
    });
  }

  async function createCheckoutSession() {
    if (!navigator.onLine) {
      throw new Error("Connect to the internet to check out.");
    }

    if (!catalog.length) await loadCatalog();
    const items = prepareCheckoutItems();

    const accessToken =
      await window.gallaspyAuth?.getCheckoutAccessToken?.();

    const response = await fetch(
      "https://thegallaspy.com/api/apparel/native-checkout",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken
            ? { Authorization: "Bearer " + accessToken }
            : {}),
        },
        body: JSON.stringify({ items }),
      }
    );

    const data = await response.json();

    if (!response.ok || data.success !== true ||
        !/^[a-f0-9]{64}$/.test(data.token || "")) {
      throw new Error(data.error || "Unable to start checkout.");
    }

    return data.token;
  }

  async function startSecureCheckout() {
      if (!checkoutButton || checkoutInProgress) return;
      if (!(window.gallaspyShopBag?.getBag() || []).length) {
        message.textContent = "Your shopping bag is empty.";
        return;
      }

      checkoutInProgress = true;
      checkoutButton.disabled = true;
      message.textContent = "Preparing secure checkout...";

      try {
        const browser = window.Capacitor?.Plugins?.Browser;
        if (window.Capacitor?.isNativePlatform?.() && !browser?.open) {
          throw new Error("Secure checkout could not be opened.");
        }
        const token = await createCheckoutSession();
        const url = new URL("https://thegallaspy.com/apparel/checkout");
        url.searchParams.set("nativeCheckout", token);
        if (window.Capacitor?.isNativePlatform?.()) {
          await browser.open({ url: url.href });
        } else {
          window.location.assign(url.href);
        }
        message.textContent = "";
      } catch (error) {
        console.error("Native checkout error:", error);
        message.textContent =
          error instanceof Error
            ? error.message
            : "Unable to start checkout.";
      } finally {
        checkoutInProgress = false;
        renderBag();
      }
  }

  window.gallaspyStartSecureShopCheckout = startSecureCheckout;
  if (checkoutButton) checkoutButton.addEventListener("click", startSecureCheckout);

  viewButton.addEventListener("click", async () => {
    if (!catalog.length) {
      try {
        await loadCatalog();
      } catch {
        message.textContent = "Unable to load your shopping bag.";
        return;
      }
    }

    bagSection.hidden = !bagSection.hidden;
    viewButton.setAttribute(
      "aria-expanded", String(!bagSection.hidden)
    );

    if (!bagSection.hidden) {
      bagSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    if (!bagSection.hidden) renderBag();
  });

  window.addEventListener("gallaspy:bag-updated", () => {
    updateBagCount();
    if (!bagSection.hidden && catalog.length) renderBag();
  });
})();
