/* V2.20 — catalog-backed product discovery and kit styling. */
(() => {
  'use strict';
  function companions(products,p){return products.filter(x=>x.slug!==p.slug&&x.color===p.color&&x.name!==p.name&&(x.collection==='headwear'||x.collection===p.collection||p.collection==='headwear'&&['men','women'].includes(x.collection))).sort((a,b)=>Number(b.mark===p.mark)-Number(a.mark===p.mark)).filter((x,i,a)=>a.findIndex(y=>y.name===x.name&&y.collection===x.collection)===i).slice(0,4);}
  if(typeof module==='object'&&module.exports){module.exports={companions};return;}
  const $=id=>document.getElementById(id),q=(s,r=document)=>r?.querySelector(s);
  const el=(t,c,v)=>{const x=document.createElement(t);if(c)x.className=c;if(v!==undefined)x.textContent=v;return x;};
  const btn=(v,fn)=>{const x=el('button','gg20-button',v);x.type='button';x.addEventListener('click',fn);return x;};
  const detail=$('nativeShopDetail'),grid=$('nativeShopGrid'),image=$('nativeShopDetailImage'),size=$('nativeShopSize'),info=q('.native-shop-detail-info',detail),color=$('nativeShopColor');
  if(!detail||!grid||!image||!size||!info||!color)return;
  let products=[],current=null,signature='',queued=false;
  const safe=p=>p&&typeof p.slug==='string'&&typeof p.name==='string'&&typeof p.image==='string'&&p.image.startsWith('/images/')&&Array.isArray(p.sizes)&&['men','women','headwear'].includes(p.collection)&&['Navy','Forest Green','White'].includes(p.color);
  const variants=el('section','gg20-variants'),sizes=el('div','gg20-size-grid'),kit=el('section','gg20-kit'),saved=el('section','gg20-saved'),spec=el('section','gg20-spec'),feedback=el('p','gg20-note');feedback.setAttribute('role','status');
  const read=()=>{try{const x=JSON.parse(window.gallaspyGolfStorage.getItem('gg-r20-saved')||'[]');return Array.isArray(x)?x:[];}catch{return[];}};
  const save=a=>{try{window.gallaspyGolfStorage.setItem('gg-r20-saved',JSON.stringify(a));return true;}catch{return false;}};
  function navigate(p){const category=q('[data-shop-category="'+p.collection+'"]');if(!category)return;category.click();color.value='all';color.dispatchEvent(new Event('change',{bubbles:true}));const card=[...grid.querySelectorAll('.native-shop-product')].find(c=>q('img',c)?.getAttribute('src')==='https://thegallaspy.com'+p.image&&q('h4',c)?.textContent===p.name);if(card)card.click();else feedback.textContent='Product unavailable in this collection.';}
  const fav=btn('Save to wishlist',()=>{if(!current)return;
    if(!window.gallaspyGolfStorage.available()){
      feedback.textContent='Sign in to save your wishlist.';
      return;
    }
    const old=read(),has=old.includes(current.slug);if(save(has?old.filter(s=>s!==current.slug):[...old,current.slug])){renderSaved();paintFav();}else feedback.textContent='Unable to save wishlist.';});
  function paintFav(){const has=current&&read().includes(current.slug);fav.textContent=has?'Saved ✓ · Remove':'Save to wishlist';fav.setAttribute('aria-pressed',String(!!has));}
  const swatches=el('div','gg20-swatches');
  variants.append(el('small','gg20-kicker','COLORWAYS'),swatches,el('small','gg20-kicker','SELECT SIZE'),sizes,feedback);
  const purchase=q('.native-shop-purchase',info);if(purchase)purchase.before(variants);else info.append(variants);
  detail.append(spec,kit);
  // V3.24: wishlist storage retained, Saved Pieces no longer mounted on storefront.
  function renderSaved(){saved.replaceChildren(el('small','gg20-kicker','YOUR EDIT'),el('h3','','Saved pieces'));const list=el('div','gg20-kit-grid');for(const p of products.filter(p=>read().includes(p.slug))){const b=btn('',()=>{q('[data-shop-landing-category="'+p.collection+'"]')?.click();navigate(p);});b.append(productImage(p),el('strong','',p.name),el('small','',p.color+' · '+p.price));list.append(b);}saved.append(list);if(!list.children.length)saved.append(el('p','gg20-note','Save pieces you want to revisit.'));}
  function productImage(p){const img=el('img','');img.src='https://thegallaspy.com'+p.image;img.alt=p.name+' — '+p.color;img.loading='lazy';return img;}
  function paintSizes(){for(const b of sizes.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.size===size.value));}
  size.addEventListener('change',paintSizes);
  function render(){if(detail.hidden)return;const p=products.find(x=>'https://thegallaspy.com'+x.image===image.getAttribute('src')&&x.name===$('nativeShopDetailName')?.textContent);if(!p)return;current=p;const key=p.slug+'|'+[...size.options].map(o=>o.value).join(',');if(signature===key){paintSizes();return;}signature=key;feedback.textContent='';paintFav();swatches.replaceChildren();sizes.replaceChildren();
    for(const v of products.filter(x=>x.collection===p.collection&&x.name===p.name&&x.mark===p.mark)){const b=btn(v.color,()=>navigate(v));b.setAttribute('aria-pressed',String(v.slug===p.slug));const dot=el('span','gg20-dot');dot.style.background={Navy:'#0F1E36','Forest Green':'#133C2D',White:'#FFFFFF'}[v.color];b.prepend(dot);swatches.append(b);}
    for(const v of p.sizes){const b=btn(v,()=>{size.value=v;size.dispatchEvent(new Event('change',{bubbles:true}));paintSizes();});b.dataset.size=v;sizes.append(b);}paintSizes();
    spec.replaceChildren(el('small','gg20-kicker','PRODUCT DETAILS'),el('h3','','Built for your rotation'),el('p','','Collection: '+p.collection+' · '+p.category),el('p','','Mark: '+p.mark+' · Color: '+p.color),el('p','gg20-note','Select your size using the available product options.'));
    kit.replaceChildren(el('small','gg20-kicker','THE COMPLETE KIT'),el('h3','','Style with'),el('p','gg20-note','Coordinate pieces from the public collection. Each item uses its listed price and size options.'));
    const list=el('div','gg20-kit-grid');for(const item of companions(products,p)){const card=el('article','gg20-kit-card');card.append(productImage(item),el('strong','',item.name),el('small','',item.color+' · '+item.price));const label=el('label','','Size');const select=el('select','');select.setAttribute('aria-label','Size for '+item.name);const placeholder=el('option','','Select size');placeholder.value='';select.append(placeholder);for(const v of item.sizes){const o=el('option','',v);o.value=v;select.append(o);}if(item.sizes.length===1)select.value=item.sizes[0];label.append(select);const message=el('p','gg20-note');message.setAttribute('role','status');card.append(label,btn('Add piece',()=>{if(!item.sizes.includes(select.value)){message.textContent='Choose your size.';return;}const ok=window.gallaspyShopBag?.addItem(item,select.value,1);message.textContent=ok?'Added to bag ✓':'Unable to add. Check bag limits.';}),message);list.append(card);}kit.append(list);if(!list.children.length)kit.append(el('p','gg20-note','No matching pieces in the current catalog.'));
  }
  window.addEventListener(
    'gallaspy:personal-storage-changed',
    () => {
      feedback.textContent='';
      renderSaved();
      paintFav();
    }
  );

  const schedule=()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;render();});};
  new MutationObserver(()=>{if(detail.hidden){signature='';current=null;}else schedule();}).observe(detail,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(schedule).observe(image,{attributes:true,attributeFilter:['src']});
  fetch('./data/apparel-catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(d=>{products=Array.isArray(d.products)?d.products.filter(safe):[];renderSaved();render();}).catch(()=>{feedback.textContent='Product styling unavailable. Use the existing catalog.';});
})();
