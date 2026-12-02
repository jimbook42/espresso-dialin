# Espresso Dial-In — canonical PM handover

**Last update:** 2 December 2026 (NZDT)

**Status:** v4.15.11 Android debug candidate has passed focused independent native Android 16 QA and PM review; **GO for continued owner Galaxy acceptance on v4.15.11**. Initial owner popup feedback is positive, but full physical acceptance is pending. Independent external backup restoration, external beta, Google Play, production PWA deployment and debug-to-Play migration remain separate gates. Consolidate remaining physical checks onto v4.15.11; retain the v4.15.10 APK.

**Repository:** https://github.com/jimbook42/espresso-dialin  
**Current repair branch:** `fix/android-qa-v4159`. The v4.15.11 APK embeds source SHA `41342ddfd833ccd03eddff01b1663b418c556c41`. See §13 for the build and evidence.

**Android feature baseline:** `feat/capacitor-android-poc`, currently `211e5c85ad51c8777591299caee2e2f4bf3202b4` (v4.15.9), as independently checked on 1 December 2026.  
**Authority:** This document is the *living PM state summary*, not a substitute for the repository, release ledger, tests, or primary QA evidence. If contradictory, verify the underlying source before changing status.

> **Start here in every new PM chat:** Read this whole document, `docs/android/ROADMAP.md`, the latest `docs/android/PLAY-SIGNING.md`, recent release records, and inspect remote Git heads. Ask only for genuinely missing information. This file is meant to prevent repeated handovers and lost Codex-chat context.

## 1. Product, goals and nonnegotiable PM decisions

- **Product:** Espresso Dial-In, a privacy-first, offline/local-first React 19 + Vite + Tailwind + Dexie (IndexedDB) app, distributed as a PWA and packaged for Android using Capacitor. Android also uses native Bluetooth, camera and file/share integrations.
- **Publisher:** Tull Labs, New Zealand. Public support/privacy/deletion contact: **TullLabs@outlook.com**. Public privacy page: https://jimbook42.github.io/espresso-dialin-privacy/ (published and checked signed-out on 18 November 2026).
- **Mission:** Help espresso users log shots, manage beans/recipes, get grinder-specific recommendations, view and compare extraction, record camera-based manual espresso gauge pressure and Bluetooth scale weight/flow, and export/backup data reliably. The aim is a focused, safe beta—not endless features.
- **Owner-tested equipment:** Samsung Galaxy S23 Ultra, Flair 58 with camera-reading pressure gauge, Baratza Sette 270Wi grinder; a Bluetooth scale has been used successfully in combined extractions. Do **not** assume the owner's exact scale model from emulator fixtures or a stored example.
- **Owner's UX preference:** Preserve v4.15.x appearance, normal portrait Dial/Beans/History/Stats navigation and styling. Improved onboarding and grouped Settings are approved changes in v4.15.10; do not launch another broad redesign. **200% system font scaling and landscape are very low priority**; 130% overlap is documented but should not independently block beta. Avoid spending cycles on speculative or rare edge cases.
- **Prioritise:** data integrity, existing-user update safety, successful first shot, normal Android import/export, BLE/camera performance, independent restore, Play signing and beta recruitment. Explicitly defer iOS, payment infrastructure, new grinders/scale protocols, marketing feature creep and third-party direct import until there is evidence that they are worth the cost.
- **Decision rights:** Codex implements; Grok/independent QA verifies; PM reviews; owner physically tests and authorises risky installations, releases, production deployments, merges and signing changes. Never mark source/Chromium tests as physical-device evidence.

## 2. Current exact Android release and repository state

The v4.15.11 debug candidate and its independent acceptance gates are in §13. The table below records the frozen v4.15.10 acceptance build.

| Item | Verified or reported value |
|---|---|
| Android release | **v4.15.10**, `versionCode 9`, package `com.jimbook.espressodialin` |
| Branch | `fix/android-qa-v4159` |
| Embedded/source SHA | `2189bf37d9d5558913fdc8fda92ea1a0168f206f` |
| APK filename | `espresso-dial-in-v4.15.10-debug.apk` |
| APK SHA-256 | `5c81b083a205de0d7bf61f77963a042a173ca9a79ff78a0ff9419af88953b819` |
| Debug signer SHA-256 | `eed6f6abf590d5e6beaf41fab7c047c0ad82bff78528e67e30f3172b0fe5e44a` |
| Min/target SDK (QA) | API 24 / API 36 |
| Feature branch | `feat/capacitor-android-poc`, `211e5c85ad51c8777591299caee2e2f4bf3202b4` |
| Branch history | `4702c63` flow smoothing → `211e5c8` v4.15.9 metadata → `d8ba76d`, `bbf6dc2`, `c6ff958`, `2189bf3` scoped v4.15.10 repair, onboarding, settings, metadata |
| Git merging/deployment | v4.15.10 branch **not merged**, production PWA **not deployed** with it, no Play AAB or upload |
| On owner's phone | **v4.15.9 is the last explicitly accepted installed build**; do not claim v4.15.10 installed until owner confirms |

`v4.15.10` source, version, package, signing hash, APK archive and WebView assets were verified by Codex and independently by the actual Android 16 emulator QA. The QA verified source SHA via the packaged JS bundle and footer. **APK location verified by the incoming PM, 1 December 2026:** Original Windows path `D:\EspressoAndroidToolchain\espresso-dial-in-v4.15.10-debug.apk` ([Codex build handoff](https://drive.google.com/file/d/12Zg-rt77MP3HN5nfmue348Q2phcAhKQl/view)). [Download the v4.15.10 debug APK from Google Drive](https://drive.google.com/file/d/1hHlXHOFbKK0XqdlCZHMR5CLiIqTjjRLf/view?usp=drivesdk). Drive metadata confirms the filename and 19,228,601-byte size matching the handoff; the incoming PM has not independently hashed the Drive binary. Compare the downloaded file against the APK SHA-256 above before installation. The independent emulator QA report was read directly and confirms the tested APK hash, signature, native results and remaining hardware/restore gaps.

**Remote branch check at PM takeover (1 December 2026):** repair branch HEAD `9d5b8e76f84b7eead6e3f2603007b0a99ff2088a` before this documentation update; GitHub comparison confirms exactly two documentation-only commits since `2189bf3` (`AGENTS.md` and this handover). Feature branch remains `211e5c85ad51c8777591299caee2e2f4bf3202b4`; main was `182f3141ee9da4a0a964aac7684e588d6708f77d`. No rebuild required for the existing acceptance candidate. Owner physical acceptance remains pending.

**PWA:** Existing live aliases include `dialin-app.vercel.app` and `espresso-dialin-puce.vercel.app`. They were previously verified on v4.15.4, **but current live versions have not been checked in this handover**. Android code and the PWA share a repository, but Android branch progress does NOT mean either alias was redeployed. The PWA remains useful and must not be silently abandoned or migrated. No assumption that Vercel Pro payment is required solely for Play Store testing.

**Version lineage** (high-level): v4.15.4 safe historical PWA-to-Android migration; v4.15.5 in-app beta reporting and voluntary contribution; v4.15.6 native PNG file correctness; v4.15.7 dose/ageing, History/export and screen-awake fixes; v4.15.8 BLE reconnect, visual flow axis and pressure coverage; v4.15.9 flow smoothing ON/OFF; v4.15.10 Android reliability + explicit setup + six Settings sections + pressure smoothing preference.

## 3. Core implementation and why the historical data matters

- Database is Dexie schema version **17** / IndexedDB schema **170**. Historical schemas 1, 6, 10, 11 and 17 were regression-tested. Never assume old shots have today's fields. Existing saved IDs/unknown data must remain unchanged.
- Native full-app `.dialinbackup` supports transfer/restore, archive v1/v2 (v2 for extended IndexedDB values such as typed views, Maps/Sets, cyclic metadata). Backup includes shots, beans, recipes, settings and latest saved replay where available. Do not substitute shot CSV for a complete backup.
- Shot diagnostics/replay and exports contain potentially identifying data. Reporting is user initiated with preview and consent. Android uses a bounded local error/event history, and Android analytics loader was disabled in later source work. Verify actual WebView network behaviour on candidate, not only simulated checks.
- `History` includes pressure, weight, flow, comparisons, advanced pressure metrics, PNG/JSON/CSV exports and reference shots. The display smoothing controls must **never modify raw measurements, saved dose/yield/time or auto-stop**.
- **Flow smoothing:** default ON in v4.15.9+, 1.0 s causal trailing display regression live; 1.5 s centred display regression for historical plots. OFF uses shorter safeguarded estimates. Derived visual flow is distinct from raw BLE readings/analytics.
- **Pressure smoothing:** v4.15.10 adds a separate display-only preference, default ON. It may not render in Settings until pressure-capable data exists; native visual test with an actual recorded curve remains unverified. Camera measurement and saved peaks must remain unchanged.
- Grinder-specific recommendation/learning must be scoped to an explicitly chosen grinder. v4.15.10 no longer silently assumes Sette for new users. An explicit unspecified grinder mode allows manual logging but **does not** make grinder recommendations or learn; pressure-only skips grinder setup entirely.

## 4. Current first-use experience and Settings

**Onboarding v4.15.10:** Choose `Dial in my espresso`, `Track pressure only`, or `Both`. Dial/both ask espresso skill (`new`, `basics`, `experienced`), recommend optional Brew Guide accordingly, then require an explicit grinder choice or unspecified/manual path. Custom grinder is available but its full form was NOT exercised in the native QA. Optional scale hardware, camera permission, pairing and calibration are deferred to when actually needed. Review summary before Finish. Interrupted setup resumes at the recorded step. Established users do **not** get forced through onboarding after update.

**Settings v4.15.10:** Six sections with a Settings-home Back route: `My setup`; `Brew & Dial-In`; `Tracking & graphs`; `Data & backup`; `Appearance & app`; `Help & diagnostics`. Most toggles/choices save immediately; full setup and custom-grinder edits use explicit save operations. QA noted one copy mismatch: Settings home claims setup edits have Save buttons, but preset grinder selection saves immediately; cosmetic copy issue, not beta blocker. Privacy, backup, diagnostics and factory reset stay reachable. Changing modes must not erase History.

**Keep the design:** Existing dark/amber card styling and normal portrait Dial, Beans, History, Stats remain substantially unchanged. Do not pursue further large-scale UI work just because an automated audit flags landscape/200% text.

## 5. Independent native Android QA: v4.15.10 (highest-quality available evidence)

**Full report:** https://docs.google.com/document/d/1sVgcpicTg0F_VQa9_GLcJYek6wI0h_0s/edit  
**Screenshots and logcat ZIP:** https://drive.google.com/file/d/1ENYIQpx5RZtbY596w41OjcNRpGf6O6gm/view  
**Prior 4.15.9 audit (browser-only, NOT native Android):** https://docs.google.com/document/d/1M49gRXtn7AgvrJiKwNlmtxrtrCq4s7To/edit  
**Current QA environment:** Actual Android 16/API 36 emulator (S23 Ultra-sized AVD, 1440×3088, 500 dpi, KVM active), WebView 133.0.6943.137, genuine Capacitor bridge, real Android document picker, `adb`, `logcat`; disposable test data. **Not owner physical hardware.**

Native emulator **PASS**:

1. APK checksum, versionCode 9, embedded Git SHA, debug signing identity and package matched expectations.
2. Clean onboarding paths: Dial-In, Pressure-only, Both; beginner/expert/Brew Guide recommendation and override; selected/unspecified grinders; first bean and manual shot; progress recovery after process termination.
3. Six-section Settings navigation, Android Back from section/home and Report dialog; flow smoothing default and persistence.
4. **F01:** Stopped-timer draft retained time, yield and taste after actual Android process termination; saving produced exactly one shot; explicit draft discard worked. Failed-save-and-retry injection not independently tested.
5. **F03:** Real native Android CSV save picker, correct CSV and filename, cancellation feedback.
6. **IMP:** Real native CSV import picker, preview, valid import, duplicate suppression, invalid file errors and cancellation; no records altered on invalid import.
7. **N1:** No silent Sette attribution. Unspecified grinder suppresses grinder recommendations/learning.
8. **F02:** Android Back closes Report and Settings overlays before underlying tabs/exit. Replay Back wasn't exercised because emulator had no camera recording.
9. **N8:** Denied/dismissed Nearby Devices prompt now provides actionable retry copy.
10. Upgrade **v4.15.9 versionCode 8 → v4.15.10 versionCode 9** with the same debug signer, preserved shot/bean/recipe IDs, values and settings. No unexpected onboarding. Force-stop/relaunch retained data.
11. No new `triggerEvent` or `null.style` startup exceptions were observed during v4.15.10 logcat; normal portrait status/navigation bars unobstructed.
12. Normal portrait main-screen visual comparison consistent with v4.15.9 (except intentionally changed onboarding/Settings).
13. Cold launches with existing data roughly 1.8–2.8 s in tested cases; clean new welcome 2.6 s; tested offline restart ~3.95 s. These are emulator figures, not phone SLAs.

**Remaining issues in report:**

| Item | QA result | PM disposition 1 Dec 2026 |
|---|---|---|
| Font scale 1.3 causes dock to cover a tab | FAIL (P2) | **Defer unless owner reproduces on normal phone or it affects more users**; don't over-design around uncommon settings. |
| Font scale 2.0 text overlaps/wraps | FAIL (P2) | Explicitly **deprioritised** by owner. |
| Landscape nav clips bean card | FAIL (P2) | Explicitly **deprioritised** by owner. |
| Bluetooth radio OFF remains `Connecting…` / system `No device found` rather than clear off message | PARTIAL (P2) | Note for physical testing; small messaging fix later if reproducible, not a standalone release blocker. |
| Settings gear ~38×37 dp; Connect scale button ~30 dp high | PARTIAL (P3) | Defer unless tap reliability is problematic in normal use. |
| Settings save-button explanation inaccurate for preset grinder | P3 | Copy-only follow-up, not release blocker. |
| Full custom-grinder form and cancelled edit | UNVERIFIED | Test in later beta; ensure no critical issue before advertising custom support. |
| Replay Back | UNVERIFIED | Owner physical recording required. |
| Pressure smoothing ON/OFF with actual pressure data | UNVERIFIED | Owner physical recording required. |
| Full `.dialinbackup` restore onto independent installation | UNVERIFIED | **Release gate for debug→Play migration**. |
| ~50-shot cold start/scroll, spoken TalkBack, light-mode native screenshots | UNVERIFIED | Progressive testing; no need to block first limited beta solely on these. |

**QA verdict:** `CONDITIONAL GO — SPECIFIC DEFECTS REQUIRE ATTENTION`. **PM ruling on 1 December:** GO for **owner Galaxy acceptance** now; no reason for another code cycle over font 2.0/landscape. **Not a blanket beta production GO.**

## 6. Next owner action — v4.15.10 Galaxy acceptance

Before installation: (a) export a **complete** `.dialinbackup` from the currently working debug app, (b) retain a copy outside Android app storage, (c) retain existing v4.15.9 APK and PWA, (d) confirm new APK signer/package/version, then install **Update**, never Uninstall. Stop on a signature mismatch or uninstall prompt; never discard the original local shot data.

Short real-device acceptance (one or two normal coffee sessions):

- Existing History/Beans/Stats/settings intact after in-place update; no first-run wizard for established user; verify normal Dial remains visually familiar.
- Open six Settings sections, return Back; change only a harmless toggle and verify persistence; confirm privacy link opens.
- Pair/remember real BLE scale. Cold launch/foreground reconnect and tare. Check state when Bluetooth is off, then on again.
- Run Flair camera calibration and a combined camera + scale shot; confirm screen-awake during preparation/recording even with Samsung power saving where practical; check live pressure/weight/flow and auto-stop/manual stop without invented readings.
- Save a fresh shot using the intended dose (e.g. recipe 18.5 g) and actual yield/time. Reopen History and compare dose/ratio, pressure/flow, smoothed curve, pressure smoothing controls and PNG/JSON exports; confirm raw data unaffected by toggles.
- Stop a short disposable timer shot, force-stop/relaunch, verify unsaved draft; avoid contaminating real recommendation learning with test shots (mark as known issue or delete safely only with backup).
- Verify native CSV save/import UI, diagnostic JSON attachment, Replay and Report system Back where a real recording exists; any private file sharing remains voluntary.
- If all normal paths pass, label `OWNER GALAXY ACCEPTANCE: PASS` with build SHA, date and actual tested scale model.

Separate **mandatory transition gate**: independently restore a verified external `.dialinbackup` onto an isolated secondary Android installation (with owner authorisation for use of private records). Compare dataset counts, representative historical and new shots, curves, settings and replay; force-stop/relaunch and reverify. **Do not uninstall the owner's debug app to rehearse a Play signing change.**

## 7. Google Play and beta readiness (not yet complete)

- **Developer:** Tull Labs; Google Play **personal trader** account; source conversation reports account creation in October 2026. Public support/privacy/deletion email `TullLabs@outlook.com`; approved privacy URL above. Treat official Play Console state as authoritative.
- **Privacy operations:** diagnostics retained 90 days from receipt; voluntarily contributed shot datasets 12 months from receipt. Opt-in explicit; notes, images, device addresses and exact timestamps are excluded by default from contributions. Data Safety declaration has draft only; verify the actual release bundle/third-party SDK network behaviour before submission.
- **Signing:** existing debug certificate above is NOT the same as the future Play app-signing certificate. Separate owner-held upload key must be securely created/managed with owner involvement; neither key nor password goes into repo or chat. No release AAB, Play-signed installation or in-place Play upgrade has been verified. **A Play-distributed APK generally cannot update the owner's debug-signed app using the same package ID**; require verified export/rehearsal and explicit owner approval for later replacement. See `docs/android/PLAY-SIGNING.md`.
- **Store:** listing drafts and asset specifications exist; final screenshots/feature graphic, release notes, privacy disclosure review, app content, billing decision and Play Console setup remain open. No paid tier or subscription is approved or implemented.
- **Tester sequence:** finish Galaxy acceptance → independent backup rehearsal → owner approval for upload signing/AAB → test Play internal install/restore on separate device → closed test/tester recruitment → production-access application, contingent on eligibility and evidence.
- **Personal Play account testing rule:** newer personal accounts generally need >=12 testers opted in to closed testing continuously for >=14 days before applying for production access; verify against the user's exact account and current Play Console. Target roughly 20 invitees as buffer, and recruit genuine espresso users rather than only friends.
- **Minimum beta standard:** no P0/P1 affecting normal first-use/record/save; safe installation and independently verified backup; functioning basic manual logging; representative camera/BLE hardware acceptance with clear unsupported-device claims; accurate privacy and permission copy; support/feedback channel. Do not block solely on font 200%, landscape or speculative cosmetic QA.

## 8. Cross-app export/import status

- Portable shot JSON, normal shot CSV and **SEP-format CSV** exports exist; Android share/save uses native paths, with time-gap protections. Do not confuse SEP and ordinary shot CSV.
- **Visualizer:** the project's SEP CSV passed the real Visualizer parser **offline** in independent QA. Actual authenticated upload/receiver graph acceptance still pending; do not claim end-to-end integration.
- **Smart Espresso Profiler mobile app:** may import shared CSV in supported contexts, but **Espresso Dial-In→SEP receiver has not been independently verified**.
- **Beanconqueror:** documents `ADD_BREW`/`ADD_BREWS` import, but requires real water input in mL and other fields. Dial records beverage yield, not required water input. **Do not invent water input, do not advertise direct Beanconqueror import**. Optional future interoperability, not beta blocker.

## 9. Marketing/commercial planning (do not prematurely implement)

There are independent CEO, financial, beta marketing, creative and tester handbook reports in Google Drive (see conversation or search by titles). They are **planning inputs, not validated market demand**. The financial model includes bear/base/bull estimates and assumptions that differ between reports, especially net revenue after tax/store fees and first-year break-even. Research/refine before pricing decisions. Tull Labs has not decided on paid upfront vs one-time unlock vs free. **Do not build Google Play Billing, subscriptions or paid-tier locks yet.**

Marketing/beta assets exist as drafts: recruitment posts, onboarding, missions, feedback forms, listing copy, creator pitches, calendar. Use them after hardware/signing gates. Do not promise firm launch dates or unverified hardware compatibility.

## 10. Where to find authoritative references

| Topic | Source |
|---|---|
| Current branch / source | https://github.com/jimbook42/espresso-dialin/tree/fix/android-qa-v4159 |
| Exact tested code | https://github.com/jimbook42/espresso-dialin/commit/2189bf37d9d5558913fdc8fda92ea1a0168f206f |
| Android roadmap | `docs/android/ROADMAP.md` in GitHub repo (some older sections are stale; use this handover and recent QA report as later evidence) |
| Android Play signing | `docs/android/PLAY-SIGNING.md` |
| Play listing and testing | `docs/android/PLAY-LAUNCH.md` |
| Transfer, backup/restore | `docs/android/FULL-APP-TRANSFER.md` |
| Beta diagnostics/interoperability | `docs/android/BETA-DATA.md` |
| Privacy | https://jimbook42.github.io/espresso-dialin-privacy/ |
| v4.15.10 independent QA report | https://docs.google.com/document/d/1sVgcpicTg0F_VQa9_GLcJYek6wI0h_0s/edit |
| QA screenshots/logs | https://drive.google.com/file/d/1ENYIQpx5RZtbY596w41OjcNRpGf6O6gm/view |
| Native Android repair baseline QA | https://docs.google.com/document/d/1M49gRXtn7AgvrJiKwNlmtxrtrCq4s7To/edit |
| Main repository operating constraints | `AGENTS.md` (contains older defaults; newer explicitly approved branch/release instructions take precedence) |

## 11. PM and coding workflow / update discipline

**PM chat start:**
1. Read this PM handover completely, then relevant current project docs and latest Git refs; do not infer current branch from an old screenshot or release note.
2. Distinguish source branch HEAD, APK embedded SHA, actual installed owner version, production PWA version and Play track version. They can be different.
3. Treat Codex/QA reports as claims until cross-checked where material. Use accurate flags: `SOURCE VERIFIED`, `AUTOMATED`, `NATIVE EMULATOR`, `OWNER PHYSICAL`, `UNVERIFIED`, `BLOCKED`.
4. Make a clear one-step GO/NO-GO decision; avoid opening new multi-week feature work over low-priority edge cases.
5. No merge, deployment, Play submission, package/signing identity change, app uninstall/data reset or real-data import without explicit owner approval.

**After EVERY meaningful Codex build, QA handoff or owner acceptance:**
- Update this `docs/android/PM_HANDOVER.md` **in the authorised working branch** with date, exact build/version/SHAs, current evidence and pending actions. Include this as an explicit acceptance item in each future Codex prompt. Update related `docs/android/ROADMAP.md` and release ledger when appropriate. Do **not** rewrite unrelated old documentation for cosmetic consistency alone.
- Keep this file short enough for a new PM to read, but comprehensive enough to know decisions and open risks. Archive superseded detail in versioned release docs and link it; don't silently erase reasons for open gates.
- If operating from a ChatGPT conversation without repository write access, prepare an updated Markdown artifact and ask for it to be committed/uploaded; do not claim it has been persisted until read-back confirms it.
- New PM chats can start with: **"Read `docs/android/PM_HANDOVER.md` on the current Espresso Dial-In Android branch, verify Git HEAD, and continue from the latest owner/QA evidence. Do not restart already completed work."**

## 12. Immediate PM decision as of 1 December 2026

**GO: owner physical acceptance of v4.15.10 now**, subject to safe full-backup creation and verified in-place signer. Ignore 200% text/landscape as release blockers per owner's preference. Next meaningful deliverables: owner test findings, independent complete-backup restore, then signed AAB/Play internal test planning. **NO-GO: public beta, direct Play install on owner's current debug installation, production deploy, new billing features or large UI redesign** until their respective gates are met.

## 13. Owner-approved grind confirmation — 2 December 2026

**Status:** IMPLEMENTED AND AUTOMATED VERIFIED in v4.15.11. Independent native Android QA and PM review are pending. The owner reported sometimes following the recommendation on the grinder and forgetting to update the app. Confirmation lets the user correct the setting before it enters History and the learning data.

**Scope:** On normal new-shot Log shot, before persistence or recommendation/learning side effects, compare the validated recorded grinder setting with the applicable active recommendation for the same shot/grinder context using existing canonical grinder semantics. Only prompt on a genuine mismatch; no prompt for match, no applicable recommendation, unspecified grinder or pressure-only. Freeze relevant recommendation/draft context across confirmation; do not infer physical grinder state. Existing imports, historical shots and unrelated save flows stay unchanged.

**Approved copy/UX example:** Title “Confirm grind setting”; body “Your recorded grind setting differs from the recommendation. What setting was your grinder actually on?” Options: “14-E — Recommended setting” / “I hadn't updated the app.”; “14-G — Recorded setting” / “My grinder was on a different setting to the recommendation.”; “Another setting” with existing grinder-specific validated input. Use actual dynamic values. Neither option preselected; no inference of intention. Confirm & log shot enabled only on valid explicit choice. Cancel/Android Back returns to intact unsaved draft, without writes or learning. Preserve current visual design.

**Save contract:** Confirmed actual setting goes through the existing single-shot save/recommendation pipeline, including current grinder setting and future recommendation according to existing domain semantics; no stale input, duplicated saves or learning, fake measurements, history rewrites, schema or dependency changes. Preserve original recommendation provenance where already supported. Failed save remains recoverable and must not apply learning twice. Test all branches, draft recovery, cancellation, double taps, applicable/stale recommendation contexts, stepped/micro/custom grinders where supported, and existing normal matching path. Shared PWA/Android source change; no PWA deployment.

**Implementation.** Log shot compares the validated dial with the active recommendation for the same bean, grinder and recipe. Previous-recipe starting points are inapplicable. The dialog retains the shot and recommendation from the moment Log shot was tapped. The existing grinder controls constrain Another setting to the supported range and increments. An explicit valid choice saves the actual setting and the scoped current grind in one IndexedDB transaction. The recommendation engine receives the actual setting and the existing `recommendationFollowed` field records whether it matched the original recommendation. A failed write leaves the draft and selection available for retry. Android Back and Cancel dismiss the popup and preserve the unsaved draft. The database schema remains version 17.

**Debug candidate, built 2 December 2026.** Branch `fix/android-qa-v4159` started at remote HEAD `05c17f0d87de70b7c69ab4db5abcc8d92d603ef6`. The APK embeds source SHA `41342ddfd833ccd03eddff01b1663b418c556c41`. Preflight confirmed `origin/main` at `182f3141ee9da4a0a964aac7684e588d6708f77d` and both PWA aliases on Vercel deployment `dpl_HrPXRrSxfhCL3YxBQPT2Ho48eCzf`.

| Item | Verified value |
|---|---|
| Android | v4.15.11, versionCode 10, package `com.jimbook.espressodialin` |
| SDK | min API 24, target/compile API 36 |
| Debug signer SHA-256 | `eed6f6abf590d5e6beaf41fab7c047c0ad82bff78528e67e30f3172b0fe5e44a` |
| Local APK | `D:\EspressoAndroidToolchain\espresso-dial-in-v4.15.11-debug.apk` (19,230,165 bytes) |
| APK SHA-256 | `2ea9c5658b8796a470d0f72e69a8eb558c420f7e0e4475eaaa72426001fd781f` |
| Google Drive | [v4.15.11 debug APK](https://drive.google.com/file/d/1UdE0xcJ_4u4ce6SQybOcLOJQSqbe0Mrc/view?usp=drivesdk), Desktop sync in the existing EspressoAndroidToolchain folder |

Code 10 was unused in the checked Git history, debug ledger and retained code 1–9 APKs. The Play Console ledger remains a prerequisite for any future Play upload. Verified the APK signature, alignment, ZIP integrity, embedded version and full SHA, and all 44 packaged web assets against Capacitor sync. The downloaded Google Drive copy matched the local byte count and SHA-256. The separate v4.15.10 APK in §2 retained its verified SHA-256. [Version-code ledger](PLAY-SIGNING.md#version-code-ledger)

**Automated evidence.**

- Vitest (UTC, 4 workers) passed 975 tests with zero failures and four existing conditional skips. The skips were one Python/NumPy rectification case, the opt-in pressure viewport case and two Linux-box replay fixture cases. The initial unmodified-branch run timed out in HEVC transcoding. The isolated file passed all three tests and the candidate full suite passed.
- `npm test` under UTC passed, including recommendation tuning, grinder registry, engine snapshots and the dist manifest check. The older v4.14.11 gauge assertion did not reproduce. Vite build, release preflight and Capacitor sync passed.
- All 11 grind-confirmation scenarios passed in Chromium on both web and Android-mode bundles. They cover all choices, matching, missing and stale recommendations, cancellations, Android Back dispatch, reload recovery, fractional and micro dials, invalid custom choices, failed write and retry, repeated submissions, and a recipe change during confirmation. The tests verify the saved setting, recommendation input and existing history.
- Seven existing browser scripts passed for shot screen and stop, manual draft navigation, B15 data safety, full-app archive and restore, recommendation ageing, and the Android-mode History bridge. The supplemental QA3 input-logging script had six passes and two Settings selector timeouts on both the v4.15.10 and v4.15.11 bundles.
- Android debug assembly and instrumentation compilation passed. Host unit tests passed 6/6. Repository lint reports 79 errors and 9 warnings. `App.jsx` went from 11 errors and 6 warnings to 10 errors and 6 warnings. The other edited source and browser test files have no diagnostics. No live needle exam was run.

**Acceptance gates.** Independent Grok QA should verify the checksum, run the confirmation and Android Back flows on a disposable native emulator, and rehearse an in-place versionCode 9 → 10 update with test data before PM review. Owner Galaxy acceptance, real camera and BLE checks, and independent restore of an external `.dialinbackup` remain pending. Preserve the owner's install and the v4.15.10 APK. No Play submission or PWA deployment was performed for this candidate.

**Independent PM source review — 2 December 2026:** GO for bounded independent Grok native QA only. Verified remote HEAD `2ea2b59739d985edd0ccea787f20336062dedee2` before this review record and candidate source `41342ddfd833ccd03eddff01b1663b418c556c41`; comparison from approval commit `05c17f0` shows the expected 11 source/test/version/documentation files and no schema changes. Read App.jsx save-path diff, GrindConfirmationDialog, recommendation helper and 11-scenario browser test. Explicit selection, applicable mismatch, frozen save closure, transactional shot/settings write and failure-retry coverage are consistent with approved scope. Test execution and APK hash remain Codex-reported, not independently rerun by PM. Grok to verify exact APK checksum/signature/embedded SHA, disposable native emulator v4.15.10→v4.15.11 in-place upgrade and retention, actual Back/cancel/draft, all three choices and matching/no-applicable-recommendation paths, correct actual setting in History and scoped current grind/recommendation input, one save per submission, and restart persistence. Include combined-mode stopped draft and pressure-only bypass where feasible; no real camera/BLE claims without hardware. Focused QA only; no new implementation or broad re-audit. Owner acceptance of v4.15.11 is not yet approved; v4.15.10 owner approval remains unchanged. External backup restore and signing/Play gates remain open. No deployment or merge authorised.

**Owner initial physical feedback — 2 December 2026:** Owner posted an Android screenshot of the grind confirmation dialog and reported “Success”. Screenshot shows recommended 8-H versus recorded 9-G, three options, no selection, approved neutral copy, and normal portrait dark styling. Dose 18.5 g, yield 23 g and time 18 s visible behind the overlay. Initial owner UI/mismatch feedback positive; exact installed build/footer, selection/save outcome, subsequent recommendation and History readback, matching-path bypass and full physical acceptance are not evidenced by this screenshot. Native independent Grok QA, remaining hardware checks and external backup restoration remain open unless separately evidenced. No additional development requested.

**Independent native QA and PM decision — 2 December 2026 (NZDT):** Read [Grok v4.15.11 report](https://docs.google.com/document/d/1oQqbBNnLksgSDgmefS2B8uL4lFCL7mME/edit) directly. [Evidence ZIP](https://drive.google.com/file/d/19xgG0FDe7xjjimWwM6q7Jn3SXP0ysTpQ/view) linked; PM did not independently inspect ZIP contents or rerun tests. Remote repair HEAD verified as `6e37f094630696d2925040177fc65c25e24b6e58` before this documentation update. QA verified both APK hashes, same debug certificate, versionCode 9→10 and embedded SHA `41342ddfd833ccd03eddff01b1663b418c556c41` on actual Android 16/API 36 KVM emulator. In-place update retained all 10 original synthetic shot IDs and values, two beans, two recipes and complete settings; no onboarding; originals present among 17 final shots. Matching path, mismatch-only dialog on tested paths, no preselection, all three choices, History/current dial, next recommendation and followed attribution, Cancel and actual Android Back draft retention, repeated taps and injected failed shots transaction followed by single successful retry, absent and unspecified-grinder bypass, relaunch persistence and normal portrait layout passed. No P0/P1 observed. Pressure-only bypass and stale recommendation after recipe edit/ageing were not run natively (recipe-stale automated coverage exists); external .dialinbackup restoration unverified. Camera/BLE, combined hardware and other prior physical gates not established by this run. PM accepts independent QA GO for continued owner acceptance; consolidate outstanding §6 checks on v4.15.11 rather than separately testing v4.15.10. Verify owner footer, current History, normal coffee session with real camera/BLE, actual grind persistence and next recommendation, screen awake/reconnection, replay and exports; include pressure-only and stale-recipe bypass in a safe disposable context if practical, without manipulating owner history. No new code cycle solely for unverified cases. Independent restore of exact externally retained backup on isolated compatible installation remains mandatory before signing transition; owner permission for private data. No merge, production PWA deployment, signing change, Play upload, uninstall or wider beta authorised. Earlier pending QA language in this handover is superseded by this decision.
