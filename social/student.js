import { tournaments } from './tournament.js';
import { weekly } from './board.js';
import { button, element } from './ui.js';

async function request(action, body = {}) {
  try {
    const res = await fetch('/campus/' + action, {
      method:'POST', mode:'same-origin', redirect:'error', signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type':'application/json', 'X-Campus-Request':'1' },
      body:JSON.stringify(body),
    });
    const data = await res.json();
    if (data?.error) return { error: data.error };
    if (res.ok && data && typeof data === 'object') return data;
  } catch { /* Static deployments and expired student sessions still allow local play. */ }
  return { error:'Campus services are unavailable. Check campus sign-in or continue as a guest.' };
}

export function students(club) {
  let profile, revision = 0;
  function disconnect() {
    revision++;
    profile = null;
    for (const reset of account.reset) reset();
    club.render();
  }
  const account = {
    async run(action, body, done) {
      const id = ++revision;
      const data = await request(action, profile?.alias ? { ...body, signedInAs:profile.alias } : body);
      if (revision !== id) return;
      if (data.error) return club.notify(data.error);
      club.notify('');
      done(data);
      club.render();
    },
    get alias() { return profile?.alias; },
    sections: [], reset: [],
  };
  tournaments(club, account);
  weekly(club, account);
  club.pages.set('Campus', () => {
    const section = element('section');
    section.append(element('p', 'Guest play is always available. Student accounts require a school running the campus service.'));
    if (!profile) {
      const link = element('a', 'Student sign-in ↗');
      link.href = '/campus/connect';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      section.append(element('h3', 'Sign in through your school'), link,
        element('p', 'Come back after signing in and check your account.'),
        button('Check sign-in', () => account.run('profile', {}, data => { profile = data; })));
    } else if (!profile.alias) {
      const alias = element('input');
      alias.maxLength = 12;
      alias.placeholder = 'Nickname';
      alias.setAttribute('aria-label', 'Public campus nickname');
      section.append(element('h3', 'Choose a public nickname'),
        element('p', 'Use 2–12 letters, numbers, underscores or hyphens. Use the same name on your controller.'),
        alias, button('Create student profile', () => account.run('register', { alias:alias.value.trim() }, data => { profile = data; })));
    } else {
      section.append(element('h3', 'Signed in as ' + profile.alias),
        element('p', 'Your opponent can join as a guest. Use your campus nickname on your phone.'));
      for (const draw of account.sections) section.append(draw(account));
      section.append(button('Disconnect', disconnect),
        button('Delete campus profile', () => {
          if (confirm('Delete your student profile and campus results?')) {
            account.run('forget', {}, disconnect);
          }
        }), element('p', 'Disconnecting leaves your school session open. Sign out through your school before leaving this computer.'));
    }
    return section;
  });
}
