(() => {
  'use strict';
  const $=id=>document.getElementById(id),screen=$('nativeCommunityScreen'),timeline=$('communityTimelineView'),feed=$('communityFeed');if(!screen||!timeline||!feed||timeline.dataset.ggCommunity)return;timeline.dataset.ggCommunity='true';
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const title=timeline.querySelector('.community-title');if(title)title.textContent='COMMUNITY';
  const header=timeline.querySelector('.community-header');if(header){const caption=make('p','gg-community-kicker','THE GALLASPY / GATHER');header.after(caption);}
  const compose=timeline.querySelector('.ng-compose-toggle');if(compose)compose.textContent='CREATE A POST  +';
  const heading=timeline.querySelector('.community-feed-heading');if(heading)heading.textContent='The feed';
  const discovery=$('communityGolferSearch')?.closest('details');if(discovery){const summary=discovery.querySelector('summary');if(summary)summary.textContent='Find golfers';}
  const status=$('communityPostStatus'),publish=$('communityPublishButton');
  if(status&&publish){const refresh=()=>{const text=status.textContent.trim().toLowerCase();let state='neutral';if(/uploading|publishing|posting|processing|loading/.test(text))state='working';else if(/error|failed|unable|couldn.t|too large|try again/.test(text))state='error';else if(/published|post shared|posted successfully/.test(text))state='success';status.dataset.ggState=state;publish.setAttribute('aria-busy',String(state==='working'));};new MutationObserver(refresh).observe(status,{childList:true,subtree:true,characterData:true});refresh();}
  // Observe real posts only. Do not alter authors, permissions, engagement, or media URLs.
  const decorate=()=>{for(const post of feed.querySelectorAll('article.community-post')){if(post.dataset.ggMedia)continue;const type=post.querySelector('.gallaspy-community-video')?'video':post.querySelector('.gallaspy-community-gallery')?'photo':'text';post.dataset.ggMedia=type;}};
  new MutationObserver(decorate).observe(feed,{childList:true,subtree:true});decorate();
})();
