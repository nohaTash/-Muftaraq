# مُفترق | MUFTARAQ

Arabic-first interactive knowledge-audio platform: **MUFTARAQ App** (listeners) and **MUFTARAQ Studio** (creators & institutions). Web prototype.

- Specification: `docs/spec/MUFTARAQ_Master_Specification.md`
- Progress & decisions: `docs/PROJECT_PROGRESS.md`

## Run

```powershell
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end (Playwright, uses installed Microsoft Edge)
npm run build      # production build into dist/
```

## Where to edit

| What | File |
|---|---|
| Colors, radius, motion, layout sizes | `src/styles/tokens.css` |
| All Arabic / English text | `src/locales/ar.ts`, `src/locales/en.ts` |
| URLs | `src/routes/paths.ts` |
| App tabs / Studio sections (order, icons) | `src/routes/navigation.ts` |
| A specific screen | `src/pages/app/*`, `src/pages/studio/*` |

Simulated vs real status of every feature is tracked in `docs/PROJECT_PROGRESS.md`.
