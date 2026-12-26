# Stockfish

The chess engine behind **Analyse here** in the game viewer. It runs in the
visitor's browser, in a web worker (`src/services/engine.ts`).

- What: Stockfish.js 19.0.2, the "lite single-threaded" build, unmodified,
  from the npm package [`stockfish`](https://www.npmjs.com/package/stockfish)
  (`bin/stockfish-19-lite-single.*`).
- Source: https://github.com/nmrugg/stockfish.js/tree/v19.0.2
- License: GPL v3, in `Copying.txt` beside the engine.

The two files are copied here, rather than installed, because the whole
package is over 200 MB.

To update, put the new files in a folder named after their version and change
`ENGINE_URL`. Browsers keep these files for a year (`netlify.toml`), so
never replace them under the same name.
