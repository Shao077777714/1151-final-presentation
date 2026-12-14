function starDetails(id) {
  const star = data.stars.find((entry) => entry.id === id);
  if (!star) return;
  openDialog(
    '星光來信',
    `
    <article class="starlight-note star-postcard" style="--light:${moods[star.mood] || '#ffe3ac'}">
      <div class="note-orbit" aria-hidden="true">✦</div>${moodTag(star.mood)}
      <p class="read-text">${esc(star.text)}</p>
      <p class="meta">${star.mine ? '我的星星' : esc(star.author)} · ${esc(stamp(star.at))}</p>
    </article>
    <section class="star-thread" data-thread="${esc(id)}" aria-labelledby="reply-heading">
      <h3 id="reply-heading">星下回信 <small></small></h3>
      <ol class="star-replies" aria-label="公開回信"></ol>
      <form class="fields reply-form">
        <label>寫一封回信<textarea name="text" required maxlength="180" rows="2" placeholder="想對這位旅人說些什麼？" aria-describedby="reply-privacy"></textarea></label>
        <p id="reply-privacy" class="helper">${usingAccount() ? '回信會匿名公開，請勿留下個人資料。' : demoMode ? '展示回信和金幣只保存在此瀏覽器。' : '本機回信只保存在此瀏覽器。登入後可與其他旅人交流。'}</p>
        <p class="form-error" role="alert"></p>
        <div class="reply-tools"><small class="reply-reward"></small><button type="submit" class="gold">送出回信</button></div>
        <p class="reply-status" role="status"></p>
      </form>
      <div class="letter-links">${btn('回到星空', 'close')}${btn('森林裝扮　›', 'wardrobe')}</div>
    </section>`,
    '.close'
  );
  refreshStarLetter();
  const form = modal.querySelector('.reply-form');
  const thread = form.closest('.star-thread');
  let replyId = crypto.randomUUID();
  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[type=submit]');
    if (submit.disabled) return;
    const textarea = form.elements.text;
    submit.disabled = true;
    textarea.readOnly = true;
    form.querySelector('.form-error').textContent = '';
    form.querySelector('.reply-status').textContent = '';
    try {
      const text = content(new FormData(form), 'text', 180);
      await updateData((state) => {
        if (!usingAccount()) {
          const latest = state.stars.find((entry) => entry.id === id);
          if (!latest) throw new FormIssue('找不到這顆星，請回到星空。');
          if (!latest.replies.some((reply) => reply.id === replyId)) {
            if (!latest.mine && !latest.replies.some((reply) => reply.mine))
              state.personal.coins += 5;
            latest.replies.push({
              id: replyId,
              text,
              at: new Date().toISOString(),
              mine: true
            });
          }
        }
        return { action: 'reply', id: replyId, starId: id, text };
      });
      render();
      if (!thread.isConnected || !modal.open) return;
      const savedStar = data.stars.find((entry) => entry.id === id);
      const earned =
        savedStar &&
        !savedStar.mine &&
        savedStar.replies.find((reply) => reply.mine)?.id === replyId;
      form.querySelector('.reply-status').textContent = earned
        ? '回信已送達，獲得 5 枚金幣。'
        : '回信已送達。';
      replyId = crypto.randomUUID();
      form.reset();
    } catch (error) {
      if (thread.isConnected && modal.open) report(error);
    } finally {
      submit.disabled = false;
      textarea.readOnly = false;
    }
  };
  if (usingAccount()) void reloadData().then(render);
}

function refreshStarLetter() {
  const thread = modal.open && modal.querySelector('[data-thread]');
  if (!thread) return;
  const star = data.stars.find((entry) => entry.id === thread.dataset.thread);
  if (!star) return;
  const replies = star.replies || [];
  thread.querySelector('h3 small').textContent = `${replies.length} 封`;
  thread.querySelector('ol').innerHTML = replies
    .map(
      (reply) => `
    <li><header><b>${reply.mine ? '我的回信' : '匿名旅人'}</b><time datetime="${esc(reply.at)}">${esc(stamp(reply.at))}</time></header>
    <p>${esc(reply.text)}</p></li>`
    )
    .join('');
  thread.querySelector('.reply-reward').textContent = star.mine
    ? '回覆自己的星星不計金幣。'
    : replies.some((reply) => reply.mine)
      ? '這顆星的金幣已領取。'
      : '首次回覆這顆星 ＋5 金幣';
}
