const places = [
  {
    id: 'stars',
    name: '星空空地',
    use: '共用星空',
    en: 'SHARED SKY',
    accent: '#edcc84'
  },
  {
    id: 'meals',
    name: '森林餐酒館',
    use: '校園飯友',
    en: 'FOREST TABLE',
    accent: '#e2a16f'
  },
  {
    id: 'diary',
    name: '立體書小屋',
    use: '私人日記',
    en: 'MY JOURNAL',
    accent: '#97c8a7'
  },
  {
    id: 'booking',
    name: '占卜樹屋',
    use: '師生約談',
    en: 'TREEHOUSE',
    accent: '#b4a1dc'
  },
  {
    id: 'ideas',
    name: '森林信箱',
    use: '校園改善提議',
    en: 'FOREST MAIL',
    accent: '#9dbadd'
  }
];
const moods = {
  平靜: '#a7d9c4',
  開心: '#ffdc8f',
  期待: '#f7b1a4',
  低落: '#a4c9f2',
  疲倦: '#ccafe1'
};
const mentors = ['榆木導師', '杉葉輔導員'];
const times = ['10:00', '13:30', '15:00'];
function day(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
// Match the server's campus calendar even for a traveller in another time zone.
function schoolDay(offset = 0) {
  return new Date(Date.now() + (offset * 24 + 8) * 3600000).toISOString().slice(0, 10);
}
function campusDemo() {
  const at = (hours) => new Date(Date.now() - hours * 3600000).toISOString();
  return {
    availability: [],
    notices: [
      { id: 'demo-library', title: '期末週，圖書館陪你多讀一會兒', category: '服務', pinned: true, at: at(3),
        text: '期末週期間，圖書館一樓自習區延長開放至晚上十點。\n\n晚間八點後請從東側入口刷學生證入館。討論報告的同學可以向服務台借用二樓小組討論室。' },
      { id: 'demo-exhibit', title: '星光草地成果展開放報名', category: '活動', pinned: false, at: at(6),
        text: '歡迎帶著這學期最想分享的作品，一起到草地上辦展。\n\n請由小組代表在週五放學前到學生活動中心登記攤位，並註明作品需要的插座數量。' },
      { id: 'demo-mentor', title: '師生約談時段已更新', category: '校務', pinned: false, at: at(26),
        text: '走上木梯進入占卜樹屋，點選師長的邀約卡，就可以查看未來兩週的開放時間。' }
    ],
    letters: [
      { id: 'demo-welcome', title: '記得帶上你的期末作品', sender: mentors[0], at: at(5), read: false,
        text: '旅人你好，\n\n下次見面時，記得帶上期末作品草稿，還有一個你想和我聊聊的問題。若要另外約時間，可以到占卜樹屋查看我的時段。' }
    ]
  };
}
function initialPersonal() {
  return {
    coins: 0,
    owned: ['midnight', 'traveler', 'none', 'bare', 'quiet'],
    equipped: { background: 'midnight', outfit: 'traveler', decor: 'none', accessory: 'bare', effect: 'quiet' }
  };
}
// Keep existing demonstration seats and give older local records the new details.
const demoMeals = {
  table1: {
    host: '旅人 015',
    description: '一起在窗邊吃午餐吧。帶自己的便當就好，想聊聊最近看的書，或是安靜吃飯都歡迎。'
  },
  table2: {
    host: '旅人 042',
    description: '每週找一天一起吃麵，輪流推薦喜歡的口味。下課後在麵食區的招牌旁集合！'
  }
};
function seed(demo) {
  const empty = {
    stars: [],
    meals: [],
    diary: [],
    booking: [],
    ideas: [],
    letters: [],
    availability: [],
    personal: initialPersonal()
  };
  if (!demo) return empty;
  const ago = (n) => new Date(Date.now() - n * 60000).toISOString();
  const firstWeekday = [1, 2, 3].map(schoolDay)
    .find((date) => allowedSlots(mentors[0], date, []).length);
  return {
    ...campusDemo(),
    personal: initialPersonal(),
    stars: [
      {
        id: 'sky1',
        text: '今天走了一條不常走的小路，意外看見樹梢間的月亮。',
        mood: '平靜',
        author: '匿名旅人 017',
        at: ago(12)
      },
      {
        id: 'sky2',
        text: '做完報告的那一刻，晚餐的熱湯也變得特別好喝。',
        mood: '開心',
        author: '匿名旅人 028',
        at: ago(45)
      },
      {
        id: 'sky3',
        text: '想把這顆星送給明天要上台的人。慢慢說就好。',
        mood: '期待',
        author: '匿名旅人 042',
        at: ago(75)
      }
    ],
    meals: [
      {
        id: 'table1',
        ...demoMeals.table1,
        title: '窗邊的午餐桌',
        kind: '臨時飯局',
        date: day(1),
        time: '12:10',
        where: '學生餐廳入口',
        capacity: 3,
        others: 2,
        joined: false
      },
      {
        id: 'table2',
        ...demoMeals.table2,
        title: '每週一起吃麵',
        kind: '固定午餐桌',
        date: day(2),
        time: '12:30',
        where: '校園麵食區',
        capacity: 4,
        others: 4,
        joined: false
      }
    ],
    diary: [
      {
        id: 'page1',
        date: day(),
        mood: '平靜',
        text: '今天在林間散步，聽見風吹過樹梢的聲音。這是一本虛構的展示日記。'
      }
    ],
    booking: [
      {
        id: 'sample-slot',
        mentor: mentors[0],
        date: firstWeekday,
        time: times[0],
        mine: false
      }
    ],
    ideas: [
      {
        id: 'mail1',
        text: '希望在圖書館外增設幾個有遮雨棚的單車停放位置。',
        votes: 8,
        voted: false,
        status: '討論中',
        reply: '已請總務處查看圖書館外的空間，確認不會影響行人動線後，再公布規劃。'
      }
    ]
  };
}
const dataKey = (demo) => (demo ? 'demo' : 'local');
const modeKey = 'starforest.mode';
let demoMode = true;
let account = null;
let forestVersion = 0;
function usingAccount() {
  return Boolean(account) && !demoMode;
}
let data = seed(false);
let readError = false;
let loading = true;
try {
  demoMode = localStorage.getItem(modeKey) !== 'local';
} catch {}
class FormIssue extends Error {}
const updates =
  typeof BroadcastChannel === 'function'
    ? new BroadcastChannel('starforest.changes')
    : null;
let opening;
function openDatabase() {
  if (!opening)
    opening = new Promise((resolve, reject) => {
      const request = indexedDB.open('starforest', 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore('forests');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        opening = null;
        reject(request.error);
      };
    });
  return opening;
}
// Read, validate and write the same record in one transaction, including on first use.
async function transact(mode, change) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('forests', 'readwrite');
    const store = transaction.objectStore('forests');
    const key = dataKey(mode);
    const request = store.get(key);
    let result, problem;
    request.onsuccess = () => {
      try {
        result = request.result ?? seed(mode);
        if (!places.every((p) => Array.isArray(result[p.id])))
          throw new Error('format');
        result.personal ??= initialPersonal();
        for (const [category, id] of Object.entries(initialPersonal().equipped)) {
          result.personal.equipped[category] ??= id;
          if (!result.personal.owned.includes(id)) result.personal.owned.push(id);
        }
        for (const meal of result.meals) {
          const sample = mode && demoMeals[meal.id];
          meal.mine ??= !sample;
          meal.host ??= sample?.host ?? '我';
          meal.description ??= sample?.description ?? '';
        }
        for (const star of result.stars) {
          // In the old demo only these three seeded stars came from other travellers.
          star.mine ??= !mode || !['sky1', 'sky2', 'sky3'].includes(star.id);
          star.replies ??= [];
        }
        const migrate = !result.letters || !result.availability || (mode && !result.notices);
        if (migrate) {
          const defaults = mode ? campusDemo() : { letters: [], availability: [] };
          for (const [name, value] of Object.entries(defaults)) result[name] ??= value;
          for (const idea of result.ideas) {
            if (idea.status === '待討論') idea.status = '待處理';
            idea.reply ??= '';
          }
        }
        if (change) change(result);
        if (change || migrate || request.result === undefined) store.put(result, key);
      } catch (error) {
        problem = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(problem ?? transaction.error);
  });
}
let wardrobeCatalogRequest;
function loadWardrobeCatalog() {
  if (!wardrobeCatalogRequest) {
    wardrobeCatalogRequest = fetch('./wardrobe-catalog.json')
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .catch(() => {
        wardrobeCatalogRequest = null;
        throw new FormIssue('無法載入裝扮目錄，請再試一次。');
      });
  }
  return wardrobeCatalogRequest;
}
async function equipWardrobeItem(itemId) {
  const item = (await loadWardrobeCatalog()).find(
    (entry) => entry.id === itemId
  );
  if (!item) throw new FormIssue('找不到這件裝扮。');
  await updateData((state) => {
    if (!usingAccount()) {
      const { personal } = state;
      if (!personal.owned.includes(item.id)) {
        if (personal.coins < item.price)
          throw new FormIssue('金幣不足，請先到星空回覆其他旅人。');
        personal.coins -= item.price;
        personal.owned.push(item.id);
      }
      personal.equipped[item.category] = item.id;
    }
    return { action: 'equip', item: item.id };
  });
  render();
}
async function reloadData() {
  const mode = demoMode;
  const version = ++forestVersion;
  const owner = account?.id;
  try {
    const result = usingAccount()
      ? (await accountApi('forest', undefined, owner)).data
      : await transact(mode);
    if (
      version === forestVersion &&
      mode === demoMode &&
      owner === account?.id
    ) {
      data = result;
      readError = false;
    }
  } catch {
    if (
      version === forestVersion &&
      mode === demoMode &&
      owner === account?.id
    ) {
      data = seed(false);
      readError = true;
    }
  } finally {
    if (version === forestVersion && mode === demoMode && owner === account?.id)
      loading = false;
  }
}
async function updateData(change) {
  const mode = demoMode;
  if (usingAccount()) {
    const owner = account.id;
    const command = change(structuredClone(data));
    if (!command?.action)
      throw new FormIssue('無法辨識儲存操作，請重新開啟視窗。');
    let response;
    try {
      response = await accountApi('forest', command, owner);
    } catch (error) {
      if (error.status === 409 && usingAccount() && account.id === owner) {
        await reloadData();
        render();
      }
      throw error;
    }
    if (!usingAccount() || account.id !== owner)
      throw new FormIssue('帳號已切換，請重新開啟。');
    forestVersion++;
    data = response.data;
    loading = false;
    readError = false;
    updates?.postMessage('account:' + owner);
    return;
  }
  const result = await transact(mode, change);
  if (mode === demoMode && !usingAccount()) {
    data = result;
    readError = false;
  }
  updates?.postMessage(dataKey(mode));
}
function allowedSlots(mentor, date, availability = data.availability) {
  if (!mentors.includes(mentor) || date < schoolDay(1) || date > schoolDay(14)) return [];
  const override = availability?.find((s) => s.mentor === mentor && s.date === date);
  if (override) return [...override.times];
  const weekday = new Date(date + 'T12:00:00Z').getUTCDay();
  return weekday === 0 || weekday === 6 ? [] : [...times];
}
