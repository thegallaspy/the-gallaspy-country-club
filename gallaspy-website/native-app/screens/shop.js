(() => {
  "use strict";

  document.querySelectorAll("[data-shop-route]").forEach(button => {
    button.addEventListener("click", () => {
      const route = button.dataset.shopRoute;

      if (!route || !route.startsWith("/apparel/")) return;

      window.openClubRoute?.(route);
    });
  });

  const dialog = document.createElement("dialog");
  dialog.id = "membersLockerDialog";
  dialog.innerHTML = `<button type="button" data-locker-close>← PRO SHOP</button>
    <p>FALCON SOCIETY · PRIVATE ACCESS</p><h2>MEMBERS LOCKER.</h2>
    <form><label for="lockerCode">Your personal Falcon Society passcode</label>
    <input id="lockerCode" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" required maxlength="32">
    <button type="submit">UNLOCK COLLECTION</button></form>
    <p role="status" aria-live="polite"></p><div class="locker-grid"></div>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form"), input = dialog.querySelector("input");
  const status = dialog.querySelector('[role="status"]'), grid = dialog.querySelector(".locker-grid");
  const urls = new Set();
  let founderAccess = false;
  const retry = document.createElement("button");
  retry.type = "button"; retry.textContent = "Retry collection"; retry.hidden = true;
  status.after(retry);
  retry.onclick = () => { retry.hidden = true; void checkFalconAccess(); };
  let active;
  function clear() {
    active?.abort(); active = null;
    urls.forEach(url => URL.revokeObjectURL(url)); urls.clear();
    grid.replaceChildren(); input.value=""; status.textContent="";
    founderAccess=false; retry.hidden=true;
    form.hidden=true; form.querySelector("button").disabled=false;
  }
  dialog.addEventListener("close", clear);
  window.addEventListener("gallaspy:auth-changed",()=>{if(dialog.open)dialog.close();clear();});
  dialog.querySelector("[data-locker-close]").onclick=()=>dialog.close();
  const exclusiveButtons = [...document.querySelectorAll("[data-shop-exclusive]")];
  const shopScreen = document.getElementById("nativeShopScreen");
  let eligibility = null, eligibilityEpoch = 0;
  function drawEligibility(state, access = {}) {
    eligibility = {state, access};
    for (const button of exclusiveButtons) {
      const standard = button.dataset.shopExclusive === "members";
      const allowed = standard ? access.can_access_members_locker === true : access.can_access_falcon_collection === true;
      button.textContent = state === "checking" ? "Checking club access…" :
        state === "failed" ? "Verify Player ID →" :
        state === "guest" ? "Sign in to verify →" :
        allowed ? (standard ? "Enter Members Locker →" : "Enter Falcon Society →") :
        standard ? "Explore club membership →" : "Request invitation →";
      button.dataset.accessState = state;
      if (standard) button.parentElement.dataset.verifiedFounder = String(
        state === "verified" && allowed && access.is_founder === true
      );
      let note=button.parentElement?.querySelector('[data-access-note="'+button.dataset.shopExclusive+'"]');
      if(!note){note=document.createElement("p");note.dataset.accessNote=button.dataset.shopExclusive;note.className="gg-access-note";note.setAttribute("role","status");button.after(note);}
      note.textContent=state==="failed"?"Couldn’t verify club access. Select Verify Player ID to retry.":state==="checking"?"Verifying club privileges…":state==="guest"?"Sign in to check your club privileges.":allowed?(standard&&access.is_founder===true?"Verified Founder":"Verified club access."):standard?"Official club membership required.":"Separate approval required.";
      button.disabled = state === "checking";
    }
  }
  async function refreshEligibility() {
    const epoch = ++eligibilityEpoch;
    drawEligibility("checking");
    try {
      const auth = window.gallaspyAuth;
      if (!auth?.getCheckoutAccessToken || !auth?.getMembership) throw Error("Sign-in service not ready");
      const token = await auth.getCheckoutAccessToken();
      if (epoch !== eligibilityEpoch) return;
      if (!token) { drawEligibility("guest"); return; }
      const result = await auth.getMembership();
      if (epoch !== eligibilityEpoch) return;
      if (token !== await auth.getCheckoutAccessToken()) { if(epoch===eligibilityEpoch)drawEligibility("failed"); return; }
      if (epoch !== eligibilityEpoch) return;
      if (result.success !== true || typeof result.access?.can_access_members_locker !== "boolean" || typeof result.access?.can_access_falcon_collection !== "boolean") throw Error("Club access not verified");
      drawEligibility("verified",result.access);
    } catch { if(epoch===eligibilityEpoch)drawEligibility("failed"); }
  }
  window.addEventListener("gallaspy:auth-changed",()=>{eligibilityEpoch++;drawEligibility("checking");if(shopScreen&&!shopScreen.hidden)void refreshEligibility();});
  if(shopScreen)new MutationObserver(()=>{if(!shopScreen.hidden)void refreshEligibility();else{eligibilityEpoch++;drawEligibility("checking");}}).observe(shopScreen,{attributes:true,attributeFilter:["hidden"]});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&shopScreen&&!shopScreen.hidden)void refreshEligibility();});
  window.addEventListener("pageshow",()=>{if(shopScreen&&!shopScreen.hidden)void refreshEligibility();});
  function initEligibility(){if(shopScreen&&!shopScreen.hidden)void refreshEligibility();else drawEligibility("checking");}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>queueMicrotask(initEligibility),{once:true});else queueMicrotask(initEligibility);
  exclusiveButtons.forEach(button=>button.addEventListener("click",()=>{
    const standard = button.dataset.shopExclusive === "members";
    if(!eligibility || eligibility.state === "failed"){void refreshEligibility();return;}
    if(eligibility.state === "checking")return;
    if(eligibility.state === "guest"){window.showNativeScreen?.("my-gallaspy");document.getElementById("myAuthEmail")?.focus();return;}
    const permitted = standard ? eligibility.access.can_access_members_locker === true : eligibility.access.can_access_falcon_collection === true;
    if(!permitted){
      if(standard){window.openClubRoute?.("/membership");return;}
      // The existing web application is the live Falcon Society application flow.
      const destination="https://thegallaspy.com/falcon-society";
      if(window.Capacitor?.Plugins?.Browser?.open){void window.Capacitor.Plugins.Browser.open({url:destination}).catch(()=>window.openClubRoute?.("/contact"));}
      else window.location.assign(destination);
      return;
    }
    clear(); if(!dialog.open) dialog.showModal();
    if(button.dataset.shopExclusive === "members") void openStandard();
    else {
      dialog.querySelector("h2").textContent="FALCON SOCIETY COLLECTION.";
      dialog.querySelector("p").textContent="FALCON SOCIETY · PRIVATE ACCESS";
      void checkFalconAccess();
    }
  }));
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&dialog.open)dialog.close();});
  document.addEventListener("click",event=>{if(dialog.open&&event.target.closest("#gallaspyHeaderSignOut,#myAuthSignOut,.tab"))dialog.close();},true);
  function renderStandardCategories(controller){
    if(controller.signal.aborted||active!==controller||!dialog.open)return;
    const section=document.createElement("section");section.className="gg324-locker-categories";
    const heading=document.createElement("h3");heading.textContent="Explore your member collections";section.append(heading);
    const detail=document.createElement("p");detail.className="gg324-locker-detail";detail.setAttribute("role","status");detail.textContent="Select a collection. Products will appear as they are officially released.";
    const categories=[["Apparel","Members-only clothing"],["Golf accessories","Equipment accessories and on-course essentials"],["Club merchandise","Lifestyle goods, keepsakes and miscellaneous club merchandise"]];
    for(const [name,description] of categories){const button=document.createElement("button");button.type="button";button.textContent=name+" →";button.setAttribute("aria-pressed","false");button.onclick=()=>{if(controller.signal.aborted||active!==controller)return;for(const b of section.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b===button));detail.textContent=description+". No products are currently published for this collection.";};section.append(button);}
    section.append(detail);grid.replaceChildren(section);
  }
  async function openStandard(){
    form.hidden=true;
    dialog.querySelector("h2").textContent="MEMBERS LOCKER.";
    dialog.querySelector("p").textContent="OFFICIAL MEMBERS · PRIVATE ACCESS";
    const controller=new AbortController();active=controller;
    status.textContent="Verifying your club privileges…";
    try{
      const token=await window.gallaspyAuth?.getCheckoutAccessToken?.();
      if(controller.signal.aborted)return;
      if(!token)throw Error("Sign in to My Gallaspy first.");
      const response=await fetch("https://thegallaspy.com/api/mobile/members-locker/standard",{headers:{Authorization:"Bearer "+token},cache:"no-store",signal:controller.signal});
      const data=await response.json();
      if(controller.signal.aborted)return;
      if(!response.ok||data.access!==true)throw Error(data.error||"Membership access could not be verified.");
      
      status.textContent=data.founder===true
        ? "Founder verified · Members Locker unlocked."
        : "Membership verified · Members Locker unlocked.";
      status.style.overflowWrap="anywhere";
      renderStandardCategories(controller);
    }catch(error){if(!controller.signal.aborted){status.textContent=error.message||"Unable to verify membership.";}}
  }
  async function checkFalconAccess() {
    form.hidden=true;
    const controller=new AbortController();
    active=controller;
    status.textContent="Verifying your club privileges…";

    try {
      const result=await window.gallaspyAuth.getMembership();

      if (controller.signal.aborted ||
          active!==controller || !dialog.open) return;

      if (result.success !== true || typeof result.access?.can_access_falcon_collection !== "boolean") throw Error("Couldn’t verify Falcon Society access.");
      if (result.access.can_access_falcon_collection !== true) {status.textContent="Falcon Society approval is required. Return to Pro Shop to explore the Society.";return;}
      founderAccess=result.access.is_founder===true;
      if (founderAccess) {
        await unlockFalcon("");
        return;
      }

      form.hidden=false;
      status.textContent="Enter your personal Falcon Society passcode.";
    } catch {
      if (controller.signal.aborted || active!==controller) return;
      form.hidden=true;
      status.textContent="Unable to verify access right now. Please retry.";
      retry.hidden=false;
    }
  }

  form.onsubmit=async event=>{
    event.preventDefault();
    if (founderAccess || form.hidden) return;
    const code=input.value.trim();
    input.value="";
    await unlockFalcon(code);
  };

  async function unlockFalcon(code) {
    active?.abort();
    const controller=new AbortController(); active=controller;
    retry.hidden=true;
    form.querySelector("button").disabled=true; status.textContent="Verifying your access…";
    try {
      const token=await window.gallaspyAuth?.getCheckoutAccessToken?.();
      if(!token)throw Error("Sign in to My Gallaspy first.");
      const request=body=>fetch("https://thegallaspy.com/api/mobile/members-locker",{
        method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
        body:JSON.stringify({code,...body}),cache:"no-store",signal:controller.signal
      });
      if(controller.signal.aborted || active!==controller || !dialog.open)return;
      const response=await request({}), data=await response.json();
      if(controller.signal.aborted || active!==controller || !dialog.open)return;
      if(!response.ok){
        const error=new Error(response.status===401?"Your session expired. Sign in again.":response.status===403?"Collection access denied. Verify your privileges with the club.":response.status===400?"Enter your personal collection passcode.":"Collection service is temporarily unavailable.");
        error.status=response.status; throw error;
      }
      if(!Array.isArray(data.products))throw Error("Invalid collection response.");
      let missingPhotos = 0;
      for (const item of data.products) {
        const card = document.createElement("article");
        const title = document.createElement("strong");
        title.textContent = item.name;
        const color = document.createElement("p");
        color.textContent = item.color;

        try {
          const photo = await request({ image: item.id });
          if (!photo.ok) throw new Error("Image unavailable");
          const blob = await photo.blob();
          if (controller.signal.aborted) return;
          if (!blob.type.startsWith("image/")) throw new Error("Invalid image response");
          const url = URL.createObjectURL(blob);
          urls.add(url);
          const image = document.createElement("img");
          image.src = url;
          image.alt = item.name + " — " + item.color;
          card.append(image);
        } catch {
          if (controller.signal.aborted) return;
          missingPhotos++;
        }

        card.append(title, color);
        grid.append(card);
      }
      if (controller.signal.aborted) return;
      form.hidden = true;
      status.textContent = !grid.children.length
        ? "No collection items are currently available."
        : missingPhotos
          ? "Collection unlocked. Some product images are unavailable."
          : "Collection preview unlocked. Contact the club for purchasing inquiries.";
    }catch(error){if(!controller.signal.aborted && active===controller){
      status.textContent=error.status?error.message:"Unable to load the collection. Check your connection and retry.";
      grid.replaceChildren();
      urls.forEach(url=>URL.revokeObjectURL(url)); urls.clear();
      form.hidden=founderAccess || ![400,403].includes(error.status);
      retry.hidden=!form.hidden;
    }}
    finally{if(!controller.signal.aborted)form.querySelector("button").disabled=false;}
  };
})();
