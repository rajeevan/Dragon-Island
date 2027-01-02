# Dragon Island

A maths adventure for the browser, in the style of Tour Bus. A baby dragon hatches and crosses eighteen islands by solving sums: plus and minus up to 20, plus and minus up to 100, odd and even, missing numbers, number patterns, bar charts, the tables up to 10 × 10, an analog clock and elapsed time, money, lengths, weights and short stories. Sums return after 1, 3, 7 and 14 days, so they are not forgotten.

**Play it: https://rajeevan.github.io/Dragon-Island/** (the newest release). It runs in any modern browser, on a phone, a tablet or a computer, upright or sideways, in English, Dutch and German.

## Install it as an app

The game can go on the home screen and then opens full screen, also without internet.

- Android and computers (Chrome, Edge): tap **Put the game on this device** on the first screen, or use the browser's own Install button.
- iPhone and iPad (Safari): tap Share, then **Add to Home Screen**. The first screen shows this tip too.

With internet, the installed game always loads the newest release; without it, the last one it saw. Progress stays on the device either way (`src/install.js`, `src/sw.js`).

## What is in it now

- 18 islands, 108 stops: plus and minus up to 20 and up to 100, Odd and Even Caves, Mystery Island (missing numbers: 7 + ? = 15), all before any tables; the tables up to 10 × 10, Pattern Reef (counting in 2s, 3s, 5s and 10s, forwards and back), Graph Garden (reading a bar chart of flowers, how many more), Money Island (coins, paying, change; whole amounts only), Measuring Island (longer, shorter, taller, a ruler, cm to a metre), Weight Island (heavier, lighter, scales, balancing), Clock Island and Story Island (short sums told as stories, read aloud).
- Every island has its own obstacles, a big friendly boss dragon at the end with a medal to win, and a side quest to beat your own time. A round map shows all islands, with Challenge Island in the middle and the journey in a ring around it; the dragon flies to the one that is tapped.
- Shape Island, a side quest that opens after the first island: five stones block the path, each one a new random shape puzzle (fill a hole, the right key, mirror the stones, a sliding picture, counting crates). It can be crossed as often as the child likes; only the first crossing pays (src/shapes.js, src/shapelogic.js).
- Challenge Island, also open after the first island: one big island where the big dragon of every island lives. Three roads fork from a square, and signposts say which island and which kind of sums lie each way. The child drags the dragon along the roads or flies. Three warm-up gates come before each big dragon, then its five hardest sums and a gold, silver or bronze medal. With every medal won, a crown dragon waits on the square (src/challenge.js).
- Help that the child chooses: splitting as at school, a number line, or trying alone; for the tables the nearest 5 or 10 times. A bow and arrow puzzle every second stop, a friendly monster that can skip to the next island, and small games when the dragon gets sleepy.
- A girl or boy who rides the dragon, hearts or stars, a wardrobe, and presents that are never paid twice.
- For parents: a report with a weekly summary, mistakes and slow sums, a memory check and tips; a printable worksheet of the hardest sums; time per session; hiding the answers after a wrong pick; moving progress to another device.

## Guidelines

The decisions behind the game (text for a 7-year-old, translations, rewards, learning flow) are in [GUIDELINES.md](GUIDELINES.md). Follow them when you change anything.

## Build and test

    npm install && npm run build   # writes dist/: index.html, one file that also works on its own, and what makes it installable
    npm test                       # checks the learning, the report, the saving, the earning, the wardrobe and moving between devices
    node tools/icons.mjs           # only when the dragon changes: draws the app icons in assets/ (needs Playwright)

## Put a version online

Create a release on GitHub with a new version as its tag, such as `v1.0`, or push such a tag. Two small workflows then test the game, build it and put it on GitHub Pages: https://rajeevan.github.io/Dragon-Island/. An ordinary push changes nothing online. A tag with a dash, such as `v1.1-beta`, is not put online. You can also put any tag online by hand: Actions, Online version, Run workflow.

This needs one setting, once: Settings, Pages, Source: **GitHub Actions**.

On that page, names and progress stay in the player's own browser. Nothing is sent anywhere.

## Hearts, stars and the wardrobe

The player chooses a girl or a boy, who walks beside the dragon and rides it once it can fly, and collects hearts or stars. Going forward earns them: every piece of a stop, every stop and every heart on the path pays once, and later islands pay more (`src/earn.js`). A sum with more than two wrong picks pays nothing (`WRONGS`). Review sums pay a little each day, which parents can switch off in the report. Hearts and stars pay for clothes, colours and trails in the wardrobe. Some things cannot be bought: they lie in packages on the path, or are presents for finishing an island. `src/wardrobe.js` lists everything with its price, `src/clothes.js` draws it, `src/kid.js` is the child. To add something, give it a line in the first two and a name in `src/lang.js`. No real money is involved.

## For parents

"For parents" on the first screen opens a report, behind a sum for grown-ups: days and minutes played, progress per week, mistakes and what lies behind them, what was remembered after days without practice, and tips.

## How it is made

- `src/learn.js` decides which sum comes next, how much help it gets and when it returns. It knows nothing about dragons. `src/lessons.js` says which sums belong to which stop: the first nine islands, 54 stops, are only plus and minus, odd and even and missing numbers, missing numbers and "which one makes 7?" start on Mystery Island at stop 48 (`MISSING_FROM`), the tables start on Snow Island, and Clock Island begins at stop 96. Until a child reaches each, no table or clock sum is asked, not even as a review sum.
- A stop is short: eight sums, one for each piece, and one or two more after mistakes (`SUMS` and `EXTRA` in `src/lessons.js`). Sums the child has not had come first. Weak ones, sums whose day has come and sums that were left out return in later stops and in the dragon's meal. Halfway there is a treat.
- `src/world.js` is the map of all islands. `src/route.js` gives saves from when there were four, seven, nine or fourteen islands today's stop numbers; adding islands in between needs a new row there.
- `src/split.js` works a hard sum out in small steps. Plus and minus are split the way school does: 48 + 12 is 48 + 10 and then + 2. The tables start from the nearest 5 or 10 times: 7 x 8 is 5 x 8 and 16 more, 9 x 8 is 10 x 8 and 8 less. The child fills in the steps after a slip, or when asking for help. `src/steps.js` draws them: for plus and minus the number breaks into two coloured parts that move into the next small sum, for the tables the dragon jumps to 5 or 10 times and then the last bit forward or back. Meanwhile the sum itself is only a small reminder.
- For plus and minus the child chooses the helper: splitting, the number line (`src/line.js`) or trying alone. On the line the child moves the dragon, by dragging or with jumps of ten and one. Parents can hide the number the dragon stands on, in the report.
- `src/clock.js` makes clock questions (`clk1`–`clk5`, `op: 't'`): hours and half past, quarter past and to, 5-minute steps, `+15/+30/+45 min` and `+1/+2/+3 hours`. `src/hangclock.js` hangs the clock from a lamp post beside the dragon, as big as the screen allows, and lets it sway a little in the wind; the progress bar is hidden while it shows. Answers are four digital 12-hour choices, with 5-minute labels and an elapsed sweep arc with dashed target hands when help is shown.
- `src/measures.js` makes the questions of Odd and Even Caves, Money, Pattern Reef, Measuring, Graph Garden, Weight and Story Island, whole numbers only. Every kind has a letter where a plus or minus stands in the name of a sum (`12c0`, `5w1`), with its answer, its wrong answers and the pieces a child can build it from. `src/pictures.js` draws them on the board that hangs beside the dragon; stories are only text, read aloud. A new kind of question is a letter in `ASKS`, a skill in `MEASURE_SKILLS`, a drawing, and its texts in `src/lang.js` (`asks`, `facts`, `skills`).
- At the end of an island a big, friendly dragon asks five mixed questions (`#boss` in `src/main.js`, `src/bosses.js`). It cannot be lost, may be skipped and can be played again from the map; its medal is paid once. A side quest is eight known sums against the child's own best time (`#quest`): a wrong pick only costs a moment, and it stays out of the report.
- Challenge Island (`src/challenge.js`) builds its own land from a map of roads and arenas, but asks its sums the game's own way: `stageAt` and `sumsHere` in `src/main.js` lend it the board, the clock and the camera of a stop, on a straight path through the spot where the dragon stands. The big dragons take the hardest sums of their island that the child has met (`mix(lessons, n, false, true)` in `src/learn.js`). The medals are in the save as `challenge.best`; only the first medal of each big dragon pays.
- `src/week.js` is the weekly summary in the parents' report, this week or last week beside the one before. `src/paper.js` makes a worksheet of the 20 hardest sums, to print or to save as a page, with the answers on a page of their own.
- Every second stop before Clock Island ends with a bow and arrow puzzle in place of its last sum (`shoots` in `src/lessons.js`): shoot the number that is missing. After two puzzles in a row without a mistake, both numbers of a sum are open if the child is good at that kind and made no mistake in the stop. A wrong pick or a hint brings the easier kind back. `src/puzzle.js` makes the puzzle, `src/archery.js` draws the targets and the bow. It is a game of logic, so it does not count in the report.
- Parents can hide the answers after a wrong pick (`hideAnswers` in the save): the child then types the number, nothing lights up and there is no hint that gives it away. Questions where the child picks a whole sum or a clock time keep their four choices (and clock hints omit the dashed target hands).
- A right answer that took more than twice the time of a quick one counts as a sign of struggle (`slow` in `src/learn.js`): that sum does not move up, returns the next day and in later stops, and the next sums get a little easier. It costs no points and no extra sums. Very long waits are left out, and so is time in the pause menu.
- `src/energy.js` notices when a child gets tired: slower than its own usual pace, mistakes close together, quick guesses, or asking for help again and again. Two signs together, or the time per session that parents set, bring two easy sums and then a sleepy dragon that suggests a break. It never locks anything: after "Play a bit more" it asks again after five minutes. After a break the stop goes on where it was, and the next day there is a small present.
- `src/mini.js` holds the two small games before the dragon goes to sleep: moles to tuck in and a water cannon for the campfires. Nothing to earn, and no way to lose.
- `src/history.js` keeps the diary behind the report (sums per day, mistakes, memory). `src/report.js` draws it.
- `src/lands.js` describes the eighteen islands, `src/island.js` builds one of them. `src/stops.js` holds the places on the way and their order, `src/wonders.js`, `src/errands.js`, `src/farm.js`, `src/candy.js`, `src/bazaar.js`, `src/fair.js` and `src/coves.js` the ones of the later islands, `src/stop.js` what they share, `src/dragon.js` the dragon, `src/board.js` the picture board.
- `src/save.js` saves the player, `src/stores.js` says where.
- `src/speech.js` reads a sum aloud with the voices of the browser or the device. It checks that a voice really starts, tries again once, and says so when there is none.
- `src/lang.js` holds all texts in English, Dutch and German.
- `kit.js`, `util.js`, `audio.js` and parts of `island.js` and `sparks.js` come from Tour Bus (GPL-3.0).

## Move progress to another device

In the parents' report, progress can be saved as a file or copied as text, and loaded on another device. `src/move.js` packs and reads it. A damaged or newer text is refused and changes nothing, the player is asked before anything is replaced, and the last loading can be undone.

## Keep progress on a central server

The planned server for Dragon Island is in [`server/`](server/README.md), with its design in [docs/server-plan.md](docs/server-plan.md). The example below shows the general idea of a store.

Progress is one JSON object per player, with an `id` and the time of the last change in `updated`. It is always saved on the device first and then copied to every store in `COPIES` in `src/stores.js`. A store has three functions, so a server needs only this:

```js
export const serverStore = {
  async open(id) { this.url = `https://example.com/players/${id}`; return true; },
  async load() { const r = await fetch(this.url); if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return r.json(); },
  async save(data) { const r = await fetch(this.url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); if (!r.ok) throw new Error(r.status); },
};
export const COPIES = [claudeStore, serverStore];
```

Before you use this for real:

- Add a sign-in. In this example, anyone who knows an id can read and change that player.
- To continue on a second device, that device must use the same `id`, for example from the sign-in.
- The newest save wins as a whole. Playing on two devices at the same moment loses what was done on one of them.

Fonts: Lilita One and Nunito (SIL Open Font License). three.js is MIT licensed.
