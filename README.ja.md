# デスクトップのヌルンジ

[한국어](README.md) · [English](README.en.md) · **日本語**

ヌルンジは Windows のデスクトップで昼寝をして、そろそろひと休み、という頃に起きてくる猫です。まずはブラウザーで一緒にホタルを追いかけてみませんか。5匹追いかけたら、友だちに記録を送って対決できます。

[ホタル対決で遊ぶ](https://nurungji-midnight.sean53.chatgpt.site/duel?lang=ja) · [Windows 版をダウンロード](https://nurungji-midnight.sean53.chatgpt.site/desktop.html?lang=ja) · [GitHub の v0.4.0 リリース](https://github.com/nike1985/nurungji/releases/tag/v0.4.0)

![動くヌルンジ](media/nurungji-demo.gif)

## 友だちとホタル対決

飛び回るホタルを目で追い、金色の輪を通る瞬間に輪かホタルをタップしてください。クリックでも、ゲーム画面にフォーカスを合わせてスペースキーか Enter を押しても捕まえられます。前足を出せるのは1匹に2回。早すぎても空振りでも、チャンスを1回使います。金色の輪で捕まえたら、残った1回で次の輪を通る光の跡をたたくとボーナスです。最初の輪を見送れば、狭いオレンジ色の輪でさらに高い得点を狙えます。空振りしたときも、チャンスが残っていれば次の輪で挽回できます。別のタブに移ると、その回は終了します。

5匹目が終わったら、友だちに記録リンクを送りましょう。相手が別の言語を選んでも、ホタルの飛ぶコースとタイミングは同じです。捕まえた数が多い方の勝ち。同数なら、タイミングのよさと連続で捕まえたボーナスを合わせた得点で決まります。得点まで同じなら引き分けです。以前のリンクでは元の反応速度ゲームが開き、そこから送り返す記録も同じルールで競えます。記録は編集できるリンクに保存されます。

のんびり遊びたい友だちには、お昼寝の招待をどうぞ。眠っているヌルンジを起こして、クイズかホタル捕りで遊んだら、一緒に伸びをしてひと休み。 [お昼寝の招待を送る](https://nurungji-midnight.sean53.chatgpt.site/guest?lang=ja)

## デスクトップに迎える

1. Windows 10 または 11 で v0.4.0 の ZIP を展開し、`Nurungji.exe` を起動します。画面の右下に座っているヌルンジをドラッグして、好きな場所に移せます。
2. 猫かタスクトレイのアイコンを右クリックします。「言語」で日本語・英語・韓国語を選ぶか、Windows の表示言語に合わせられます。休憩のお誘いは初期設定で30分ごと。1～240分の範囲で変えたり、「50分作業・10分休憩」に切り替えたりできます。
3. お誘いが来たら、ホタル捕りか釣りを選びます。ホタルを5匹中3匹捕まえるか、釣りに3回中2回成功するとおやつが1個もらえます。遊んだ後は椅子に座ったまま3つのストレッチをして、水をひと口。10分休憩には遊びとストレッチの時間も含まれます。忙しいときはお誘いを5分先に延ばせます。

遊びの途中でやめるときは Esc を押してください。アプリを更新するときは、猫のメニューから「終了」を選び、新しい ZIP を同じフォルダーに展開してから起動します。おやつと設定の保存先は `%LOCALAPPDATA%\NurungjiDesk\settings.ini` です。 [Windows 版の使い方](desktop/Quickstart.ja.txt)

## 一行ゲームジャムで遊ぶ

ヌルンジがよそ見している間に夜食のラーメンを作ったり、リズムに合わせて鍋のふたをたたいたり。同じお題から生まれた2つのゲームで遊べます。両方遊んで好きな方に投票すると、それぞれの作者が分かります。スコアをフォトカードにしたり、ブラウザーでお題を変えて自分だけのゲームジャムを共有したりもできます。 [ゲームジャムで遊ぶ](https://nurungji-midnight.sean53.chatgpt.site/?lang=ja)

コマンドラインから作るには、下の例にある2つのモデルをインストールし、Ollama を起動します。各モデルが1作品分のタイトルやせりふを韓国語で書きます。完成すると遊べるリンクが表示され、作品は `jam.json` に保存されます。別の OpenAI 互換サーバーを使う場合は `--endpoint-a` と `--endpoint-b` で指定できます。

```sh
python3 tools/create_jam.py "ヌルンジが眠っている間に夜食のおにぎりを作る" \
  --model-a qwen3:4b --model-b gemma3:4b \
  --base-url https://nurungji-midnight.sean53.chatgpt.site/ --out jam.json
```

## ビルドとローカル起動

ブラウザーゲームは、リポジトリのルートで次のコマンドを実行すると遊べます。 [ローカルのホタル対決を開く](http://127.0.0.1:3000/duel.html?lang=ja)

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

デスクトップ版は、Windows では .NET Framework 4.x の C# コンパイラーを用意して `desktop\build.cmd` を実行します。Linux では Mono の C# コンパイラー、System.Drawing と Windows.Forms のアセンブリ、MinGW binutils の `windres` を用意し、`bash desktop/build.sh` を実行します。どちらも `desktop/build/Nurungji.exe` ができます。続けて `python3 tools/package_desktop.py` と `python3 tools/package_source.py` を実行すると、配布用の ZIP が `dist/` に入ります。

## フィードバック・開発への参加

`node --test tests/test_duel.cjs` でコースの再現性、勝敗判定、リンク共有をテストできます。操作や翻訳で気になるところがあれば、遊んだ環境と選んだ言語、どの場面で起きたかを教えてください。 [不具合を報告する](https://github.com/nike1985/nurungji/issues/new) · [開発への参加方法](CONTRIBUTING.md) · [MIT ライセンス](LICENSE)
