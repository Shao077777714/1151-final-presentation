# 星空森林素材

## 完整角色配件穿戴圖

`site/assets/worn-travelers/` 的 15 張透明 PNG 圖集使用內建 OpenAI ImageGen 生成，沿用森林旅人的提燈、披風、皮靴與暖色像素風格。每張圖集包含五種配件的正面、側面、背面完整人物；三套服裝合計 225 幅。頭髮、帽緣、耳罩接觸位置及人體比例一併生成，原有 `collection-hats.webp` 僅保留作為商品圖示。

每張採用的圖檔、原始生成檔名與完整提示詞均記錄於 [generation.json](site/assets/worn-travelers/generation.json)。`tools/build_worn_manifest.py` 只讀取透明度與定位點，產生 `site/worn-traveler-data.js` 和 `calibration.json`，不修改圖像像素。瀏覽器按需載入對應圖集，直接繪製完整人物，保留圖像比例。

## 森林餐酒館

使用內建 OpenAI ImageGen 參照專案原有的 `room-meals.webp` 製作 `site/assets/meal-hall.png`，保留壁爐、木地板和暖色燈光。另生成兩張透明圖集，`meal-tables.png` 收錄麵包濃湯、麵食、便當和空桌，`meal-guests.png` 收錄四位飯友的正背面與空椅。場景依實際入座數排列圖集角色。走動的旅人沿用網站既有的角色繪製與服裝系統。

## 占卜樹屋

`site/assets/treehouse-actors.png` 由內建 OpenAI ImageGen 為本專案生成。透明圖集的三列分別為星圖占卜師、月語占卜師與綠披風旅人，每列包括入座、舉手和揮手三個姿勢。`site/treehouse.css` 將角色對齊原有 `room-booking.webp` 的座椅，依序播放道別動作，並以光暈和微光呈現水晶球。

## 校園布告欄

`site/assets/campus-board.webp` 由內建 OpenAI ImageGen 生成，保留透明背景，供村莊互動裝置及公告視窗共用。生成提示詞如下。

> One original inventory environment sprite for an HD pixel-art JRPG night-time woodland village. A charming free-standing SCHOOL BULLETIN BOARD, a slightly wider-than-tall silhouette, near frontal, slight elevated viewing angle, two heavy carved walnut wood legs, a peaked mossy teal-blue tile roof with a golden four point star finial, a warm illuminated brass lantern at the left, a few ivy leaves and tiny purple flowers at the feet. Prominent honey brown corkboard with three distinct pinned cream parchment notices, one small red wax seal, one pale blue note. No legible text, just a few fine drawn ink marks. Saturated warm light pools on the timber, rich midnight-blue shaded edges, subtly outlined, fine miniature hand-pixelled details with crisp clusters, enough contrast to read at 125px. A single complete prop occupying most of a square transparent image, narrow clear margins, both feet visible on the same baseline. No people, no landscape, no sky, no ground slab, no scenery or other objects, no captions, no UI. Transparent background.

## 森林與星願系列

- 星願系列包含 20 幅遠景、25 款頭飾、25 件擺飾與 30 種特效。圖像使用內建 OpenAI ImageGen 生成，`site/collection-art.js` 與 `site/skies.js` 負責裁切及定位。煙火、仙女棒等特效由 `site/effects.js` 以 Canvas 繪製。兩幅 SVG 遮罩按村莊樹梢與湖畔山稜的位置繪製，分別供探索及試穿使用。

- 森林裝扮的收藏和佈置流程參考 [PicPet 手機版](https://apps.apple.com/tw/app/picpet/id6742077014)。旅人披風、步行動作與天空光影由本專案以 Canvas 和 CSS 繪製。

- `site/assets/forest.webp` 由內建 OpenAI ImageGen 為本專案生成。生成主題為寬幅像素風森林夜景，以弦月、森林步道、望遠鏡、木屋、樹屋與螢火構成探索場景。
- `site/assets/forest-village.webp` 由內建 OpenAI ImageGen 為本專案生成，作為可行走的森林地圖。畫面採俯視斜角，望遠鏡石台、木梯、建築入口與信箱位置用於對齊地面路徑及互動區。
- `site/traveler.js` 中的四向提燈旅人及步行動作、`site/icons.js` 中的地標與操作圖示為本專案繪製。
- 像素角色搭配立體場景的美術方向參考 Square Enix 的 [《歧路旅人》HD-2D 介紹](https://www.jp.square-enix.com/octopathtraveler/about/)。
- 網站使用裝置可用的字型。頁面所需的圖片和程式皆隨專案提供。
- 五個地標視窗的背景由內建 OpenAI ImageGen 生成，檔案位於 `site/assets/room-*.webp`。五幅場景分別是藍紫銀河、暖光餐桌、植栽書桌、月夜樹屋和紅色郵筒。心情星、翻頁書本、約談日曆和封蠟信封由本專案的程式繪製，可直接互動。

## 廣場與裝扮素材的生成提示詞摘要

以下為七張圖的中文提示詞整理。圖檔均位於 `site/assets/`，以 WebP 儲存。共用風格為原創像素角色扮演遊戲，深藍月夜、暖琥珀燈、細緻的刺繡與黃銅飾邊，輪廓在縮小後仍清楚，畫面不含文字、標籤和介面。

| 圖檔 | 畫面及構圖 |
| --- | --- |
| `collection-devices.webp` | 透明底並排兩座獨立的森林市集裝置。左邊是紅金條紋布棚、掛著披風和暖燈的裁縫攤，右邊是有星環、月牙與黃銅底座的發光藍色星象儀。 |
| `collection-clearing.webp` | 4 比 3 月夜湖畔。紫藤、樹枝與吊燈從兩側框景，中央保留星空、遠山和湖面，前方放置空的圓形木製舞台。 |
| `collection-details.webp` | 透明底九宮格。暖燈、月光花叢、金幣、山景、披風、巫帽、提燈、星光與手帳各自獨立。 |
| `collection-hats.webp` | 透明底五乘五的頭飾圖集，包含皇冠、兔耳、嫩芽、巫帽、鹿角等不同形狀與材質，正面朝向，帽緣可貼合旅人頭部。 |
| `collection-objects.webp` | 透明底五乘五的森林擺飾圖集，包含鋼琴、帳篷、鞦韆、噴泉、留聲機、水井與小火車等，微俯視，落地位置清楚。 |
| `collection-sky-a.webp` | 兩欄五列的寬幅遠景。環星、雲海鯨、古塔、冰川、飛艇、日蝕、城市、沙丘、燈塔及彩虹。 |
| `collection-sky-b.webp` | 同樣排列的十幅遠景。城堡、火山、吊橋、風箏、珊瑚、熱氣球、風車、竹林、流星與星海魟魚。 |
