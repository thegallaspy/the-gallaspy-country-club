(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  const tabs = {
    find: $("foursomeFind"),
    host: $("foursomeHost"),
    mine: $("foursomeMine")
  };

  const panels = {
    find: $("foursomeBrowse"),
    host: $("foursomeHostForm"),
    mine: $("foursomeMyRounds")
  };

  const message = $("foursomeMessage");
  const calendar = $("playGolfCalendar");

  if (Object.values(tabs).some(value => !value) ||
      Object.values(panels).some(value => !value)) return;

  function showPanel(selected) {
    document.getElementById("playFoursomes").dataset.workflow = selected;
    if (calendar) calendar.hidden = selected !== "mine";
    Object.entries(panels).forEach(([key, panel]) => {
      panel.hidden = key !== selected;
    });

    Object.entries(tabs).forEach(([key, button]) => {
      const active = key === selected;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    if (message) message.textContent = "";
  }

  Object.entries(tabs).forEach(([key, button]) => {
    button.addEventListener("click", () => showPanel(key));
  });



  // gallaspy-host-experience-v1
  // Presentation improvements only. Existing API behavior is unchanged.
  const hostingForm = $("foursomeHostForm");
  const hostingDate = $("foursomeDate");

  if (hostingForm) {
    const intro = document.createElement("div");
    intro.className = "gallaspy-host-intro";

    const heading = document.createElement("h3");
    heading.textContent = "HOST YOUR NEXT ROUND.";

    const description = document.createElement("p");
    description.textContent =
      "Arrange your tee time and green fees with the course. Invite golfers here.";

    const rewards = document.createElement("p");
    rewards.textContent = "+200 Club Points for hosting an approved round after verified completion.";

    intro.append(heading, description, rewards);
    hostingForm.prepend(intro);
  }

  function updateHostingMinimumDate() {
    if (!hostingDate) return;

    const current = new Date();
    const localDate = [
      current.getFullYear(),
      String(current.getMonth() + 1).padStart(2, "0"),
      String(current.getDate()).padStart(2, "0")
    ].join("-");

    hostingDate.min = localDate;
  }

  updateHostingMinimumDate();

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateHostingMinimumDate();
  });

  const hostForm = $("foursomeHostForm");

  const profileFields = $("foursomePlayerProfile");
  let returnToHost = false;
  let publishingRound=false,step=0;
  const groups=[['foursomeCourse'],['foursomeDate','foursomeTime'],['foursomePlayersNeeded','foursomeStyle']];
  const wizard=document.createElement('div');wizard.className='gg313-wizard';
  const caption=document.createElement('p');caption.setAttribute('aria-live','polite');
  const previous=document.createElement('button');previous.type='button';previous.textContent='← Back';
  const next=document.createElement('button');next.type='button';next.textContent='Continue →';
  const hostFields = hostForm.querySelector('.play-fields');
  caption.className = 'golf-host-step';
  hostFields.before(caption);
  wizard.append(previous,next);
  hostFields.after(wizard);
  const publishButton=hostForm.querySelector('button[type="submit"]');
  function showStep(n){step=n;caption.textContent=`STEP ${n+1} / 3 · ${['COURSE','DATE & TEE TIME','OPEN SPOTS & FORMAT'][n]}`;for(const [j,ids] of groups.entries())for(const id of ids)$(id).closest('label').hidden=j!==n;previous.hidden=n===0;next.hidden=n===2;publishButton.hidden=n!==2;}
  previous.addEventListener('click',()=>{if(!publishingRound)showStep(Math.max(0,step-1));});
  next.addEventListener('click',()=>{if(groups[step].every(id=>$(id).reportValidity())){showStep(Math.min(2,step+1));$(groups[step][0]).focus();}});
  showStep(0);
  hostForm.addEventListener('keydown',event=>{if(event.key==='Enter'&&step!==2&&event.target.matches('input')){event.preventDefault();next.click();}});


  window.addEventListener("gallaspy:auth-changed", event => {
    if (!returnToHost || !event.detail?.signedIn) return;
    returnToHost = false;
    window.openGallaspyPlayFeature?.("playFoursomes");
    showPanel("host");
    if (message) message.textContent = "You’re signed in. Review your round and publish it when ready.";
  });

  hostForm.addEventListener("submit", async event => {
    event.preventDefault();

    const submitButton = hostForm.querySelector('button[type="submit"]');

    if(publishingRound)return;
    if(step!==2){next.click();return;}
    for(const [j,ids] of groups.entries())for(const id of ids)if(!$(id).checkValidity()){showStep(j);$(id).reportValidity();return;}
    if (!hostForm.reportValidity()) return;

    if (!window.gallaspyAuth?.foursomeRequest) {
      if (message) message.textContent = "Sign-in service is not ready.";
      return;
    }

    const course = $("foursomeCourse").value.trim();
    const date = $("foursomeDate").value;
    const time = $("foursomeTime").value;
    const style = $("foursomeStyle").value;
    const maxPlayers = Number($("foursomePlayersNeeded").value) + 1;

    publishingRound=true;previous.disabled=true;next.disabled=true;
    submitButton.disabled = true;
    submitButton.textContent = "CREATING ROUND...";

    if (message) message.textContent = "Publishing your round...";

    try {
      const auth = window.gallaspyAuth;
      const token = await auth.getCheckoutAccessToken();
      if (!token) {
        returnToHost = true;
        window.showNativeScreen?.("my-gallaspy");
        $("myAuthEmail")?.focus();
        return;
      }

      const player = await auth.getPlayer();
      if (!player.player_found) {
        if (profileFields.hidden) {
          profileFields.hidden = false;
          profileFields.disabled = false;
          $("foursomePlayerFirst").focus();
          if (message) message.textContent = "Add your name to set up your player profile and publish.";
          return;
        }

        const response = await fetch("https://thegallaspy.com/api/mobile/player", {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          body: JSON.stringify({
            first_name: $("foursomePlayerFirst").value,
            last_name: $("foursomePlayerLast").value
          })
        });
        const result = await response.json();
        if (!response.ok || !result.player_found) {
          throw new Error(result.error || "Could not set up your player profile.");
        }
      }

      profileFields.hidden = true;
      profileFields.disabled = true;
      const result = await window.gallaspyWorkflow.publish(auth, {
        course_name: course,
        round_date: date,
        tee_time: time,
        playing_style: style,
        max_players: maxPlayers
      });

      hostForm.reset();showStep(0);
      window.dispatchEvent(new Event("gallaspy:round-schedule-changed"));

      if (message) {
        message.textContent = "Your round has been created successfully.";
      }

      // gallaspy-host-post-create-mine-v1
      // A new host should immediately see their own round.
      showPanel("mine");
      await loadMyFoursomes();

      if (message) {
        message.textContent =
          result.reused ? "This tee time is already published. Manage it in MY ROUNDS." : "Round published. Manage your round and join requests in MY ROUNDS.";
        if (result.foursome?.id) {
          const url = new URL("https://thegallaspy.com/host-a-round");
          url.searchParams.set("round", result.foursome.id);
          url.hash = "open-rounds";
          const share = document.createElement("button");
          share.type = "button";
          share.textContent = "Share round";
          share.addEventListener("click", async () => {
            try {
              if (navigator.share) {
                await navigator.share({ title: "Join my Gallaspy round", url: url.href });
              } else {
                await navigator.clipboard.writeText(url.href);
                share.textContent = "Round link copied";
              }
            } catch (error) {
              if (error.name !== "AbortError") {
                message.textContent = url.href;
              }
            }
          });
          message.append(" ", share);
        }
      }
    } catch (error) {
      if (message) {
        message.textContent =
          error.message || "Unable to create your round.";
      }
    } finally {
      publishingRound=false;previous.disabled=false;next.disabled=false;
      submitButton.disabled = false;
      submitButton.textContent = "HOST A ROUND →";
    }
  });


  const listings = $("foursomeListings");

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  // gallaspy-golf-partners-empty-v1
  // Reuse existing tab handlers; never create separate hosting logic.
  function makeEmptyAction(label, targetTab) {
    const button = element(
      "button",
      label,
      "foursome-empty-action"
    );

    button.type = "button";

    button.addEventListener("click", () => {
      targetTab.click();
    });

    return button;
  }

  function formatDate(date) {
    const parsed = new Date(date + "T12:00:00");
    return Number.isNaN(parsed.getTime())
      ? date
      : parsed.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric"
        });
  }

  function formatTime(time) {
    const match = String(time).match(/^(\d{2}):(\d{2})/);
    if (!match) return time;

    const hour = Number(match[1]);
    return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? "PM" : "AM"}`;
  }

  const styles = {
    social: "SOCIAL / CASUAL",
    beginner: "BEGINNER FRIENDLY",
    competitive: "COMPETITIVE",
    all: "ALL SKILL LEVELS"
  };

  const filterCourse = $("foursomeSearchCourse");
  const filterStyle = $("foursomeSearchStyle");
  const filterDate = $("foursomeSearchDate");
  const filterCount = $("foursomeFilterCount");
  // Keep native date/time inputs; the hint and icon are presentation only.
  const dateControls = [];
  for (const [id,hint] of [["foursomeSearchDate","Any date"],["foursomeDate","Select date"],["foursomeTime","Select time"]]) {
    const input = $(id);
    if (!input) continue;
    const wrapper = document.createElement("span");
    wrapper.className = "gg-date-control";
    input.before(wrapper);
    const label = document.createElement("span");
    label.className = "gg-date-hint";
    label.textContent = hint;
    label.setAttribute("aria-hidden","true");
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 24 24");
    svg.setAttribute("aria-hidden","true");
    const path = document.createElementNS(svg.namespaceURI,"path");
    path.setAttribute("d",id==="foursomeTime"?"M12 6v6l4 2 M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20":"M4 5h16v16H4z M7 2v6 M17 2v6 M4 10h16");
    path.setAttribute("stroke-width","1.8");
    svg.append(path);
    wrapper.append(input,label,svg);
    const sync = () => {wrapper.dataset.filled = String(Boolean(input.value));};
    input.addEventListener("input",sync);
    input.addEventListener("change",sync);
    input.form?.addEventListener("reset",()=>setTimeout(sync,0));
    dateControls.push(sync);
    sync();
  }
  let pendingInvitedRound = null;
  window.gallaspyOpenRoundInvite = function (roundId) {
    if (typeof roundId !== "string" || !/^[0-9a-f]{8}-[0-9a-f-]{27,40}$/i.test(roundId)) return false;
    pendingInvitedRound = roundId.toLowerCase();
    window.openGallaspyPlayFeature?.("playFoursomes");
    showPanel("find");
    if (filterCourse) filterCourse.value = "";
    if (filterStyle) filterStyle.value = "";
    if (filterDate) filterDate.value = "";
    dateControls.forEach(sync=>sync());
    void loadFoursomes();
    return true;
  };

  function applyFilters() {
    const cards = [...(listings?.querySelectorAll("[data-round-course]") || [])];
    let visible = 0;
    for (const card of cards) {
      const matches = card.dataset.roundCourse.includes((filterCourse?.value || "").trim().toLowerCase()) &&
        (!filterStyle?.value || card.dataset.roundStyle === filterStyle.value) &&
        (!filterDate?.value || card.dataset.roundDate === filterDate.value);
      card.hidden = !matches;
      if (matches) visible++;
    }
    if (filterCount) filterCount.textContent = cards.length ? `${visible} of ${cards.length} listed rounds` : "";
    listings?.querySelector(".gg-no-filter-matches")?.remove();
    if (cards.length && visible === 0) {
      const empty = element("div", undefined, "gg-no-filter-matches");
      const clear = element("button","CLEAR FILTERS");
      clear.type = "button";
      clear.addEventListener("click",()=> $("foursomeClearFilters")?.click());
      empty.append(element("p","No rounds match your filters."),clear);
      listings.append(empty);
    }
    dateControls.forEach(sync=>sync());
  }
  [filterCourse, filterStyle, filterDate].forEach(control => control?.addEventListener("input", applyFilters));
  $("foursomeClearFilters")?.addEventListener("click", () => {
    [filterCourse, filterStyle, filterDate].forEach(control => { if (control) control.value = ""; });
    applyFilters();
  });

  async function loadFoursomes() {
    if (!listings) return;
    if (filterCount) filterCount.textContent = "";

    listings.replaceChildren(
      element("p", "Loading available rounds…", "gg-schedule-loading")
    );

    try {
      if (!window.gallaspyAuth?.foursomeRequest) {
        throw new Error("Sign-in service is not ready.");
      }

      const result = await window.gallaspyAuth.foursomeRequest();

      listings.replaceChildren();

      const refresh = element("button", "REFRESH");
      refresh.type = "button";
      refresh.addEventListener("click", loadFoursomes);
      listings.append(refresh);

      if (!Array.isArray(result.foursomes)) throw Error("Invalid round list");
      const rounds = result.foursomes;

      if (!rounds.length) {
        listings.append(
          element(
            "p",
            "No upcoming rounds. Host a round to get your group together."
          ),
          makeEmptyAction(
            "HOST A ROUND →",
            tabs.host
          )
        );
        return;
      }

      for (const round of rounds) {
        const card = element("article", undefined, "foursome-card");
        card.dataset.roundId = String(round.id || "").toLowerCase();
        card.dataset.roundCourse = String(round.course_name || "").toLowerCase();
        card.dataset.roundStyle = String(round.playing_style || "");
        card.dataset.roundDate = String(round.round_date || "");

        card.append(
          element("h4", round.course_name || "Golf Round"),
          element("p", [formatDate(round.round_date), formatTime(round.tee_time)].filter(Boolean).join(" · "), "gg-round-tee-time"),
          element("p", styles[round.playing_style] || "GOLF ROUND", "gg-round-style")
        );

        const isHost = round.host_player_id === result.player_id;
        const spotsLeft = Number(round.spots_left);
        const isFull =
          round.status !== "open" ||
          !Number.isFinite(spotsLeft) ||
          spotsLeft <= 0;

        card.append(
          element(
            "span",
            isHost
              ? "YOUR ROUND"
              : isFull
                ? "FULL"
                : spotsLeft + (spotsLeft === 1
                    ? " SPOT LEFT"
                    : " SPOTS LEFT"),
            "foursome-spots"
          )
        );

        const requestStatus = round.my_request_status;
        const requestLabels = {pending:"AWAITING HOST APPROVAL",approved:"PLACE CONFIRMED",declined:"REQUEST DECLINED",cancelled:"REQUEST CANCELLED"};
        if (isHost || requestStatus) {
          const button = element("button", isHost ? "MANAGE YOUR ROUND →" : (requestLabels[requestStatus] || "REQUEST RECORDED") + " →");
          button.type = "button";
          button.addEventListener("click", () => tabs.mine.click());
          card.append(button);
        } else if (!isFull) {
          const button = element("button", "Request to join →", "gg-round-primary");
          button.type = "button";

          button.addEventListener("click", async () => {
            button.disabled = true;
            button.textContent = "SENDING REQUEST...";

            try {
              await window.gallaspyAuth.foursomeRequest(
                "/request",
                "POST",
                { foursome_id: round.id }
              );

              button.textContent = "AWAITING HOST APPROVAL";
              window.dispatchEvent(new Event("gallaspy:round-schedule-changed"));
              if (message) {
                message.textContent = "Your request has been sent to the host.";
              }
            } catch (error) {
              button.disabled = false;
              button.textContent = "REQUEST TO JOIN →";
              if (message) {
                message.textContent =
                  error.message || "Unable to send request.";
              }
            }
          });

          card.append(button);
        }

        listings.append(card);
      }
      applyFilters();
      if (pendingInvitedRound) {
        const id = pendingInvitedRound;
        pendingInvitedRound = null;
        const match = [...listings.querySelectorAll("[data-round-id]")]
          .find(card => card.dataset.roundId === id);
        if (match) {
          match.setAttribute("tabindex", "-1");
          match.focus({ preventScroll: true });
          match.scrollIntoView({ behavior: "smooth", block: "center" });
          if (message) message.textContent = "Your invited round is ready to review.";
        } else if (message) {
          message.textContent = "That round is not currently available. It may be full, cancelled, or restricted.";
        }
      }
    } catch (error) {
      listings.replaceChildren(
        element(
          "p",
          "Couldn’t load rounds. Check your connection and try again."
        )
      );

      const retry = element("button", "TRY AGAIN");
      retry.type = "button";
      retry.addEventListener("click", loadFoursomes);
      listings.append(retry);
    }
  }

  tabs.find.addEventListener("click", loadFoursomes);

  const myRounds = $("foursomeMyRounds");

  let mineGeneration = 0;
  async function loadMyFoursomes() {
    const generation = ++mineGeneration;
    if (!myRounds) return;

    myRounds.replaceChildren(
      element("p", "Loading your rounds…", "gg-schedule-loading")
    );

    try {
      const result = await window.gallaspyAuth.foursomeRequest("/mine");

      if (generation !== mineGeneration) return;
      if (!Array.isArray(result.hosting) || !Array.isArray(result.joined)) throw new Error("Unable to verify your schedule.");
      myRounds.replaceChildren();
      const confirmed = element("section", undefined, "gg-my-schedule-group");
      const pendingGroup = element("section", undefined, "gg-my-schedule-group");
      const past = element("details", undefined, "gg-my-schedule-group");
      past.append(element("summary", "Other round activity"));
      confirmed.append(element("h3", "Confirmed & hosting"));
      pendingGroup.append(element("h3", "Pending requests & invites"));
      myRounds.append(confirmed, pendingGroup);
      const now = new Date();
      const today = [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
      const upcoming = round => ["open","full"].includes(round.status) && /^\d{4}-\d{2}-\d{2}$/.test(round.round_date || "") && round.round_date >= today;



      const hosting = Array.isArray(result.hosting)
        ? result.hosting
        : [];

      for (const round of hosting) {
        const card = element("article", undefined, "foursome-card");

        card.append(
          element("span", upcoming(round) ? "Hosting" : "Hosted round", "foursome-spots"),
          element("h4", round.course_name),
          element("p", formatDate(round.round_date)),
          element("p", "TEE TIME: " + formatTime(round.tee_time)),
          element(
            "p",
            "CONFIRMED PLAYERS: " +
              round.confirmed_players +
              " / " +
              round.max_players
          )
        );

        const requests = Array.isArray(round.requests)
          ? round.requests
          : [];

        const confirmedNames = requests
          .filter(request => request.status === "approved" && typeof request.member_name === "string" && request.member_name.trim())
          .map(request => request.member_name.trim());
        if (confirmedNames.length) {
          const stack = element("div", undefined, "gg-round-avatar-stack");
          stack.setAttribute("role", "img");
          stack.setAttribute("aria-label", "Confirmed golfers: " + confirmedNames.join(", "));
          for (const name of confirmedNames.slice(0, 4)) {
            const initials = name.split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join("").toUpperCase();
            const avatar = element("span", initials, "gg-round-avatar");
            avatar.setAttribute("aria-hidden", "true");
            stack.append(avatar);
          }
          if (confirmedNames.length > 4) {
            const more = element("span", "+" + (confirmedNames.length - 4), "gg-round-avatar");
            more.setAttribute("aria-hidden", "true");
            stack.append(more);
          }
          card.append(stack);
        }

        const pending = upcoming(round) && round.status === "open"
          ? requests.filter(
              request => request.status === "pending"
            )
          : [];

        if (upcoming(round) && round.status === "open") {
          const invite = element("button", "SHARE INVITATION →");
          invite.type = "button";
          invite.addEventListener("click", async () => {
            const url = new URL("https://thegallaspy.com/host-a-round");
            url.searchParams.set("round", round.id);
            url.hash = "open-rounds";
            try {
              if (navigator.share) await navigator.share({ title: "Join my Gallaspy round", url: url.href });
              else { await navigator.clipboard.writeText(url.href); if (message) message.textContent = "Invitation link copied."; }
            } catch (error) { if (error?.name !== "AbortError" && message) message.textContent = url.href; }
          });
          card.append(invite);
        }

        card.append(
          element(
            "p",
            pending.length + " PENDING JOIN REQUEST(S)"
          )
        );

        for (const request of pending) {
          const requestBox = element(
            "div",
            undefined,
            "foursome-request"
          );

          requestBox.append(
            element(
              "p",
              request.member_name || "Gallaspy Member"
            ),
            element("p", "STATUS: PENDING")
          );

          const actions = element(
            "div",
            undefined,
            "foursome-request-actions"
          );

          for (const [label, decision] of [
            ["APPROVE", "approved"],
            ["DECLINE", "declined"]
          ]) {
            const button = element("button", label);
            button.type = "button";

            button.addEventListener("click", async () => {
              const buttons = actions.querySelectorAll("button");

              buttons.forEach(item => {
                item.disabled = true;
              });

              button.textContent = "PROCESSING...";

              try {
                await window.gallaspyAuth.foursomeRequest(
                  "/approve",
                  "POST",
                  {
                    request_id: request.id,
                    decision
                  }
                );

                window.dispatchEvent(new Event("gallaspy:round-schedule-changed"));
                await loadMyFoursomes();
                void window.loadGallaspyGolfCalendar?.();
                void loadFoursomes();

                if (message) {
                  message.textContent =
                    decision === "approved"
                      ? "Golfer approved successfully."
                      : "Join request declined.";
                }
              } catch (error) {
                buttons.forEach(item => {
                  item.disabled = false;
                });

                button.textContent = label;

                if (message) {
                  message.textContent =
                    error.message || "Unable to process request.";
                }
              }
            });

            actions.append(button);
          }

          requestBox.prepend(element("strong", round.course_name + " · Incoming join request"));
          requestBox.append(actions);
          pendingGroup.append(requestBox);
        }

        // gallaspy-cancel-management-v1
        const roundStatus = String(
          round.status || "unknown"
        ).toLowerCase();

        card.append(
          element(
            "p",
            "ROUND STATUS: " + roundStatus.toUpperCase(),
            "foursome-round-status"
          )
        );

        // The server endpoint must be deployed and
        // verified BEFORE this client flag is enabled.
        const cancellationEnabled =
          window.GALLASPY_ENABLE_ROUND_CANCEL !== false;

        const mayCancel =
          upcoming(round);

        if (cancellationEnabled && mayCancel) {
          const cancelButton = element(
            "button",
            "CANCEL ROUND",
            "foursome-cancel-round"
          );

          cancelButton.type = "button";

          cancelButton.addEventListener(
            "click",
            async () => {
              const confirmed = window.confirm(
                "Cancel this round? This cannot be undone. " +
                "Gallaspy does not yet send automatic cancellation " +
                "notices. You must notify any confirmed or " +
                "pending players yourself."
              );

              if (!confirmed) return;

              cancelButton.disabled = true;
              cancelButton.textContent = "CANCELLING...";

              try {
                if (!window.gallaspyAuth?.foursomeRequest) {
                  throw new Error(
                    "Sign-in service is unavailable."
                  );
                }

                const result =
                  await window.gallaspyAuth.foursomeRequest(
                    "/cancel",
                    "POST",
                    { foursome_id: round.id }
                  );

                if (result?.success !== true) {
                  throw new Error(
                    "Unable to confirm cancellation."
                  );
                }

                await loadMyFoursomes();

                if (message) {
                  message.textContent =
                    "Round cancelled. Please notify the " +
                    "other golfers directly.";
                }
                await window.loadGallaspyGolfCalendar?.();
                await loadFoursomes();
              } catch (error) {
                cancelButton.disabled = false;
                cancelButton.textContent =
                  "CANCEL ROUND";

                if (message) {
                  message.textContent =
                    error?.message ||
                    "Unable to cancel the round.";
                }
              }
            }
          );

          card.append(cancelButton);
        }

        (upcoming(round) ? confirmed : past).append(card);
      }

      const joined = Array.isArray(result.joined)
        ? result.joined
        : [];

      for (const request of joined) {
        const round = request.round;
        if (!round) continue;

        const card = element("article", undefined, "foursome-card");

        card.append(
          element("h4", round.course_name),
          element("p", formatDate(round.round_date)),
          element("p", "TEE TIME: " + formatTime(round.tee_time)),
          element(
            "span",
            round.status === "cancelled" ? "Cancelled" : request.status === "approved" ? "Confirmed" : request.status === "pending" ? "Outgoing request · Pending" : "Request: " + String(request.status),
            "foursome-spots"
          )
        );

        (upcoming(round) && request.status === "approved" ? confirmed : upcoming(round) && request.status === "pending" ? pendingGroup : past).append(card);
      }
      if (confirmed.children.length === 1) confirmed.append(element("p","No confirmed or hosted rounds."),makeEmptyAction("Find a round →",tabs.find));
      if (pendingGroup.children.length === 1) pendingGroup.append(element("p","No pending join requests."));
      if (past.children.length > 1) myRounds.append(past);
    } catch (error) {
      if (generation !== mineGeneration) return;
      myRounds.replaceChildren(
        element(
          "p",
          error.message || "Unable to load your rounds."
        )
      );

      const retry = element("button", "TRY AGAIN");
      retry.type = "button";
      retry.addEventListener("click", loadMyFoursomes);
      myRounds.append(retry);
    }
  }

  tabs.mine.addEventListener("click", loadMyFoursomes);
  window.addEventListener("gallaspy:auth-changed",()=>{++mineGeneration;myRounds.replaceChildren();if(!myRounds.hidden)void loadMyFoursomes();});



  showPanel("find");
  void loadFoursomes();
})();
