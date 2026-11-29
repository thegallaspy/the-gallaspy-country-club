(() => {
  'use strict';
  function init() {
    const wear = document.querySelector('.gg18-wear');
    const note = wear?.querySelector('.gg18-note');
    if (!note || wear.querySelector('.gg317-grip')) return;
    const wrap = document.createElement('div');
    wrap.className = 'gg317-grip';
    const value = document.createElement('strong');
    const progress = document.createElement('progress');
    progress.max = 40;
    progress.setAttribute('aria-label','Rounds toward grip inspection reminder');
    const caption = document.createElement('small');
    wrap.append(value,progress,caption);
    note.before(wrap);
    function update() {
      const match = note.textContent.match(/^(\d+) logged rounds since /);
      wrap.hidden = !match;
      if (!match) return;
      const count = Number(match[1]);
      value.textContent = count + ' / 40 rounds';
      progress.value = Math.min(count,40);
      caption.textContent = count >= 40 ? 'Grip inspection reminder reached.' : 'Personal grip inspection reminder · ' + (40-count) + ' rounds remaining.';
    }
    new MutationObserver(update).observe(note,{childList:true,characterData:true,subtree:true});
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
