(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const message = $("myMembershipMessage");
  const status = $("myMembershipStatus");
  const number = $("myMembershipNumber");
  const type = $("myMembershipType");
  const founder = $("myMembershipFounder");
  const recurringDues = $("myMembershipRecurringDues");
  const periodEnd = $("myMembershipPeriodEnd");
  const renewal = $("myMembershipRenewal");
  const benefitsMessage = $("myMembershipBenefitsMessage");

  if (!message || !status || !number || !type || !founder) return;

  let requestVersion = 0;
  let membershipDestination = "/membership";

  function display({
    text,
    membershipStatus = "NOT VERIFIED",
    membershipNumber = "—",
    membershipType = "—",
    founderNumber = "—",
    billing = null,
    verified = false,
    isFounder = false,
    benefitsText = "Sign in to check your membership benefits."
  }) {
    message.textContent = text;

    $("myMembershipSection")?.classList.toggle(
      "my-founder-account", isFounder === true
    );

    $("myPlayerIdentity")?.classList.toggle(
      "my-founder-account", isFounder === true
    );

    const heading = $("nativeMyGallaspyScreen")
      ?.querySelector(".my-heading .intro-label");

    if (heading) heading.textContent = isFounder
      ? "THE GALLASPY / FOUNDER HQ"
      : "THE GALLASPY / PLAYER HQ";

    const eyebrow = $("myPlayerIdentity")
      ?.querySelector(".my-identity-eyebrow");

    if (eyebrow) eyebrow.textContent = isFounder
      ? "OFFICIAL FOUNDER CREDENTIAL"
      : "GALLASPY PLAYER ID";
    status.textContent = membershipStatus;
    $("myMembershipSection")?.classList.toggle(
      "my-app-account-only", membershipStatus === "GALLASPY PLAYER"
    );
    number.textContent = membershipNumber;
    type.textContent = membershipType;
    founder.textContent = founderNumber;
    membershipDestination = verified ? "/my-gallaspy/benefits" : "/membership";
    const action = $("myMembership");
    if (action) action.disabled = membershipStatus === "CHECKING";
    if (action) action.textContent = membershipStatus === "CHECKING" ? "CHECKING CLUB ACCESS…" : membershipStatus === "COULDN’T LOAD MEMBERSHIP" ? "TRY AGAIN" : isFounder
      ? "VIEW EXCLUSIVE COLLECTIONS →"
      : verified
        ? "VIEW MEMBER BENEFITS →"
        : "EXPLORE CLUB MEMBERSHIP →";

    if (isFounder) membershipDestination = "/apparel";

    const validBilling =
      billing &&
      (
        (billing.plan === "monthly" &&
          billing.renewal_amount_cents === 10000) ||
        (billing.plan === "annual" &&
          billing.renewal_amount_cents === 100000)
      );

    const profileNote = $("nativeMyGallaspyScreen")?.querySelector(".my-identity-note");
    if (profileNote) profileNote.hidden = verified;

    const collectionMember = verified && (isFounder || membershipType === "FALCON SOCIETY");
    for (const field of [recurringDues, periodEnd, renewal]) {
      if (field?.parentElement) field.parentElement.hidden = !validBilling || collectionMember;
    }
    const standardOffer = $("myMembershipSection")?.querySelector(".membership-price");
    if (standardOffer) standardOffer.hidden = verified || membershipStatus === "CHECKING";

    if (recurringDues) {
      recurringDues.textContent = validBilling
        ? billing.plan === "annual"
          ? "$1,000 / YEAR"
          : "$100 / MONTH"
        : "—";
    }

    if (periodEnd) {
      const date = validBilling && billing.current_period_end
        ? new Date(billing.current_period_end)
        : null;

      periodEnd.textContent =
        date && Number.isFinite(date.getTime())
          ? new Intl.DateTimeFormat("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              timeZone: "UTC"
            }).format(date)
          : "—";
    }

    if (renewal) {
      renewal.textContent = validBilling
        ? billing.cancel_at_period_end === true
          ? "CANCELLATION SCHEDULED"
          : membershipStatus === "ACTIVE STANDARD MEMBER"
            ? "ENABLED"
            : "CHECK BILLING STATUS"
        : "—";
    }
    if (benefitsMessage) benefitsMessage.textContent = benefitsText;
    window.dispatchEvent(new Event("gallaspy:club-access-updated"));
  }

  function signedOut() {
    requestVersion++;

    display({
      text: "Sign in to check your official club membership."
    });
  }

  async function refresh() {
    const version = ++requestVersion;
    const auth = window.gallaspyAuth;

    if (!auth?.getUser || !auth?.getMembership) {
      display({
        text: "Couldn’t load membership. Try again.",
        membershipStatus: "COULDN’T LOAD MEMBERSHIP"
      });
      return;
    }

    display({
      text: "Checking your official membership record...",
      membershipStatus: "CHECKING"
    });

    try {
      const { data, error } = await auth.getUser();

      if (version !== requestVersion) return;

      if (error) throw error;
      if (!data?.user) {
        signedOut();
        return;
      }

      const result = await auth.getMembership();
      const currentUser = await auth.getUser();
      if (version !== requestVersion) return;
      if (currentUser.error) throw currentUser.error;
      if (currentUser.data?.user?.id !== data.user.id) { signedOut(); return; }

      if (version !== requestVersion) return;

      if (result.success !== true) {
        throw Error("Membership verification unavailable.");
      }

      // An older deployed API may omit the access contract entirely.
      // Never mistake an unverified founder role for a verified nonmember.
      if (typeof result.access?.is_founder !== "boolean") {
        throw Error("Club access verification unavailable.");
      }

      if (result.access.is_founder === true) {
        display({
          text: "Your founding leadership of The Gallaspy Golf Club is verified.",
          membershipStatus: "FOUNDING PRESIDENT",
          membershipType: "FOUNDER",
          verified: true,
          isFounder: true,
          benefitsText: "Founder access includes the Members Locker and Falcon Society Collection."
        });
        return;
      }

      if (!result.membership_found || !result.membership) {
        display({
          text: "Your Gallaspy Player ID is active. Explore membership for priority registration and eligible apparel discounts.",
          membershipStatus: "GALLASPY PLAYER",
          benefitsText: "Official members receive priority registration and discounts on eligible apparel."
        });
        return;
      }

      const membership = result.membership;

      const approved = membership.is_official_member === true;
      const falcon = membership.is_falcon_society_member === true;
      const accessStatus = membership.access_status;

      const membershipLabel = approved
        ? falcon ? "FALCON SOCIETY" : "ACTIVE STANDARD MEMBER"
        : accessStatus === "suspended" ? "SUSPENDED" : "INACTIVE";

      const membershipMessage = approved
        ? falcon
          ? "Welcome to the Founding 100. Your place in Gallaspy history."
          : "Welcome to The Gallaspy Golf Club. Your place is here."
        : accessStatus === "suspended"
          ? "Your membership requires attention. Contact the club for assistance."
          : "Your membership is not currently active.";

      display({
        text: membershipMessage,
        verified: approved,
        billing: falcon ? null : membership.billing,
        membershipStatus: membershipLabel,
        benefitsText: approved ? (falcon ? "Falcon Society membership verified. Exclusive Falcon Society privileges are available." : "Standard membership verified. Enjoy 72-hour priority registration for eligible events and discounts on eligible apparel.") : "Your MyGallaspy account gives you access to the golfing experience. Become an official member to enjoy exclusive club privileges, benefits and opportunities.",
        membershipNumber: approved
          ? membership.membership_number || "—"
          : "—",
        membershipType: approved
          ? falcon ? "FALCON SOCIETY" :
            membership.billing?.plan === "annual"
              ? "STANDARD — ANNUAL"
              : "STANDARD — MONTHLY"
          : "—",
        founderNumber: approved && falcon &&
          Number.isInteger(membership.founder_number)
          ? String(membership.founder_number).padStart(3, "0") + " / 100"
          : "—"
      });
    } catch {
      if (version !== requestVersion) return;

      display({
        text: "Couldn’t load membership. Check your connection and try again.",
        membershipStatus: "COULDN’T LOAD MEMBERSHIP"
      });
    }
  }

  $("myMembership")?.addEventListener("click", () => {
    // The website verifies membership independently. Never activate it client-side.
    if (status.textContent === "COULDN’T LOAD MEMBERSHIP") { void refresh(); return; }
    if (status.textContent === "FOUNDING PRESIDENT") {
      window.showNativeScreen?.("shop");
      return;
    }
    window.openClubRoute?.(membershipDestination);
  });

  window.addEventListener("gallaspy:auth-changed", event => {
    if (event.detail?.signedIn) refresh();
    else signedOut();
  });

  document.addEventListener("visibilitychange",()=>{if(!document.hidden)void refresh();});
  window.addEventListener("pageshow",()=>{void refresh();});
  window.gallaspyMembership = { refresh };

  signedOut();
})();
