# Account window · local design iteration

The window stays fixed. Navigation, workspace content and a short-screen account panel own their scrolling. Native scrollbar input remains intact; square tracks and a small pixel head carry the visual treatment. Scrollbars appear only when content overflows.

Account entry defaults to Sign in, with Create account second and `/app?signup` for explicit creation links. Existing passkey authentication and approval returns stay in place. Recovery help is below the main action. Google and GitHub are disabled Coming soon placeholders.

The desktop window uses a 60/40 split: a larger, roughly 40px console grid on the left and a solid form panel on the right. Faint scanlines, stepped type shadows and beveled pieces remain; the purple-to-amber background wash has been removed. The grid fits whole columns and rows.

The left side is a decorative Tetris autoplay board. Tetrominoes rotate into valid placements, collide with occupied cells and interlock on the same grid. Only complete horizontal rows clear; incomplete rows remain and blocks above a cleared row move down. There is no height-triggered whole-board reset.

Pieces fall from the top at a slower 4.2-second stepped pace. Each piece enters directly in its own column, without the center-to-side snap. A shuffled seven-piece bag and less optimal low-risk placement add variety; rescue planning is reserved for a crowded board. Pieces show one or two visible quarter-turns during descent when there is room. Three warning codes and one failure code are shuffled per four-code batch, reducing red dominance. Larger outlined labels span the piece’s longest bar instead of sitting in a single cell, and the animation-wide fade gradient is removed. Shapes and error codes vary; 403/404 and 5xx failures are red, with warnings such as 429 in purple or yellow. A normal green 200 piece appears when its placement completes a row, following the same collision rules without glow or special size. The planner keeps the pile within six grid rows and below the heading. It preserves pause, hidden-tab pause and a static reduced-motion arrangement. Narrow layouts hide the decorative panel.

## Focused verification

Build with Node 24, then run `node scripts/check-auth-window.mjs` against a fresh disposable web/API/TLS PostgreSQL fixture at localhost:34875. This is one local browser journey, not the full regression suite. It uses Chrome's virtual authenticator and blocks external requests. No production credentials or real inbox are used.

The build/typecheck and register → sign out → cancelled sign-in → retry → sign in passed. Desktop signup fits without a scrollbar. The workspace scrolls internally, and an expanded signup panel at 320×480 scrolls without growing the document. Pause/resume, tile settling and the reduced-motion static fallback passed. Initial fixture timing and mobile-menu assumptions were corrected before the passing run. Broader regression and native device verification remain release follow-ups.

![Graphite desktop with synthetic tiles](login-graphite-desktop.png)

![Light phone sign-in](login-light-phone.png)

Latest Tetris verification: `node scripts/check-tetris.mjs` checks collision, partial-row preservation and a bounded deterministic autoplay simulation. The visible browser check demonstrated a completed 22-cell row after 15 valid drops, removed only those cells and preserved the partial rows. Build/typecheck passed. The full auth suite was not rerun for this animation change.

Latest variation check passed: all seven shapes in the bounded model; ten browser drops had fixed columns, eight visible rotations, eight warning codes and two red failures. Rotation completion did not lock a piece early. No full auth suite rerun.
