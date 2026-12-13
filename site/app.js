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
const empty = (message) => `<p class="empty">${message}</p>`;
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
      : '無法讀取或儲存本機資料，請確認瀏覽器允許網站儲存，再重試。';
  if (modal.open && $('.form-error')) $('.form-error').textContent = message;
  else notify(message);
}
function openDialog(title, body) {
  $('#dialog-content').innerHTML = `<h2 id="dialog-title">${title}</h2>${body}`;
  modal.setAttribute('aria-labelledby', 'dialog-title');
  if (!modal.open) modal.showModal();
  const focus =
    modal.querySelector('textarea,input,select') ||
    modal.querySelector('.close');
  focus.focus();
}
$('.close').onclick = () => modal.close();
modal.addEventListener('click', (e) => {
  if (e.target === modal) modal.close();
});
function form(title, description, fields, submit, onSave, success) {
  openDialog(
    title,
    `<p class="helper">${description}</p><form class="fields">${fields}<p class="form-error" role="alert"></p><div class="actions"><button class="gold" type="submit">${submit}</button>${btn('取消', 'close')}</div></form>`
  );
  modal.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const submitButton = e.currentTarget.querySelector('button[type=submit]');
    const values = new FormData(e.currentTarget);
    submitButton.disabled = true;
    try {
      await updateData((latest) => onSave(latest, values));
      modal.close();
      render();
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
  `<label>心情標記<select name="mood">${options(Object.keys(moods), current)}</select></label>`;
function newStar() {
  form(
    '發射心情星',
    '星星會出現在共用星空。請勿留下姓名、聯絡方式或其他個資。',
    area('今天的心情', 280) + moodField(),
    '發射星星',
    (s, v) => {
      const text = content(v, 'text', 280);
      s.stars.unshift({
        id: crypto.randomUUID(),
        text,
        mood: v.get('mood'),
        author: '匿名旅人',
        at: new Date().toISOString()
      });
    },
    '你的心情星已升上夜空。'
  );
}
function starDetails(id) {
  const s = data.stars.find((s) => s.id === id);
  if (s)
    openDialog(
      '一顆心情星',
      `${moodTag(s.mood)}<p class="read-text">${esc(s.text)}</p><p class="meta">${esc(s.author)} · ${esc(stamp(s.at))}</p>`
    );
}
function mealForm() {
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
        id: crypto.randomUUID(),
        title: content(v, 'title', 40),
        where: content(v, 'where', 60),
        kind: v.get('kind'),
        date: v.get('date'),
        time: v.get('time'),
        capacity,
        others: 0,
        joined: true
      });
    },
    '飯局已建立，已保留你的座位。'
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
    },
    joining ? '已加入飯局。' : '已退出，座位已釋出。'
  );
}
function diaryForm(id) {
  const existing = data.diary.find((x) => x.id === id);
  form(
    existing ? '編輯日記' : '新增日記',
    '只在這個瀏覽器的日記區保存。共用裝置上的其他使用者也可能讀取。',
    `<label>記錄日期<input type="date" name="date" required value="${esc(existing?.date || day())}"></label>${moodField(existing?.mood)}${area('日記內容', 1500, existing?.text)}`,
    '保存日記',
    (s, v) => {
      const entry = {
        id: existing?.id || crypto.randomUUID(),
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
      diaryFilter = '';
    },
    '日記已保存。'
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
      },
      '日記已刪除。'
    );
}
function newBooking() {
  let start = 1;
  while (!allowedSlots(mentors[0], day(start)).length) start++;
  form(
    '申請師生約談',
    '這是本機模擬預約，只使用虛構師長與時段。',
    `<label>約談對象<select name="mentor">${options(mentors)}</select></label><label>日期（未來兩週）<input name="date" type="date" min="${day(1)}" max="${day(14)}" value="${day(start)}" required></label><label>可約時段<select name="time" required></select></label><p id="slot-hint" class="helper" role="status"></p>`,
    '送出約談申請',
    (s, v) => {
      const mentor = v.get('mentor'),
        date = v.get('date'),
        time = v.get('time');
      if (
        !allowedSlots(mentor, date).includes(time) ||
        s.booking.some(
          (b) => b.mentor === mentor && b.date === date && b.time === time
        )
      )
        throw new FormIssue('這個時段無法預約，請重新選擇。');
      s.booking.unshift({
        id: crypto.randomUUID(),
        mentor,
        date,
        time,
        mine: true
      });
    },
    '模擬約談申請已送出。'
  );
  const f = modal.querySelector('form');
  function refreshSlots() {
    const list = allowedSlots(f.elements.mentor.value, f.elements.date.value);
    const select = f.elements.time;
    select.innerHTML = '';
    for (const time of list) {
      const taken = data.booking.some(
        (b) =>
          b.mentor === f.elements.mentor.value &&
          b.date === f.elements.date.value &&
          b.time === time
      );
      const option = new Option(time + (taken ? '（已被選取）' : ''), time);
      option.disabled = taken;
      select.add(option);
    }
    const first = [...select.options].find((o) => !o.disabled);
    if (first) select.value = first.value;
    else select.add(new Option('無可用時段', ''));
    $('#slot-hint').textContent = first
      ? '選好時段後即可送出模擬申請。'
      : '這天沒有可用時段，請更換日期或師長。';
    select.disabled = !first;
    f.querySelector('[type=submit]').disabled = !first;
  }
  f.elements.mentor.onchange = f.elements.date.onchange = refreshSlots;
  refreshSlots();
}
function newIdea() {
  form(
    '投遞校園提議',
    '提議以匿名方式呈現，請描述你希望改善的事情。',
    area('改善提議', 400),
    '投遞提議',
    (s, v) => {
      s.ideas.unshift({
        id: crypto.randomUUID(),
        text: content(v, 'text', 400),
        votes: 0,
        voted: false,
        status: '待討論'
      });
    },
    '提議已投入森林信箱。'
  );
}
const moduleInfo = {
  stars: [
    '發射心情星',
    'new-star',
    '每顆星都藏著一段心情。選一顆，讀讀匿名旅人留下的話。'
  ],
  meals: ['建立飯局', 'new-meal', '看看校園裡有哪些座位，找人一起吃頓飯。'],
  diary: [
    '新增日記',
    'new-diary',
    '這裡的書頁僅保存於本機瀏覽器。共用裝置時請留意隱私。'
  ],
  booking: [
    '申請約談',
    'new-booking',
    '選一個時段，練習為自己安排一場談話。師長與預約皆為模擬。'
  ],
  ideas: [
    '投遞提議',
    'new-idea',
    '匿名投遞校園改善想法，也為你認同的提議附議。'
  ]
};
function records() {
  if (selected === 'stars')
    return (
      data.stars
        .map(
          (s) =>
            `<button class="record star-preview" data-action="read-star" data-id="${esc(s.id)}">${moodTag(s.mood)}<p>${esc(s.text)}</p><small>${esc(s.author)} · ${esc(stamp(s.at))}</small></button>`
        )
        .join('') || empty('夜空正等著第一顆星。點選「發射心情星」留下心情。')
    );
  if (selected === 'meals')
    return (
      data.meals
        .map((m) => {
          const left = m.capacity - m.others - Number(m.joined);
          return `<article class="record"><small>${esc(m.kind)}</small><h3>${esc(m.title)}</h3><p>${mealText(m)}</p><small>共 ${m.capacity} 位 · 剩餘 ${left} 位</small><div class="actions">${btn(m.joined ? '退出飯局' : left ? '加入飯局' : '已額滿', m.joined ? 'leave' : 'join', m.id, 'secondary', !left && !m.joined)}</div></article>`;
        })
        .join('') || empty('目前還沒有飯局。建立一桌，為飯友預留座位。')
    );
  if (selected === 'diary')
    return (
      data.diary
        .filter((d) => !diaryFilter || d.date === diaryFilter)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map(
          (d) =>
            `<article class="record book"><div class="row-head"><h3>${esc(d.date)}</h3>${moodTag(d.mood)}</div><p>${esc(d.text)}</p><div class="actions">${btn('編輯', 'edit-diary', d.id)}${btn('刪除', 'delete-diary', d.id, 'danger')}</div></article>`
        )
        .join('') ||
      empty(
        diaryFilter
          ? '這一天沒有日記，可以改選日期或顯示全部。'
          : '書頁還是空白的。新增日記，記下今天想留住的事。'
      )
    );
  if (selected === 'booking')
    return (
      data.booking
        .filter((b) => b.mine)
        .map(
          (b) =>
            `<article class="record"><small>我的模擬申請 · 已送出</small><h3>${esc(b.mentor)}</h3><p>${esc(b.date)} · ${esc(b.time)}</p></article>`
        )
        .join('') ||
      empty('目前沒有約談申請。點選「申請約談」查看虛構師長的可用時段。')
    );
  return (
    data.ideas
      .map(
        (i) =>
          `<article class="record"><div class="row-head"><h3>匿名提議</h3><small>${esc(i.status)}</small></div><p>${esc(i.text)}</p>${btn(`${i.voted ? '已附議' : '附議'} · ${i.votes}`, 'vote', i.id, 'secondary', i.voted)}</article>`
      )
      .join('') || empty('信箱裡還沒有提議。投遞第一封校園改善建議吧。')
  );
}
function render() {
  const place = places.find((p) => p.id === selected);
  $('#mode-text').textContent = demoMode ? '展示模式' : '本機模式';
  $('#mode').setAttribute('aria-checked', String(demoMode));
  $('#reset-demo').hidden = !demoMode;
  $('#cards').innerHTML = places
    .map(
      (p) =>
        `<a class="place" href="#${p.id}" style="--accent:${p.accent}" ${p.id === selected ? 'aria-current="location"' : ''}>${art(p.id)}<span class="place-symbol" aria-hidden="true">✧</span><strong>${p.name}</strong><small>${p.use}</small></a>`
    )
    .join('');
  const info = moduleInfo[selected];
  panel.innerHTML = `<div class="module-head"><div><div class="section-kicker">${icon('star')} ${place.en}</div><h2 id="module-title">${place.use}</h2></div>${btn(icon('plus') + info[0], info[1], '', 'gold')}</div><p class="context">${info[2]} ${demoMode ? '目前顯示虛構展示資料。' : '目前使用本機原型資料。'}</p>${selected === 'diary' ? `<div class="filter"><label for="diary-date">依日期瀏覽</label><input id="diary-date" type="date" value="${esc(diaryFilter)}">${diaryFilter ? btn('顯示全部', 'clear-filter') : ''}</div>` : ''}<div class="records">${loading ? empty('正在讀取森林資料…') : readError ? empty('無法讀取本機資料，請確認瀏覽器設定後重新載入。') : records()}</div>`;
  if (selected === 'stars')
    panel.insertAdjacentHTML(
      'beforeend',
      '<div id="sky-stars" aria-label="點選夜空中的心情星"></div>'
    );
  if (selected === 'stars')
    $('#sky-stars').innerHTML = data.stars
      .slice(0, 8)
      .map(
        (s, i) =>
          `<button type="button" class="sky-star" data-action="read-star" data-id="${esc(s.id)}" style="left:${[62, 75, 54, 86, 69, 49, 81, 91][i]}%;top:${[20, 32, 34, 25, 42, 16, 12, 38][i]}%;--star:${moods[s.mood] || '#ffdc8f'}" aria-label="閱讀${esc(s.author)}的${esc(s.mood)}星">✦</button>`
      )
      .join('');
  if ($('#diary-date'))
    $('#diary-date').onchange = (e) => {
      diaryFilter = e.target.value;
      render();
      $('#diary-date').focus();
    };
  decorate();
}
const sheet = $('#sheet');
function route(focus = true) {
  const hash = location.hash.slice(1);
  const place = places.find((p) => p.id === hash);
  const map = hash === 'map' || hash === 'features',
    guide = hash === 'guide';
  const showSheet = Boolean(place || map || guide);
  if (modal.open) modal.close();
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
    if (focus)
      sheet.querySelector('.return-link').focus({ preventScroll: true });
  } else {
    if (sheet.open) sheet.close();
    if (focus) $('#stage').focus({ preventScroll: true });
  }
  window.dispatchEvent(new CustomEvent('forestroute', { detail: hash }));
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
  const target = e.target.closest('[data-action]');
  if (!target) return;
  if (loading) {
    notify('正在讀取森林資料，請稍候。');
    return;
  }
  const id = target.dataset.id;
  switch (target.dataset.action) {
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
      render();
      break;
    case 'new-booking':
      newBooking();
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
  try {
    localStorage.setItem(modeKey, demoMode ? 'local' : 'demo');
  } catch (error) {
    report(error);
    return;
  }
  demoMode = !demoMode;
  diaryFilter = '';
  data = seed(false);
  loading = true;
  render();
  await reloadData();
  render();
  notify(demoMode ? '已開啟展示模式，使用虛構資料。' : '已切換為本機模式。');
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
  if (e.data === dataKey(demoMode)) {
    await reloadData();
    render();
  }
});
route(false);
reloadData().then(render);
