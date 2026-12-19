# Learn Poker

Short drills for learning poker on a phone: the core lessons from a strategy
book, each turned into charts, a table simulator and practice spots.

## What is in it

**Home** has today's practice, Play hands (the drill), Play a full game, then ten chapters in the order they are
best learned. Each chapter has its own page:

- **Learn**: a walkthrough for each concept. It shows the hand developing at the
  table a step at a time, with callouts, "what if" variations and a question to
  finish (`js/walkthrough.js`, content in `js/data/lessons.js`).
- **Practise**: the chapter's drills, each showing your score over the last 25 answers.
- **Look it up**: a cheat sheet, and a page of the hands you miss most.

The chapters: the table, opening ranges, 3-betting, calling a raise (and set
mining), limpers, a raise and a caller (squeezing and over-calling), the
blinds (stealing and defending), poker maths (the price of a call, outs,
the rule of 2 and 4, and calling with a draw after the flop), post-flop
basics (who raised last, wet or dry, the four kinds of hand, bet sizes,
bluffing and the SPR), and continuation betting (bet again or check as the
player who raised, on the flop, the turn and the river).

Across chapters:

- **Play hands** (`js/play.js`): the mixed table. It deals only what the
  finished lessons teach and never says which kind of hand it is: working out
  which rule applies is the exercise. What may be dealt is `js/deal.js`; every
  hand comes from the one registry of sources (`js/sources.js`, shared with
  today's practice) and is answered by the one answer function
  (`js/advise.js`), which asks the chapter engines. Opponent types are defined
  once, in `js/opponents.js`.
- **Progress over time**: your score on every exercise, round by round, and
  whether the last 25 answers beat the 25 before.
- **Size the raise** and **Quick facts**: short recall drills.
- **Play a full game** (`js/game/`): a whole sit-and-go against computer players,
  from the first deal until one player has all the chips. By default it is
  apart from the lessons: no advice, no scoring. With the **Advisor** option
  on, each move you make before the flop is judged against the lessons:
  correct, a mistake, either play is fine, a guide only (the lessons need a
  read, or the table is not the one the charts assume), or no rule yet.
  `advisor.js` turns the table into a spot and asks the one answer function
  (`js/advise.js`); it holds no strategy of its own. `advisorview.js` is its
  words, the why sheet and what it writes to practice: a firm verdict in a
  finished lesson is recorded under the same item a drill would use, a
  mistake is due in today's practice, and guides are never recorded or
  counted. `winning.js` finds the cards to ring at a showdown. Each game's
  line keeps five counts as `adv` (by the book, mistakes, either, no rule,
  guides). `session.js` runs the game (rules from
  the vendored poker engine in `js/game/vendor/`, opponents from
  `js/game/opp/`, which is generated: do not edit it by hand), `pages.js` and
  `tablepage.js` are the screens (`#game`, `#game-table`, `#game-over/<id>`,
  `#game-hand/<id>.<n>`), `results.js` the words and numbers they print. The
  code and its 1.9 MB of opponent data load only when a game is opened. Games
  are kept in their own `localStorage` keys (`learn-poker:games:v1`,
  `learn-poker:game:current`, `learn-poker:game:<id>`; see `js/game/saved.js`),
  not with the progress below. Where the opponents come from, and the scripts
  that fitted them, is `tools/opponents/` (not part of the app: nothing there
  is served, cached or bundled).

They share the same tools:

- **The table simulator** (`js/table.js`): a spot is a few lines of data (how
  many players, who limped or raised, what is known about them) and the table
  plays it out seat by seat and works out the pot, the price and who has position.
- **The spot drill** (`js/spotdrill.js`): one runner for every "what do you do
  here?" exercise, whether the spot is written by hand or generated from a chart.
- **Feedback** (`js/feedback.js`): the rule in a sentence, the factors for and
  against, the set-mining sum, the chart with the hand marked, and cheat sheets.
- **Categorised charts** (`js/charts.js`): value and bluff, call and 3-bet, in
  one colour language. Blue raises for value, orange bluffs, green calls.

Hands near the edge of a range are asked far more often than obvious ones, and a
missed hand comes back a few questions later.

## Running it

There is no build step. Serve the folder and open it:

```sh
npm start        # http://localhost:4173
npm test         # range logic, the table simulator and the tutorial data
npm run ranges   # print every range as a chart, to check against paper notes
```

## Changing the content

Everything taught lives in `js/data/`, written the way the notes read (`66+`,
`ATs+`, `JTs-76s`):

- `preflop-ranges.js`: the opening ranges and the open size.
- `threebet.js`: the 3-bet charts and sizes, the cheat sheet, the facts and the
  practice spots.
- `coldcall.js`: the calling charts, the lessons, the practice hands and the
  set-mining numbers.
- `limpers.js`: the raise-a-limper and limp-behind charts, the size formula and
  the practice hands.
- `squeeze.js`: value ranges by raiser, the over-calling chart and the
  practice hands.
- `blinds.js`: the wider stealing ranges, steal maths, the pot-odds table and
  the two blind-defence charts.
- `maths.js`: the price counted in bets, four bet sizes and four draws to
  know, the rule of 2 and 4, the outs chart as printed, and the book's example hands. The sums and
  the spot generators are in `js/maths.js`; the post-flop table picture is
  part of `js/table.js`.
- `flop.js`: post-flop basics, as the book gives them: the roles, the book's
  flops, the four kinds and the two tables, the sizes and their prices, the
  river hands, the bluff sums, the three rows for pots behind (the SPR), the
  funnel hand, the cheat sheet and the quick facts. The rules each
  drill marks (and what it never deals) and the spot generators are in
  `js/flop.js`.
- `cbet.js`: continuation betting: the plan of each kind of hand, the book's
  example hands, the hands of "Play the hand" written out street by street,
  and the quick facts. What each drill marks, what it only shows as a lean
  ("Either is fine"), and the spot generators are in `js/cbet.js`.

Bet sizes are constants in those files. 3-bets are 3 times the raise in
position and 3.5 times out of position, as the book prints them
(`THREE_BET_SIZE` in `threebet.js`); changing the numbers there changes
every drill.

Charts, drills and explanations are derived from those files. Lesson text and
the "why" on each spot are prose, so update them by hand if a chart changes.

To add a chapter: write its data file, build its charts with `makeChart`, hand
its spots to `spotDrill`, write its walkthroughs in `js/data/lessons.js`, and
list it in `js/chapters.js`. Add the routes for its drills in `js/app.js`.

## Hosting

The repository root is a static site and an installable web app (it works
offline once opened). On GitHub Pages: Settings, Pages, deploy from a branch,
root folder.

`npm run build:artifact` writes `dist/learn-poker.html`, the whole app as one
self-contained page fragment for hosts that serve a single file.

## Progress

Progress is one small JSON object in the browser's local storage. Where the host
page offers a per-person document store (`window.claude`), it is synced there
too. Besides the running totals for each hand and spot, it keeps a history for
each exercise (answers and score per round and per day, and the last 200
results), which is what the Progress over time page charts (`js/trend.js`).

## Android app

`android/` holds a small shell that shows the single-file build full screen, with no browser. With a JDK and the Android SDK (platform 34, build-tools 34.0.0) at `$ANDROID_HOME`:

```
npm run build:artifact && android/build.sh    # -> dist/learn-poker.apk
```

The signing key is kept in the repository on purpose, so that every build installs over the last one and saved progress stays.
