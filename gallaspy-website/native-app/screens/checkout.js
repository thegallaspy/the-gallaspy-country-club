(() => {
  "use strict";

  const screen = document.getElementById("nativeCheckoutScreen");
  const back = document.getElementById("nativeCheckoutBack");
  const form = document.getElementById("nativeCheckoutForm");
  const pay = document.getElementById("nativeCheckoutPay");
  const message = document.getElementById("nativeCheckoutMessage");

  if (!screen || !back || !form || !pay || !message) return;

  // Legacy entry point delegates to the same server-validated checkout as the bag.
  // Contact, shipping and payment are collected only in secure checkout.
  let opening = false;
  async function openCheckout() {
    if (opening) return;
    opening = true;
    pay.disabled = true;
    try {
      window.showNativeScreen?.("shop");
      const bag = document.getElementById("nativeShopBag");
      const view = document.getElementById("nativeShopViewBag");
      if (bag?.hidden && view) view.click();
      if (typeof window.gallaspyStartSecureShopCheckout !== "function")
        throw new Error("Unable to open secure checkout. Return to the shopping bag.");
      await window.gallaspyStartSecureShopCheckout();
    } catch (error) {
      const bagMessage = document.getElementById("nativeShopBagMessage");
      (bagMessage || message).textContent = error instanceof Error ? error.message : "Unable to open secure checkout.";
    } finally {
      opening = false;
      pay.disabled = false;
    }
  }
  back.addEventListener("click", () => window.showNativeScreen?.("shop"));
  form.addEventListener("submit", event => {
    event.preventDefault();
    void openCheckout();
  });
  window.openNativeCheckout = openCheckout;
})();
