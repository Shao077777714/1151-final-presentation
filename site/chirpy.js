// Public, read-only information. Keep it separate from school publishing and demo data.
function mountChirpy(root) {
  const feeds = {
    latest: '最新活動', hot: '熱門活動', admin: '行政公告',
    academic: '學術活動', arts: '藝文體育', clubs: '社團活動'
  };
  const home = 'https://pr.ntnu.edu.tw/chirpy/';
  const link = (url, label, cls = '') =>
    `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer"
      aria-label="${label}（另開分頁）">${label} <span aria-hidden="true">↗</span></a>`;
  root.innerHTML = `
    <div class="chirpy-source">
      ${link(home, '臺師大校園活動廣場')}
      ${link(home + 'calendar.php', '官方行事曆')}
    </div>
    <div class="chirpy-controls">
      <div class="chirpy-feeds" role="group" aria-label="活動分類">
        ${Object.entries(feeds).map(([id, name]) =>
          `<button type="button" data-feed="${id}" aria-pressed="false">${name}</button>`).join('')}
      </div>
      <label class="chirpy-search">
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="8" cy="8" r="6"/><path d="M12 12L18 18"/>
        </svg>
        <input type="search" autocomplete="off" maxlength="100" placeholder="搜尋活動或地點" aria-label="搜尋此分類的活動或地點">
      </label>
    </div>
    <div class="chirpy-caption" role="status"></div>
    <div class="board-pages chirpy-pages"></div>`;

  const buttons = root.querySelectorAll('[data-feed]');
  const pages = root.querySelector('.chirpy-pages');
  const status = root.querySelector('.chirpy-caption');
  const search = root.querySelector('input');
  let feed = 'latest', response, pending, activeId;
  let lastLoad = 0;

  const normalize = text => text.normalize('NFKC').toLocaleLowerCase().trim();
  const range = event => [event.start, event.end].filter(Boolean)
    .map(value => esc(value.replaceAll('-', '/'))).join(' 至 ');
  const current = () => root.isConnected && modal.open;
  function read(id) {
    const event = response.events.find(item => item.id === id);
    if (!event) return;
    activeId = id;
    for (const button of pages.querySelectorAll('[data-event]'))
      button.setAttribute('aria-pressed', String(button.dataset.event === id));
    const paper = pages.querySelector('.board-paper');
    const [year, month, day] = event.start.slice(0, 10).split('-');
    paper.innerHTML = `<div class="chirpy-paper-head">
      <span class="chirpy-stamp" aria-hidden="true">${esc(month)} 月<b>${esc(day)}</b></span>
      <div><small>${esc(year)}　✦　${feeds[feed]}</small>
        <h3>${esc(event.title)}</h3>
      </div>
    </div>
    <dl class="chirpy-fields">
      <dt>公告起訖</dt><dd>${range(event)}</dd>
      <dt>地點</dt><dd>${esc(event.place || '請見活動原文')}</dd>
    </dl>
    <p class="chirpy-note">起訖時間可能包含報名期間，實際場次請以活動原文為準。</p>
    ${link(home + 'ntnu_event.php?event=' + id, '查看活動原文', 'chirpy-open')}`;
    paper.scrollTop = 0;
  }

  function message(text, action, label) {
    pages.innerHTML = `<div class="chirpy-message">
      <span aria-hidden="true">✧</span><p>${text}</p>
      ${action ? `<button type="button" class="secondary">${label}</button>` : ''}
    </div>`;
    if (action) pages.querySelector('button').onclick = action;
  }

  function renderList() {
    if (!response) return;
    const query = normalize(search.value);
    const events = response.events.filter(e => normalize(e.title + ' ' + e.place).includes(query));
    status.classList.toggle('is-stale', response.stale);
    const stamp = campusStamp(response.updatedAt);
    status.innerHTML = `<span>${query ? '符合 ' : ''}${events.length} 則活動</span>
      <span>${response.stale ? '暫時無法更新，顯示上次資料' : '同步於'} ${esc(stamp)}</span>`;
    if (!response.events.length) {
      message('這個分類目前沒有活動，可以切換分類或查看官方行事曆。');
      return;
    }
    if (!events.length) {
      message('這個分類沒有符合的活動，試試其他關鍵字。', () => {
        search.value = '';
        search.focus();
        renderList();
      }, '清除搜尋');
      return;
    }
    pages.innerHTML = `<div class="board-index" role="group" aria-label="${feeds[feed]}清單">
      ${events.map(e => `<button type="button" data-event="${esc(e.id)}">
        <small>${esc(e.start.slice(0, 10).replaceAll('-', '/'))}</small>
        <strong>${esc(e.title)}</strong>
      </button>`).join('')}
    </div>
    <article class="board-paper" aria-label="活動詳情" aria-live="polite" tabindex="0"></article>`;
    read(events.some(item => item.id === activeId) ? activeId : events[0].id);
  }

  async function load(next, switching = false) {
    pending?.abort();
    const request = new AbortController();
    pending = request;
    if (feed !== next) search.value = '';
    feed = next;
    response = null;
    activeId = null;
    for (const button of buttons)
      button.setAttribute('aria-pressed', String(button.dataset.feed === feed));
    search.disabled = true;
    status.textContent = '正在讀取師大活動…';
    pages.setAttribute('aria-busy', 'true');
    message('正在整理活動清單，也可以直接開啟上方的活動廣場。');
    const timeout = setTimeout(() => request.abort(), 18000);
    try {
      // Rapid category changes should only send the last request to the university.
      if (switching) {
        await new Promise(resolve => setTimeout(resolve, 180));
        if (pending !== request || !current()) return;
      }
      const result = await fetch('./api/chirpy?feed=' + feed, {
        credentials: 'omit', signal: request.signal, referrerPolicy: 'no-referrer'
      });
      if (!result.ok) throw new Error();
      const data = await result.json();
      if (pending !== request || !current()) return;
      if (data.feed !== feed || !Array.isArray(data.events) ||
        !Number.isFinite(Date.parse(data.updatedAt)))
        throw new Error();
      response = data;
      lastLoad = Date.now();
      search.disabled = !data.events.length;
      renderList();
    } catch {
      if (pending !== request || !current()) return;
      status.textContent = '暫時無法讀取活動。';
      message('請稍後再試，或直接開啟上方的活動廣場與行事曆。', () => load(feed), '重新載入');
    } finally {
      clearTimeout(timeout);
      if (pending === request) {
        pending = null;
        pages.removeAttribute('aria-busy');
      }
    }
  }

  root.onclick = event => {
    const button = event.target.closest('button');
    if (button?.dataset.event) read(button.dataset.event);
    if (button?.dataset.feed && button.dataset.feed !== feed) void load(button.dataset.feed, true);
  };
  search.oninput = () => {
    activeId = null;
    renderList();
  };
  return {
    show() {
      if (!pending && (!response || response.stale || Date.now() - lastLoad >= 15 * 60000))
        void load(feed);
    },
    dispose() {
      pending?.abort();
      pending = null;
    }
  };
}
