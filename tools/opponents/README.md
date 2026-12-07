# Where the computer players come from

The players in "Play a full game" are not hand-written. Their choices come
from tables fitted to real hands, and this folder holds what made them. None
of it is part of the app: nothing here is served, cached by the service
worker or bundled into the single-file build. It is kept so that the files in
`js/game/opp/` can be traced and made again.

## The data, and its licence

The tables were fitted on the HandHQ hands of the two lowest stakes (25NL and
50NL: about 5 million hands of two to six players), taken from the
**phh-dataset** of the University of Toronto Computer Poker Student Research
Group (https://github.com/uoftcprg/phh-dataset), which is licensed
**CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/). The app's About
page carries the attribution. The hands themselves are not in this
repository, and neither are the fitted tables in their JSON form: the app
ships them as `js/game/opp/data/*.js`.

## What is here

- `engine/`: the opponent engine as it was developed and measured.
  `tracker.js`, `strength.js`, `policy.js`, `profile.js` and `describe.js`
  are the modules the app runs (copied to `js/game/opp/` by the script
  below, unchanged except for one import path). `game.js` and `run.mjs` are
  the research version of the hand loop: the app has its own, `js/game/hand.js`
  and `js/game/session.js`. The other `.mjs` files are the measurements
  (profiles against each other, sample hands, variety between players).
  They import `@hivetech/poker-engine` and `holdem-core` from npm and read
  `engine/data/*.json`, which is not kept here.
- `fitting/`: the Python and shell scripts that fetched the hands
  (`fetch_hhq.py`), reduced them, and fitted the tables: action frequencies
  per situation for six kinds of player, bet sizes, each real player's
  leanings, the calibration and the "good player" pool. They are a record of
  what was run, in the order the shell scripts give, not a one-command
  pipeline. `detect.py` needs a helper folder (`../pylib`) that is not kept.
- `sync-opp.sh`: makes `js/game/opp/` from an engine folder with its data.

## Making `js/game/opp/` again

    tools/opponents/sync-opp.sh <folder with the fitted data/*.json>
    tools/opponents/sync-opp.sh <data folder> --vendor <node_modules>

The first copies the five engine modules from `tools/opponents/engine/` and
turns each `data/<name>.json` into `js/game/opp/data/<name>.js`. With
`--vendor` it also copies the two libraries again from an npm install into
`js/game/vendor/` (see the README there). Afterwards run `npm test`: the
service-worker test fails if a file was added and is not in `sw.js`.

Do not edit `js/game/opp/` by hand. Change the engine here, measure, then sync.
