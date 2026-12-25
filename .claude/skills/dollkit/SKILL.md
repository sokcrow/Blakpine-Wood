---
name: dollkit
description: Build a clean, editable, dress-up 3D character (or a prop, weapon) in Blender from a character turnaround or concept sheet. Every garment, hair piece and accessory is its own mesh on one shared skeleton; output is .blend, one GLB per part, FBX, textures and a parts manifest. Modelled by code from the drawing, not by a generative 3D model. Use for "turn this character sheet into 3D", "make a modular / dress-up avatar", "chibi model from concept art", adding or swapping an outfit or hair, or fixing a model whose face is flat, chin is boxy, hair is chunky, cloth looks like plastic, wrists look wrung, sleeves flash or flip, faces turn black, or that does not match the drawing. 從角色設定圖（三視圖、四視圖、八面圖）用程式建出可編輯、可換裝的 3D 角色或道具，輸出 Blender 檔、每件一個的 GLB、FBX、貼圖與部件規格。有人附上設定圖說「做成 3D」「還原成模型」「要能換裝、紙娃娃」、要加一件衣服或換髮型，或反映「臉很平」「下巴像方盒」「頭髮太塊狀」「衣服不像布」「手腕扭斷了」「有黑片」「跟原圖不一樣」時使用，即使沒有提到 Blender。
license: MIT
---

# dollkit：把設定圖做成可以換裝的 3D 模型

做法是把原圖當成量測圖：以原圖的像素為單位，讀出輪廓與每一道線的位置，用程式建成曲面，再用同一個鏡頭把模型和原圖並排，看哪裡不一樣就改哪裡。不靠生成式模型，所以每個部件都是乾淨、分開、可編輯的。

## 五個原則

1. **座標就是像素。** x 是角色的左邊、y 向上、z 朝正面的觀眾，單位是原圖的 1 px。從圖上讀到的數字直接寫進程式，差幾 px 就加減幾 px。
2. **每做一步就並排比對。** 用 `compare.py` 以同一個鏡頭、同一個裁切輸出「原圖／模型／疊圖」，然後自己打開圖片看。憑印象判斷「差不多了」幾乎都會被指出不像。
3. **視圖之間一定會互相矛盾。** 手繪或生成的多視圖不是同一個立體物的投影。先跑 `refcheck.py` 知道上限在哪，以正面為主取折衷，並告訴對方哪些地方取了折衷。
4. **形狀交給幾何，細線交給貼圖。** 側面看得到起伏的東西（眼窩、鼻尖、髮片邊緣、衣褶）要真的建出來；髮絲、縫線、紋樣用畫的。
5. **設定圖沒畫的角度也要看。** 從下往上、從後方、動作中的樣子才是破綻最多的地方，用 `turntable.py` 繞著看。

## 準備

需要 Blender 4.2 以上（或 PyPI 的 `bpy` 套件）。在 `${CLAUDE_SKILL_DIR}/scripts` 執行一次，套件會裝到 `~/.cache/dollkit`（可用環境變數 `DOLLKIT_HOME` 改位置），不動系統的 Python：

```bash
bash setup.sh                          # macOS、Linux、Git Bash；找不到 Blender 時加 --blender /路徑/blender
```
```powershell
powershell -ExecutionPolicy Bypass -File setup.ps1      # Windows；找不到時加 -Blender "路徑\blender.exe"
```

之後所有程式都透過 `run.sh`（Windows 的 PowerShell 用 `run.ps1`，參數一樣）執行，它會用對的 Blender 和套件。**在對方的專案資料夾裡執行**，成品和自己寫的角色程式都放在那裡，不要放進技能資料夾：

```bash
RUN="${CLAUDE_SKILL_DIR}/scripts/run.sh"
bash "$RUN" example_mascot.py out/mascot      # 約 1 分鐘：一隻小雪怪，走完全部流程
bash "$RUN" example_person.py out/person      # 約 1 分鐘：小人，有手臂、縫在袖攏上的袖子、兩件可以換的上衣、靴子、道具、三段動作
bash "$RUN" compare.py out/person/Person.blend out/person/work/views.json out/cmp.jpg
bash "$RUN" my_character.py out/mine          # 自己寫的程式，直接 import dollkit 就好
```

`references/` 裡的指令為了簡短寫成 `bash run.sh …`，用法相同。程式名稱先在目前的資料夾找，找不到才用技能附的。

第一次使用先讀這兩個範例。小雪怪示範「從圖上自動量輪廓、挖眼窩、髮片、布料」，小人示範「真實角色怎麼接手臂和袖子、怎麼共用權重、怎麼換裝」。

對方沒說清楚時，只問會改變做法的事：用在哪個引擎、面數上限、哪些東西要能分開換、要不要動作。其餘自己決定並在交付時說明。

## 從範例改成自己的角色

1. 把 `example_person.py` 複製到專案資料夾改名，設定圖也放進去。
2. 照 `references/measuring.md` 寫 `views.json`，跑 `refcheck.py`。
3. 刪掉畫設定圖的 `draw()` 和 `CFG`，改成 `V = views.Views.load('views.json')`；最後 `Doll(...)` 的比例填 `views.json` 的 `scale`。
4. 開頭那幾張表（頭、軀幹、衣服、頭髮、鞋子，每列是「圖上第幾列、半寬、前緣、後緣」）換成自己量的。**一次只換一件**，順序是頭 → 頭髮 → 身體 → 衣服，換完就跑一次 `compare.py`。
5. 外形對了再換顏色（`BASE` 和 `painter`）、部件清單（`D.item`）、動作（`D.clip`）。
6. 修正一律寫回這支程式，不要只改輸出的 `.blend`，重跑一次就會不見。

## 流程

照順序做，每一步做完就比對。不要等全部做完才看，臉和頭髮的體積錯了，後面全部要重來。

| 步驟 | 內容 | 先讀 |
|---|---|---|
| 0 設定圖 | 圖夠不夠用、要不要補畫；`refcheck.py` 查矛盾 | `references/reference-art.md` |
| 1 校準 | 每個視圖的中心軸、地面、鏡頭；寫 `views.json`；量輪廓表 | `references/measuring.md` |
| 2 頭與臉 | 先描側臉輪廓，再補正面寬度；下巴；挖眼窩、放圓眼球 | `references/face.md` |
| 3 素體 | 整個身體一張曲面，手臂和腿從身體長出來，再切成身體、手、腳 | 下面「素體」、`references/hands-props.md` |
| 4 頭髮 | 先定體積，再鋪寬片，最後放少數髮束 | `references/hair.md` |
| 5 服裝 | 先做理想外形，再讓剪寬的布自然垂下；袖子縫在袖攏上 | `references/cloth.md` |
| 6 貼圖 | 從原圖取色，逐點上色，拆成「底色 × 明暗」以便改色 | `references/painting.md` |
| 7 骨架與匯出 | 所有部件共用一副骨架；權重用同一套函式 | `references/rig-export.md` |
| 8 動作（要的話） | 循環與銜接、手拿東西、頭髮布料的擺動 | `references/motion.md` |
| 9 輕量版（要的話） | 減面、黑片、貼圖合併 | `references/lighter-levels.md` |
| 10 最後檢查 | 同角度並排、繞一圈、每段動作、每一級 | `references/review.md` |

只做一件武器或道具，讀 `references/hands-props.md` 的後半，流程短很多。

## 素體

整個身體先做成一張封閉曲面，再切開，切口才會完全接合。手臂從軀幹側面開的洞長出來（`opening`＋`sprout`），兩腿從軀幹最下面一圈分開（`fork`）。手和腳獨立成件，戴手套、穿鞋時可以整件關掉。

軀幹那一段曲面直接用內搭的材質，和看得見的上衣、短褲一致。不管怎麼拆部件，素體都是遮好的，換裝時也不會從領口或下襬露出破洞。

外型像小孩的角色（三頭身、圓臉、身形幼小都算），素體一律做成上衣加短褲這類遮好的內搭，不做內衣、泳裝或露膚版本。不論設定年齡是幾歲都一樣，因為成品的樣子不會因為設定而改變。

## 工具

| 檔案 | 用途 |
|---|---|
| `dollkit/geom.py` | 網格容器、曲線、`grid`／`loft`／`strand`／`tube`／`band`／`sheet`；`opening`＋`sprout` 從洞口長出手臂或袖子、`fork` 分出兩腿、`shell` 讓衣服有厚度 |
| `dollkit/views.py` | 像素轉 3D：`front`、`side`、`back`，合併兩個視圖的 `fs`、`bs`；`extents` 量輪廓 |
| `dollkit/eyes.py` | 在頭部網格上挖眼窩、做圓眼球 |
| `dollkit/hair.py` | 髮量體 `HairVolume`；`sheet` 鋪寬片、`edges` 描兩側邊線、`lock` 沿中線 |
| `dollkit/cloth.py` | 布料模擬 `settle`、碰撞體 `Volume`、皺褶強弱 `relief` |
| `dollkit/atlas.py`、`paint.py` | 自動排 UV、環境遮蔽、逐點上色 `bake` |
| `dollkit/rig.py`、`scene.py` | 骨架、飄動骨鏈、權重；建場景、`clip` 烘動作、匯出 GLB／FBX／`manifest.json` |
| `refcheck.py` | 設定圖各視圖是否一致、重疊率的上限 |
| `compare.py` | 並排比對，最重要的一支 |
| `turntable.py` | 繞一圈、從上從下、只拍頭、灰模、找洞、看裡布、逐件拆開 |
| `check.py` | 檔案完整性、每個姿勢下衣服有沒有被戳穿 |
| `motions.py` | 動作頭尾銜接、單格暴衝、腳滑、沒綁到網格的骨頭 |
| `wrists.py`、`flips.py` | 手腕扭轉時剩多粗、手腳有沒有一格翻過去，並修動作 |
| `lod.py`、`darkfaces.py`、`gaps.py` | 輕量版；黑片檢查與修補；跟完整版比整段動作，找缺口和頂出來的裡布 |

檢查用的程式加 `--help` 都有說明。需要的形狀工具裡沒有時，直接在角色自己的程式裡用 `grid` 或 `loft` 寫，不必改工具。

## 收到這樣的回饋時

| 回饋 | 通常的原因 | 處理 |
|---|---|---|
| 臉很平 | 臉只照正面做，深度是橢圓 | 用側面圖描出額、眉骨、鼻尖、嘴、下巴的 z，重建側臉 |
| 下巴像盆底、方盒 | 照正面圖把下巴底拉寬，側面沒有下巴 | `face.md` 的「下巴」，用 `turntable.py --preset chin` 看七個角度 |
| 眼睛沒有立體感 | 眼睛畫在臉上 | 挖眼窩、放圓眼球，睫毛離開臉面 |
| 斜側時眼睛太寬 | 眼睛貼著往後彎的臉頰展開 | 眼球中央轉回正面，外眼角的睫毛沿視線方向伸出去 |
| 頭髮太塊狀、像葉子或香腸 | 一條一條的髮束 | 先做一整片圓順的大形，溝線淺而細，只加少數大束 |
| 衣服不像布 | 外形太乾淨、金邊太厚 | 布剪寬 10% 到 20% 再垂下，邊飾改薄，陰影放軟 |
| 手腕像要斷掉 | 只有手掌在轉 | `wrists.py` 量，前臂分一半 |
| 抬手就破、裡布跑出來 | 各層權重不同，或袖子是插進去的 | 每一層用同一套權重函式；袖子從袖攏長出來；見 `cloth.md` 的三種原因 |
| 手臂或袖子閃一下 | 前臂一格翻過去 | `flips.py --fix` |
| 站著沒事，一動就有洞 | 刪掉了動起來才看得到的面 | `gaps.py`，見 `lighter-levels.md` |
| 進引擎有黑色碎片 | 減面後法線抵消 | `darkfaces.py --fix` |
| 跟原圖不一樣 | 沒有用同一個鏡頭比 | 每個視圖重新並排，從差最多的地方改起 |

更多踩過的坑在 `references/pitfalls.md`，遇到奇怪現象先查那裡。

## 交件前清單

1. 每個視圖同角度並排，圖真的打開看過（`compare.py`；`measuring.md`）。
2. 繞一圈，加上從上、從下、從後面，上色和灰模都看（`turntable.py`；`review.md`）。
3. 下巴七個角度，再看閉眼、張嘴、笑（`face.md`）。
4. 每個姿勢衣服沒有被戳穿、裡布沒有外露（`check.py`；`cloth.md`）。
5. 動作接得起來、手腕沒擰扁、手腳沒有一格翻過去、道具沒有離手（`motions.py`、`wrists.py`、`flips.py`；`hands-props.md`、`motion.md`）。
6. 每一級輕量版：黑片、缺口、內裡頂出，用整段動作比（`darkfaces.py`、`gaps.py`；`lighter-levels.md`）。
7. 每一件單獨看、每一種搭配穿一次，脫掉外套看底下（`review.md`）。
8. 重新打開 `.blend` 和 GLB，貼圖都在（`rig-export.md`）。
9. 放進要用的引擎，用平常的距離看一次。
10. 寫下折衷、自己補的地方、沒測到的地方。

## 交付

- `角色.blend`（可編輯，描邊是修改器）、`角色_dressed.glb`（有動作就在這裡）、`角色_all_parts.fbx`、`parts/` 每件一個 GLB、`textures/`、`manifest.json`，再附一份短說明，寫清楚部件怎麼組、哪些要同時隱藏、怎麼改色。
- 告訴對方三件事：哪些地方因為視圖矛盾取了折衷、哪些地方原圖看不到是補出來的、哪些引擎沒有實際測過。
