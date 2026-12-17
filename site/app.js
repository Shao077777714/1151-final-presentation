const $ = (selector) => document.querySelector(selector);
const panel = $('#module');
const modal = $('#dialog');
let selected = 'stars';
let diaryFilter = '';
let noticeTimer;
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]
  );
const stamp = (iso) =>
  new Date(iso).toLocaleString('zh-TW', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
const icon = (name) => `<i data-icon="${name}"></i>`;
const art = (name) => `<span class="tile-art" data-art="${name}"></span>`;
const moodTag = (mood) =>
  `<span class="mood" style="--star:${moods[mood] || '#ffdc8f'}">✦　${esc(mood)}</span>`;
const options = (values, current) =>
  values
    .map((v) => `<option${v === current ? ' selected' : ''}>${esc(v)}</option>`)
    .join('');
const btn = (label, action, id = '', style = 'secondary', disabled = false) =>
  `<button type="button" class="${style}" data-action="${action}" data-id="${esc(id)}"${disabled ? ' disabled' : ''}>${label}</button>`;
function notify(message) {
  (document.querySelector('dialog[open]') || document.body).appendChild(
    $('#notice')
  );
  clearTimeout(noticeTimer);
  $('#notice').textContent = message;
  noticeTimer = setTimeout(() => ($('#notice').textContent = ''), 4500);
}
function report(error) {
  const message =
    error instanceof FormIssue
      ? error.message
      : usingAccount()
        ? '未能儲存到帳號，請稍後重試。'
        : '無法讀取或儲存本機資料，請確認瀏覽器允許網站儲存，再重試。';
  if (modal.open && $('.form-error')) $('.form-error').textContent = message;
  else notify(message);
}
function openDialog(title, body, focusSelector) {
  $('#dialog-content').innerHTML = `<h2 id="dialog-title">${title}</h2>${body}`;
  modal.dataset.room = sheet.dataset.room || '';
  modal.setAttribute('aria-labelledby', 'dialog-title');
  if (!modal.open) modal.showModal();
  const focus =
    modal.querySelector(focusSelector || 'textarea,input,select') ||
    modal.querySelector('.close');
  focus.focus();
}
$('.close').onclick = () => modal.close();
modal.addEventListener('click', (e) => {
  if (e.target === modal) modal.close();
});
function form(title, description, fields, submit, onSave, success, afterSave, afterRender) {
  openDialog(
    title,
    `<p class="helper">${description}</p><form class="fields">${fields}<p class="form-error" role="alert"></p><div class="actions"><button class="gold" type="submit">${submit}</button>${btn('取消', 'close')}</div></form>`
  );
  modal.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const submitButton = e.currentTarget.querySelector('button[type=submit]');
    if (submitButton.disabled) return;
    const values = new FormData(e.currentTarget);
    submitButton.disabled = true;
    try {
      await updateData((latest) => onSave(latest, values));
      modal.close();
      afterSave?.();
      render();
      await afterRender?.();
      notify(success);
    } catch (error) {
      report(error);
    } finally {
      submitButton.disabled = false;
    }
  };
}
function content(values, key, max) {
  const value = String(values.get(key) || '').trim();
  if (!value || value.length > max)
    throw new FormIssue(`請填寫 1 至 ${max} 字的有效內容。`);
  return value;
}
const area = (label, max, value = '') =>
  `<label>${label}（最多 ${max} 字）<textarea name="text" required maxlength="${max}">${esc(value)}</textarea></label>`;
const moodField = (current) =>
  `<label>心情標記<select name="mood">${options(Object.keys(moods), current || (usingAccount() ? account.mood : null))}</select></label>`;
function newStar() {
  const starId = crypto.randomUUID();
  form(
    '發射心情星',
    '星星會出現在共用星空。請勿留下姓名、聯絡方式或其他個資。',
    area('今天的心情', 280) + moodField(),
    '發射星星',
    (s, v) => {
      const text = content(v, 'text', 280);
      s.stars.unshift({
        id: starId,
        text,
        mood: v.get('mood'),
        author: '匿名旅人',
        mine: true,
        replies: [],
        at: new Date().toISOString()
      });
      return { action: 'star', id: starId, text, mood: v.get('mood') };
    },
    '你的心情星已升上夜空。',
    null,
    () => StarDome.launch(starId)
  );
}
function mealForm() {
  const mealId = crypto.randomUUID();
  form(
    '建立飯局',
    '請選擇校園公共場所，先確認時間、地點與名額。',
    `<label>飯局名稱<input name="title" maxlength="40" required></label><label>飯局類型<select name="kind">${options(['臨時飯局', '固定午餐桌'])}</select></label><div class="pair"><label>首次用餐日期<input type="date" name="date" min="${day()}" value="${day(1)}" required></label><label>用餐時間<input type="time" name="time" value="12:00" required></label></div><label>集合地點<input name="where" maxlength="60" required></label><label>人數上限（含自己）<input type="number" name="capacity" min="2" max="20" value="4" required></label>`,
    '建立飯局',
    (s, v) => {
      const capacity = Number(v.get('capacity'));
      if (!Number.isInteger(capacity) || capacity < 2 || capacity > 20)
        throw new FormIssue('請選擇 2 至 20 人。');
      s.meals.unshift({
        id: mealId,
        title: content(v, 'title', 40),
        where: content(v, 'where', 60),
        kind: v.get('kind'),
        date: v.get('date'),
        time: v.get('time'),
        capacity,
        others: 0,
        joined: true
      });
      return { action: 'meal', ...s.meals[0] };
    },
    '飯局已建立，已保留你的座位。',
    () => {
      roomView.page = 0;
    }
  );
}
function mealText(m) {
  return `${esc(m.date)} ${esc(m.time)}${m.kind === '固定午餐桌' ? ' 起，每週同日' : ''} · ${esc(m.where)}`;
}
function mealJoin(id, joining) {
  const m = data.meals.find((x) => x.id === id);
  if (!m) return;
  form(
    joining ? '加入飯局' : '退出飯局',
    `${esc(m.title)} · ${mealText(m)}`,
    `<p>共 ${m.capacity} 個座位，剩餘 ${m.capacity - m.others - Number(m.joined)} 位。請在公共場所會合並保管好隨身物品。</p>`,
    joining ? '確認加入' : '確認退出',
    (s) => {
      const latest = s.meals.find((x) => x.id === id);
      if (
        !latest ||
        latest.joined === joining ||
        (joining && latest.others >= latest.capacity)
      )
        throw new FormIssue('名額或報名狀態已更新，請關閉後重新查看。');
      latest.joined = joining;
      return { action: joining ? 'join' : 'leave', id };
    },
    joining ? '已加入飯局。' : '已退出，座位已釋出。'
  );
}
function diaryForm(id) {
  const existing = data.diary.find((x) => x.id === id);
  const entryId = existing?.id || crypto.randomUUID();
  form(
    existing ? '編輯日記' : '新增日記',
    usingAccount()
      ? '日記保存到你的帳號，只有登入這個帳號才能在網站中讀取。'
      : '只在這個瀏覽器的日記區保存。共用裝置上的其他使用者也可能讀取。',
    `<label>記錄日期<input type="date" name="date" required value="${esc(existing?.date || day())}"></label>${moodField(existing?.mood)}${area('日記內容', 1500, existing?.text)}`,
    '保存日記',
    (s, v) => {
      const entry = {
        id: entryId,
        date: v.get('date'),
        text: content(v, 'text', 1500),
        mood: v.get('mood')
      };
      if (existing) {
        const index = s.diary.findIndex((x) => x.id === id);
        if (
          index < 0 ||
          JSON.stringify(s.diary[index]) !== JSON.stringify(existing)
        )
          throw new FormIssue('這篇日記已變更，請關閉後重新開啟。');
        s.diary[index] = entry;
      } else s.diary.unshift(entry);
      return {
        action: existing ? 'diary-edit' : 'diary-add',
        ...entry,
        revision: existing?.revision
      };
    },
    '日記已保存。',
    () => {
      diaryFilter = '';
      roomView.diaryId = entryId;
    }
  );
}
function deleteDiary(id) {
  const entry = data.diary.find((x) => x.id === id);
  if (entry)
    form(
      '刪除這篇日記？',
      `${esc(entry.date)} · ${esc(entry.mood)}`,
      `<p class="read-text">${esc(entry.text.slice(0, 80))}</p><p>刪除後無法復原。</p>`,
      '確認刪除',
      (s) => {
        s.diary = s.diary.filter((x) => x.id !== id);
        return { action: 'diary-delete', id, revision: entry.revision };
      },
      '日記已刪除。'
    );
}
function newIdea() {
  const ideaId = crypto.randomUUID();
  form(
    '投遞校園提議',
    usingAccount() ? '提議與校方回覆會公開顯示。請勿寫入姓名、學號或其他個人資料。' :
      demoMode ? '這封匿名提議只會出現在本機的校方體驗中。' : '本機提議只保存在此瀏覽器。如需送給校方，請先登入。',
    area('改善提議', 400),
    '投遞提議',
    (s, v) => {
      s.ideas.unshift({
        id: ideaId,
        text: content(v, 'text', 400),
        votes: 0,
        voted: false,
          status: '待處理',
          reply: ''
      });
      return { action: 'idea', id: s.ideas[0].id, text: s.ideas[0].text };
    },
    '提議已投入森林信箱。',
    () => {
      roomView.page = 0;
      roomView.openLetter = false;
    }
  );
}
function render() {
  const place = places.find((p) => p.id === selected);
  $('#mode-text').textContent = demoMode
    ? '展示模式'
    : usingAccount()
      ? '帳號模式'
      : '本機模式';
  $('#account-label').textContent = account?.nickname || '旅人帳號';
  $('#account-button').setAttribute(
    'aria-label',
    account ? '個人設定，' + account.nickname : '登入或建立旅人帳號'
  );
  $('#mode').setAttribute('aria-checked', String(demoMode));
  const coins = data.personal?.coins ?? 0;
  $('#hud-coins').textContent = String(coins);
  $('#wardrobe-button').setAttribute(
    'aria-label',
    `裝扮商城，目前有 ${coins} 枚金幣`
  );
  $('#wardrobe-button').disabled = loading || readError;
  applyForestAppearance(data.personal?.equipped, data.personal?.decorPositions);
  $('#reset-demo').hidden = !demoMode;
  $('#cards').innerHTML = places
    .map(
      (p) =>
        `<a class="place" href="#${p.id}" style="--accent:${p.accent}" ${p.id === selected ? 'aria-current="location"' : ''}>${art(p.id)}<span class="place-symbol" aria-hidden="true">✧</span><strong>${p.name}</strong><small>${p.use}</small></a>`
    )
    .join('');
  if (sheet.dataset.room) renderRoom(place);
  else {
    StarDome.unmount();
    panel.replaceChildren();
  }
  syncCampusControls();
  decorate();
  refreshStarLetter();
  refreshWardrobe();
  refreshWish();
}
const sheet = $('#sheet');
let scopeTimer;
function stopScopeIntro(restoreFocus = true) {
  clearTimeout(scopeTimer);
  const intro = $('#scope-intro');
  if (intro.hidden) return;
  const hadFocus = intro.contains(document.activeElement);
  intro.hidden = true;
  panel.inert = false;
  if (restoreFocus && hadFocus)
    (panel.querySelector('.mood-star') || panel).focus({ preventScroll: true });
}
function startScopeIntro() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $('#scope-intro').hidden = false;
  panel.inert = true;
  scopeTimer = setTimeout(() => stopScopeIntro(), 1900);
}
$('#skip-scope').onclick = () => stopScopeIntro();
panel.addEventListener('change', (e) => {
  if (e.target.id === 'diary-date') {
    diaryFilter = e.target.value;
    roomView.page = 0;
    roomView.diaryId = null;
  } else if (e.target.id === 'visit-date') roomView.date = e.target.value;
  else return;
  const id = e.target.id;
  render();
  document.getElementById(id)?.focus({ preventScroll: true });
});
function route(focus = true) {
  clearTimeout(noticeTimer);
  $('#notice').textContent = '';
  const hash = location.hash.slice(1);
  const place = places.find((p) => p.id === hash);
  const map = hash === 'map' || hash === 'features',
    guide = hash === 'guide';
  const showSheet = Boolean(place || map || guide);
  if (modal.open) modal.close();
  const entering = sheet.dataset.room !== place?.id;
  stopScopeIntro(false);
  if (entering) resetRoomView();
  sheet.dataset.room = place?.id || '';
  selected = place?.id || 'stars';
  render();
  $('#atlas').hidden = !map;
  $('#guide').hidden = !guide;
  panel.hidden = !place;
  if (showSheet) {
    sheet.setAttribute(
      'aria-labelledby',
      place ? 'module-title' : map ? 'atlas-title' : 'guide-title'
    );
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    if (entering && place?.id === 'stars') startScopeIntro();
    if (focus)
      ($('#scope-intro').hidden
        ? sheet.querySelector('.return-link')
        : $('#skip-scope')
      ).focus({ preventScroll: true });
  } else {
    if (sheet.open) sheet.close();
    if (focus) $('#stage').focus({ preventScroll: true });
  }
  window.dispatchEvent(new CustomEvent('forestroute', { detail: hash }));
  if (place && entering && usingAccount()) reloadData().then(render);
}
sheet.addEventListener('cancel', (event) => {
  event.preventDefault();
  location.hash = 'home';
});
window.addEventListener('hashchange', () => route());
document.addEventListener('click', async (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (link && link.hash === location.hash) {
    e.preventDefault();
    route();
  }
  const prop = e.target.closest('[data-room]:is(button)');
  if (prop && panel.contains(prop)) {
    handleRoomAction(prop.dataset.room, prop.dataset.id);
    return;
  }
  const target = e.target.closest('[data-action]');
  if (!target) return;
  if (loading) {
    notify('正在讀取森林資料，請稍候。');
    return;
  }
  const id = target.dataset.id;
  switch (target.dataset.action) {
    case 'school':
      openSchoolConsole();
      break;
    case 'board':
      openNoticeBoard();
      break;
    case 'wish':
      openWish();
      break;
    case 'wardrobe':
      openWardrobe();
      break;
    case 'close':
      modal.close();
      break;
    case 'new-star':
      newStar();
      break;
    case 'read-star':
      starDetails(id);
      break;
    case 'new-meal':
      mealForm();
      break;
    case 'join':
      mealJoin(id, true);
      break;
    case 'leave':
      mealJoin(id, false);
      break;
    case 'new-diary':
      diaryForm();
      break;
    case 'edit-diary':
      diaryForm(id);
      break;
    case 'delete-diary':
      deleteDiary(id);
      break;
    case 'clear-filter':
      diaryFilter = '';
      roomView.diaryId = null;
      roomView.page = 0;
      render();
      break;

    case 'new-idea':
      newIdea();
      break;
    case 'vote':
      try {
        await updateData((s) => {
          const idea = s.ideas.find((i) => i.id === id);
          if (!idea || idea.voted)
            throw new FormIssue('這則提議已附議或已變更。');
          idea.voted = true;
          idea.votes++;
          return { action: 'vote', id };
        });
        render();
        notify('已記錄你的附議。');
      } catch (error) {
        report(error);
      }
      break;
  }
});
$('#mode').onclick = async () => {
  demoMode = !demoMode;
  saveMode();
  resetRoomView();
  data = seed(false);
  loading = true;
  render();
  await reloadData();
  render();
  notify(
    demoMode
      ? '已開啟展示模式，使用虛構資料。'
      : usingAccount()
        ? '已載入你的帳號資料。'
        : '已切換為本機模式。'
  );
};
$('#reset-demo').onclick = () => {
  if (demoMode)
    form(
      '重設展示資料？',
      '這會移除這一套展示資料中的操作紀錄，重新載入虛構範例。',
      '',
      '確認重設',
      (s) => {
        if (!demoMode) throw new FormIssue('請先切換至展示模式。');
        Object.assign(s, seed(true));
      },
      '已重新載入展示資料。'
    );
};
updates?.addEventListener('message', async (e) => {
  if (e.data === 'identity') {
    await refreshIdentity(true);
    return;
  }
  if (e.data === 'profile') {
    await refreshIdentity();
    return;
  }
  if (
    e.data === (usingAccount() ? 'account:' + account.id : dataKey(demoMode))
  ) {
    await reloadData();
    render();
  }
});
route(false);
connectAccounts();
