function openSchoolConsole(tab = 'feedback') {
  if (!canManageSchool()) return;
  const tabs = { feedback: '匿名回饋', notices: '校園公告', schedule: '約談時段', letters: '寄信通知' };
  const statuses = ['待處理', '討論中', '處理中', '已完成'];
  const categories = ['校務', '活動', '課程', '服務'];
  const demo = demoMode, owner = account?.id;
  const drafts = new Map();
  let snapshot, busy = false;
  let selectedId, filter = '', mentor = mentors[0], date;
  if (!Object.hasOwn(tabs, tab)) tab = 'feedback';
  openDialog('校方控制台', `
    <section class="school-console">
      <p class="sc-intro">${demo ? '展示模式 · 操作僅保存在此瀏覽器，不會對外發布。' : '校方模式 · 學生來信匿名顯示，請勿在回覆中透露個資。'}</p>
      <nav aria-label="校務管理">
        ${Object.entries(tabs).map(([key, label]) => `<button type="button" data-school-tab="${key}">${label}</button>`).join('')}
        <button type="button" id="school-refresh" title="重新整理" aria-label="重新整理">↻</button>
      </nav>
      <div class="sc-message" role="status" tabindex="-1"></div>
      <div class="sc-workspace"></div>
    </section>`, `[data-school-tab="${tab}"]`);
  modal.dataset.room = 'school';
  modal.scrollTop = 0;
  const root = modal.querySelector('.school-console');
  const find = (selector) => root.querySelector(selector);
  const workspace = find('.sc-workspace');
  const message = find('.sc-message');
  const current = () => root.isConnected && modal.open && modal.dataset.room === 'school';
  const authorized = () => demo === demoMode && owner === account?.id && canManageSchool();
  const draftKey = () => tab === 'schedule' ? `slot:${mentor}:${date}` : `${tab}:${selectedId}`;
  const booked = () => snapshot.booking.filter((b) => b.mentor === mentor && b.date === date).map((b) => b.time);
  const slots = () => drafts.get(draftKey()) ?? allowedSlots(mentor, date, snapshot.availability);

  function say(text, error = false) {
    message.classList.toggle('sc-error', error);
    message.textContent = text;
    if (text && !busy) message.focus();
  }
  async function request(body) {
    if (busy || !current()) return;
    if (!authorized()) return modal.close();
    busy = true;
    root.setAttribute('aria-busy', 'true');
    workspace.inert = true;
    find('nav').inert = true;
    say(body ? '儲存中…' : '正在讀取校務資料…');
    let error;
    const previous = snapshot;
    try {
      snapshot = await schoolRequest(body);
    } catch (err) {
      error = err;
    } finally {
      busy = false;
      root.removeAttribute('aria-busy');
      workspace.inert = false;
      find('nav').inert = false;
    }
    if (!current()) return;
    if (!authorized() || [401, 403, 412].includes(error?.status)) {
      modal.close();
      notify('校方權限已變更，請重新登入。');
      return;
    }
    if (error) {
      say(error instanceof FormIssue ? error.message : '操作未完成，請稍後重試。', true);
      if (!snapshot) workspace.innerHTML = '<button class="secondary" id="school-retry">重新載入</button>';
      return;
    }
    if (body) drafts.delete(draftKey());
    else drafts.clear();
    if (body?.action === 'publish') {
      const known = new Set(previous.notices.map((item) => item.id));
      selectedId = snapshot.notices.find((item) => !known.has(item.id))?.id;
    }
    if (body?.action === 'withdraw') selectedId = null;
    if (body?.action === 'feedback' && filter !== body.status) filter = '';
    draw();
    const success = {
      feedback: '已更新回饋，學生可在森林信箱查看。',
      publish: '已張貼到校園布告欄。', edit: '已更新公告。', withdraw: '公告已下架。',
      schedule: '已儲存約談時段。', 'send-letter': '已將通知寄到學生的站內信箱。'
    };
    say(body ? success[body.action] : '');
    if (!body) find(`[data-school-tab="${tab}"]`).focus({ preventScroll: true });
  }

  function draw() {
    for (const el of root.querySelectorAll('[data-school-tab]'))
      el.setAttribute('aria-pressed', String(el.dataset.schoolTab === tab));
    if (tab === 'letters') {
      workspace.replaceChildren();
      return renderTeacherMail(workspace, snapshot, request);
    }
    if (tab === 'schedule') return drawSchedule();
    const inbox = tab === 'feedback';
    const summary = inbox ? `<div class="sc-summary" role="group" aria-label="依進度篩選">
      ${['', ...statuses].map((status) => `<button data-school-status="${status}" aria-pressed="${status === filter}">
        ${status || '全部'}<b>${snapshot.ideas.filter((idea) => !status || idea.status === status).length}</b></button>`).join('')}
    </div>` : `<div class="sc-row"><strong>已張貼 ${snapshot.notices.length} 則</strong>
      <button id="school-new" class="gold">＋ 新增公告</button></div>`;
    workspace.innerHTML = `${summary}
      <div class="sc-columns">
        <section class="sc-index" aria-label="${tabs[tab]}列表">
          <div class="sc-tools">
            <input type="search" id="school-search" aria-label="搜尋${tabs[tab]}" placeholder="${inbox ? '搜尋提議、回覆' : '搜尋標題、內文'}">
            ${inbox ? '<select id="school-sort" aria-label="排序"><option value="new">最新優先</option><option value="votes">附議最多</option></select>' : ''}
          </div>
          <div class="sc-list"></div>
        </section>
        <section class="sc-detail" aria-label="內容與編輯"></section>
      </div>`;
    listItems();
  }
  function listItems() {
    const inbox = tab === 'feedback';
    const query = find('#school-search').value.trim().toLocaleLowerCase();
    const items = (inbox ? snapshot.ideas : snapshot.notices).filter((item) =>
      (!inbox || !filter || item.status === filter) &&
      [item.title, item.text, item.reply].some((field) => field?.toLocaleLowerCase().includes(query)));
    if (!inbox) items.sort((a, b) => Number(b.pinned) - Number(a.pinned));
    else if (find('#school-sort').value === 'votes') items.sort((a, b) => b.votes - a.votes);
    const selected = items.find((item) => item.id === selectedId) ?? items[0];
    selectedId = selected?.id;
    find('.sc-list').innerHTML = items.map((item) => `
      <button type="button" data-school-item="${esc(item.id)}" aria-pressed="${item === selected}">
        <span><b>${inbox ? esc(item.status) : (item.pinned ? '置頂 · ' : '') + esc(item.category)}</b>
        <small>${inbox ? `${esc(item.votes)} 人附議` : esc(stamp(item.at))}</small></span>
        <span class="sc-excerpt">${esc(inbox ? item.text : item.title)}</span>
      </button>`).join('') || '<p class="sc-empty">這裡還沒有符合條件的紀錄。</p>';
    if (selected || (!inbox && !snapshot.notices.length)) drawEditor(selected);
    else find('.sc-detail').innerHTML = `<p class="sc-empty">${query || filter ? '請換個關鍵字或調整篩選。' : '收到學生的匿名提議後，就能在這裡回覆。'}</p>`;
  }
  function drawEditor(item, focus = false) {
    selectedId = item?.id;
    const inbox = tab === 'feedback';
    const values = drafts.get(draftKey()) ?? item ?? {};
    for (const row of root.querySelectorAll('[data-school-item]'))
      row.setAttribute('aria-pressed', String(row.dataset.schoolItem === selectedId));
    const editor = inbox ? `
      <article class="sc-letter">
        <h3>匿名校園來信 <small>${esc(item.votes)} 人附議</small></h3>
        <p tabindex="0">${esc(item.text)}</p>
      </article>
      <label>處理進度<select name="status">${options(statuses, values.status)}</select></label>
      <label>校方回覆（選填）<textarea maxlength="400" name="reply" placeholder="說明目前進度或預計完成時間">${esc(values.reply)}</textarea></label>
      <p class="sc-hint">進度與回覆會公開顯示在森林信箱，回覆最多 400 字。</p>` : `
      <h3>${item ? '編輯公告' : '新增公告'}</h3>
      <div class="sc-row">
        <label>公告分類<select name="category">${options(categories, values.category)}</select></label>
        <label class="sc-pin"><input type="checkbox" name="pinned" ${values.pinned ? 'checked' : ''}>置頂公告</label>
      </div>
      <label>標題<input name="title" maxlength="60" required value="${esc(values.title)}" placeholder="限 60 字"></label>
      <label>公告內容<textarea name="text" maxlength="1200" required placeholder="請填寫與學生相關的時間、地點或辦理方式">${esc(values.text)}</textarea></label>
      <p class="sc-hint">內容最多 1,200 字。發布後所有訪客都能在布告欄閱讀。</p>`;
    find('.sc-detail').innerHTML = `<form id="school-editor">
      ${editor}
      <div class="sc-actions">
        ${!inbox && item ? '<button type="button" id="school-withdraw" class="danger">下架</button>' : ''}
        <button type="submit" class="gold">${inbox ? '儲存回覆與進度' : item ? '儲存公告' : '發布公告'}</button>
      </div>
      <div class="sc-confirm" hidden>
        <p>確定下架這則公告？學生將無法再從布告欄閱讀。</p>
        <button type="button" class="secondary" id="school-cancel">取消</button>
        <button type="button" class="danger" id="school-confirm">確認下架</button>
      </div>
    </form>`;
    if (focus) {
      const target = find('#school-editor');
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest' });
    }
  }

  function drawSchedule() {
    const days = Array.from({ length: 14 }, (_, i) => schoolDay(i + 1));
    if (!days.includes(date)) date = days.find((d) => allowedSlots(mentor, d, []).length) || days[0];
    workspace.innerHTML = `<div class="sc-calendar">
      <div class="sc-row">
        <label>約談老師<select id="school-mentor">${options(mentors, mentor)}</select></label>
        <label>日期<input id="school-date" type="date" required min="${days[0]}" max="${days.at(-1)}" value="${date}"></label>
      </div>
      <p class="sc-hint">台灣時間 · 可設定明天起 14 天的時段，每個時段開放一人。已預約的時段無法移除。</p>
      <form id="school-editor">
        <div class="sc-times"></div>
        <div class="sc-add">
          <label>新增時段<input type="time" id="school-time" step="60"></label>
          <button type="button" class="secondary" id="school-add-time">加入時段</button>
        </div>
        <div class="sc-actions">
          <button type="button" id="school-defaults">恢復預設</button>
          <button type="button" id="school-clear">關閉未預約時段</button>
          <button type="submit" class="gold">儲存時段</button>
        </div>
      </form></div>`;
    drawTimes();
  }
  function drawTimes(changed) {
    const locked = booked();
    const times = [...new Set([...(changed ?? slots()), ...locked])].sort();
    if (changed) drafts.set(draftKey(), times);
    const weekday = new Date(date + 'T12:00:00').toLocaleDateString('zh-TW', { weekday: 'short' });
    find('.sc-times').innerHTML = `
      <div class="sc-row"><h3>${esc(mentor)} · ${esc(date.slice(5))} ${esc(weekday)}</h3>
        <span>可預約 ${times.length - locked.length} 人　已預約 ${locked.length} 人</span></div>
      <div class="sc-slots">${times.map((t) => locked.includes(t)
        ? `<span><b>${esc(t)}</b> 已預約</span>`
        : `<button type="button" data-remove-time="${esc(t)}" aria-label="移除 ${esc(t)} 時段"><b>${esc(t)}</b> 可預約　×</button>`)
        .join('') || '<p class="sc-empty">當日沒有開放時段。</p>'}</div>
      <p class="sc-hint" role="status">${drafts.has(draftKey()) ? '尚未儲存，儲存後學生才能看見變更。' : '點選可預約時段即可移除。'}</p>`;
  }
  function editorValues() {
    const form = find('#school-editor');
    const values = Object.fromEntries(new FormData(form));
    if (tab === 'notices') values.pinned = form.elements.pinned.checked;
    return values;
  }
  function addTime() {
    const input = find('#school-time');
    const proposed = [...new Set([...slots(), ...booked(), input.value])].sort();
    if (!input.value || !input.checkValidity()) say('請選擇完整的時間。', true);
    else if (slots().includes(input.value) || booked().includes(input.value)) say('已有相同時段。', true);
    else if (proposed.length > 24) say('一天最多開放 24 個時段。', true);
    else {
      drawTimes(proposed);
      input.value = '';
      input.focus();
      return true;
    }
    return false;
  }
  root.oninput = (event) => {
    if (busy || tab === 'letters') return;
    say('');
    event.target.setCustomValidity?.('');
    if (event.target.id === 'school-search') listItems();
    else if (tab !== 'schedule' && event.target.form) drafts.set(draftKey(), editorValues());
  };
  root.onchange = ({ target }) => {
    if (busy || tab === 'letters') return;
    if (target.id === 'school-sort') listItems();
    if (target.id === 'school-mentor' || target.id === 'school-date') {
      if (!find('#school-date').checkValidity()) return;
      mentor = find('#school-mentor').value;
      date = find('#school-date').value;
      find('#school-time').value = '';
      drawTimes();
    }
  };
  root.onclick = (event) => {
    const button = event.target.closest('button');
    if (!button || busy || !current()) return;
    const attrs = button.dataset;
    if (['school-refresh', 'school-retry'].includes(button.id)) return request();
    if (!snapshot || !authorized()) return;
    say('');
    if (attrs.schoolTab) {
      tab = attrs.schoolTab;
      selectedId = null;
      draw();
    } else if (tab === 'letters') return;
    else if ('schoolStatus' in attrs) {
      filter = attrs.schoolStatus;
      for (const btn of root.querySelectorAll('[data-school-status]'))
        btn.setAttribute('aria-pressed', String(btn === button));
      listItems();
    } else if (attrs.schoolItem) {
      const rows = tab === 'feedback' ? snapshot.ideas : snapshot.notices;
      drawEditor(rows.find((item) => item.id === attrs.schoolItem), true);
    } else if (button.id === 'school-new') {
      drawEditor(null, true);
      find('[name=title]').focus();
    } else if (button.id === 'school-withdraw' || button.id === 'school-cancel') {
      const confirm = button.id === 'school-withdraw';
      find('.sc-actions').hidden = confirm;
      find('.sc-confirm').hidden = !confirm;
      find(confirm ? '#school-cancel' : '#school-withdraw').focus();
    } else if (button.id === 'school-confirm') {
      return request({ action: 'withdraw', id: selectedId });
    } else if (tab === 'schedule' && button.type === 'button') {
      if (!find('#school-date').reportValidity()) return;
      if (button.id === 'school-defaults' || button.id === 'school-clear') {
        find('#school-time').value = '';
        drawTimes(button.id === 'school-clear' ? [] : allowedSlots(mentor, date, []));
      }
      if (attrs.removeTime) drawTimes(slots().filter((t) => t !== attrs.removeTime));
      if (button.id === 'school-add-time') addTime();
    }
  };
  root.onsubmit = (event) => {
    if (tab === 'letters') return;
    event.preventDefault();
    if (busy || !current() || !authorized() || !snapshot) return;
    if (tab === 'schedule') {
      if (!find('#school-date').reportValidity()) return;
      if (find('#school-time').value && !addTime()) return;
      return request({ action: 'schedule', mentor, date, times: [...new Set([...slots(), ...booked()])].sort() });
    }
    const values = editorValues();
    for (const key of ['title', 'text']) {
      if (key in values && !values[key].trim()) {
        const field = event.target.elements[key];
        field.setCustomValidity('請輸入有效內容。');
        return field.reportValidity();
      }
    }
    const action = tab === 'feedback' ? 'feedback' : selectedId ? 'edit' : 'publish';
    return request({ action, id: selectedId, ...values });
  };
  void request();
}
