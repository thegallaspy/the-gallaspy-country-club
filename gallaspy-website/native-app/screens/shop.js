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
  let active;
  function clear() {
    active?.abort(); active = null;
    urls.forEach(url => URL.revokeObjectURL(url)); urls.clear();
    grid.replaceChildren(); input.value=""; status.textContent="";
    form.hidden=false; form.querySelector("button").disabled=false;
  }
  dialog.addEventListener("close", clear);
  window.addEventListener("gallaspy:auth-changed",()=>{if(dialog.open)dialog.close();clear();});
  dialog.querySelector("[data-locker-close]").onclick=()=>dialog.close();
  document.querySelectorAll("[data-shop-exclusive]").forEach(button=>button.addEventListener("click",()=>{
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

      if (result.success===true && result.access?.is_founder===true) {
        await unlockFalcon("");
        return;
      }

      form.hidden=false;
      status.textContent="Enter your personal Falcon Society passcode.";
    } catch {
      if (controller.signal.aborted || active!==controller) return;
      form.hidden=false;
      status.textContent="Sign in or enter your authorized locker code.";
    }
  }

  form.onsubmit=async event=>{
    event.preventDefault();
    const code=input.value.trim();
    input.value="";
    await unlockFalcon(code);
  };

  async function unlockFalcon(code) {
    active?.abort();
    const controller=new AbortController(); active=controller;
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
      if(!response.ok)throw Error(data.error||"Access denied.");
      for(const item of data.products){
        const photo=await request({image:item.id});
        if(!photo.ok)continue;
        const blob=await photo.blob();
        if(controller.signal.aborted)return;
        const url=URL.createObjectURL(blob);urls.add(url);
        const card=document.createElement("article"), image=document.createElement("img");
        image.src=url; image.alt=item.name+" — "+item.color;
        const title=document.createElement("strong");title.textContent=item.name;
        const color=document.createElement("p");color.textContent=item.color;
        card.append(image,title,color);grid.append(card);
      }
      if(controller.signal.aborted)return;
      form.hidden=true;status.textContent=grid.children.length?"Collection unlocked. Purchasing is not yet available.":"No collection items are currently available.";
    }catch(error){if(!controller.signal.aborted && active===controller){
      status.textContent=error.message||"Unable to unlock the collection.";
      grid.replaceChildren();
      form.hidden=false;
    }}
    finally{if(!controller.signal.aborted)form.querySelector("button").disabled=false;}
  };
})();
