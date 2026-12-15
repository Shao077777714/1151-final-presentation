function renderTeacherMail(root, snapshot, send) {
  const sent = snapshot.sent ?? [];
  const dateFormat = new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const history = sent.map((letter) => `
    <details name="teacher-history">
      <summary>
        <span class="teacher-meta">
          <time datetime="${esc(letter.at)}">${esc(dateFormat.format(new Date(letter.at)))}</time>
          <span class="${letter.read ? 'teacher-read' : ''}">${letter.read ? '已讀' : '未讀'}</span>
        </span>
        <strong>${esc(letter.title)}</strong>
        <bdi>${esc(letter.email)}</bdi>
      </summary>
      <p>${esc(letter.text)}</p>
    </details>`).join('');
  root.innerHTML = `
    <div class="sc-columns teacher-mail">
      <section class="sc-detail" aria-label="撰寫站內信">
        <form id="school-mail-form" autocomplete="off">
          <h3>寫一封站內信</h3>
          <label>收件人的註冊信箱
            <input type="email" name="email" maxlength="254" required spellcheck="false"
              aria-describedby="teacher-recipient-help" placeholder="student@example.edu.tw"
              ${demoMode ? 'readonly value="demo@student.example"' : ''}>
          </label>
          <p id="teacher-recipient-help" class="sc-hint">${demoMode
            ? '這是虛構學生。寄出後，請在同一瀏覽器的森林信箱查看「我的來信」。'
            : '每次限一位學生。通知只會送到該學生的森林信箱，不會寄送電子郵件。'}
          </p>
          <label>主旨<input name="title" maxlength="60" required placeholder="請簡述通知事項，限 60 字"></label>
          <label>通知內容<textarea name="text" maxlength="1200" rows="5" required
            placeholder="寫下時間、地點與需要學生留意的事項。"></textarea></label>
          <div class="sc-actions">
            <span class="sc-hint" id="teacher-count">0 / 1,200 字</span>
            <button type="submit" class="gold" id="school-mail-preview">預覽並核對收件人</button>
          </div>
        </form>
        <section class="teacher-review" aria-label="寄送確認" hidden>
          <h3>確認收件人</h3>
          <article class="teacher-note">
            <div>致　<bdi></bdi></div>
            <h4></h4>
            <p tabindex="0"></p>
          </article>
          <p class="sc-hint">寄出後無法收回。請確認收件人與通知內容。</p>
          <div class="sc-actions">
            <button type="button" id="school-mail-revise">返回修改</button>
            <button type="button" class="gold" id="school-mail-send">確認寄出</button>
          </div>
        </section>
      </section>
      <section class="teacher-sent" aria-label="我的寄件備份">
        <h3>我的寄件備份 <span>${sent.length} 封</span></h3>
        <div class="teacher-history">${history ||
          '<p class="sc-empty">尚未寄出通知。寄出後可在這裡查看內容與已讀狀態。</p>'}
        </div>
      </section>
    </div>`;

  const form = root.querySelector('#school-mail-form');
  const review = root.querySelector('.teacher-review');
  const revise = review.querySelector('#school-mail-revise');
  const confirm = review.querySelector('#school-mail-send');
  let letter;
  form.oninput = ({ target }) => {
    target.setCustomValidity('');
    if (target.name === 'text')
      form.querySelector('#teacher-count').textContent = `${target.value.length} / 1,200 字`;
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (form.hidden) return;
    const values = new FormData(form);
    for (const name of ['email', 'title', 'text']) {
      const value = values.get(name).trim();
      if (!value) {
        form.elements[name].setCustomValidity('請輸入有效內容。');
        form.elements[name].reportValidity();
        return;
      }
      values.set(name, value);
    }
    // Send exactly what the teacher reviews, even if autofill changes a hidden input.
    letter = { action: 'send-letter', ...Object.fromEntries(values) };
    review.querySelector('bdi').textContent = letter.email;
    review.querySelector('h4').textContent = letter.title;
    review.querySelector('p').textContent = letter.text;
    form.hidden = true;
    review.hidden = false;
    revise.focus();
  };
  revise.onclick = () => {
    letter = null;
    review.hidden = true;
    form.hidden = false;
    form.elements[demoMode ? 'title' : 'email'].focus();
  };
  confirm.onclick = async (event) => {
    // The console's delegated navigation handler clears previous status messages.
    event.stopPropagation();
    if (!letter || confirm.disabled) return;
    confirm.disabled = revise.disabled = true;
    confirm.textContent = '寄送中…';
    try {
      await send(letter);
    } finally {
      // The console replaces this panel on success and keeps the draft on failure.
      if (review.isConnected) {
        confirm.disabled = revise.disabled = false;
        confirm.textContent = '確認寄出';
      }
    }
  };
}
