# Nurungji, your Windows desktop cat

[한국어](README.md) · **English** · [日本語](README.ja.md)

Unzip Nurungji and run `Nurungji.exe`. A small cat settles in the lower-right corner of your Windows desktop, paws tucked in, and stays on top of your windows. On a fresh install, you can carry on working as soon as the cat appears. Timed break reminders are off until you turn them on.

[Download the Windows ZIP · v0.4.1](https://github.com/nike1985/nurungji/releases/download/v0.4.1/nurungji-windows-0.4.1.zip) · [Release notes](https://github.com/nike1985/nurungji/releases/tag/v0.4.1)

![Nurungji resting in the lower-right corner of a document window](media/nurungji-desktop.gif)

## Make a spot for Nurungji

On Windows 10 or 11, extract the whole ZIP to a folder you want to keep. Run `Nurungji.exe`, then drag the cat to a favorite spot. Nurungji remembers where you left it. Left-click the cat to give it a gentle pet.

**Right-click the cat to open the menu below.** You can also right-click Nurungji’s icon near the clock on the taskbar.

![Nurungji’s right-click menu, with “Start when I sign in to Windows” and “Exit” near the bottom.](dist/art/nurungji-menu-en.png)

*The cat and menu are captured from Nurungji 0.4.1 running on Linux with Mono.*

- Check **Start when I sign in to Windows** to have Nurungji join you at each sign-in. Uncheck it to turn that off.
- Choose **Exit** to close the running app and remove the cat and its tray icon.
- Under **Language**, you can choose English, Korean or Japanese, or follow the Windows display language.

Updating from an earlier version? Choose **Exit**, extract the new ZIP to the same folder, then run the new executable. Your saved reminder setting, position, treats and other preferences carry over. They're stored in `%LOCALAPPDATA%\NurungjiDesk\settings.ini`. [Windows quick start](desktop/Quickstart.en.txt)

## Take a break with the cat

Right-click the cat and choose **Turn on break reminders**. Saving an interval from 1 to 240 minutes or choosing **50 min work · 10 min break** also turns reminders on. To return to quiet company, choose **Turn off break reminders**. You can also start a game or a stretch from the menu at any time.

Catch three of five fireflies or time two of three fishing attempts to earn a treat, then follow three seated stretches and have a sip of water. In 50/10 mode the game and stretches count toward your break. You can snooze an invitation for five minutes or press Esc to leave an activity.

## Challenge a friend

Follow the firefly as it darts across the field. Tap or click the firefly or the gold ring just as they meet. With the field focused, you can press Space or Enter at the same moment. You get two swats per firefly. An early swat or a miss uses one. Catch at the wide gold ring and you can use a spare swat on the light trail at the second ring for a bonus. Let the first ring pass untouched and the narrow amber ring is worth more. It also gives you a chance to recover from an earlier miss. Switching tabs ends the round.

After the fifth firefly, send your score link to a friend. They get the same flight paths and timing, even in another language. Whoever catches more wins. With equal catches, the higher score from timing and consecutive catches wins. Equal scores and catches are a draw. Older links open the original reaction-time game, and replies from those rounds use its rules too. The course and editable score travel in the link. [Play a browser duel](https://nurungji-midnight.sean53.chatgpt.site/duel?lang=en)

For a quieter visit, send a nap letter. Your friend can wake Nurungji, try a quiz or a firefly hunt, then stretch with the cat. [Send a nap letter](https://nurungji-midnight.sean53.chatgpt.site/guest?lang=en)

## Play the one-line game jam

Make midnight ramen while the cat looks away, then tap pot lids to the beat. Play both games, vote for your favorite to reveal who made each one, or save your score as a photo card. You can also edit the prompt in your browser and share your own jam. [Open the game jam](https://nurungji-midnight.sean53.chatgpt.site/jam.html?lang=en)

To create a jam from the command line, start Ollama with the two models below installed. Each model writes Korean game text for one of the games. The command prints a playable link and saves the jam to `jam.json`. Use `--endpoint-a` and `--endpoint-b` for other OpenAI-compatible servers.

```sh
python3 tools/create_jam.py "Pack a midnight lunch while Nurungji sleeps" \
  --model-a qwen3:4b --model-b gemma3:4b \
  --base-url https://nurungji-midnight.sean53.chatgpt.site/jam.html --out jam.json
```

## Build and run locally

For the desktop app, run `desktop\build.cmd` on Windows with the .NET Framework 4.x C# compiler. On Linux, install Mono's C# compiler, its System.Drawing and Windows.Forms assemblies, and MinGW binutils for `windres`, then run `bash desktop/build.sh`. Both builds produce `desktop/build/Nurungji.exe`. Run `python3 tools/package_desktop.py` and `python3 tools/package_source.py` to create the distribution ZIPs in `dist/`.

To serve the browser games, run this from the repository root and open the local duel. [Play locally](http://127.0.0.1:3000/duel.html?lang=en)

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

## Contribute

Run `node --test tests/test_duel.cjs` to check courses, scoring and sharing. For a desktop issue, please include your Windows version, display language and what you were doing when it happened. [Report an issue](https://github.com/nike1985/nurungji/issues/new) · [Contributing guide](CONTRIBUTING.md) · [MIT license](LICENSE)
