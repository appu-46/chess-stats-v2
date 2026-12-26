//  @ts-check

import { tanstackConfig } from '@tanstack/eslint-config'

export default [
  {
    // Plain-JS config files sit outside the TypeScript project the lint
    // rules need, .kilo holds editor worktrees (copies of src),
    // .netlify holds the Netlify CLI's generated build and dev files, and
    // _to_delete is parked code that tsconfig.json leaves out too, and
    // public/engine is Stockfish, as published.
    ignores: [
      'dist/**',
      '.kilo/**',
      '.netlify/**',
      '_to_delete/**',
      'public/engine/**',
      'eslint.config.js',
      'prettier.config.js',
      'src/postcss.config.js',
    ],
  },
  ...tanstackConfig,
]
