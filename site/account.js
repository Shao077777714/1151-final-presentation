let identityRequest = 0;
let identityBusy = false;
let backendReady = false;
async function accountApi(path, body, owner) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    headers['X-Forest-Request'] = '1';
  }
  if (owner) headers['X-Forest-User'] = owner;
  let response, result;
  try {
    response = await fetch('/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      cache: 'no-store',
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (!response.headers.get('content-type')?.includes('application/json'))
      throw new Error();
    result = await response.json();
  } catch {
    throw new FormIssue(
      '無法連上帳號伺服器，請確認已開啟含後端的網站，再試一次。'
    );
  }
  if (!response.ok) {
    if (
      owner === account?.id &&
      owner &&
      (response.status === 401 || response.status === 412)
    )
      void refreshIdentity(true);
    const error = new FormIssue(result.error || '儲存失敗，請重試。');
    error.status = response.status;
    throw error;
  }
  return result;
}
function saveMode() {
  try {
    localStorage.setItem(
      modeKey,
      demoMode ? 'demo' : account ? 'account' : 'local'
    );
  } catch {}
}
function broadcastIdentity() {
  updates?.postMessage('identity');
  // Storage events also reach browsers without BroadcastChannel.
  if (!updates) {
    try {
      localStorage.setItem('starforest.identity-change', crypto.randomUUID());
    } catch {}
  }
}
function clearPersonalView() {
  forestVersion++;
  data = seed(false);
  loading = true;
  readError = false;
  resetRoomView();
  if (modal.open) modal.close();
  $('#dialog-content').replaceChildren();
  render();
}
async function enterIdentity(user, activate = true) {
  account = user;
  if (activate) {
    demoMode = !user;
    saveMode();
  }
  clearPersonalView();
  await reloadData();
  render();
}
async function refreshIdentity(clear = false, initial = false) {
  const seq = ++identityRequest;
  if (clear) {
    account = null;
    demoMode = true;
    clearPersonalView();
  }
  try {
    const { user } = await accountApi('session');
    if (seq !== identityRequest) return;
    backendReady = true;
    if (initial) {
      if (user) {
        try {
          demoMode = localStorage.getItem(modeKey) === 'demo';
        } catch {
          demoMode = false;
        }
      }
      await enterIdentity(user, false);
    } else if (clear || user?.id !== account?.id) {
      await enterIdentity(user);
    } else if (user) {
      account = user;
      if (usingAccount()) await reloadData();
      render();
    }
  } catch {
    if (seq !== identityRequest) return;
    backendReady = false;
    if (initial || clear) {
      await reloadData();
      render();
    }
  }
}
function showAccount(view = account ? 'profile' : 'login') {
  const signup = view === 'register';
  const title = account ? '個人設定' : signup ? '建立旅人帳號' : '旅人登入';
  const nickname = `<label>旅人暱稱<input name="nickname" required maxlength="24" autocomplete="nickname" value="${esc(account?.nickname || '')}" placeholder="你希望怎麼被稱呼"></label>`;
  const fields = account
    ? `${nickname}<label>預設心情<select name="mood">${options(Object.keys(moods), account.mood)}</select></label>`
    : `${signup ? nickname : ''}<label>電子信箱<input name="email" type="email" autocomplete="username" required maxlength="254" placeholder="name@example.com"></label><label>密碼<input name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" required ${signup ? 'minlength="12"' : ''} maxlength="128"${signup ? ' aria-describedby="password-help"' : ''}></label>${signup ? '<small id="password-help" class="helper">使用 12 至 128 個字元。</small>' : ''}`;
  openDialog(
    title,
    `<div class="passport"><div class="passport-head">${icon('person')}<span>${account ? esc(account.email) : '登入後，換個瀏覽器也能取回私人日記與約談紀錄。'}</span></div><form class="fields">${fields}<p class="form-error" role="alert"></p><button class="gold" type="submit">${account ? '儲存個人設定' : signup ? '建立帳號' : '登入森林'}</button></form><div class="account-links">${account ? '<button id="logout" type="button">登出帳號</button>' : `<button id="auth-switch" type="button">${signup ? '已有帳號？登入' : '第一次來？建立帳號'}</button>`}</div></div>`
  );
  modal.dataset.room = 'account';
  const currentForm = modal.querySelector('form');
  if (usingAccount() && !loading && !readError) {
    currentForm.insertAdjacentHTML(
      'beforebegin',
      `<button type="button" class="passport-wardrobe" data-action="wardrobe"><span>裝扮商城</span><small>${data.personal.coins} 枚金幣　›</small></button>`
    );
    currentForm.insertAdjacentHTML(
      'beforebegin',
      `<nav class="passport-shelf" aria-label="我的帳號紀錄"><a href="#diary"><strong>私人日記</strong><span>${data.diary.length} 篇</span></a><a href="#booking"><strong>模擬約談</strong><span>${data.booking.filter((b) => b.mine).length} 筆</span></a></nav>`
    );
  }
  const switcher = $('#auth-switch');
  if (switcher)
    switcher.onclick = () => showAccount(signup ? 'login' : 'register');
  const logout = $('#logout');
  if (logout) logout.onclick = () => submitAccount('logout', {});
  if (account) offerDiaryImport(currentForm, account.id);
  currentForm.onsubmit = (e) => {
    e.preventDefault();
    void submitAccount(
      account ? 'profile' : signup ? 'register' : 'login',
      Object.fromEntries(new FormData(currentForm))
    );
  };
}
async function offerDiaryImport(currentForm, owner) {
  let entries;
  try {
    entries = (await transact(false)).diary;
  } catch {
    return;
  }
  if (!entries.length || !currentForm.isConnected || account?.id !== owner)
    return;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '匯入這個瀏覽器的本機日記';
  currentForm.nextElementSibling.prepend(button);
  button.onclick = () => {
    openDialog(
      '匯入我的本機日記',
      `<p>此瀏覽器的本機模式有 ${entries.length} 篇日記。請先確認這些是你自己的書頁；確認後會複製到 ${esc(account.email)}，並保留本機原稿。</p><p class="form-error" role="alert"></p><div class="actions"><button class="gold" id="confirm-import">確認匯入我的日記</button>${btn('取消', 'close')}</div>`
    );
    $('#confirm-import').onclick = async (e) => {
      const submit = e.currentTarget;
      submit.disabled = true;
      try {
        for (const entry of entries)
          await accountApi('diary/import', entry, owner);
        if (account?.id !== owner) return;
        await reloadData();
        render();
        modal.close();
        notify('本機日記已匯入帳號。');
      } catch (error) {
        report(error);
      } finally {
        submit.disabled = false;
      }
    };
  };
}
async function submitAccount(action, values) {
  if (identityBusy) return;
  identityBusy = true;
  const controls = [...modal.querySelectorAll('button,input,select')];
  controls.forEach((el) => (el.disabled = true));
  ++identityRequest;
  try {
    const { user } = await accountApi(action, values, account?.id);
    backendReady = true;
    if (action === 'profile') {
      account = user;
      render();
      modal.close();
      updates?.postMessage('profile');
      notify('個人設定已存到帳號。');
    } else {
      broadcastIdentity();
      await enterIdentity(user);
      notify(
        user
          ? `歡迎，${user.nickname}。帳號資料已載入。`
          : '已登出，回到虛構展示森林。'
      );
    }
  } catch (error) {
    report(error);
  } finally {
    identityBusy = false;
    controls.forEach((el) => (el.disabled = false));
  }
}
function connectAccounts() {
  const button = $('#account-button');
  button.disabled = true;
  button.onclick = async () => {
    if (!backendReady) {
      await refreshIdentity();
      if (!backendReady) {
        openDialog(
          '旅人帳號',
          '<p>帳號服務目前無法連線。請從執行 Python 後端的網站開啟；靜態預覽可使用展示和本機模式。</p>'
        );
        return;
      }
    }
    showAccount();
  };
  window.addEventListener('storage', (e) => {
    if (e.key === 'starforest.identity-change') void refreshIdentity(true);
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) void refreshIdentity(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !identityBusy && backendReady)
      void refreshIdentity();
  });
  return refreshIdentity(false, true).finally(() => {
    button.disabled = false;
  });
}
