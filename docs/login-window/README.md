# Account window · local design iteration

The window stays fixed. Navigation, workspace content and a short-screen account panel own their scrolling. Native scrollbar input remains intact; square tracks and a small pixel head carry the visual treatment. Scrollbars appear only when content overflows.

Account entry defaults to Sign in, with Create account second and `/app?signup` for explicit creation links. Existing passkey authentication and approval returns stay in place. Recovery help is below the main action. Google and GitHub are disabled Coming soon placeholders.

The desktop window uses a 60/40 split: a larger, roughly 40px console grid on the left and a solid form panel on the right. Faint scanlines, stepped type shadows and beveled pieces remain; the purple-to-amber background wash has been removed. The grid fits whole columns and rows.

The left side is a decorative Tetris autoplay board on the console grid. Each piece spawns above the scene and falls one grid row per tick. Rotations and column shifts happen as real grid moves, one per row, and finish above the stack. Nothing rotates visually or between cells. A dashed ghost marks where the piece will land. Once a piece is aligned it sometimes hard-drops.

Every piece carries its status code inside one solid block near its centre. The label travels with the piece, stays upright while it turns and keeps the same place after landing. No floating badge. Colours are fixed per code: 403/404/5xx coral-red, 400/408/429 yellow, 401/409/422 purple. A green 200 piece appears when its placement completes a row. Each four-code batch has one failure, so red never dominates.

Only complete rows clear, with a short blink, and the blocks above drop down. A brief flash marks each landed piece. The planner keeps the pile within six grid rows and below the copy. Pieces fade while they pass behind the headline so it stays readable. Pause, hidden-tab pause and a static reduced-motion arrangement remain. Narrow layouts hide the panel.

## Focused verification

Build with Node 24, then run `node scripts/check-auth-window.mjs` against a fresh disposable web/API/TLS PostgreSQL fixture at localhost:34875. This is one local browser journey, not the full regression suite. It uses Chrome's virtual authenticator and blocks external requests. No production credentials or real inbox are used.

The build/typecheck and register → sign out → cancelled sign-in → retry → sign in passed. Desktop signup fits without a scrollbar. The workspace scrolls internally, and an expanded signup panel at 320×480 scrolls without growing the document. Pause/resume, tile settling and the reduced-motion static fallback passed. Initial fixture timing and mobile-menu assumptions were corrected before the passing run. Broader regression and native device verification remain release follow-ups.

![Graphite desktop with synthetic tiles](login-graphite-desktop.png)

![Light phone sign-in](login-light-phone.png)

![Light desktop with synthetic tiles](login-light-desktop.png)

Tetris verification: `tests/tetris.test.mjs` runs in `npm test`. On three board sizes it checks that every frame is on the grid, moves one row, makes at most one move, finishes moves above the stack, never overlaps settled cells and ends exactly on the planned placement. It also checks that the label cell always belongs to the piece. `node scripts/check-tetris.mjs` keeps the model-only autoplay check. A 45-second browser run had row clears and green 200 pieces, with no overlaps, no stalls and one label per falling piece. Pause froze the piece and play resumed it.
