import { students } from './student.js';
import { cardActions } from './card.js';
import { achievements, badgeView } from './achievements.js';
import { dailyView } from './daily.js';
import { rivalsView } from './rivals.js';
import { journal, match } from './history.js';

import { element, button } from './ui.js';
import { profiles, playerView } from './profiles.js';

function historyView({ log, api, render, notify, clear }) {
  const section = element('section');
  const toggle = element('input');
  toggle.type = 'checkbox';
  toggle.checked = log.saved;
  toggle.onchange = () => {
    if (!log.save(toggle.checked)) {
      toggle.checked = log.saved;
      notify('Browser storage is unavailable. Your preference did not change.');
    }
  };
  const label = element('label');
  label.append(toggle, ' Remember names and results on this laptop');
  section.append(label, element('p', 'The last 500 matches count. On a shared computer, leave this off or clear before you go.'));
  if (!log.records.length) section.append(element('h3', 'Play a match to start your record.'));
  else {
    const list = element('ol');
    const page = 10;
    let end = log.records.length;
    const more = button('Show earlier matches', add);
    function add() {
      const stop = Math.max(0, end - page);
      while (end > stop) {
        const row = element('li'), m = log.records[--end];
        row.append(element('strong', m.names[m.winner] + ' beat ' + m.names[1 - m.winner]),
          element('p', [api.games[m.kind]?.TITLE || m.kind, m.text, new Date(m.at).toLocaleString()].join(' · ')));
        cardActions(row, m, api.games[m.kind]?.TITLE || m.kind, notify);
        list.append(row);
      }
      more.hidden = !end;
    }
    add();
    section.append(list, more, button('Clear history', () => {
      if (!confirm('Clear all match history and local progress on this laptop?')) return;
      if (!log.clear()) return notify('Could not clear saved history. Check your browser settings.');
      clear();
      render();
      notify('History cleared.');
    }));
  }
  return section;
}

export function install(api) {
  const styles = element('link');
  styles.rel = 'stylesheet';
  styles.href = new URL('club.css', import.meta.url).href;
  document.head.append(styles);
  const log = journal(() => localStorage);
  const refreshRewards = () => {
    const rewards = new Map(profiles(log.records).map(p => [
      p.name, achievements(p).filter(a => a.earned && a.reward).map(a => a.reward),
    ]));
    api.unlocks = name => rewards.get(name)?.slice() || [];
    window.dispatchEvent(new Event('campus-unlocks'));
  };
  const dialog = element('dialog', undefined, 'cg-club');
  dialog.setAttribute('aria-label', 'Clubhouse');
  const header = element('header'), nav = element('nav'), body = element('div'), status = element('p');
  status.setAttribute('role', 'status');
  header.append(element('h2', 'Clubhouse'), button('Close', () => dialog.close()));
  dialog.append(header, nav, status, body);
  document.body.append(dialog);
  const pages = new Map([['History', historyView]]);
  pages.set('Players', playerView);
  pages.set('Rivals', rivalsView);
  pages.set('Daily', dailyView);
  pages.set('Badges', badgeView);
  let selected = 'History';
  const club = {
    api, log, render, pages, dialog,
    notify: text => { status.textContent = text; },
    clear: refreshRewards,
  };
  students(club);
  function render() {
    nav.replaceChildren();
    for (const name of pages.keys()) {
      const tab = button(name, () => {
        selected = name;
        club.notify('');
        render();
        nav.querySelector('[aria-pressed=true]').focus();
      });
      tab.setAttribute('aria-pressed', String(name === selected));
      nav.append(tab);
    }
    body.replaceChildren(pages.get(selected)(club));
  }
  refreshRewards();
  api.panel.append(button('Clubhouse', () => { render(); dialog.showModal(); }));
  api.on('start', () => dialog.close());
  api.on('result', data => {
    const row = match(data);
    if (!log.add(row)) club.notify('Storage full. The latest result only lives in this tab.');
    refreshRewards();
    if (dialog.open) render();
  });
  api.on('roster', () => { if (dialog.open) render(); });
}
