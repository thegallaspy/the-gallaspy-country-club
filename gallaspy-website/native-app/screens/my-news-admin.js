(() => {
  "use strict";
  const anchor = document.getElementById("myRoundAdmin");
  if (!anchor || document.getElementById("myNewsAdmin")) return;
  const endpoint = "https://thegallaspy.com/api/mobile/news";
  const make = (tag, text) => { const n = document.createElement(tag); if (text) n.textContent = text; return n; };
  const panel = make("section"); panel.id = "myNewsAdmin"; panel.className = "my-panel"; panel.hidden = true;
  const heading = make("h2", "News & Announcements");
  const open = make("button", "Manage club news"); open.type = "button";
  const form = make("form"); form.hidden = true;
  const status = make("p"); status.setAttribute("role", "status");
  const list = make("select"); list.setAttribute("aria-label", "Select article");
  const title = make("input"); title.required = true; title.maxLength = 160;
  const body = make("textarea"); body.required = true; body.maxLength = 20000; body.rows = 8;
  const type = make("select");
  const state = make("select");
  const date = make("input"); date.type = "datetime-local";
  const pin = make("input"); pin.type = "checkbox";
  const photo = make("input"); photo.type = "file"; photo.accept = "image/jpeg,image/png,image/webp";
  const remove = make("input"); remove.type = "checkbox";
  const image = make("img"); image.alt = "Article image preview"; image.hidden = true;
  let previewUrl = null;
  function showImage(url) { if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = null; image.removeAttribute("src"); image.hidden = !url; if(url) image.src = url; }
  photo.addEventListener("change",()=>{ const file=photo.files[0]; if(file && file.size > 3*1024*1024){photo.value="";status.textContent="Choose an image under 3 MB.";return;} showImage(null); if(file){previewUrl=URL.createObjectURL(file);image.src=previewUrl;image.hidden=false;remove.checked=false;} });
  remove.addEventListener("change",()=>{if(remove.checked){photo.value="";showImage(null);}});
  const save = make("button", "Save article"); save.type = "submit";
  const preview = make("button", "Preview"); preview.type = "button";
  const previewBox = make("section"); previewBox.hidden = true;
  const option = (value, label) => { const n = make("option", label); n.value = value; return n; };
  for (const [v,l] of [["announcement","Announcement"],["club_story","Club news"],["dispatch","Club dispatch"]]) type.append(option(v,l));
  for (const [v,l] of [["draft","Save draft"],["published","Publish now"],["scheduled","Schedule publication"],["archived","Archive"]]) state.append(option(v,l));
  const field = (label, control) => { const n = make("label", label); n.append(control); return n; };
  form.append(field("Article",list),field("Headline",title),field("Message",body),field("Content type",type),field("Publication status",state),field("Publication time (local)",date),field("Feature on Clubhouse",pin),field("Attach photograph or flyer",photo),field("Remove existing image",remove),image,preview,previewBox,save);
  panel.append(heading,open,form,status); anchor.after(panel);
  let generation = 0, entries = [], account = null;
  const clear = () => { entries = []; account = null; panel.hidden = true; form.hidden = true; form.reset(); showImage(null); list.replaceChildren(); previewBox.replaceChildren(); previewBox.hidden = true; status.textContent = ""; };
  async function access() {
    const auth = window.gallaspyAuth;
    const user = (await auth?.getUser?.())?.data?.user;
    if (!user?.id) throw Error("Sign in required.");
    const role = await auth.getAdminAccess();
    if (!role?.success || !role.is_admin || !["owner","admin"].includes(role.role)) throw Error("Administrator access required.");
    const token = await auth.getCheckoutAccessToken();
    if (!token || (await auth.getUser())?.data?.user?.id !== user.id) throw Error("Account changed.");
    return { id: user.id, token };
  }
  async function request(method, payload) {
    const current = await access();
    if (current.id !== account) throw Error("Account changed.");
    const data = payload ? new FormData() : null;
    if(data){data.append("article",JSON.stringify(payload));if(photo.files[0])data.append("photo",photo.files[0]);}
    const response = await fetch(endpoint + (method === "GET" ? "?manage=1" : ""), { method, headers: { Authorization: "Bearer " + current.token }, ...(payload ? { body: data } : {}) });
    const result = await response.json();
    if (!response.ok || !result.success) throw Error(result.error || "News service unavailable.");
    return result;
  }
  function selectArticle() {
    const item = entries.find(e => e.id === list.value);
    photo.value="";remove.checked=false;showImage(item?.cover_image_url || null);
    title.value = item?.title || ""; body.value = item?.body || ""; type.value = item?.entry_type || "announcement"; state.value = item?.publication_status || "draft"; pin.checked = item?.is_featured === true;
    date.value = "";
    if (item?.published_at && item.publication_status === "scheduled") { const d = new Date(item.published_at); if (Number.isFinite(d.getTime())) date.value = new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16); }
    previewBox.hidden = true;
  }
  async function load(selected = "") {
    const version = generation;
    const result = await request("GET");
    if (version !== generation) return;
    entries = result.entries || []; list.replaceChildren(option("", "New article"));
    for (const item of entries) list.append(option(item.id, item.title + " — " + item.publication_status));
    list.value = selected; selectArticle();
  }
  async function refreshAccess() {
    const version = ++generation; clear();
    try { const current = await access(); if (version !== generation) return; account = current.id; panel.hidden = false; } catch {}
  }
  open.addEventListener("click", async () => {
    const version = generation;
    try { await load(); if (version !== generation) return; form.hidden = false; status.textContent = ""; } catch(e) { if (version === generation) status.textContent = e.message; }
  });
  list.addEventListener("change", selectArticle);
  preview.addEventListener("click", () => { previewBox.replaceChildren(make("h3",title.value),make("p",body.value)); previewBox.hidden = false; });
  form.addEventListener("submit", async e => {
    e.preventDefault(); const version = generation; save.disabled = true;
    try {
      if (state.value === "scheduled" && !date.value) throw Error("Choose a publication time.");
      if (state.value === "published" && !window.confirm("Publish this article to Clubhouse?")) return;
      const result = await request("POST", { id: list.value || undefined, title: title.value, body: body.value, entry_type: type.value, publication_status: state.value, is_featured: pin.checked, remove_image: remove.checked, published_at: state.value === "scheduled" ? new Date(date.value).toISOString() : null });
      if (version !== generation) return;
      await load(result.entry.id); if (version === generation) { status.textContent = "Article saved."; window.dispatchEvent(new Event("gallaspy:news-updated")); }
    } catch(e) { if (version === generation) status.textContent = e.message; } finally { save.disabled = false; }
  });
  window.addEventListener("gallaspy:auth-changed", refreshAccess);
  document.querySelector('[data-route="/my-gallaspy"]')?.addEventListener("click", refreshAccess);
  refreshAccess();
})();
