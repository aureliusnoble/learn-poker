# Libraries kept with the app

Two libraries are copied here from npm so that the app needs no install and
no build. `tools/opponents/sync-opp.sh <data> --vendor <node_modules>` copies
them again; when their versions change, change them here too.

| Folder | Package | Version | Licence | Source |
|---|---|---|---|---|
| `poker-engine/` | `@hivetech/poker-engine` | 1.0.1 | MIT (`poker-engine/LICENSE`) | https://github.com/AlexAllocated/poker-engine |
| `holdem-core/` | `holdem-core` | 0.4.0 | MIT (`holdem-core/LICENSE`) | https://github.com/HoldemForge/holdem-core |

What they do here: `poker-engine` is the rules of a hand (who may act, what a
bet may be, the pots); `holdem-core` ranks and names five-card hands.

Changes made to them:

- The files are the packages' `dist/*.js` with the source-map comments removed.
- `poker-engine/deck.js`: the import of `randomInt` from `node:crypto` is
  replaced by a line using `Math.random`, so that the file loads in a browser.
  The app never uses that shuffle: it always deals from its own deck
  (`js/game/rng.js`).

The single-file build (`npm run build:artifact`) puts both licence texts at
the top of its script.
