# 데스크톱 캐릭터 원화 내보내기

Node.js 18 이상이 설치된 개발 환경에서 다음 명령을 저장소 루트에서 실행합니다. 원화는 [dist/cat.js](../../dist/cat.js)에 있습니다.

```sh
npm ci --prefix desktop/art-tools
npm --prefix desktop/art-tools run generate
npm --prefix desktop/art-tools test
```

[kitten.png](../Art/kitten.png)의 한 칸은 160×160픽셀입니다. 각 행은 왼쪽부터 순서대로 한 동작의 8프레임입니다. 위에서 아래로 `idle`, `blink`, `happy`, `paw`, `stretch`, `shoulders`, `alert`, `sleepy`, `loaf` 순서입니다. 마지막 행은 앞발을 배 밑에 넣고 조용히 숨을 쉬는 식빵 자세입니다.

[kitten.ico](../Art/kitten.ico)는 16·24·32·48·64·128·256픽셀 크기의 얼굴을 담습니다. 각 크기에는 Windows와 Mono의 System.Drawing에서 읽을 수 있는 32비트 BGRA 비트맵과 투명도 마스크를 사용합니다.

Run `node desktop/art-tools/duel-card.cjs` from the project root to render the language-neutral firefly sharing card with the same kitten used in the game.
