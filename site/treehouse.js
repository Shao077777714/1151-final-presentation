// One visit lasts until the traveller leaves the treehouse or switches identity.
const Treehouse = (() => {
  const guides = [
    {
      actor: 'elm', sign: '✦', role: '星圖占卜師', topic: '課業與未來方向',
      greeting: '坐吧，慢慢來。你想約哪天、幾點見面？',
      prompt: '最近有什麼事，讓你一直放在心上？',
      hint: '例如，最近在想要不要換個學習方向。',
      farewell: '迷路的時候，不必一下子看清整張星圖。下次見面，我們一起找出下一步就好。'
    },
    {
      actor: 'cedar', sign: '☾', role: '月語占卜師', topic: '心情與人際關係',
      greeting: '歡迎來到樹屋。什麼時候方便來找我聊聊呢？',
      prompt: '見面時，你最想先聊聊什麼呢？',
      hint: '例如，最近和朋友相處，有些話不知道怎麼說。',
      farewell: '有些心情要花點時間才說得出口。就算只想安靜坐一會兒，也很歡迎你來。'
    }
  ];
  let root, visit;
  const reset = () => { root = visit = null; };
  const myVisits = () => data.booking.filter((b) => b.mine);
  const days = () => Array.from({ length: 14 }, (_, i) => schoolDay(i + 1));
  const weekday = (date) => '日一二三四五六'[new Date(date + 'T12:00:00Z').getUTCDay()];
  const dateLabel = (d) => `${d.slice(5).replace('-', '/')}（週${weekday(d)}）`;
  const guide = () => guides[mentors.indexOf(visit.mentor)];
  const taken = (state, mentor, date, time) =>
    state.booking.some((b) => b.mentor === mentor && b.date === date && b.time === time);
  const free = (state, mentor, date, time) =>
    allowedSlots(mentor, date, state.availability).includes(time) && !taken(state, mentor, date, time);
  const availableDay = (date) => allowedSlots(visit.mentor, date)
    .some((time) => !taken(data, visit.mentor, date, time));

  function actor(key) {
    return `<span class="tree-actor ${key}" aria-hidden="true"></span>`;
  }

  function salon() {
    const choosing = !visit;
    const seats = choosing ? guides.map((g, i) => `
      <button type="button" class="tree-seat ${g.actor}" data-room="mentor" data-id="${esc(mentors[i])}">
        ${actor(g.actor)}
        <span class="tree-plaque">
          <small>${g.sign}　${g.role}</small>
          <strong>${esc(mentors[i])}</strong>
          <span>${g.topic}　›</span>
        </span>
      </button>`).join('') :
      `<div class="tree-seat visitor">${actor('traveller')}</div>
       <div class="tree-seat guide">${actor(guide().actor)}</div>`;
    const scene = !choosing && visit.step === 'farewell' ? '你和占卜師互相揮手道別' : '你和占卜師在水晶球兩側相對而坐';
    return `<div class="tree-stage" ${choosing ? '' : `role="img" aria-label="${scene}"`}>
      <div class="tree-mural">
        <div class="tree-orb" aria-hidden="true"></div>
        <div class="tree-dust" aria-hidden="true">${Array.from({length: 14}, (_, i) =>
          `<i style="left:${30 + i * 37 % 49}%;top:${33 + i * 13 % 34}%;animation-delay:-${i * .47}s"></i>`
        ).join('')}</div>
        ${seats}
      </div>
      ${choosing ? '<p class="tree-welcome">今晚，想和誰聊聊？</p>' : ''}
    </div>`;
  }

  function header() {
    return `<header class="tree-head">
      <div class="room-kicker">✧ MOONLIT TREEHOUSE</div>
      <h2 id="module-title">占卜樹屋</h2>
      ${roomButton('appointments', `我的約談（${myVisits().length}）`, '', 'tree-history')}
    </header>`;
  }

  function pickTime() {
    const range = days();
    const start = range.indexOf(visit.date) < 7 ? 0 : 7;
    const week = range.slice(start, start + 7);
    const choices = allowedSlots(visit.mentor, visit.date);
    const dates = week.map((d) => {
      const open = availableDay(d);
      return `<button type="button" data-room="visit-day" data-id="${d}"
        aria-label="${dateLabel(d)}${open ? '' : '，無空位'}" aria-pressed="${d === visit.date}" class="${open ? '' : 'full'}">
        <small>${weekday(d)}</small><b>${Number(d.slice(8))}</b></button>`;
    }).join('');
    const slots = choices.map((time) => {
      const used = taken(data, visit.mentor, visit.date, time);
      return `<button type="button" class="slot" data-room="reserve" data-id="${esc(time)}" ${used ? 'disabled' : ''}>
        ${esc(time)}${used ? '<small>已預約</small>' : ''}</button>`;
    }).join('');
    const alternate = range.find(availableDay);
    const empty = !availableDay(visit.date) ? `<p class="tree-empty" role="status">${
      alternate ? '這天沒有空位。' + roomButton('visit-day', '查看 ' + dateLabel(alternate), alternate, 'text-button')
      : '兩週內沒有空位，可以重選師長。'}</p>` : '';
    return `<div class="tree-schedule">
      <div class="tree-days">
        <div class="tree-row"><strong>${dateLabel(visit.date)}</strong>
        ${roomButton('week', start ? '‹ 前七天' : '後七天 ›', '', 'tree-link')}</div>
        <div class="tree-week" role="group" aria-label="選擇約談日期">${dates}</div>
      </div>
      <div class="tree-times">
        <div class="tree-row">選擇時段 <small>台灣時間</small></div>
        <div class="tree-slots">${slots}</div>${empty}
      </div>
    </div>`;
  }

  function summaryForm() {
    return `<form class="tree-note">
      <div class="tree-row">
        <label for="visit-note">問題簡述 <small>選填</small></label>
        <span>${dateLabel(visit.date)} ${esc(visit.time)}　${roomButton('change-time', '更改時間', '', 'tree-link')}</span>
      </div>
      <div class="tree-writing">
        <textarea id="visit-note" name="summary" rows="2" maxlength="120" aria-describedby="note-hint"
          placeholder="${guide().hint}">${esc(visit.summary)}</textarea>
        <span class="tree-count">${visit.summary.length} / 120</span>
      </div>
      <div class="tree-row tree-confirm">
        <small id="note-hint">${usingAccount() ? '僅存於你的帳號' : '僅存於此瀏覽器'}，不會傳給老師。請勿填寫個資。</small>
        <button type="submit" class="gold">確認預約</button>
      </div>
    </form>`;
  }

  function conversation() {
    const g = guide();
    const done = visit.step === 'farewell';
    const line = done ? g.farewell : visit.step === 'time' ? g.greeting : g.prompt;
    return `<div class="tree-dialogue">
      <div class="tree-row">
        <strong class="tree-speaker">${g.sign}　${esc(visit.mentor)}</strong>
        ${done ? '<span class="tree-success">✓　預約成功</span>' : roomButton('deck', '‹ 重選師長', '', 'tree-link')}
      </div>
      <p class="tree-line" tabindex="-1">${line}</p>
      ${visit.error ? `<p role="alert" class="form-error">${esc(visit.error)}</p>` : ''}
      ${done ? `<div class="tree-row tree-goodbye">
        <p>${dateLabel(visit.date)} ${esc(visit.time)} 見！</p>
        <div>${roomButton('wave', '再揮一次手', '', 'tree-link')}<a href="#home" class="gold">道別，回到森林</a></div>
      </div>` : visit.step === 'time' ? pickTime() : summaryForm()}
    </div>`;
  }

  function draw(focus) {
    root.dataset.step = visit?.step || 'choose';
    root.innerHTML = header() + salon() + (visit ? conversation() : '') +
      `<div class="tree-caption">${demoMode ? '虛構展示' : usingAccount() ? '帳號保存' : '本機模式'}　·　模擬約談</div>`;
    const form = root.querySelector('.tree-note');
    if (form) {
      const input = form.elements.summary;
      input.oninput = () => {
        visit.summary = input.value;
        form.querySelector('.tree-count').textContent = input.value.length + ' / 120';
      };
      form.onsubmit = submit;
    }
    if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
  }

  // Background account refreshes must not destroy a draft or replay a farewell.
  function mount(panel) {
    if (!root?.isConnected) {
      root = document.createElement('section');
      root.className = 'treehouse';
      panel.replaceChildren(root);
      draw();
      return;
    }
    root.querySelector('.tree-history').textContent = `我的約談（${myVisits().length}）`;
    if (!visit || visit.busy || visit.step === 'farewell') return;
    if (visit.step === 'note' && !free(data, visit.mentor, visit.date, visit.time)) {
      visit.step = 'time';
      visit.error = '這個時段剛剛已無法預約，請再選一個時間。';
      draw('.tree-line');
    } else if (visit.step === 'time') refreshCalendar();
  }

  function refreshCalendar(focus) {
    if (!days().includes(visit.date)) visit.date = days().find(availableDay) || schoolDay(1);
    const active = document.activeElement;
    const keep = root.querySelector('.tree-schedule').contains(active) ?
      `[data-room="${active.dataset.room}"][data-id="${active.dataset.id}"]:not(:disabled)` : null;
    root.querySelector('.tree-schedule').outerHTML = pickTime();
    if (focus || keep) (root.querySelector(focus || keep) || root.querySelector('[aria-pressed="true"]'))
      ?.focus({ preventScroll: true });
  }

  async function submit(event) {
    event.preventDefault();
    const draft = visit;
    if (draft.busy || draft.step !== 'note') return;
    const { mentor, date, time } = draft;
    const summary = event.currentTarget.elements.summary.value.trim();
    draft.busy = true;
    root.querySelectorAll('.tree-dialogue button, textarea').forEach((el) => el.disabled = true);
    root.querySelector('[type=submit]').textContent = '預約中…';
    try {
      await updateData((state) => {
        if (!free(state, mentor, date, time)) throw new FormIssue('這個時段已無法預約。');
        if (summary.length > 120) throw new FormIssue('問題簡述最多 120 字。');
        const booking = { id: crypto.randomUUID(), mentor, date, time, mine: true };
        if (summary) booking.summary = summary;
        state.booking.unshift(booking);
        return { action: 'book', ...booking };
      });
      if (visit === draft) {
        draft.step = 'farewell';
        draft.summary = draft.error = '';
        draw('.tree-line');
      }
      render();
    } catch (error) {
      if (visit !== draft) return;
      if (!usingAccount()) await reloadData();
      if (visit !== draft) return;
      if (error.status === 409 || !free(data, mentor, date, time)) {
        draft.step = 'time';
        draft.error = '這個時段已無法預約，請再選一個時間。簡述已為你保留。';
      } else {
        draft.error = error instanceof FormIssue ? error.message : '預約未送出，請稍後再試。';
      }
      draw('.tree-line');
    } finally {
      draft.busy = false;
    }
  }

  function showAppointments() {
    const rows = myVisits().map((b) => `<article class="appointment-slip">
      <small>模擬預約　·　台灣時間</small>
      <h3>${esc(b.mentor)}</h3><p>${esc(b.date)}　${esc(b.time)}</p>
      ${b.summary ? `<p class="tree-memo">${esc(b.summary)}</p>` : ''}
    </article>`);
    openDialog('我的約談', rows.join('') || '<p class="helper">還沒有約談。選一位師長，就能查看時段。</p>');
  }

  function action(key, id) {
    if (key === 'retry') return reloadData().then(render);
    if (key === 'appointments') return showAppointments();
    if (visit?.busy) return;
    if (key === 'mentor' && mentors.includes(id)) {
      visit = { mentor: id, step: 'time', time: '', summary: '', error: '', busy: false };
      visit.date = days().find(availableDay) || schoolDay(1);
      draw('.tree-line');
      root.querySelector('.tree-stage').classList.add('arriving');
      return;
    }
    if (!visit) return;
    if (key === 'deck') {
      const index = mentors.indexOf(visit.mentor);
      visit = null;
      return draw(`.tree-seat.${guides[index].actor}`);
    }
    if (key === 'wave') {
      for (const animation of root.querySelectorAll('.tree-actor, .tree-orb')) {
        for (const track of animation.getAnimations()) track.currentTime = 0;
      }
      return;
    }
    visit.error = '';
    root.querySelector('.form-error')?.remove();
    if (key === 'change-time') {
      visit.step = 'time';
      draw('[aria-pressed="true"]');
    } else if (key === 'visit-day' || key === 'week') {
      const range = days();
      const week = range.indexOf(visit.date) < 7 ? range.slice(7) : range.slice(0, 7);
      visit.date = key === 'visit-day' && range.includes(id) ? id : week.find(availableDay) || week[0];
      refreshCalendar('[aria-pressed="true"]');
    } else if (key === 'reserve' && free(data, visit.mentor, visit.date, id)) {
      visit.time = id;
      visit.step = 'note';
      draw('.tree-line');
    }
  }

  return { reset, mount, action };
})();
