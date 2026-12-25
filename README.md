# Dragon Island

A maths adventure for the browser, in the style of Tour Bus. A baby dragon hatches and crosses an island by solving sums.

    npm install && npm run build   # writes dist/index.html, one file that also works offline
    npm test                       # checks the learning engine

## Put a version online

Create a release on GitHub with a new version as its tag, such as `v1.0`, or push such a tag. Two small workflows then test the game, build it and put it on GitHub Pages: https://rajeevan.github.io/Dragon-Island/. An ordinary push changes nothing online. A tag with a dash, such as `v1.1-beta`, is not put online. You can also put any tag online by hand: Actions, Online version, Run workflow.

This needs one setting, once: Settings, Pages, Source: **GitHub Actions**.

On that page, names and progress stay in the player's own browser. Nothing is sent anywhere.

## How it is made

- `src/learn.js` decides which sum comes next, how much help it gets and when it returns. It knows nothing about dragons. Add a skill to `SKILLS` and use it in `LESSONS` in `src/main.js`.
- `src/stops.js` holds the six places, `src/dragon.js` the dragon, `src/board.js` the picture board, `src/island.js` the land.
- `src/lang.js` holds all texts in English, Dutch and German.
- `kit.js`, `util.js`, `audio.js` and parts of `island.js` and `sparks.js` come from Tour Bus (GPL-3.0).

Fonts: Lilita One and Nunito (SIL Open Font License). three.js is MIT licensed.
