# 누룽지에 기여하기 · Contributing

놀이 중에 불편했던 점, 잘 작동하지 않은 키, 어색한 번역 모두 환영합니다. 이슈에는 어떤 화면에서 무엇을 눌렀는지, 기대한 결과와 실제 결과를 적어 주세요. Windows 앱이면 버전과 표시 언어를, 웹이면 브라우저와 입력 방식(터치·마우스·키보드)을 알려 주시면 같은 상황을 재현하기 쉽습니다. [이슈 작성](https://github.com/nike1985/nurungji/issues/new)

Reports and pull requests are welcome in Korean, English or Japanese. For a translation suggestion, quote the current text and give your preferred wording. For a patch, describe the user-visible change and how you tried it. A screenshot or short recording helps with visual issues. [Open an issue](https://github.com/nike1985/nurungji/issues/new)

日本語でもご報告ください。どの画面で、どの操作をすると何が起きたかを教えてください。翻訳については、今の文と提案したい表現があると助かります。

## Running the games and checks

From the repository root, serve the browser games with Python, then open the duel in your browser. [Local duel](http://127.0.0.1:3000/duel.html)

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

The browser tests use Node’s built-in test runner. The Python tests cover the jam builder and source archive.

```sh
node --test tests/test_lobby.cjs tests/test_guest.cjs tests/test_duel.cjs tests/test_languages.cjs
python3 -m unittest discover -s tests
```

- For the localized desktop, guest and duel web pages, edit the Korean HTML and `tools/site_strings.tsv`, then run `python3 tools/localize_pages.py`. The guest and duel scripts contain their own in-game translations.
- For the one-line game jam, update `tools/jam_strings.json` when text changes and run `python3 tools/localize_jam.py`. Include the regenerated `dist/en/` and `dist/ja/` files in the same pull request.
- For Windows changes, build with `desktop\build.cmd` on Windows or `bash desktop/build.sh` on Linux. The desktop language tests run with `bash desktop/tests/test-locales.sh` on Linux with Mono and Xvfb. [Build prerequisites](README.en.md)

Nurungji is released under the [MIT license](LICENSE).
