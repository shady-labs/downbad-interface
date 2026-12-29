# Start monitoring

The [homepage setup section](https://pninefive.xyz/#ai) opens in Dashboard mode. The links work before JavaScript loads. AI assistant turns the same targets into copy buttons. Copying does not authorize an assistant. For user-led PC enrollment, use [manual setup](https://pninefive.xyz/docs#manual-setup).

| Sample | Dashboard | AI assistant |
|---|---|---|
| Light desktop | [Cards](setup-light-1280-Dashboard.png) | [Prompts](setup-light-1280-AI.png) |
| Light mobile | [Cards](setup-light-390-Dashboard.png) | [Prompts](setup-light-390-AI.png) |
| Graphite desktop | [Cards](setup-graphite-1280-Dashboard.png) | [Prompts](setup-graphite-1280-AI.png) |
| Graphite mobile | [Cards](setup-graphite-390-Dashboard.png) | [Prompts](setup-graphite-390-AI.png) |

## Focused review

1. Check that a website goes to New monitor, a computer goes to Infrastructure and a project goes to GitHub import.
2. Switch modes by keyboard or touch. Check that each prompt matches its target. Deny clipboard access and select the fallback text. Switch back to Dashboard and confirm the fallback clears.
3. At 320px and 200% text, check that both modes wrap inside the cards without horizontal scrolling.

The local browser rehearsal in scripts/check-monitoring.ts uses a clipboard stub and synthetic workspace. The screenshots above show the public page only.
