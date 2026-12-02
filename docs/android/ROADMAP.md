# Espresso Dial-In Android roadmap

Dedicated Android and Google Play roadmap for `feat/capacitor-android-poc`. The starting point is v4.15.4 at `9361daf7775fe2bbac3fdbd4928bf1392a5b4a43`. The existing PWA roadmap continues independently. Android and the PWA use the same React application.

## A1. Android foundation and migration

- **Priority** High.
- **Status** Implemented and automated verified. The owner completed migration of real PWA data on the Galaxy S23 Ultra. Hardware and navigation acceptance are tracked in A5.
- **Dependencies** Capacitor, native BLE plugin, Android WebView, file picker, and compatible debug signing identity for updates. Preserve the existing PWA origin for access to its IndexedDB.
- **Acceptance criteria** Package the existing app for offline startup. Support native BLE, camera, Android Back and file sharing. Verify full-app backup, import and recovery for historical and current records. Verify package ID, version name, incrementing version code, signing and embedded source SHA.
- **Verification evidence** The v4.15.4 release records a signed debug APK and checks for archive v1/v2 and historical schemas 1, 6, 10, 11 and 17. The owner completed the transfer on their phone. The build and migration do not establish camera, scale, or chooser acceptance. [Android POC](POC.md), [v4.15.4 release](V4.15.4-RELEASE.md), [historical audit](HISTORICAL-TRANSFER.md).
- **Next action** Preserve the installed debug app and keep a verified external backup. Rehearse restore independently before considering a change to the Play install. [Signing transition](PLAY-SIGNING.md#protect-existing-android-data)

## A2. Beta diagnostics

- **Priority** High.
- **Status** Implemented and automated verified. Partial owner testing in the v4.15.5 acceptance session.
- **Dependencies** Existing camera and scale state, shot device diagnostics, build metadata, Capacitor share/save bridge and browser file fallback.
- **Acceptance criteria** Open a report from Settings before saving a shot or attach detailed evidence from Shot Profile. Include version, SHA, Android version, device model by opt-in, recent error classes and app/camera/BLE transitions. Keep a bounded local history through restarts. Require preview and consent before sharing or saving.
- **Verification evidence** Vitest checks retention, restart readback, privacy allowlists and sharing outcomes. The Chromium smoke covers no-shot reports, consent, cancellation and local file download. The owner reported that most v4.15.5 beta checks passed. Exact diagnostic cases and delivery outcomes remain to be recorded.
- **Next action** On the Galaxy, cause a real permission denial and a disconnect, reopen the app, review the report, cancel chooser/save, then send a test attachment to a chosen email client.

## A3. Cross-app interoperability

- **Priority** High.
- **Status** Implemented and automated verified for file export and SEP eligibility. Android receiver acceptance pending. Beanconqueror direct import blocked. Visualizer authenticated upload planned separately.
- **Dependencies** Receiving app and its documented version/format, source sample provenance, and valid time alignment for dual tracks.
- **Acceptance criteria** Keep shot JSON and SEP CSV export. Hand eligible SEP files to the Android chooser. Retain original measured points and preserve time alignment and gaps in the source export. Expose a direct import only for fully valid documented data. Review OAuth and token handling before building authenticated uploads.
- **Verification evidence** Tests compare native BLE and web BLE SEP moments, offsets and gaps. Current Beanconqueror and Visualizer contracts were checked. [Interoperability audit and compatibility table](BETA-DATA.md#cross-app-interoperability).
- **Next action** Import a real Galaxy recording through a compatible SEP receiver and check the graph against the original. Revisit Beanconqueror after there is a reliable recorded water-input field.

## A4. Opt-in beta shot contributions

- **Priority** High.
- **Status** Implemented and automated verified. Partial owner testing in the v4.15.5 acceptance session.
- **Dependencies** Saved shots and linked bean data, consent, file sharing, and a separate offline review dataset.
- **Acceptance criteria** Preview and share one, multiple or all saved shots. Include available extraction, grinder, bean, taste, timing and recommendation evidence. Preserve unknown values and sensor provenance. Exclude private free text and media. Provide format compatibility, quality indicators, checksums and possible duplicate flags.
- **Verification evidence** Vitest validates mixed historical/current records, missing measurements and gaps, privacy, simulated sensor exclusion, and cross-export fingerprints. Chromium checks selection and all-shot export without changing stored records. The owner reported broad beta progress, with individual contribution cases and recipient validation still to be recorded. [Contribution format and offline workflow](BETA-DATA.md#contribution-format-v1)
- **Next action** Review the first manually submitted file offline and agree on retention and access before recruiting a wider tester group.

## A5. Physical hardware acceptance

- **Priority** High.
- **Status** One combined extraction and PNG export were observed on the Galaxy S23 Ultra on 24 November 2026 using the installed v4.15.6 debug APK. Repeatability and the source changes for this ticket await a new approved device build.
- **Dependencies** Owner-approved APK build, confirmed debug signing certificate for in-place update, battery/permission checks, secured copy of a verified backup, and real coffee hardware.
- **Acceptance criteria** On the Galaxy, verify Flair 58 front-camera permission, calibration, tracking and pressure capture against the physical gauge. Check pairing, remembered-scale reconnection on entry to a shot, tare and measured weight, flow and auto-stop for each available Timemore, Acaia or Bookoo model. Run BLE with the camera active. Test interruption and recovery after backgrounding, screen lock and force-stop. Check saved shots, diagnostics and verification after relaunch. Run an offline startup, Android Back, orientation and actual chooser/saved-file exercise.
- **Verification evidence** The owner used a Flair 58, the phone camera, a connected Bluetooth scale, a Sette 270Wi and Flight Coffee Thunderbolt beans. Camera pressure tracking and Bluetooth weight recording ran together. Pressure, weight and flow curves persisted in History, and the generated PNG opened. The shot recorded 31.8 g yield and 30.0 s extraction, with an observed 7.8 bar peak and approximately 14.1 s pre-infusion. The dose weighed 18.5 g and saved as 18.0 g. Diagnostics and replay exports produced no accessible file, the report email draft lacked an attachment, and power saving allowed the screen to turn off during preparation.
- **Pending** Verify saved dose and History/PNG/JSON consistency on a repeat shot, repeated combined sessions, disconnect and reconnect stress, restart and background recovery, preparation with Samsung power saving enabled, diagnostic and replay file readability, external JSON and PNG attachment access, and independent `.dialinbackup` restore. Final Android WebView network and privacy-link verification, signed AAB, and Play delivery remain open.
- **Next action** Obtain independent PM review before any new Android build. On the approved Galaxy candidate, record the APK SHA and Android version, and retest preparation, the combined shot, both file pickers, and the History and Settings reporting routes. Open the actual JSON attachment in the selected email app and verify the saved shot ID and description. [Galaxy acceptance checklist](V4.15.5-BETA-ACCEPTANCE.md)

## A6. Google Play preparation

- **Priority** Medium.
- **Status** Preparation underway. Tull Labs confirmed a personal trader account, TullLabs@outlook.com for support/privacy/deletion requests, 90-day report retention and 12-month contribution retention. The [policy](https://jimbook42.github.io/espresso-dialin-privacy/) was published on 18 November 2026 and its URL matches Android Settings in source. Physical acceptance and Play artifacts remain pending.
- **Dependencies** Owner decisions, approved listing assets, secure signing, physical WebView network verification and A5.
- **Acceptance criteria** Draft the listing, current screenshots, privacy policy and support contact. Review Data Safety for existing behavior and third-party SDKs as well as voluntary files shared with chosen recipients. Document camera and nearby-device permission purposes. Check current target API and other Play policies at submission. Rehearse a clean-commit AAB build, Play App Signing and a separately managed upload key, then verify the delivered signing certificate and update path. Track every release by monotonically increasing version code, commit SHA and tester-facing release notes. Prepare internal testing.
- **Verification evidence** The existing Android debug artifact targets API 36. After v4.15.6, the source disables the analytics loader and controls on Android, including when a restored preference is on. The web-bundle regression covers both platforms. Physical WebView network verification is still pending. [Listing and readiness](PLAY-LAUNCH.md) · [Privacy and permissions audit](PLAY-DATA-SAFETY.md)
- **Next action** Confirm account creation and trader details and rehearse the manual privacy process. Verify the published policy link and Android WebView on the signed candidate. Complete camera/BLE acceptance, independent restore, signing and Play install/update gates. [Privacy operations](PLAY-PRIVACY-OPERATIONS.md) · [Remaining owner decisions](PLAY-LAUNCH.md#owner-decision-checklist) · [Signing and release checklist](PLAY-SIGNING.md)

## A7. Closed beta and production

- **Priority** Medium, after A5 and A6.
- **Status** Planned.
- **Dependencies** Device acceptance, internal-track rehearsal, rollout owner, tester cohort, feedback triage, approved privacy disclosures and a sign-off on diagnostic/contribution retention.
- **Acceptance criteria** Recruit and onboard testers with install/update, backup, consent and feedback instructions. Triage issues by build and device, review contributed files offline and rerun web, native and restore regression checks. Require device, migration, signing, privacy and release-note gates for production. Check the requirements for this Play account before starting the closed test. Newer personal accounts covered by Google's rule need at least 12 testers opted in continuously for 14 days before applying for production access. [Google Play testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en).
- **Verification evidence** Tester-ready source workflows and offline format are available in A2 and A4. Track participation, Play access and release decisions when they occur.
- **Next action** Review the [tester onboarding and track plan](PLAY-LAUNCH.md#testing-tracks-and-onboarding), confirm which production-access rule applies to the actual account, and invite the next cohort after internal-track acceptance.

## A8. Grind setting confirmation

- **Status** v4.15.11 debug candidate built from `41342ddfd833ccd03eddff01b1663b418c556c41` on `fix/android-qa-v4159`. Build, signature and automated checks passed.
- **Acceptance criteria** Ask only when the recorded dial differs from an applicable recommendation. Save the confirmed physical setting and use it for the next recommendation. Preserve the unsaved draft on Cancel, Android Back or failed save. Save the shot and update the current dial together.
- **Evidence** Vitest passed 975 tests with four existing skips. All 11 confirmation scenarios passed on web and Android-mode Chromium. Existing recommendation, shot logging and backup checks passed. See the handover for baseline test failures, lint and artifact verification. [Implementation and acceptance details](PM_HANDOVER.md#13-owner-approved-grind-confirmation--2-december-2026)
- **Candidate** versionCode 10, APK SHA-256 `2ea9c5658b8796a470d0f72e69a8eb558c420f7e0e4475eaaa72426001fd781f`. [Google Drive debug APK](https://drive.google.com/file/d/1UdE0xcJ_4u4ce6SQybOcLOJQSqbe0Mrc/view?usp=drivesdk)
- **Next action** Independent Grok QA on a disposable Android emulator, then PM review before owner installation. Galaxy hardware acceptance and independent external backup restore remain open.
