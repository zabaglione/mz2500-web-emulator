# MZ-2500 Web Emulator

## ▶ ブラウザで今すぐ動かす — <https://zabaglione.github.io/mz2500-web-emulator/>

インストール不要。標準形式に加え、トラックごとにセクタ数、C/H/R/N、密度、物理順序が異なる
特殊フォーマットのD88も扱えます。実機 ROM がなくても、IPLPRO形式のD88を起動できます。
IPLPRO互換でない有効なD88は、利用者が登録した `ipl.rom` を使って実IPLで起動します。
ユーザーが挿入したD88はブラウザ内に保存され、次回のPOWER ONで自動的に再挿入されます。
保存済みD88がない場合は無ディスクで待機します。

SHARP MZ-2500 のブラウザエミュレータ。C++ コア → Emscripten/WASM + HTML/JS 構成
（コンセプト参照: [claude-famicom-emu](https://github.com/GOROman/cluade-famicom-emu)）。

![title screen](docs/screenshot-title.png)

**実機 ROM と特殊D88は一切使用・同梱していません。** IPLPRO互換D88のフロッピー
ブート動作だけは、ホスト側ネイティブコード（`core/dummy_ipl.cpp`）が代替する
IPLPROブート実装で起動できます。可変レコードや独自IPLを含むその他の有効なD88は、
利用者所有の `ipl.rom` をROMスロットへ登録してください。ROMなしで特殊D88を起動
しようとした場合は、無限待機せず必要なROMを画面に表示して停止します。

> **動作について**
> 市販ソフトやフリーソフトで動作検証を行っていますが、**すべてのソフトウェアの
> 動作を保証するものではありません**。未実装の周辺機器や、実機と挙動が異なる
> 箇所が残っています。動かないソフトがあってもご容赦ください。

## スマートフォンで縦持ち操作

幅720 CSSピクセル以下の縦画面では、上から画面、FD1・FD2・HD1のアクセスランプ、
操作部の順に表示します。ページはスクロールしません。横向きにすると通常の画面に戻ります。

- **PAD** はジョイスティック端子に方向と2ボタン（A＝トリガ1、B＝トリガ2）を送ります。
  斜め移動と複数ボタンの同時押しが可能です。キーボードの設定には影響しません。
  アクセスランプ横の **A ⇄ B** で左右を入れ替え、配置をブラウザに保存します。
  パッド操作中は切り替えできません。物理ゲームパッドの設定は変わりません。
  **KITSUNE** はAでジャンプ、Bで狐火。**NEKO CAN RUN** の初期設定は
  Aでダッシュ、Bで決定・ジャンプです。マップでは右に進み、ステージのマスでBを押します。
- **BASIC / FD** で手元の `ipl.rom` と `kanji.rom` を登録し、**D88 + BOOT** から
  BASIC-M25のD88を選びます。ROMとディスクはブラウザ内に保存されます。
  次回は **BASIC / FD → IPL** で保存済みディスクを起動できます。
- **KEYBOARD** で `10 PRINT 123+4`、**CR**、`RUN`、**CR** と入力すると
  `127` が表示されます。
  BASICでディスクに保存した内容は **SAVE FD1** でD88として取り出せます。
- **KEYBOARD** の左上に船のアイコン付きアルゴキー（ALGO）があります。
  BASIC-M25ではタップするとアイコンメニューが開きます。最上段にESC・BRK・TAB・INS/DEL・CLR/HOME・BS、2段目にF1〜F10があります。
  F1〜F10の下に `@ [ ] ^ ¥ _` とGRAPH・LOCK・カナがあります。左右のSHIFTは同じキーとして動作します。
  英字面のCRは縦2段です。右下の矢印はカーソル専用です。**TENKEY** でテンキー、
  無変換、変換、HELP、COPYを表示し、**ABC** で戻ります。
  ブラウザの優先言語が日本語以外の場合、無変換・変換・カナは NCONV・CONV・KANA と表示されます。
  SHIFT・CTRLは再度タップするまで押した状態になります。PADやBASIC / FDへ移ると解除されます。
  別のタブに移って戻った場合は、固定したキーと入力モードを維持し、通常キーや方向パッドは離します。
- **GRAPH・カナ** はタップごとに1回押して離します。同じキーをもう一度押すと英数に戻ります。
  キーの表示はBASIC-M25の標準JISカナ配列と図形文字に対応しています。
  カナとSHIFTを併用すると小さいカナや句読点、GRAPHではテンキーに罫線が表示されます。
  薄い文字のキーは、その組み合わせでは文字を入力しません。
  BASIC-M25で図形文字を使うときは、先に英数で `KMODE 0` を入力し、CRを押してください。
  起動時の `KMODE 1` では図形文字が漢字コードの一部として扱われます。
- **LOCK** はタップごとに1回押して離します。BASIC-M25の英数モードに合わせ、初期表示は小文字、
  SHIFTかLOCKの一方が点灯すると大文字、両方が点灯すると小文字になります。
  記号の表示はSHIFTで切り替わり、SHIFTと `^` の組み合わせは上線（‾）になります。
  GRAPH・カナ・LOCKの点灯は仮想キーボードの操作をもとに保持し、IPL・リセットで初期化します。
  プログラム側で入力モードを変更した場合は表示と入力がずれることがあります。
- **PAD / KEYBOARD** の切り替えではリセットしません。ゲーム名やIPLを押すと再起動するので、
  プログラムは先に保存してください。

## 機種と拡張ボード

「ハードウェア構成」を開き、機種ごとに増設内容を選びます。変更は電源投入または **IPL** でまとめて反映します。CPUのRESETでは構成は変わりません。起動中は上段に現在の構成、**NEXT IPL** 以下に次回の構成を表示します。**Stock** は選択中の機種を標準搭載量に戻します。

| 機種 | 標準 RAM / VRAM | MZ-1M10 | 本体の違い |
|---|---|---|---|
| MZ-2511 | 128 / 64 KB | 増設可 | FD1。FD2はオプションとして使用可 |
| MZ-2521 | 128 / 64 KB | 増設可 | FDD 2基 |
| MZ-2531 | 256 / 128 KB | 増設可 | RAMとVRAMの容量は固定。FDD 2基 |
| MZ-2520 | 128 / 64 KB | 非対応 | FDD 2基。2500モードのみ。CMTなし。RS-232Cは1系統 |
| **Web Emulator only** | 任意 | 増設可 | 仮想の汎用3スロット。選択時は **WEB ONLY** と表示 |

- 128 / 64 KBの機種はMZ-1R26でRAMを256 KB、MZ-1R27でVRAMを128 KBに増設できます。両者とMZ-1M10（4096色、AEh）は専用コネクタを使います。
- 実機の機種設定ではMZ-1U09の汎用枠を **2本** とし、ADPCM（MZ-1E35、98h/99h）、EMM（MZ-1R37、ACh/ADh）、HDD（MZ-1E30、A4h/A5h・A8h/A9h）から最大2枚を選べます。満杯のときは1枚外してから入れ替えてください。3枚のポートは重なりません。仮想設定でも使用ポートが重なる組み合わせは拒否します。
- **MZ-1E35はMZ-2800用の製品です。** MZ-2500のI/O資料に記載があるため選択可能にしています。実機での動作、純正基板のRAM容量と他のボードとの併用は未確認です。設定の32 KBはエミュレーション上の初期値です。
- 初期設定はMZ-2531にRGB・ADPCM・HDDを追加した構成です。設定はブラウザ内に機種ごとに保存します。旧設定からは明示した選択を優先し、3枚を同じ優先度で装着していた場合はADPCMとHDDを残します。**Web Emulator only** を選ぶと3枚とも使用できます。
- **CP/M** はHDDとEMM、**KITSUNE** は増設VRAMとRGB、**NEKO CAN RUN**、**VESPERBANE**、**TIDE SHIFT**、**MZRADIUS** は増設RAM・VRAMとRGBを一時的に使います。変更がある場合は **TEMP** と表示し、保存済みの構成は維持します。MZ-2520ではRGB必須の5本を起動できません。CMTとシリアルの制限はブラウザ側の接続に適用します。機種別のROMや内部配線の差をすべて再現するものではありません。

機種差はシャープの[システム構成図（冊子14ページ）](https://www.8bity.cz/files/Sharp/MZ-2800/MZ-2800_MZ-2500_Application_library.pdf#page=17)、[仕様比較表](https://www.8bity.cz/files/Sharp/MZ-2800/MZ-2800_Owners_manual.pdf#page=129)とMZ-2500オーナーズマニュアル148〜154ページを参照しました。ボードの区分とポートについては[周辺機器一覧](https://idealine.info/sharpmz/hwindex.htm)と[MZ-2500 I/Oマップ](https://eaw.app/Downloads/Manuals/Sharp/MZ2500_IO_Map.pdf#page=18)を参照してください。

## 色モードの診断

画面下の fps 欄に `G16/256C mismatch` が出たら、テキスト CRTC 00h の bit 0 と
G-CRTC 0Eh の bit 3 を確認してください。16色では順に 1、0、256色では 0、1 に設定します。
例えば 00h=14h と 0Eh=15h の組み合わせで16色を使う場合、00h を 15h に変更します。
表示中の設定を約1秒ごとに検査するため、短い切り替えは検出しない場合があります。
不一致時に実機で生じる異常な配色の再現は未対応です。

## 画面下のボタンから起動する

電源が切れた状態でも、**KITSUNE** を押すと『KITSUNE — Moonlit Pass』全編が
MZ-2500モードで起動します。ハートが点灯している間は読み込み中です。
独自ローダーを内蔵IPLから起動し、文字もディスクから読み込むので、ROM登録は不要です。
増設ビデオRAMとMZ-1M10はこの起動時だけ自動で有効になります。MZ-2520では選択できません。

- Space または Z で開始・決定。左右で移動、上または Space でジャンプ、下で足場を降ります。
- Z で狐火。長押しして星が出たら離すと貫通弾になります。分岐は上下で選びます。
- 矢印キーはテンキーの 2・4・6・8 に対応します。ゲームパッドはトリガ1でジャンプ、トリガ2で狐火です。
- [BOOTHでゲームディスクと図解マニュアルを無料配布しています](https://zabaglione.booth.pm/items/9366899)。

**NEKO** を押すと、横スクロールアクション **NEKO CAN RUN 2.0.0** がROMなしで起動します。
全4ワールド・28ステージとエンディングまで無料で遊べます。
実機の動作環境はRAM 256KB、VRAM 128KB、MZ-1M10、24kHz表示です。
2.0.0ではプレイ画面に増設VRAMを使うため、VRAM 64KBでは地形が表示されません。

- 矢印キーで移動、Spaceで決定・ジャンプ。Zを押しながら移動するとダッシュします。
- タイトルかマップでキーボード上段の **1〜4** を押すと、指定したワールドへ移動します。スマートフォンでは **KEYBOARD** を開きます。
- マップで **W** を押すと次のワールドへ進み、4の次は1に戻ります。数字とWはどちらも移動先のクリア記録をリセットし、全7ステージへの道を開きます。
- マップの **M** で中ボス戦、**B** で城のボス戦に直行できます。
- [BOOTHでゲームディスクと図解マニュアルを無料配布しています](https://zabaglione.booth.pm/items/8672891)。

同梱ゲームは保存済みのD88を上書きしません。
通常の IPL で同梱ゲームは取り外され、ページを再読み込みして POWER ON すると保存済みのD88に戻ります。

このほか、**CP/M Plus 3（移植版v3.1.2）のハードディスク**
（[cpm-mz2500](https://github.com/zabaglione/cpm-mz2500)、開発ツール・言語入り）を
画面下の **CP/M** ボタンから起動できます。内蔵IPLがEH-SASI形式のパーティション表を
直接読んでHDDブートするため、ROM登録は不要です。HDDへの書き込みはブラウザに
保存され、次回起動時も続きから使えます。旧版とはディスク配置が異なるため、
旧ディスクが保存されている場合は確認後にディスク全体を交換します。旧ディスクの
ファイルが必要な場合は、交換をキャンセルして「Save HDF」で保存してください。
バンク版BDOSとRP5C15 RTCの日時設定・読出しに対応しています。


## 実装範囲

MZ-2500 のうち、IPLPRO ブートのゲームソフトが使う範囲を実装:

- Z80B 6MHz（superzazu/z80、16bit I/O アドレスパッチ）
- バンクメモリ 64×8KB（B4h/B5h、IN(B5h) セレクタ自動+1 の癖を含む）
- MB8877 FDC 読み書き両系（READ/WRITE SECTOR〈単一・マルチセクタ、
  ディレクテッドアドレスマークを含む〉、READ ADDRESS、READ/WRITE TRACK
  〈物理フォーマット〉、STEP系、ライトプロテクト、DEhによるFM/MFM選択。
  同一C/H/Rが混在するD88でも密度を含めてレコードを選択し、MFM 250kbps /
  FM 125kbpsの転送周期と1回転バイト数を反映）
  + D88（反転バス）。C/H/R/N、密度、削除データマーク、格納データ長、物理順序を
  そのまま保持し、N=0〜3（128/256/512/1024バイト）の可変レコードをFDCから扱います。
  N>=4や短縮データは診断・再保存の対象として保持しますが、FDC転送は行いません。
  ネイティブ IPLPRO ブート。セクタ転送はホストがデータレジスタを
  読み切るタイミングではなく、ディスク自身のスケジュールで完了します
- テキスト画面 40/80桁 + PCG（モノクロ/3面合成カラー）、GDE 320×200 16色
  （リングスクロール SAD0-2/SLN1/HDSC、ウィンドウマスク）、CLUT、
  MZ-1M10 RGB444 パレット + デジタルパレット、256色/640×400モード、
  第2テキストページ、背景色、標準/拡張GRAMのEX切替、表示窓とプレーンを
  指定する画面一括消去（BDh BUSYを含む）。拡張GRAM非装着時もCPU窓と
  描画側で同じ不在状態を返します
- 8253 ch0 + GATEパルス（F0h-F3h）+ 割込コントローラ（C6h/C7h、IM2）
- 8255 mode set/BSR、Port A/B/C方向制御、VGATE、BEEP
- YM2203（ymfm。BUSY、Timer A/B満了、CSM、SSG I/O方向をCPUサイクル基準で
  エミュレート）
- キーマトリクス、ジョイスティック（ゲームパッド対応）
- 漢字ROM窓・辞書ROM窓、RP5C15 RTC、Z80B SIO（2chのWR/RR、送受信FIFO、
  非同期フレーム時間、割込ベクタ、モデム線）、MZ-1X10 マウス。CDhで外部
  クロックを切り替え、ブラウザ側は仮想端末・時間付きループバック・Web Serial
  を選択可能
- ポートF6h グラフィックマスク（bit2/1/0 が緑/赤/青の出力をゲート。
  16色モードでは bit0 が I プレーンも遮断）。グラフィック層のみに作用
- MZ-1E35 ADPCM ボード（Y8950、ポート98h/99h。ADPCM RAM 32KBは暫定値 —
  実機の仕様書に記載がなく、EmuZとの黒箱比較でも確認できていません。
  IRQ線は実機同様配線なし＝ステータスポーリング。実ソフトの装着チェックは
  通過（SBディスクマガジン「星くずばこ」が装着ありと判定）。delta-T RAM
  再生は実装・単体テスト済みだが、実ソフトでの再生確認は未了 —
  確認方法を確立するまで「装着チェック通過」までが検証範囲です。
  RESET時のボードRAM保持も資料未確認の暫定互換方針です）。8KB〜256KBの
  外部メモリ構成、Y8950の4bit GPIO方向/入出力、AD入力を実装し、ブラウザの
  音声入力と未校正ミックスゲインを明示的に選択可能
- MZ-1R37 640KB EMM（ポートACh/ADh。SBディスクマガジン「星くずばこ」が
  認識して実動作することを確認済み）
- 内蔵CMTデッキ（PCM WAV／MTIと標準論理テープ `.mzf` / `.mzt` / `.m12`、
  再生/録音/早送り/巻戻し、8255操作線、センサ、オートリワインド、
  MZ-2000／80B共通の333／667µs相当のパルスとモード別操作、
  実IPLのCMT選択による自動再生、ブラウザ内保存）。
  論理テープは未変更なら元形式を保持し、録音後はタイミングを失わないWAVとして保存
- セントロニクス系プリンタポート（FEh/FFh、STB/PRIM、BUSY/ACK、割込、
  生バイト列の表示・保存）
- MZ-1E30 SASI（A4h/A5hのバスフェーズとACK、Xebec S1410の6バイト
  コマンドセット、READ/WRITE、FORMAT、REQUEST SENSE、診断/READ LONG/
  WRITE LONG、A8h/A9h BIOS窓、raw HDFの保存）。後期SCSIのINQUIRY、
  MODE SELECT/SENSE、START/STOPはSASI機へ推測で追加せず、不正コマンドを返す
- MZ-2000/MZ-80B互換モード。背面起動セレクタ、Z80 4MHz、262走査線・
  60.99Hz、B7hメモリモード、E8h互換VRAM窓、F4h〜F7hのモード別機能、
  640×200カラー/320×200グリーン表示を実装。利用者所有のMZ-2500
  IPL/KANJI ROMが必要で、MZ-2000/MZ-80B本体のIPL/CG ROMは使用しません。
  ROM構成はEmuZ-2500のバイナリを外から比較して確認しました。MZ-80Bモードでは
  付属BASICカセット `SB-5510` のMZFイメージを実IPLが自動再生し、BASICまで
  起動することを確認済みです。両モードで自作512バイトのMZT／PCM WAVを
  実IPLから読み込み、転送内容の全バイト一致と実行まで確認しています
- 同一インスタンスでの再起動。CPU/周辺デバイスのRESET対象と、RAM・VRAM・
  PCG・RTC・EMMなど保持する記憶を分離し、OPN/Y8950、G-CRTC、CRTC、
  PPI/PIO/SIO、8253、外側ラッチを共通RESETへ戻します。資料で確定できない
  RESET値には実機値と断定しない互換ベースラインを使い、実IPLはそこからROM自身に
  初期化させます。ただしCMT用8255は、実IPLがモード設定より先にSTOP/PLAY信号を
  出すため、通常配線の82hをIPL開始値とします。ダミーIPLだけがそのほかの
  実IPLトレース済み引渡し値を適用します

MZ-1E35 / MZ-1R37 / MZ-1E30 の組み合わせは[機種と拡張ボード](#機種と拡張ボード)をご覧ください。
F6h bit3 MGはモノクロ映像端子への重畳指定であり、現在のRGBA
カラー出力には対応する別端子がありません。CMTのアナログ音声トラック、
MZ-1E35基板固有のGPIO用途・入力ゲイン・フィルタ・OPNとの抵抗ミックス比、
TV/電話/音声合成オプション、SIOの同期式を実機コネクタまで再現する経路は、
未実装または一次資料/実測待ちです。プリンタは文字やESC/Pを解釈せず、SASIは
セクタイメージ単位であり電気的なバス競合までは扱いません。SASIコマンド範囲は
[Xebec S1410 Owner's Manual, Rev. C-1](https://bitsavers.org/pdf/xebec/Xebec_S1410/104524C_S1410Man_Aug83.pdf)
を一次資料にしています。詳細と実装追跡は
[`docs/research/super-mz-unimplemented-audit.md`](https://github.com/zabaglione/mz2500-web-emulator/blob/main/docs/research/super-mz-unimplemented-audit.md)
に記録しています。互換モードのROM構成は
[`docs/research/emuz-compat-rom-blackbox.md`](https://github.com/zabaglione/mz2500-web-emulator/blob/main/docs/research/emuz-compat-rom-blackbox.md)
に、EmuZ内部を参照しない比較条件と未確認境界を記録しています。

MZFは128バイトのヘッダーと、ヘッダー内で宣言されたサイズのデータを読み込みます。
MZT/M12は同じ内容の拡張子として扱い、ヘッダー＋データの連結にも対応します。
RIFF/WAVEは拡張子にかかわらず内容で判定し、通常のMTIも読み込めます。
PCMは8／16／24／32bitを受け付け、複数チャンネルは平均してモノラルにします。
圧縮WAV、`mz20`ヘッダー付きMZF、MZT＋WAVのMTW、先頭を改変したMTI、
サイズ未記録のシーケンシャルデータ、ヘッダーのない追加ブロック、機種固有CMT形式は未対応です。
MTWのWAV部分だけでは第1段を含まないため、完全なテープ全体のPCM WAVを使用してください。
形式・検証範囲・資料は [`docs/research/cmt-compatibility.md`](docs/research/cmt-compatibility.md) にまとめています。

カセット起動はMODEを選んでIPLを押し、媒体選択画面でテープを読み込んでCキーを押します。
再試行時は再挿入で先頭へ戻します。再生はIPLが開始します。

CMTの3桁カウンターは、現在位置をテープ全長に対して`000`〜`999`へ換算する
簡易表示です。実機のリール径や巻き取り量に伴う回転数の非線形変化は再現して
いません。

## ビルド

`vendor/`にはsuperzazu/z80とymfmのビルドに必要なソースを同梱しています。
新規にcheckoutしたワークツリーから、そのまま次のコマンドを実行できます。

```bash
tools/build_native.sh     # macOSネイティブCLI（ヘッドレス検証用）
tools/build_wasm.sh       # WASM + web/dist（要 emscripten）
tools/test_special_d88_boot.sh PATH_TO_D88 PATH_TO_ROM_DIR  # private canary boot check
node tools/test_cmt_ipl.cjs PATH_TO_ROM_DIR  # generated MZT/WAV, real IPL acceptance
python3 -m http.server 8425 --directory web/dist
```

NEKO CAN RUNとKITSUNEは、BOOTH配布ZIP内のD88と同じSHA-256のものだけを同梱します。
KITSUNEのソースがある環境でZIPがない場合は、Pillowとz80asmを使用して再ビルドします。
エミュレータ単体の環境では、同梱済みのD88を照合して使います。
ローカルサーバーの起動後に Playwright と Chromium がある環境で
`node tools/test_kitsune.cjs http://127.0.0.1:8425/` を実行すると、電源オフからの起動、
ゲーム操作、保存済みD88の保護を確認できます。

`test_special_d88_boot.sh` は利用者所有の特殊D88と`ipl.rom`を引数に取る受入れ用
カナリアです。ROMやD88はリポジトリおよび配布物へ追加しません。

CLI はスクリーンショット（PPM）、メモリトレース、キー/ジョイパルス、WAV録音、
OPNレジスタトレース等を備えたヘッドレス回帰用フロントエンドです。

## 検証（クリーンルーム方針）

- 実装は標準チップのデータシート（MB8877 / i8253 / Z80 PIO / YM2203）と
  自作ゲーム開発で蓄積した機種ドキュメントに基づく新規実装。
- **EmuZ-2500（Common Source Code Project, GPL-2.0）は、内部実装を参照せず、
  バイナリ実行結果だけを比較するゴールドマスターとして使用**します。
  公開する実装・仕様判断にCSCPのソースコード、データ、生成物は使用しません。
- MZ-2000/MZ-80B互換モードの実装根拠はSHARPの取扱説明書とI/O資料で、
  EmuZ-2500とは画面・I/O・起動結果を外部から比較します。
- FDC タイミングは EmuZ との黒箱比較で校正し、ブート・ロードの
  マイルストーンがフレーム単位で一致。
- タイトル画面・ロード画面は EmuZ 出力と **100.00% ピクセル一致**。
- BGM は EmuZ 録音との比較でエンベロープ相関 0.99+、スペクトログラム類似
  0.96-0.99、主要音高中央値比 1.0000。
- `tools/audit_dist.py` が配布物に実 ROM 由来バイト列が無いことを機械確認。
- `node web/hardware.test.cjs` は全機種の6項目の組み合わせを検証します。配信後はPlaywrightを使い `node tools/test_hardware.cjs http://127.0.0.1:8426/` でIPL、媒体の保持、一時構成、モバイル表示も確認できます。

## 操作

SPACE = 決定/ジャンプ、カーソル = 移動、Z = ダッシュ。
ゲームパッド: A = ジャンプ, X = ダッシュ。
マウス: 画面クリックで捕捉、Esc で解放。

## 追加機能

- **2ドライブ（FD1/FD2）**: ドライブ毎のホットスワップ・アクセスランプ・
  マルチボリュームD88の自動分割とボリューム切替（2枚組以上対応）
- **ブラウザ内保存**: 入れたディスク・登録したROM・ハードウェア構成は
  IndexedDB/localStorageに保存（外部送信なし）
- **ROMスロット**: 手持ちの ipl/kanji/dict.rom とSASI BIOSを登録可能。
  IPLPRO互換でない有効なD88は、ipl.rom登録時に実IPLへ自動選択される。
  ipl.rom登録時は実IPLブート（実験的）を手動選択することもできる。kanji=バンク39h窓と
  互換モード文字、dict=バンク3Ah窓、SASI BIOS=A8h/A9hに結線
- **互換起動セレクタ**: MZ-2500 / MZ-2000 / MZ-80Bを選択してRESET。
  互換モードではMZ-2500実IPL/KANJI ROMをブラウザ内ROMスロットから使用
- **ハードウェア構成**は[機種と拡張ボード](#機種と拡張ボード)から選択。対応機種、スロット数、I/Oの重複を確認してから適用します。
- **デバッグパネル**: CPU/バンクマップ/GDE/FDC/割込のライブ表示と
  メモリウォッチ（DEBUGボタンで表示切替）
- **ディスクへの書き込み**: BASIC-M25 の `save` / `load` / `kill` / `name` /
  `mkdir` / `chdir` / `rmdir` と、「フォーマット&コピー」ユーティリティによる
  物理フォーマット・論理フォーマット・ディスクコピーが実機と同等に動作
  （マニュアル記載どおり、ファイルが残ったディレクトリへの `rmdir` と
  ディレクトリへの `kill` は拒否）。「新規」で未フォーマットのブランク
  ディスク（688バイトヘッダ＋全ゼロのトラックテーブル。実機の
  フォーマットユーティリティがトラック配置を決めるまで、エミュレータは
  ディスクレイアウトを勝手に作らない）を作成でき、書き換えたディスクは
  マルチボリューム構成ごと IndexedDB に自動保存されてリロード後も残る。
  「保存」ボタンで現在のディスクを .d88 として取り出せ、「WP」は実機の
  ライトプロテクトタブに相当する
- **マウス（MZ-1X10）**: SIO チャンネルBに接続され、OPNポートAのbit3で
  RS-232Cと切り替わる。ドライバのDTRストローブに3バイトパケットで応答。
  画面クリックで捕捉、Escで解放。感度は左ペインで変更可能（実機側の
  移動比率設定はソフトウェア側の値のままで、エミュレータは変更しない）

## MCPサーバー（AIからの操作）

`mcp/` に、同じWASMコアをNode.jsでヘッドレスにホストするMCPサーバーを同梱。
AIエージェント（Claude Code等）がキー入力・画面テキスト読取・スクリーン
ショット・音状態の解読・録音・メモリ読み書き・ディスク入替/書き出しの
ツール群を通じてBASICプログラミングできる。AIの操作をブラウザで観戦する
ビュー（`http://127.0.0.1:8425/`）も内蔵。ROM/ディスクは利用者所有の
ファイルをパス指定（同梱なし）。**解説: [docs/mcp-server.md](docs/mcp-server.md)**、
ツール一覧: [mcp/README.md](mcp/README.md)。

## ライセンス

- 本体: MIT（`LICENSE`）
- 同梱の MZRADIUS 無償版のD88はゲーム本編です。エミュレーター本体のMITライセンスの適用範囲には含みません。
- vendoring: superzazu/z80（MIT・改変あり）、ymfm（BSD-3-Clause）—
  `THIRD_PARTY_LICENSES.md` に全文
- 同梱の NEKO CAN RUN 2.0.0 D88: (C) 2026 ZABAGLIONE PROJECT。
  自由に再配布せず、本リポジトリ・公開ページ・BOOTHからの利用にとどめてください

謝辞: EmuZ-2500 / Common Source Code Project（武田俊也氏）、
claude-famicom-emu（GOROman氏）。MZ-2500のI/O仕様の確認では、
[紅茶羊羹さんのMZ-2500資料](http://www.maroon.dti.ne.jp/youkan/mz2500/index.html)を
参考にさせていただきました。

### CP/M Plus migration kit

The CP/M button boots the banked, RTC-enabled CP/M Plus v3.1.2 HDD. The SASI panel
also offers a migration kit ZIP containing the boot FD, MIGRATE, drive-selectable
FORMAT, and instructions. Load its cpm_migrate.d88 into FDD A and boot in 2500 mode.
Physical MZ-2500 formatting and migration remain unverified on hardware.

The Z80 counter uses 64 bits on native and WASM builds to support long migration
sessions. Run the WASM rollover regression with:

```sh
emcc -O2 -I vendor tools/test_cycle_counter.c vendor/z80/z80.c \
  -sENVIRONMENT=node -sSINGLE_FILE=1 -o build/test_cycle_counter.cjs
node build/test_cycle_counter.cjs
```

CP/M v3.1.2 batches bank transfers. Measured emulated HDD boot time fell from 12.47s to 7.05s, and first A: to B: selection from 1.59s to 0.97s with formatted media. The disk layout is unchanged; existing CP/M Plus HDD files can be retained by using PUTSYS from the new boot FD.

## VESPERBANE V1.0.0

「VESPER」でROMなしで起動。方向キーまたはテンキーで移動、Zで鎖、Spaceでジャンプ、上＋Zでサブ武器。パッドはボタン1で鎖、ボタン2でジャンプ。起動から約16秒でオープニングが始まり、SpaceかZで飛ばせます。

## TIDE SHIFT V1.0.3

坂道で道路と遠景の切り替えをそろえ、地平線のちらつきを抑えました。ステージG〜Oでは空にグラデーションと薄い雲を加えました。[D88と取扱説明書をBOOTHで無料配布しています。](https://zabaglione.booth.pm/items/9472606)

「TIDE SHIFT」でROMなしで起動。左右キーまたはテンキー4・6で難易度選択とステアリング、Spaceで決定・加速、Zでブレーキ。パッドは左右とボタン1・2に対応。ランキング表示後は約10秒でタイトルに戻ります。

## MZRADIUS V1.0.0-r1

ステージクリア後、次の面を読み込むときに「LOAD」と操作説明の文字が
崩れる不具合を修正しました。以前から開いている場合は、ページを再読み込みして
MZRADIUSを起動してください。ゲームのタイトル画面には引き続きV1.0.0と表示されます。

画面下の **MZRADIUS** で、全8面の横スクロールシューティングを起動します。
ROMやディスクの登録は不要です。MZ-2520を選んでいる場合は、MZ-2531など
MZ-1M10を使える機種に切り替えてください。ゲーム起動中はRAM 256KB、
VRAM 128KB、MZ-1M10を使用し、保存した増設設定とFD1の内容は維持します。

タイトルでSpaceを押して離し、格納庫でもう一度Spaceを押すと出撃します。
矢印キーまたはテンキーで移動、ZかSpaceを押し続けて連射、Xで強化・回復、
Enterで一時停止・再開。パッドではAで決定・連射、Bで強化・回復します。

[BOOTHの無償版](https://zabaglione.booth.pm/items/9605865)には取扱説明書も入っています。
同梱したディスクはこの無償版と同一です。`python3 tools/mzradius_disk.py` で
ディスクの一致を確認できます。復元するときは、同じコマンドの引数に無償版の
ZIPを指定します。ファイル名だけでは版を識別できないため、展開前に構成を、
書き込み前にディスク本体のSHA-256を検査します。
