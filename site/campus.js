// Demo staff use the same fictional world as the demo student, never the school API.
function canManageSchool() {
  return demoMode || (usingAccount() && account.isSchool === true);
}

function schoolDemoView(state) {
  const { ideas, notices, letters, booking, availability } = state;
  return {
    ideas: ideas.map(({ id, text, votes, status, reply = '' }) => ({ id, text, votes, status, reply })),
    notices: [...notices].sort((a, b) => Number(b.pinned) - Number(a.pinned)),
    sent: letters.map(({ id, title, text, at, read }) => ({
      id, title, text, at, read, email: 'demo@student.example'
    })),
    booking: booking.filter((b) => b.date >= schoolDay(1) && b.date <= schoolDay(14))
      .map(({ mentor, date, time }) => ({ mentor, date, time })),
    availability
  };
}

function changeSchoolDemo(state, body) {
  const { action, id, title, text, category, pinned, date, mentor } = body;
  const at = new Date().toISOString();
  switch (action) {
    case 'feedback': {
      const idea = state.ideas.find((item) => item.id === id);
      if (!idea) throw new FormIssue('找不到這則提議，請重新整理。');
      idea.status = body.status;
      idea.reply = body.reply.trim();
      break;
    }
    case 'schedule': {
      const sameDay = (row) => row.mentor === mentor && row.date === date;
      const slots = [...new Set(body.times)].sort();
      if (!mentors.includes(mentor) || date < schoolDay(1) || date > schoolDay(14) ||
          slots.length > 24 || slots.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))
        throw new FormIssue('請檢查日期與時段，每天至多開放 24 個時段。');
      if (state.booking.some((b) => sameDay(b) && !slots.includes(b.time)))
        throw new FormIssue('已預約的時段不能移除，請重新整理。');
      state.availability = state.availability.filter((s) => !sameDay(s) && s.date >= schoolDay(1));
      state.availability.push({ mentor, date, times: slots });
      break;
    }
    case 'publish':
      state.notices.unshift({ id: crypto.randomUUID(), title, text, category, pinned, at });
      break;
    case 'edit':
    case 'withdraw': {
      const index = state.notices.findIndex((notice) => notice.id === id);
      if (index < 0) throw new FormIssue('找不到這則公告，請重新整理。');
      if (action === 'withdraw') state.notices.splice(index, 1);
      else Object.assign(state.notices[index], { title, text, category, pinned });
      break;
    }
    case 'send-letter':
      state.letters.unshift({ id: crypto.randomUUID(), title, text, sender: mentors[0], at, read: false });
      break;
    default:
      throw new FormIssue('無法辨識校務操作。');
  }
}

async function schoolRequest(body) {
  if (!canManageSchool()) throw new FormIssue('此帳號沒有校方權限。');
  if (demoMode) {
    const next = await transact(true, body ? (state) => changeSchoolDemo(state, body) : undefined);
    if (!demoMode) throw new FormIssue('模式已切換，請重新開啟。');
    data = next;
    readError = false;
    if (body) updates?.postMessage('demo');
    render();
    return schoolDemoView(next);
  }
  const owner = account.id;
  let snapshot;
  try {
    snapshot = await accountApi('school', body, owner);
  } catch (error) {
    if (error.status === 403) void refreshIdentity();
    throw error;
  }
  if (!usingAccount() || owner !== account.id || !canManageSchool())
    throw new FormIssue('身分已切換，請重新開啟。');
  if (body) {
    updates?.postMessage('account:' + owner);
    await reloadData();
    render();
  }
  return snapshot;
}

function campusStamp(iso) {
  return new Date(iso).toLocaleString('zh-TW', {
    timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
}

function syncCampusControls() {
  for (const el of document.querySelectorAll('[data-action="school"]')) {
    el.hidden = !canManageSchool();
    el.disabled = loading;
    const label = demoMode ? '校方體驗' : '校方後台';
    (el.querySelector('span') || el).textContent = label;
    el.setAttribute('aria-label', label);
    el.title = label;
  }
  if (!canManageSchool() && modal.open && modal.dataset.room === 'school') modal.close();
  const count = (data.letters || []).filter((letter) => !letter.read).length;
  for (const el of document.querySelectorAll('[data-place="ideas"], #cards [href="#ideas"], .map-link')) {
    el.querySelector('.unread-post')?.remove();
    if (count) {
      const badge = document.createElement('b');
      badge.className = 'unread-post';
      badge.textContent = count > 99 ? '99+' : count;
      badge.setAttribute('aria-label', count + ' 封未讀來信');
      el.append(badge);
    }
    if (el.classList.contains('map-link'))
      el.setAttribute('aria-label', '森林地圖' + (count ? '，' + count + ' 封未讀來信' : ''));
  }
}

function openNoticeBoard(source = 'school') {
  const demo = demoMode;
  openDialog('校園布告欄', `
    <section class="notice-board">
      <div class="board-sources" role="group" aria-label="消息來源">
        <button type="button" data-source="school" aria-pressed="true">校方公告</button>
        <button type="button" data-source="chirpy" aria-pressed="false">師大活動</button>
      </div>
      <section class="board-school">
        <header><span>${demo ? '虛構展示' : '校方發布'}　·　校園最新消息</span>
          ${canManageSchool() ? '<button type="button" class="board-publish">管理公告 ›</button>' : ''}
        </header>
        <div class="board-pages"></div>
      </section>
      <section class="board-chirpy" aria-label="臺師大校園活動廣場" hidden></section>
    </section>`, source === 'chirpy' ? '[data-source="chirpy"]' : '[data-source="school"]');
  modal.dataset.room = 'board';
  modal.scrollTop = 0;
  const root = modal.querySelector('.notice-board');
  const pages = root.querySelector('.board-pages');
  const publish = root.querySelector('.board-publish');
  if (publish) publish.onclick = () => openSchoolConsole('notices');
  let notices = [];
  function readNotice(index) {
    const item = notices[index];
    const paper = pages.querySelector('.board-paper');
    paper.innerHTML = `<div class="paper-head"><span>${item.pinned ? '◆ 置頂　' : ''}${esc(item.category)}</span>
      <time>${esc(campusStamp(item.at))}</time></div>
      <h3>${esc(item.title)}</h3><p>${esc(item.text)}</p>
      <footer>校方公告　✧</footer>`;
    paper.scrollTop = 0;
    for (const [i, button] of [...pages.querySelectorAll('[data-notice]')].entries())
      button.setAttribute('aria-pressed', String(i === index));
  }
  async function loadBoard() {
    pages.innerHTML = '<p class="board-empty" role="status">正在讀取公告…</p>';
    try {
      notices = demo ? schoolDemoView(await transact(true)).notices : (await accountApi('notices')).notices;
      if (!root.isConnected || !modal.open || demo !== demoMode) return;
      if (!notices.length) {
        pages.innerHTML = '<p class="board-empty" role="status">目前沒有公告，稍後再來看看吧。</p>';
        return;
      }
      pages.innerHTML = `<div class="board-index" role="group" aria-label="公告清單">
        ${notices.map((item, i) => `<button type="button" data-notice="${i}">
          <small>${item.pinned ? '◆ 置頂　' : ''}${esc(item.category)}　${esc(campusStamp(item.at).slice(5, 10))}</small>
          <strong>${esc(item.title)}</strong></button>`).join('')}
        </div>
        <article class="board-paper" tabindex="0" aria-live="polite"></article>`;
      readNotice(0);
    } catch {
      pages.innerHTML = '<p class="board-empty" role="alert">暫時無法取得公告。 <button type="button" class="secondary">重新載入</button></p>';
      pages.querySelector('button').onclick = loadBoard;
    }
  }
  pages.onclick = (event) => {
    const button = event.target.closest('[data-notice]');
    if (button) readNotice(Number(button.dataset.notice));
  };
  const school = root.querySelector('.board-school');
  const chirpy = root.querySelector('.board-chirpy');
  const switches = root.querySelectorAll('[data-source]');
  let activityView;
  function switchSource(next) {
    const external = next === 'chirpy';
    school.hidden = external;
    chirpy.hidden = !external;
    for (const tab of switches)
      tab.setAttribute('aria-pressed', String(tab.dataset.source === next));
    if (external) {
      activityView ??= mountChirpy(chirpy);
      activityView.show();
    } else if (!pages.hasChildNodes()) {
      void loadBoard();
    }
    modal.scrollTop = 0;
  }
  for (const tab of switches) tab.onclick = () => switchSource(tab.dataset.source);
  switchSource(source === 'chirpy' ? 'chirpy' : 'school');
  modal.addEventListener('close', () => {
    activityView?.dispose();
    if (location.hash === '#chirpy' && !modal.open) history.replaceState(null, '', '#home');
  }, { once: true });
}

function studentMail() {
  const letters = data.letters || [];
  const current = letters.find((letter) => letter.id === roomView.privateLetter);
  if (!letters.length)
    return `<div class="play-area inbox-empty">${emptyProp(usingAccount() || demoMode ? '還沒有收到老師的通知。' : '登入旅人帳號後，即可查看老師寄給你的站內信。')}</div>`;
  if (current)
    return `<div class="play-area inbox-content">
      <article class="personal-letter" tabindex="0">
        <div class="paper-head"><strong>${esc(current.sender)}</strong><time>${esc(campusStamp(current.at))}</time></div>
        <h3>${esc(current.title)}</h3><p>${esc(current.text)}</p>
      </article></div>`;
  return `<div class="play-area inbox-content"><div class="inbox-stack" role="group" aria-label="老師來信">
    ${letters.map((letter) => `<button type="button" data-room="read-letter" data-id="${esc(letter.id)}">
      <span class="letter-state ${letter.read ? '' : 'is-new'}">${letter.read ? '已讀' : '未讀'}</span>
      <strong>${esc(letter.title)}</strong>
      <small>${esc(letter.sender)}　·　${esc(campusStamp(letter.at))}</small>
    </button>`).join('')}</div></div>`;
}

async function readTeacherLetter(id) {
  const letter = data.letters.find((entry) => entry.id === id);
  if (!letter) return;
  roomView.privateLetter = id;
  render();
  panel.querySelector('.personal-letter')?.focus({ preventScroll: true });
  if (letter.read) return;
  try {
    await updateData((s) => {
      const target = s.letters.find((entry) => entry.id === id);
      if (!target) throw new FormIssue('找不到這封信，請重新整理。');
      target.read = true;
      return { action: 'read-letter', id };
    });
    // Do not replace the open letter or reset reading position.
    syncCampusControls();
  } catch (error) {
    report(error);
  }
}
