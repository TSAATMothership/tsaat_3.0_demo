# DSMR TSAAT User Guide - v2.0 review

Open [the interactive guide](guide/TSAAT-User-Guide.html) in a browser. It works offline and has two sections:

- **TSAAT Overview** - the existing interactive introduction, cyber terrain, investigation, reporting and benefits story.
- **TSAAT Overview Concept 1** - a chapter-based TSAAT v2.0 story using the same navigation, 870-pixel frames and interactive visual approach as the original Overview.

The existing Overview is retained as the baseline for this redesign. Concept 1 reuses its **Where did it come from?** tab, six history milestones, origins video and **What is the cyber terrain?** section unchanged, including the terrain controls and video.

## Concept 1

The concept uses the supplied **What is the TSAAT.docx** and the requested redesign as its content sources. Its six main chapters are Introduction, Origins, Cyber Terrain, TSAAT's objective is to help reduce the threat surface area of critical ICT Systems, TSAAT Process and TSAAT benefits. The standalone Security Vulnerabilities subsection has been removed from Concept 1.

The introduction graphic combines the original Overview's central TSAAT hub and connected cyber terrain with the v2.0 Production/Test system model and evidence, compliance and owner-action flow. Animated connections link servers, installed software, Software Asset Management (SAM), Asset Management, vulnerability findings and coverage gaps to that assessment context. The graphic can be expanded, and its motion pauses when it is out of view, the history tab is selected, a dialog is open, or motion is disabled.

The non-compliance chapter has four interactive categories: Cyber Security Compliance (security vulnerabilities on servers), ICT System Compliance (ATO or DIIS status), Software Compliance (operating systems at version N-2+ or no longer supported), and Coverage Compliance (one or more discovery tools not deployed and configured). Each selection updates the graphic, evidence explanation and three animation captions. Coverage findings direct follow-up to discovery tool owners.

**TSAAT Process** sits after non-compliance and introduces an animated five-stage sequence: Discovery → Evidence → Modelling → Compliance → Remediation. These detailed sections are nested beneath it as subsections 05.1–05.5: Discovery, Evidence, ICT System Modelling, Compliance and Remediation/Investigation. The desktop process navigation row appears while TSAAT Process or one of its subsections is selected and closes when another main chapter is selected, using a soft fade, slide and height transition. Hidden controls are removed from keyboard interaction, and reduced motion skips the transition. The mobile chooser groups the process and its subsections. Previous and next controls follow the complete reading order.

Concept 1 replaces the original Shadow IT, Service Impacts and Reporting chapters with these five assessment-process subsections. Their layouts follow the original Shadow IT and Service Impacts workbenches: focus controls and explanatory text on the left, with an animated graphic and story controls on the right. The Process overview has five animated stages; each detailed subsection and the non-compliance investigation has three story moments. All offer pause, replay and manual step controls. Diagrams can be expanded, zoomed and fitted to view. New chapters use browser animations rather than the original chapters' videos.

The Compliance chapter carries dated evidence into ICT System B and calculates a separate result for each measure and environment. It reuses the model's Production servers D3 and D11 and Test server B-TST-01. Each measure shows compliant and non-compliant server counts and percentages against the total modelled servers in that environment. Production and Test retain their own denominators. The example measures are vulnerability status, OS version and OS support; the figures are illustrative.

The page also explains the 24-hour evidence and scoring cadence, system-owner model approval, and discovery coverage gaps. Missing evidence remains a coverage gap. A result is identified by its ICT system, environment, measure and evidence period.

Concept content and graphics live in `src/overview-concept-chapters.js`, its page assembly in `src/overview-concept.js`, and its independent playback/navigation lifecycle in `src/overview-concept-runtime.js`. Scoped styles live in `src/overview-concept.css`. It uses no external assets, requests or dependencies at runtime. Animation pauses offscreen, behind dialogs and when the document is hidden. Reduced motion shows a completed story and retains manual controls. Narrow frames support internal keyboard scrolling; printed chapters use natural height.

## Current scope

**TSAAT Features Guide, Guides by Role, Practice Lab and Quick References** are removed from the active guide, including navigation, search, direct routes and links. Old bookmarks return to TSAAT Overview. The build no longer embeds the practice application, walkthrough media or PDF handbook generator.

Their source files, workbook rows, companion media and earlier lab artifact remain in the repository for future review. They are not part of the active guide. The legacy lab builder and feature-specific tests are retained as development history and are not run by the current build or default test command.

## Build and check

Use Python 3.9 or later to regenerate the standalone HTML:

```powershell
python scripts/build_guide.py
```

The build uses the checked-in workbook, logo, Overview content and media. No practice application build is required.

With Node.js and Chrome installed:

```powershell
npm install
npm test
```

Set `PLAYWRIGHT_CHANNEL=msedge` to use Edge. `npm run test:overview` checks the retained Overview; `npm run test:concept` checks Concept 1, feature removal, offline operation, responsive layouts and saved copies. Test artifacts are written to ignored `build/test-results/`.

## Offline distribution and saved copies

The sidebar reads `guide/TSAAT-Nav-Config.js` when the guide opens or reloads. Replace a `null` with a quoted HTTP or HTTPS URL, a file URL, or a path relative to the guide HTML. Keep the config beside the HTML when sharing configured links. Entries set to `null` are disabled, and all four are disabled if the config file is missing.

Share `guide/TSAAT-User-Guide.html` with the eight `overview-*.mp4` files from the same directory. The HTML embeds the logo, diagrams, captions, posters, scripts, styles and workbook. Videos play only when requested and must remain beside the HTML. Concept 1 needs no companion media.

The sidebar's **How to use TSAAT** link opens the workbook dialog. The workbook can update shared interface wording; both Overview narratives are maintained in source. **Save updated guide** downloads a standalone copy retaining both sections. Keep the eight Overview videos alongside that copy.

When served over HTTP, a sibling `TSAAT-Guide-Text.xlsx` loads updated interface wording automatically. Direct file opening uses the embedded workbook.

## Source layout

| Path | Purpose |
| --- | --- |
| `guide/TSAAT-User-Guide.html` | Generated offline guide |
| `guide/TSAAT-Guide-Text.xlsx` | Interface wording and retained legacy text |
| `src/site.js`, `src/interactions.js` | Shared shell, navigation and saved copies |
| `src/overview-content.json` | Existing Overview narrative and unchanged history |
| `src/overview*.js`, `src/overview*.css` | Overview and Concept 1 presentation and interactions |
| `src/template.html` | Standalone HTML template |
| `scripts/build_guide.py` | Active guide builder |
| `assets/overview-*`, `guide/overview-*.mp4` | Existing Overview films, captions and provenance |
| `tests/overview*.cjs` | Active guide regressions |
| `vendor/jszip/` | Offline workbook reader and licence |

Overview motion videos can be regenerated with `python scripts/build_overview_videos.py`; normal builds use the checked-in videos. This redesign does not regenerate or change the origins film.
