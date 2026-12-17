function mealForm() {
  const mealId = crypto.randomUUID();
  const kinds = ['臨時飯局', '固定午餐桌'];
  const visibility = demoMode
    ? '虛構展示'
    : usingAccount()
      ? '其他旅人可見'
      : '僅存於本機';

  form(
    '建立飯局',
    `<strong>${visibility}</strong>請在校園公共場所集合，勿填寫姓名、聯絡方式等個資。`,
    `<label class="meal-title">飯局名稱
       <input name="title" maxlength="40" placeholder="例：一起吃便當" required>
     </label>
     <label class="meal-kind">飯局類型
       <select name="kind" required>${options(kinds)}</select>
     </label>
     <label class="meal-date"><span>用餐日期</span>
       <input type="date" name="date" min="${schoolDay()}" value="${schoolDay(1)}" required>
     </label>
     <label class="meal-time">用餐時間
       <input type="time" name="time" value="12:00" required>
     </label>
     <label class="meal-capacity"><span>人數上限 <small>含自己 2–20</small></span>
       <input type="number" name="capacity" min="2" max="20" value="4" required>
     </label>
     <label>集合地點
       <input name="where" maxlength="60" placeholder="例：學生餐廳一樓入口" required>
     </label>
     <label><span>飯局簡介 <small>選填，最多 160 字</small><small class="meal-count" aria-hidden="true">0 / 160</small></span>
       <textarea name="description" maxlength="160" rows="2"
         placeholder="例：各自帶午餐，想聊聊最近在看的書，也歡迎安靜吃飯。"></textarea>
     </label>`,
    '建立飯局',
    (s, v) => {
      const capacity = Number(v.get('capacity'));
      if (!Number.isInteger(capacity) || capacity < 2 || capacity > 20)
        throw new FormIssue('請選擇 2 至 20 個座位，含自己的座位。');
      const description = v.get('description').trim();
      if (description.length > 160) throw new FormIssue('飯局簡介限 160 字以內。');
      const meal = {
        id: mealId,
        title: content(v, 'title', 40),
        where: content(v, 'where', 60),
        kind: v.get('kind'),
        date: v.get('date'),
        time: v.get('time'),
        capacity,
        description
      };
      if (!kinds.includes(meal.kind)) throw new FormIssue('請選擇飯局類型。');
      if (meal.date < schoolDay()) throw new FormIssue('請選擇今天或之後的用餐日期。');
      s.meals.unshift({ ...meal, others: 0, joined: true, mine: true, host: '我' });
      return { action: 'meal', ...meal };
    },
    '飯局已建立，已保留你的座位。',
    () => MealHall.created(mealId)
  );

  modal.dataset.room = 'meal-form';
  modal.scrollTop = 0;
  const { kind, description } = modal.querySelector('form').elements;
  kind.onchange = () => {
    modal.querySelector('.meal-date span').textContent =
      kind.value === '固定午餐桌' ? '首次用餐日期' : '用餐日期';
  };
  description.oninput = () => {
    modal.querySelector('.meal-count').textContent =
      `${description.value.length} / ${description.maxLength}`;
  };
}
