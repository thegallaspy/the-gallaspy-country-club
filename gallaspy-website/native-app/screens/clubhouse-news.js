(() => {
  "use strict";
  const home = document.getElementById("nativeHomeScreen");
  const hero = home?.querySelector(".gd-pulse-hero") || home?.querySelector(".gg23-tabs") || home?.firstElementChild;
  if (!hero || document.getElementById("clubhouseNews")) return;
  const make = (tag, value) => { const n = document.createElement(tag); if (value) n.textContent = value; return n; };
  const section = make("section"); section.id = "clubhouseNews"; section.className = "my-panel clubhouse-news";
  const heading = make("h2", "News & Announcements"); heading.id = "clubhouseNewsTitle";
  section.setAttribute("aria-labelledby", heading.id);
  const status = make("p"); status.setAttribute("role","status");
  const articles = make("div");
  const refresh = make("button","Refresh news"); refresh.type = "button";
  section.append(heading,status,articles,refresh); hero.after(section);
  let version = 0, lastLoad = 0, busy = false;
  async function load(force = false) {
    if (home.hidden || busy || (!force && Date.now()-lastLoad < 60000)) return;
    busy = true; refresh.disabled = true; const current = ++version;
    status.textContent = "Loading club news…";
    try {
      const response = await fetch("https://thegallaspy.com/api/mobile/news", {cache:"no-store"});
      if (!response.ok) throw Error("News unavailable");
      const result = await response.json();
      if (!result.success || !Array.isArray(result.entries)) throw Error("News unavailable");
      if (current !== version) return;
      const now = Date.now();
      const entries = result.entries.filter(e => ["published","scheduled"].includes(e.publication_status) && Number.isFinite(Date.parse(e.published_at)) && Date.parse(e.published_at) <= now);
      articles.replaceChildren();
      for (const entry of entries) {
        const article = make("article"); article.className = "clubhouse-news-article";
        const meta = make("p", (entry.is_featured ? "Featured · " : "") + (entry.entry_type === "announcement" ? "Announcement" : "Club news"));
        const title = make("h3",entry.title);
        const date = make("time",new Date(entry.published_at).toLocaleDateString()); date.dateTime = entry.published_at;
        const details = make("details"); const summary = make("summary","Read more");
        const body = make("p",entry.body); body.style.whiteSpace = "pre-wrap";
        details.append(summary,body);
        article.append(meta,title,date); if(entry.cover_image_url && /^https:\/\//.test(entry.cover_image_url)){const image=make("img");image.src=entry.cover_image_url;image.alt=entry.title;image.loading="lazy";article.append(image);} article.append(make("p",entry.excerpt),details); articles.append(article);
      }
      status.textContent = entries.length ? "" : "No club news or announcements yet.";
      lastLoad = Date.now();
    } catch { if (current === version) status.textContent = "Club news could not be refreshed. Please try again."; }
    finally { busy = false; refresh.disabled = false; }
  }
  refresh.addEventListener("click",()=>load(true));
  new MutationObserver(()=>{if(!home.hidden)load();}).observe(home,{attributes:true,attributeFilter:["hidden"]});
  window.addEventListener("gallaspy:news-updated",()=>{lastLoad=0;load(true);});
  load();
})();
