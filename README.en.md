# Nurungji, your desktop cat

[한국어](README.md) · **English** · [日本語](README.ja.md)

Nurungji is a little cat who naps on your Windows desktop and wakes up for break time. Want to meet the cat first? Catch five fireflies in your browser and send a friend your score to beat.

[Play a firefly duel](https://nurungji-midnight.sean53.chatgpt.site/duel?lang=en) · [Get Nurungji for Windows](https://nurungji-midnight.sean53.chatgpt.site/desktop.html?lang=en) · [v0.4.0 on GitHub](https://github.com/nike1985/nurungji/releases/tag/v0.4.0)

![Nurungji in action](media/nurungji-demo.gif)

## Challenge a friend

Follow the firefly as it darts across the field. Tap or click the firefly or the gold ring just as they meet. With the field focused, you can press Space or Enter at the same moment. You get two swats per firefly. An early swat or a miss uses one. Catch at the wide gold ring and you can use a spare swat on the light trail at the second ring for a bonus. Let the first ring pass untouched and the narrow amber ring is worth more. It also gives you a chance to recover from an earlier miss. Switching tabs ends the round.

After the fifth firefly, send your score link to a friend. They get the same flight paths and timing, even in another language. Whoever catches more wins. With equal catches, the higher score from timing and consecutive catches wins. Equal scores and catches are a draw. Older links open the original reaction-time game, and replies from those rounds use its rules too. The course and editable score travel in the link.

For a quieter visit, send a nap letter. Your friend can wake Nurungji, try a quiz or a firefly hunt, then stretch with the cat. [Send a nap letter](https://nurungji-midnight.sean53.chatgpt.site/guest?lang=en)

## Bring Nurungji to your desktop

1. On Windows 10 or 11, extract the v0.4.0 ZIP and run `Nurungji.exe`. Drag the cat from the lower-right corner to a favorite spot.
2. Right-click the cat or its tray icon. In **Language**, choose English, Japanese or Korean, or follow your Windows display language. Reminders start at 30 minutes. Pick any interval from 1 to 240 minutes, or turn on **50 min work · 10 min break**.
3. When Nurungji invites you to play, catch three of five fireflies or time two of three fishing attempts to earn a treat. Follow three seated stretches and have a sip of water. Both the game and stretches count toward a 10-minute break. You can also snooze the invitation for five minutes.

Esc ends an activity. To update, choose **Exit** from the cat's menu, extract the new ZIP to the same folder and run the new executable. Treats and preferences are saved in `%LOCALAPPDATA%\NurungjiDesk\settings.ini`. [Windows quick start](desktop/Quickstart.en.txt)

## Play the one-line game jam

Make midnight ramen while the cat looks away, then tap pot lids to the beat. Play both games, vote for your favorite to reveal who made each one, or save your score as a photo card. You can also edit the prompt in your browser and share your own jam. [Open the game jam](https://nurungji-midnight.sean53.chatgpt.site/?lang=en)

To create a jam from the command line, start Ollama with the two models below installed. Each model writes Korean game text for one of the games. The command prints a playable link and saves the jam to `jam.json`. Use `--endpoint-a` and `--endpoint-b` for other OpenAI-compatible servers.

```sh
python3 tools/create_jam.py "Pack a midnight lunch while Nurungji sleeps" \
  --model-a qwen3:4b --model-b gemma3:4b \
  --base-url https://nurungji-midnight.sean53.chatgpt.site/ --out jam.json
```

## Build and run locally

To serve the browser games, run this from the repository root and open the local duel. [Play locally](http://127.0.0.1:3000/duel.html?lang=en)

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

For the desktop app, run `desktop\build.cmd` on Windows with the .NET Framework 4.x C# compiler. On Linux, install Mono's C# compiler, its System.Drawing and Windows.Forms assemblies, and MinGW binutils for `windres`, then run `bash desktop/build.sh`. Both builds produce `desktop/build/Nurungji.exe`. Run `python3 tools/package_desktop.py` and `python3 tools/package_source.py` to create the distribution ZIPs in `dist/`.

## Contribute

Run `node --test tests/test_duel.cjs` to check courses, scoring and sharing. If a firefly, shortcut or translation behaves unexpectedly, tell us what you saw, which language you chose and where you played. [Report an issue](https://github.com/nike1985/nurungji/issues/new) · [Contributing guide](CONTRIBUTING.md) · [MIT license](LICENSE)
