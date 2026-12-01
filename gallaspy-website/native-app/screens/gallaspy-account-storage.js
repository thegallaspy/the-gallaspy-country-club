/* GALLASPY V3.39 — Account-specific personal storage. */
(function (root) {
  "use strict";

  const PREFIX = "gallaspy-account-v1:";
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function createAccountStorage(storage, accountId) {
    if (!storage || typeof accountId !== "string" ||
        !UUID.test(accountId)) {
      throw new Error("A verified golfer account is required.");
    }

    const owner = accountId.toLowerCase();

    function key(name) {
      if (typeof name !== "string" ||
          !/^[a-z0-9][a-z0-9._-]{0,119}$/i.test(name)) {
        throw new Error("Invalid personal storage key.");
      }

      return PREFIX + owner + ":" + name;
    }

    return Object.freeze({
      owner,

      getItem(name) {
        return storage.getItem(key(name));
      },

      setItem(name, value) {
        storage.setItem(key(name), String(value));
      },

      removeItem(name) {
        storage.removeItem(key(name));
      },

      readJSON(name, fallback = null) {
        const raw = storage.getItem(key(name));

        if (raw === null) return fallback;

        return JSON.parse(raw);
      },

      writeJSON(name, value) {
        const encoded = JSON.stringify(value);

        if (encoded === undefined) {
          throw new Error("Invalid personal data.");
        }

        storage.setItem(key(name), encoded);
      }
    });
  }

  async function openVerifiedStorage(auth, storage) {
    const result = await auth?.getUser?.();
    const user = result?.data?.user;

    if (result?.error || !user?.id || user.is_anonymous) {
      throw new Error("Sign in to access your personal golf records.");
    }

    return createAccountStorage(storage, user.id);
  }

  const api = Object.freeze({
    createAccountStorage,
    openVerifiedStorage
  });

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.GallaspyAccountStorage = api;
  }
})(globalThis);
