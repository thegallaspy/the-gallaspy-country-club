(() => {
  'use strict';
  function init() {
    const activity = document.querySelector('#ggHomePlay .gg-club-activity');
    if (activity) {
      const heading = activity.querySelector('h3');
      if (heading) heading.textContent = 'Club Pulse';
      const rows = activity.querySelector('.gg-activity-rows');
      const name = document.getElementById('homeNextRoundName');
      const status = document.getElementById('homeNextRoundStatus');
      const update = () => {
        const empty = rows?.querySelector('p');
        if (!empty || !/completed club rounds will appear|explore upcoming club golf/i.test(empty.textContent)) return;
        const label = status?.textContent.trim();
        const event = name?.textContent.trim();
        const message = label && event && /registration open|waitlist/i.test(label)
          ? `Explore upcoming club golf: ${event} · ${label}.`
          : 'Explore upcoming club golf, registration and event details.';
        if (empty.textContent !== message) empty.textContent = message;
      };
      for (const node of [rows,name,status]) if (node) new MutationObserver(update).observe(node,{childList:true,subtree:true,characterData:true});
      update();
    }
    const hub = document.querySelector('#ggScheduleHub .gg-schedule-upcoming');
    if (hub && !hub.querySelector('.gg303-round-manage')) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'gg303-round-manage'; button.textContent = 'Manage your rounds';
      button.addEventListener('click', () => document.querySelector('#ggScheduleHub [data-gg-schedule-action="invites"]')?.click());
      hub.append(button);
    }
    console.info('Gallaspy V3.03 device polish loaded');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
