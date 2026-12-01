import { BetaActions } from './beta/BetaActions.jsx';
import { isAndroidApp, saveAndroidFile } from './native/androidShell.js';
import { useAndroidKeepAwake } from './native/useAndroidKeepAwake.js';
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, useEffectEvent } from 'react';
import {
  db,
  generateId,
  calculateRecommendation,
  calculateEffectiveBeanAge,
  getInitialGrindRecommendation,
  getDialRecommendation,
  getIdealFreezeWindow,
  classifyShotOutcome,
  getRecommendationEvidenceContext,
  recipeContextForShot,
  shotMatchesRecipeContext,
  beanIsDecaf,
  decafContextNote,
  getHistoricalRoastBaseline,
  shotEligibleForLearning,
  filterShotsForGrinderLearning,
  filterShotsForGrinderModelLearning,
  shotMatchesGrinderForLearning,
  findLatestShotForBeanAndGrinder,
  KNOWN_ISSUE_REASONS,
  knownIssueReasonLabel,
} from './utils/grinderLogic';
import { useLiveQuery } from 'dexie-react-hooks';
import { useOverlayHistoryClose } from './hooks/useOverlayHistoryClose.js';
import { History, PlusCircle, AlertTriangle, Download, Trash2, ArrowRight, Sun, Moon, BarChart2, Star, Flame, ChevronDown, ChevronUp, Settings, Sliders, Coffee, Play, RotateCcw, Edit2, X, CheckCircle, ClipboardList, Info, Flag, Gauge, Heart } from 'lucide-react';
import { HowItWorksModal } from './components/HowItWorksModal';
import { FinishBeanToast, TOAST_DURATION_MS } from './components/FinishBeanToast.jsx';
import {
  nextActiveBeanIdAfterFinish,
  persistBeanActive,
  persistBeanFinished,
  restoreBeanFromSnapshot,
  snapshotBeanRecord,
} from './utils/beanFinishActions.js';
import {
  readBeansFinishedSectionOpen,
  writeBeansFinishedSectionOpen,
} from './utils/beansFinishedSectionPrefs.js';
import { clearManualShotDraft, readManualShotDraft, writeManualShotDraft } from './utils/manualShotDraft.js';
import { PastBeansList } from './components/PastBeansList.jsx';
import { ShotEngineStatsPanel } from './components/ShotEngineStatsPanel';
import { StandalonePressureRecorder } from './components/StandalonePressureRecorder.jsx';
import { buildStandalonePressureShot, isStandalonePressureShot } from './flairPressureLab/standalonePressureShot.js';
import { createShotDeviceDiagnostics, shotDeviceDiagnosticsForShot } from './scales/shotDeviceDiagnostics.js';
import { isPressureLabEnabled } from './config/pressureLabFlag.js';
import { PressureProfileChart } from './components/PressureProfileChart';
import { ShotTimerWeightReadout } from './components/ShotTimerWeightReadout.jsx';
import { GrinderGrindControls } from './components/GrindControls';
import { GrindConfirmationDialog } from './components/GrindConfirmationDialog.jsx';
import { formatGrindRecommendationSummary } from './utils/grindRecommendationDisplay.js';
import { formatBeanDisplayName, formatBeanRoasterRoastLine } from './utils/beanDisplayName.js';
import { formatLocalCalendarDate } from './utils/localCalendarDate.js';
import {
  formatHistoryShotUserNoteLine,
  formatLastShotUserNoteSuffix,
} from './utils/shotNotesDisplay.js';
import { buildAppDefaultInitialGrindHint } from './utils/initialGrindHint.js';
import {
  CUSTOM_GRINDER_PICKER_ID,
  UNSPECIFIED_GRINDER_ID,
  defaultBrewTemperatureForGrinder,
  formatCurrentGrindLabel,
  formatInitialGrindDisplay,
  formatPreviousGrindLabel,
  formatRecommendedGrindDisplay,
  formatShotGrindForHistory,
  getUiGrinderPresentation,
  grinderPickerValueForSettings,
  resolveActiveGrinderModel,
  isCustomGrinderModel,
  isPresetGrinderModel,
  isSunbeamGrinderModel,
  isNicheZeroGrinderModel,
  NICHE_ZERO_GRINDER_ID,
  listGrinderPickerOptions,
  parseGrindForShotSave,
  persistedSettingsPatchFromRecommendation,
  uiStateFromRecommendedSetting,
} from './grinders/grinderRegistry.js';
import {
  BCG820_GRINDER_ID,
  ENCORE_ESP_GRINDER_ID,
  getPresetGrinderSpec,
  isHeldbackEstimatedPresetId,
} from './grinders/presetGrinders/index.js';
import { PresetGrinderAuxFields } from './components/PresetGrinderAuxFields.jsx';
import {
  defaultPresetGrindValue,
  resolveEffectiveZeroOffsetPresetDial,
} from './grinders/presetGrinders/dial.js';
import {
  beanGrinderStorageKey,
  getGrindUiForBeanGrinder,
  grindUiSnapshotFromControls,
  patchGrindUiForBeanGrinder,
} from './grinders/grindDialByBean.js';
import {
  defaultCustomGrindValue,
  isCustomGrinderFormValid,
  normalizeCustomGrinderProfile,
} from './grinders/customGrinder.js';
import { FirstLaunchWizard } from './components/FirstLaunchWizard.jsx';
import { preferredExperience } from './settings/experiencePreference.js';
import { CustomGrinderForm } from './components/CustomGrinderForm.jsx';
import {
  shouldDeferMainShellForFirstLaunch,
  shouldRenderFirstLaunchWizard,
} from './settings/firstLaunchRenderGate.js';
import { SETTINGS_QUERY_PENDING } from './settings/settingsLiveQuery.js';
import { validateBeanFields, validateRecipeFields, validateShotFields } from './utils/inputValidation.js';
import { writeCachedGlobalSettings } from './settings/settingsLocalCache.js';
import { patchGlobalSettings } from './settings/patchGlobalSettings.js';
import { shotGaugeVisibilityPatch } from './settings/shotScreenLayout.js';
import { grindSettingsRestoreDeps } from './settings/grindSettingsRestoreDeps.js';
import { PwaInstallBanner } from './components/PwaInstallBanner.jsx';
import {
  clearRecommendationCardDisplayHoldPatch,
  getRecommendationCardDisplayHold,
  patchRecommendationCardDisplayHold,
} from './settings/recommendationCardDisplayHold.js';
import { isDevUrlSimScaleActive } from './config/devUrlSimScale.js';
import {
  isSmartScaleIntegrationActive,
  listSmartScalePickerOptions,
  normalizeSmartScaleDeviceId,
  resolveSmartScalePickerValue,
  smartScaleActiveSummary,
} from './settings/scalePreference.js';
import {
  capturePendingGrindState,
  pendingGrindSessionKey,
  resolveGrindControlUiStateWithPending,
} from './grinders/pendingGrindSession.js';
import {
  formatRecFollowedForCsv,
  resolveRecommendationFollowedForSave,
  recommendationForGrindConfirmation,
} from './utils/recommendationFollowed.js';
import { buildLabPressureShotFields } from './flairPressureLab/labPressureShotFields.js';
import {
  buildShotsCsvContent,
  buildShotsCsvRows,
  downloadCsvFile,
  SHOT_CSV_HEADERS,
} from './utils/csvExport.js';
import { importShotsFromCsv } from './utils/csvImport.js';
import {
  inferRecipeTargetsFromShots,
  persistBeanRecipeForBean,
  resolveRecipeForBean,
} from './utils/beanRecipeResolution.js';
import {
  BALANCED_TASTE_PROFILE,
  normalizeTasteProfile,
  tasteProfileDisplayLabel,
  tasteProfileForSave,
  tasteProfilesMatch,
} from './utils/tasteProfile.js';
import { SettingsToggle } from './components/SettingsToggle';
import { smoothFlowGraphs } from './settings/flowGraphPreference.js';
import { smoothPressureGraphs } from './settings/pressureGraphPreference.js';
import { readCachedGrindBootstrapState } from './grinders/grindControlBootstrap.js';
import {
  isShotStartCountdownActive,
  normalizeShotStartCountdown,
  SHOT_START_COUNTDOWN_FLAIR_ONLY,
  SHOT_START_COUNTDOWN_OFF,
  SHOT_START_COUNTDOWN_ON,
} from './settings/shotStartCountdown.js';
import { SHOT_YIELD_SETTLE_MS } from './scales/scaleShotStopSettle.js';
import {
  createFlowEndDetector,
  flowEndAutoStopDisplayEndS,
  FLOW_AUTO_STOP_MAX_SAMPLE_GAP_S,
  flowAutoStopSettings,
  flowAutoStopWinningRule,
  flowEndAutoStopRecordedEndExtractionS,
  flowEndAutoStopShouldFreezeTimer,
  flowEndAutoStopShouldStop,
  flowEndDisplayedAndSavedTimes,
  stepFlowEndDetector,
} from './scales/flowEndAutoStop.js';
import {
  normalizeScaleFlowAutoStopEnabled,
  SCALE_FLOW_AUTO_STOP_ALGORITHM_LEGACY,
  scaleFlowAutoStopLegacyAlgorithm,
} from './settings/scaleFlowAutoStop.js';
import {
  isShotScreenWeightGoalsEnabled,
  SHOT_SCREEN_WEIGHT_GOALS_KEY,
} from './settings/shotScreenWeightGoals.js';
import {
  applyBasketChangeToRecommendation,
  buildBasketAdjustmentBasisRec,
  resolveBasketAdjustmentDirection,
  BASKET_FLOW_FEWER_HOLES,
  BASKET_FLOW_MORE_HOLES,
} from './utils/basketChangeAdjustment.js';
import { BrewGuide } from './components/BrewGuide';
import { BrewGuideIntroModal } from './components/BrewGuideIntroModal';
import { BrewGraduationPrompt } from './components/BrewGraduationPrompt';
import { QuickChecklistCard } from './components/QuickChecklistCard';
import {
  BREW_GUIDANCE_MODES,
  countLoggedShots,
  normalizeBrewGuidanceMode,
  shouldShowBrewGuideIntro,
  shouldShowGraduationPrompt,
  shouldNavigateToBrewAfterFirstBean,
} from './brewGuide/guidance';
import { buildBrewGuideDialPayload } from './brewGuide/grinderBrewGuide.js';
import { brewGuideIntroMachineSettingsLine } from './brewGuide/copy.js';
import { APP_VERSION_LABEL } from './config/appVersion.js';
import { PerfectShotCelebration } from './components/PerfectShotCelebration.jsx';
import {
  isPerfectShot,
  PERFECT_SHOT_CELEBRATION_MS,
  PERFECT_SHOT_RECOMMENDATION_SCROLL_DELAY_MS,
  pickCameo,
} from './utils/perfectShot.js';
import {
  brewRatioOneDecimal,
  formatPerfectShotRatioLabel,
  scrollPerfectShotIntoView,
} from './utils/celebrationOverlap.js';
import { createLogoTapTester, nextLogoTestCelebrationVariant } from './utils/logoTapTester.js';
import { normalizeBrewAccessories } from './brewGuide/steps';
import { formatShotCount } from './utils/shotCountDisplay.js';
import { getAppTheme } from './theme';
import { Analytics } from '@vercel/analytics/react';
import { FeedbackShareDialog } from './components/FeedbackShareDialog.jsx';
import {
  allowUsagePageViews, anonymousUsageEnabled, beforeUsagePageView, recordUsage, usageSensors,
} from './settings/anonymousUsage.js';
import { isVerifiedGaugeCalibration } from './flairPressureLab/gaugeCompatibility.js';
import { HistoryShotChart, ShotProfile } from './components/ShotProfile.jsx';
import { FullAppTransfer } from './transfer/FullAppTransfer.jsx';
import { PortableShotBackup, PortableShotExport } from './components/PortableShotExport.jsx';
import { BeanShotConsistency } from './components/BeanShotConsistency.jsx';
import { saveShotTasteRating, shotTasteRating } from './utils/shotRatings.js';
import { canReferenceShot, readShotSelections, removeDeletedShotSelections, setReferenceShot, toggleFavouriteShot } from './utils/shotSelections.js';
import { hasPhysicalShotChart, savedShotMeasurements } from './utils/shotProfile.js';
import { ShotLabPressureIntegration } from './components/ShotLabPressureIntegration.jsx';
import { ShotLabPressureProvider } from './components/ShotLabPressureContext.jsx';
import { LabShotReplayScreen } from './components/LabShotReplayScreen.jsx';
import {
  loadLastLabShotReplayMeta,
  loadLastLabShotReplayWithBlob,
} from './flairPressureLab/labShotReplayDb.js';
import { exportLabShotFiles } from './flairPressureLab/labShotReplayExport.js';
import { readerStallDiagnosticsForShot } from './flairPressureLab/readerStallDiagnostics.js';
import { LabPressureStartPanel } from './components/LabPressureStartPanel.jsx';
import { LabPreShotDialUnderScale } from './components/LabPreShotDialUnderScale.jsx';
import { LabPressurePreShotConfirm } from './components/LabPressurePreShotConfirm.jsx';
import {
  LAB_CAMERA_PRESSURE_KEY,
  LAB_GAUGE_TAP_CALIBRATION_KEY,
  LAB_PRESSURE_READER_BLOCKER,
  LAB_PRESSURE_READER_KEY,
  LAB_PRESSURE_READER_LEGACY,
  LAB_PRESSURE_READER_SCALE,
  isLabCameraPressureEnabled,
  labGaugeTapCalibrationFromSettings,
} from './settings/labCameraPressure.js';
import { LAB_PRESSURE_CAMERA_PREVIEW_KEY } from './flairPressureLab/shotLabPressureTrust.js';
import { AdaptiveShotScreen } from './components/AdaptiveShotScreen.jsx';
import { isShotScreenLayoutTest } from './config/shotScreenLayoutTest.js';
import { ShotScreenCustomizer } from './components/ShotScreenCustomizer.jsx';
import { isPressureSimAllowed } from './config/pressureSimFlag.js';
import { ScaleTimerControls } from './components/ScaleTimerControls.jsx';
import { WeighingView } from './components/WeighingView.jsx';
import { useTimemoreScale } from './scales/useTimemoreScale.js';
import { isScaleDebugActive, subscribeScaleDebug } from './scales/scaleDebug.js';
import {
  preinfusionAutoEndTargets,
  recipeDefinesPreinfusion,
  recipeUsesTimedPreinfusionAutoEnd,
  shouldAutoEndPreinfusion,
} from './scales/preinfusionAutoEnd.js';

function createDefaultFlairProfile() {
  return {
    preinfusionPressure: '',
    preinfusionTime: '',
    preinfusionEndTrigger: 'manual',
    peakPressure: '',
    peakEndYield: '',
    taperPressure: '',
    taperStartTrigger: 'weight',
  };
}

function createDefaultNewRecipe(grinderModel) {
  return {
    targetDoseG: 18,
    targetYieldG: 36,
    targetTimeMinS: 27,
    targetTimeMaxS: 32,
    brewTemperatureC: defaultBrewTemperatureForGrinder(grinderModel),
    flairProfile: createDefaultFlairProfile(),
  };
}

function recipeFieldDisplayValue(value) {
  if (value === '' || value === null || value === undefined) return '';
  if (typeof value === 'number' && Number.isNaN(value)) return '';
  return value;
}

function sanitizeRecipeFormState(recipe, grinderModel) {
  if (!recipe) return createDefaultNewRecipe(grinderModel);
  const next = { ...recipe };
  for (const key of ['targetDoseG', 'targetYieldG', 'targetTimeMinS', 'targetTimeMaxS', 'brewTemperatureC']) {
    next[key] = recipeFieldDisplayValue(next[key]);
  }
  return next;
}

const EXTRACTION_TIME_COLORS = {
  inRange: { bar: 'bg-[#8a9d72]', dot: 'bg-[#8a9d72]', label: 'text-[#9cb088]' },
  under: { bar: 'bg-[#c88a4b]', dot: 'bg-[#c88a4b]', label: 'text-[#d4a060]' },
  over: { bar: 'bg-[#b86b5c]', dot: 'bg-[#b86b5c]', label: 'text-[#c97868]' },
};

const TASTE_CHART_COLORS = {
  very_sour: 'bg-[#9a8a4a]',
  sour: 'bg-[#c4a04b]',
  balanced: 'bg-[#8a9d72]',
  bitter: 'bg-[#a67c52]',
  very_bitter: 'bg-[#b86b5c]',
};

function extractionTimeStatus(timeS, minT, maxT) {
  const t = Number(timeS) || 0;
  if (t >= minT && t <= maxT) return 'inRange';
  if (t < minT) return 'under';
  return 'over';
}

const EMPTY_SHOT_FIELD_HIGHLIGHTS = { dose: false, yield: false, time: false, taste: false };

const cachedGrindBootstrap = readCachedGrindBootstrapState();

function fieldErrorAttributes(field, error) {
  return {
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${field}-error` : undefined,
  };
}

function FieldError({ field, error }) {
  if (!error) return null;
  return <p id={`${field}-error`} className="text-[11px] text-[#d08080] mt-1 font-semibold">{error}</p>;
}

function shotFieldAttentionClass(active) {
  return active ? 'ring-2 ring-[#c88a4b]/80 taste-attention-pulse' : '';
}

// Keep keyboard navigation inside Settings without changing the existing dialog layout.
function containSettingsTabFocus(event) {
  if (event.key !== 'Tab') return;
  const focusable = Array.from(event.currentTarget.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter((element) => element.getClientRects().length > 0);
  if (!focusable.length) {
    event.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

const SETTINGS_SECTIONS = {
  setup: ['My setup', 'Experience, grinder, pressure camera and scale'],
  brew: ['Brew & Dial-In', 'Brew Guide, pre-infusion and recipe guidance'],
  tracking: ['Tracking & graphs', 'Shot screen, graph smoothing and scale options'],
  data: ['Data & backup', 'Back up, restore, import or export shots'],
  appearance: ['Appearance & app', 'Choose your theme'],
  help: ['Help & diagnostics', 'How the app works, privacy and problem reports'],
};

function observeDialNavigation(nav) {
  if (!nav) return undefined;
  const shell = nav.closest('[data-app-shell]');
  const update = () => {
    const height = nav.getBoundingClientRect().height;
    const rootFont = parseFloat(getComputedStyle(document.documentElement).fontSize);
    shell.style.setProperty('--dial-nav-height', `${height}px`);
    shell.toggleAttribute('data-dial-large-text', rootFont >= 24 || height > 84);
  };
  update();
  const observer = new ResizeObserver(update);
  observer.observe(nav);
  return () => observer.disconnect();
}

function csvImportResultText(result, preview = false) {
  const { imported, skipped, createdBeans, errors, nicheCalibrationNotice } = result;
  const parts = [
    `${preview ? 'Ready to import' : 'Imported'} ${imported} shot${imported === 1 ? '' : 's'}`,
    `${skipped} duplicate${skipped === 1 ? '' : 's'} ${preview ? 'to skip' : 'skipped'}`,
  ];
  if (createdBeans) parts.push(`${preview ? 'will create' : 'created'} ${createdBeans} bean${createdBeans === 1 ? '' : 's'}`);
  if (errors.length) parts.push(`${errors.length} row${errors.length === 1 ? '' : 's'} with errors. ${errors[0].message}`);
  if (!preview && nicheCalibrationNotice) parts.push(nicheCalibrationNotice);
  const summary = parts.join(', ');
  return summary.endsWith('.') ? summary : `${summary}.`;
}

export default function App() {
  const [selectedTab, setSelectedTab] = useState(null);
  const shotBackGuard = useRef(false);
  const armShotBackGuard = useCallback(() => {
    if (shotBackGuard.current) return;
    if (!window.history.state?.shotBackGuard) {
      window.history.pushState({ ...window.history.state, shotBackGuard: true }, '');
    }
    shotBackGuard.current = true;
  }, []);
  useEffect(() => {
    // The in-app Back entry handles ordinary Back. This also covers an explicit
    // reload or a browser action that jumps over multiple history entries.
    const confirmLeave = (event) => {
      if (!shotBackGuard.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', confirmLeave);
    return () => window.removeEventListener('beforeunload', confirmLeave);
  }, []);
  const [darkMode, setDarkMode] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState(null);
  const [settingsSetupOpen, setSettingsSetupOpen] = useState(false);
  const [savingSetup, setSavingSetup] = useState(false);
  const closeFromSectionRef = useRef(false);
  const customGrinderSavedRef = useRef(false);
  const settingsDialogRef = useRef(null);
  useEffect(() => {
    if (!isSettingsOpen) return undefined;
    const previouslyFocused = document.activeElement;
    settingsDialogRef.current?.querySelector('button:not([disabled])')?.focus();
    return () => {
      if (previouslyFocused?.isConnected && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [isSettingsOpen]);
  useEffect(() => {
    const panel = settingsDialogRef.current;
    if (settingsSection) panel?.querySelector('h4[tabindex]')?.focus();
    else panel?.querySelector('button:not([disabled])')?.focus();
  }, [settingsSection, settingsSetupOpen]);
  const [usageSessionOff, setUsageSessionOff] = useState(false);
  const [usageSaving, setUsageSaving] = useState(false);
  const [usageError, setUsageError] = useState(false);
  const [lastSavedShotId, setLastSavedShotId] = useState(null);
  const [shotToShare, setShotToShare] = useState(null);
  const [portableShotId, setPortableShotId] = useState(null);
  const [shotCardOptions, setShotCardOptions] = useState({ brand: true, bean: false, grinder: false, date: false, notes: false, reference: false });
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [expandedShotStatsIds, setExpandedShotStatsIds] = useState(() => new Set());

  const [perfectShotCelebration, setPerfectShotCelebration] = useState(null);
  const [chartType, setChartType] = useState('timeline');

  const [showPastBeans, setShowPastBeans] = useState(true);
  const [finishedSectionOpen, setFinishedSectionOpen] = useState(() => readBeansFinishedSectionOpen());
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [leaderboardFilter, setLeaderboardFilter] = useState('All');

  const beansQuery = useLiveQuery(() => db.beans.toArray(), []);
  const beans = beansQuery || [];
  const recipesQuery = useLiveQuery(() => db.recipes.toArray(), []);
  const recipes = recipesQuery || [];
  const shotsQuery = useLiveQuery(() => db.shots.orderBy('timestamp').reverse().toArray(), []);
  const historyShots = useMemo(() => shotsQuery || [], [shotsQuery]);
  const shotSelections = useLiveQuery(() => readShotSelections(db), []);
  const favouriteIds = useMemo(() => new Set(shotSelections?.favouriteIds), [shotSelections]);
  const referenceShots = useMemo(() => {
    const shotsById = new Map(historyShots.map((shot) => [shot.id, shot]));
    return new Map(shotSelections?.references.map(({ beanId, shotId }) => [beanId, shotsById.get(shotId)]));
  }, [historyShots, shotSelections]);
  const shots = useMemo(() => historyShots.filter((shot) => !isStandalonePressureShot(shot)), [historyShots]);
  const settingsQueryResult = useLiveQuery(() => db.settings.get('global'), [], SETTINGS_QUERY_PENDING);
  const settingsSetting =
    settingsQueryResult === SETTINGS_QUERY_PENDING ? null : (settingsQueryResult ?? null);
  const hasExistingUserData = historyShots.length > 0 || beans.length > 0;
  const showFirstLaunchWizard = shouldRenderFirstLaunchWizard(settingsQueryResult, { hasExistingUserData });
  const firstLaunchDataLoaded = beansQuery !== undefined && recipesQuery !== undefined && shotsQuery !== undefined;
  const usageEnabled = !usageSessionOff
    && anonymousUsageEnabled(settingsQueryResult !== SETTINGS_QUERY_PENDING, settingsSetting, isAndroidApp);
  useLayoutEffect(() => {
    allowUsagePageViews(usageEnabled);
    return () => allowUsagePageViews(false);
  }, [usageEnabled]);
  const experience = preferredExperience(settingsSetting);
  const showPressureTab = experience !== 'brew';
  const activeTab = selectedTab === 'pressure' && !showPressureTab
    ? 'history'
    : experience === 'pressure' && (selectedTab === 'dial' || selectedTab === 'brew' || selectedTab === 'beans')
      ? 'pressure'
      : selectedTab ?? (experience === 'pressure' ? 'pressure' : 'dial');
  const brewGuideEnabled = experience !== 'pressure' && Boolean(settingsSetting?.brewGuideEnabled);
  const brewGuideSetupComplete = Boolean(settingsSetting?.brewGuideSetupComplete);
  const brewGuideAccessories = normalizeBrewAccessories(settingsSetting?.brewGuideAccessories);
  const brewGuidanceMode = normalizeBrewGuidanceMode(settingsSetting?.brewGuideGuidanceMode);
  const loggedShotCount = countLoggedShots(shots);
  const showBrewGuideIntro = brewGuideEnabled && shouldShowBrewGuideIntro(settingsSetting, loggedShotCount);
  const showBrewGraduationPrompt = brewGuideEnabled
    && shouldShowGraduationPrompt(settingsSetting, loggedShotCount);
  const statsForNerdsEnabled = settingsSetting?.statsForNerdsEnabled === true;
  const labCameraPressureEnabled = isLabCameraPressureEnabled(settingsSetting);
  const shotScreenWeightGoalsEnabled = isShotScreenWeightGoalsEnabled(settingsSetting);
  const devUrlSimScaleActive = isDevUrlSimScaleActive();
  const scaleFeatureEnabled = isSmartScaleIntegrationActive(settingsSetting) || devUrlSimScaleActive;
  const shotDiagnosticsRef = useRef(null);
  const timerStartingRef = useRef(null);
  const dialSaveRef = useRef(false);
  const [dialSaving, setDialSaving] = useState(false);
  const [grindConfirmation, setGrindConfirmation] = useState(null);
  const [dialShotPending, setDialShotPending] = useState(false);
  const standaloneCaptureRef = useRef(null);
  const standaloneSaveRef = useRef(false);
  const [pressureState, setPressureState] = useState('idle');
  const [pressureDetails, setPressureDetails] = useState({ name: '', dose: '', yield: '', rating: '', notes: '' });
  const [pressureSaving, setPressureSaving] = useState(false);
  const [pressureError, setPressureError] = useState('');
  const [scaleShotMetrics, setScaleShotMetrics] = useState(null);
  const [labPressureShotMetrics, setLabPressureShotMetrics] = useState(null);
  const labPressureMetricsGetterRef = useRef(() => ({}));
  const [shotCountdownValue, setShotCountdownValue] = useState(null);
  const [timerStartPending, setTimerStartPending] = useState(false);
  const shotCountdownStartOptsRef = useRef(null);
  const [weighingViewOpen, setWeighingViewOpen] = useState(false);
  const [labCalibrateRequest, setLabCalibrateRequest] = useState(0);
  const [labCalibrationOpen, setLabCalibrationOpen] = useState(false);
  const [brewPreparing, setBrewPreparing] = useState(false);
  const [labZeroConfirmOpen, setLabZeroConfirmOpen] = useState(false);
  const labZeroConfirmedSessionRef = useRef(false);
  const labPendingStartOptsRef = useRef(null);
  const labPressureOpenCalibrateRef = useRef(() => {});
  const labShotReplayCommitRef = useRef(null);
  const labShotReplayDiscardRef = useRef(null);
  const [labReplayShotId, setLabReplayShotId] = useState(null);
  const [labReplayOpen, setLabReplayOpen] = useState(false);
  const [labReplayPayload, setLabReplayPayload] = useState(null);
  const [shotExportStatus, setShotExportStatus] = useState(null);
  const exportingShotRef = useRef(false);
  const [scaleDebugLines, setScaleDebugLines] = useState([]);
  const [yieldSettleActive, setYieldSettleActive] = useState(false);
  const [frozenShotWeightG, setFrozenShotWeightG] = useState(null);
  const yieldSettleUserEditedRef = useRef(false);
  const dialYieldSourceRef = useRef(null);
  const yieldSettleTimerRef = useRef(null);
  const activeTabRef = useRef(activeTab);
  const activeBeansCountRef = useRef(0);
  const logoTapTesterRef = useRef(null);
  const clearPerfectShotCelebration = useCallback(() => {
    setPerfectShotCelebration(null);
  }, []);
  const triggerPerfectShotCelebration = useCallback((variant, showYieldRing, snapshot = null) => {
    setPerfectShotCelebration({ variant, showYieldRing, snapshot });
  }, []);
  const [basketChangePromptOpen, setBasketChangePromptOpen] = useState(false);
  const [pendingBasketAdjustment, setPendingBasketAdjustment] = useState(null);
  const appSettings = settingsSetting;

  const [selectedBeanId, setSelectedBeanId] = useState('');
  const [historyFilterBeanId, setHistoryFilterBeanId] = useState('all');
  const [historyFavouritesOnly, setHistoryFavouritesOnly] = useState(false);
  const beanConsistencyRef = useRef(null);
  const [shotSelectionError, setShotSelectionError] = useState('');
  const [finishUndoToast, setFinishUndoToast] = useState(null);
  const finishUndoTimerRef = useRef(null);
  
  // Timer State
  const [timerRunning, setTimerRunning] = useState(false);
  const shotStartedAtRef = useRef(null);
  const [liveChartOriginMs, setLiveChartOriginMs] = useState(null);
  const [brewTimerHost, setBrewTimerHost] = useState(false);
  const [timerTicks, setTimerTicks] = useState(0);
  const timerSeconds = timerTicks / 10;
  const [usePreInfusion, setUsePreInfusion] = useState(false);
  const [preInfusionPhase, setPreInfusionPhase] = useState(false);
  const [preInfusionSeconds, setPreInfusionSeconds] = useState(0);

  // Editing State
  const [isEditingBean, setIsEditingBean] = useState(false);

  const [newBean, setNewBean] = useState({ 
    name: '', 
    roaster: '', 
    roastType: 'Medium', 
    roastDate: '', 
    storageType: 'bag', 
    postThawStorage: 'bag',
    freezeDate: '', 
    thawDate: '',
    thawHistory: [],
    rating: '',
    isFinished: false,
    isDecaf: false
  });
  
  const [newRecipe, setNewRecipe] = useState(() => createDefaultNewRecipe(''));

  const [grinderModel, setGrinderModel] = useState(() => cachedGrindBootstrap?.grinderModel || '');
  const [flairEnabled, setFlairEnabled] = useState(false);

  const [setteMacro, setSetteMacro] = useState(() => cachedGrindBootstrap?.grindUi?.setteMacro ?? 13);
  const [setteMicro, setSetteMicro] = useState(() => cachedGrindBootstrap?.grindUi?.setteMicro ?? 'E');
  const [sunbeamSetting, setSunbeamSetting] = useState(
    () => cachedGrindBootstrap?.grindUi?.sunbeamSetting ?? 15
  );
  const [nicheZeroSetting, setNicheZeroSetting] = useState(
    () => cachedGrindBootstrap?.grindUi?.nicheZeroSetting ?? 15
  );
  const [customGrindValue, setCustomGrindValue] = useState(
    () => cachedGrindBootstrap?.grindUi?.customGrindValue ?? null
  );
  const [wasPurged, setWasPurged] = useState(true);
  const [doseOverride, setDoseOverride] = useState(null);
  const [actualYieldG, setActualYieldG] = useState('');
  const [actualTimeS, setActualTimeS] = useState('');
  const dialHasMeasurements = actualTimeS !== '' || actualYieldG !== '';
  const [tasteProfile, setTasteProfile] = useState('');
  const [shotRating, setShotRating] = useState(null);
  const [notes, setNotes] = useState('');
  const [excludeFromLearning, setExcludeFromLearning] = useState(false);
  const [knownIssueReason, setKnownIssueReason] = useState('puck_prep');
  const manualDraftId = useRef(null);

  const doseInputRef = useRef(null);
  const timeInputRef = useRef(null);
  const yieldInputRef = useRef(null);
  const notesCardRef = useRef(null);
  const tasteInputRef = useRef(null);
  const actualDoseGRef = useRef('');
  const actualYieldGRef = useRef(actualYieldG);
  const recommendationRef = useRef(null);
  const grindSettingsRef = useRef(null);
  const flairPressureProfileRef = useRef(null);
  const pendingFocusFlairProfileRef = useRef(false);
  const pendingGrindByKeyRef = useRef({});
  const lastSeenPersistedGrindByKeyRef = useRef({});
  const brewTempDefaultRef = useRef('');
  const syncedSettingsCustomGrinderRef = useRef('');
  const [validationError, setValidationError] = useState('');
  const [beanFieldErrors, setBeanFieldErrors] = useState({});
  const [beanSaveError, setBeanSaveError] = useState('');
  const [applyRecConfirmation, setApplyRecConfirmation] = useState('');
  const [csvImportSummary, setCsvImportSummary] = useState('');
  const [csvImportPreview, setCsvImportPreview] = useState(null);
  const [csvBusy, setCsvBusy] = useState(false);
  const [highlightGrind, setHighlightGrind] = useState(false);
  const [shotFieldHighlights, setShotFieldHighlights] = useState(EMPTY_SHOT_FIELD_HIGHLIGHTS);
  const [settingsGrinderPickerValue, setSettingsGrinderPickerValue] = useState('');
  const [settingsCustomGrinderDraft, setSettingsCustomGrinderDraft] = useState(null);
  const [customGrinderDraftDirty, setCustomGrinderDraftDirty] = useState(false);
  const [savingCustomGrinder, setSavingCustomGrinder] = useState(false);
  const [customGrinderSaveFailed, setCustomGrinderSaveFailed] = useState(false);
  const lastPersistedGrinderModelRef = useRef(null);
  const [brewAccessoriesOpenRequest, setBrewAccessoriesOpenRequest] = useState(0);
  const [brewAccessoriesReturnTo, setBrewAccessoriesReturnTo] = useState('brew');

  useEffect(() => {
    if (settingsSetting?.id === 'global') {
      writeCachedGlobalSettings(settingsSetting);
    }
  }, [settingsSetting]);

  useEffect(() => {
    if (settingsSetting) {
      queueMicrotask(() => {
      const persistedGrinderModel = settingsSetting.grinderModel;
      const grinderModelChanged =
        lastPersistedGrinderModelRef.current === null
        || persistedGrinderModel !== lastPersistedGrinderModelRef.current;
      let grinderModelFromSettings =
        grinderModel || resolveActiveGrinderModel(settingsSetting);
      if (grinderModelChanged) {
        lastPersistedGrinderModelRef.current = persistedGrinderModel;
        grinderModelFromSettings =
          persistedGrinderModel !== null
          && persistedGrinderModel !== undefined
          && persistedGrinderModel !== ''
            ? persistedGrinderModel
            : resolveActiveGrinderModel(settingsSetting);
        if (grinderModelFromSettings) {
          setGrinderModel(grinderModelFromSettings);
        }
      }
      if (grinderModelFromSettings && !isEditingBean && brewTempDefaultRef.current !== grinderModelFromSettings) {
        brewTempDefaultRef.current = grinderModelFromSettings;
        const nextTemp = defaultBrewTemperatureForGrinder(grinderModelFromSettings);
        setNewRecipe((prev) => {
          const current = prev.brewTemperatureC;
          const isUnset = current === '' || current === null || current === undefined;
          const isFactoryDefault = current === 92 || current === 93;
          if (!isUnset && !isFactoryDefault) return prev;
          return current === nextTemp ? prev : { ...prev, brewTemperatureC: nextTemp };
        });
      }
      if (settingsSetting.flairEnabled !== undefined) setFlairEnabled(settingsSetting.flairEnabled);
      if (settingsSetting.preInfusionEnabled !== undefined) setUsePreInfusion(settingsSetting.preInfusionEnabled);
      if (settingsSetting.darkMode !== undefined) setDarkMode(settingsSetting.darkMode);
      if (isCustomGrinderModel(grinderModelFromSettings, settingsSetting)) {
        if (syncedSettingsCustomGrinderRef.current !== grinderModelFromSettings) {
          syncedSettingsCustomGrinderRef.current = grinderModelFromSettings;
        }
      }
      });
    }
  }, [settingsSetting, isEditingBean]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    document.body.style.backgroundColor = darkMode ? '#121110' : '#ebe6dc';
    document.body.style.color = darkMode ? '#f5f2eb' : '#2a261f';
  }, [darkMode]);

  useEffect(() => {
    logoTapTesterRef.current = createLogoTapTester({
      onTrigger: () => {
        const variant = nextLogoTestCelebrationVariant();
        const showYieldRing =
          activeTabRef.current === 'dial' && activeBeansCountRef.current > 0;
        const dose = parseFloat(actualDoseGRef.current);
        const yld = parseFloat(actualYieldGRef.current);
        const snapshot =
          showYieldRing && Number.isFinite(dose) && Number.isFinite(yld) && yld > 0
            ? { doseG: dose, yieldG: yld }
            : null;
        triggerPerfectShotCelebration(variant, showYieldRing, snapshot);
      },
    });
  }, [triggerPerfectShotCelebration]);

  useEffect(() => {
    if (!perfectShotCelebration) return undefined;
    const reduced =
      typeof window !== 'undefined'
      && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    queueMicrotask(() => {
      scrollPerfectShotIntoView({
        yieldEl: yieldInputRef.current,
        notesEl: notesCardRef.current,
        reducedMotion: reduced,
      });
    });
    return undefined;
  }, [perfectShotCelebration]);

  const activeBeansList = beans.filter(b => !b?.isFinished);
  activeTabRef.current = activeTab;
  activeBeansCountRef.current = activeBeansList.length;
  const effectiveBeanId = (() => {
    if (selectedBeanId && beans.some((b) => b.id === selectedBeanId)) return selectedBeanId;
    const remembered = settingsSetting?.lastSelectedBeanId;
    if (remembered) {
      const match =
        beans.find((b) => b.id === remembered && !b?.isFinished)
        || beans.find((b) => b.id === remembered);
      if (match) return match.id;
    }
    return activeBeansList[0]?.id || beans[0]?.id || '';
  })();
  const activeBean = beans.find(b => b.id === effectiveBeanId) || activeBeansList[0] || beans[0];
  const beanShots = shots.filter(s => s.beanId === activeBean?.id);
  const storedRecipe = recipes.find(r => r.beanId === activeBean?.id);
  const activeRecipe = resolveRecipeForBean(activeBean, storedRecipe, beanShots, grinderModel);
  const actualDoseG = doseOverride && doseOverride.beanId === activeBean?.id
    ? doseOverride.value
    : recipesQuery === undefined ? '' : activeRecipe.targetDoseG ?? '';
  useEffect(() => {
    actualDoseGRef.current = actualDoseG;
    actualYieldGRef.current = actualYieldG;
  }, [actualDoseG, actualYieldG]);
  const lastLoggedShot = findLatestShotForBeanAndGrinder(shots, activeBean?.id, grinderModel);
  const lastLearningShot = activeBean && grinderModel
    ? shots.find(
        (s) =>
          s.beanId === activeBean.id
          && shotEligibleForLearning(s)
          && shotMatchesGrinderForLearning(s, grinderModel)
      )
    : null;

  const scaleRecipePreinfusion =
    flairEnabled && recipeDefinesPreinfusion(activeRecipe?.flairProfile);
  const hookUsePreInfusion = usePreInfusion || (scaleFeatureEnabled && scaleRecipePreinfusion);

  const [liveWorkflowEntry, setLiveWorkflowEntry] = useState(0);
  const smoothFlow = smoothFlowGraphs(settingsSetting);
  const smoothPressure = smoothPressureGraphs(settingsSetting);
  const timemoreScale = useTimemoreScale({
    smoothFlow,
    liveWorkflowEntry,
    liveWorkflowActive: !isSettingsOpen && (activeTab === 'dial' || activeTab === 'pressure' || activeTab === 'brew'),
    shotLocked: timerRunning || timerStartPending || shotCountdownValue != null
      || yieldSettleActive || dialShotPending || pressureState !== 'idle',
    enabled: scaleFeatureEnabled,
    scaleDeviceId: normalizeSmartScaleDeviceId(settingsSetting?.smartScaleDeviceId),
    targetYieldG: activeTab === 'pressure' ? null : activeRecipe?.targetYieldG || 36,
    usePreInfusion: hookUsePreInfusion && activeTab !== 'pressure',
    diagnosticsRef: shotDiagnosticsRef,
    preInfusionDurationS: hookUsePreInfusion
      ? Number(activeRecipe?.flairProfile?.preinfusionTime) || 12
      : 0,
  });

  const preparationSurface = labCameraPressureEnabled && !showFirstLaunchWizard
    && (activeTab === 'pressure' || (activeTab === 'dial' && activeBeansList.length > 0)
      || (activeTab === 'brew' && brewPreparing));
  const recordingOrSetup = timerRunning || pressureState === 'recording'
    || timerStartPending || shotCountdownValue != null || yieldSettleActive
    || weighingViewOpen || labCalibrationOpen || labZeroConfirmOpen;
  useAndroidKeepAwake({
    active: recordingOrSetup,
    preparationKey: preparationSurface ? `${activeTab}:${liveWorkflowEntry}` : null,
    canPrepare: preparationSurface && !isSettingsOpen && !recordingOrSetup
      && (activeTab !== 'dial' || (!dialShotPending && !dialHasMeasurements))
      && (activeTab !== 'pressure' || pressureState === 'idle'),
  });

  const preinfusionScaleCtx = {
    scaleFeatureEnabled,
    scaleConnected: timemoreScale.isConnected,
  };
  const flairTimedPreinfusionAuto =
    recipeUsesTimedPreinfusionAutoEnd(activeRecipe?.flairProfile, flairEnabled, preinfusionScaleCtx);
  const timerUsePreInfusion =
    activeTab !== 'pressure' && (usePreInfusion
    || (timemoreScale.isConnected && scaleRecipePreinfusion)
    || flairTimedPreinfusionAuto);
  const scaleAutoEndPreinfusionRef = useRef(false);
  const flowAutoStopDetectorRef = useRef(createFlowEndDetector());
  const flowAutoStopAppliedRef = useRef(0);
  const flowAutoStopLastTRef = useRef(null);
  const flowAutoStopEpochRef = useRef(-1);
  const [flowAutoStopTimerFrozen, setFlowAutoStopTimerFrozen] = useState(false);
  const [brewGuideTimerActive, setBrewGuideTimerActive] = useState(false);
  const brewGuideTimerActiveRef = useRef(false);
  const syncBrewGuideTimerActive = useCallback((active) => {
    brewGuideTimerActiveRef.current = active;
    setBrewGuideTimerActive(active);
  }, []);
  const flowChartTimeOffsetSec = liveChartOriginMs != null && timemoreScale.displayFlowOriginMs != null
    ? (timemoreScale.displayFlowOriginMs - liveChartOriginMs) / 1000 : 0;
  const scaleLiveFlowOnProfile =
    scaleFeatureEnabled && timemoreScale.isConnected && timerRunning
      ? timemoreScale.displayFlowSeries
      : null;
  const alignedLiveFlow = useMemo(() => scaleLiveFlowOnProfile?.map((point) => ({
    ...point, tS: point.tS + flowChartTimeOffsetSec,
  })), [scaleLiveFlowOnProfile, flowChartTimeOffsetSec]);

  useEffect(() => {
    if (weighingViewOpen && !timemoreScale.isConnected) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- close weighing view when scale drops
      setWeighingViewOpen(false);
    }
  }, [weighingViewOpen, timemoreScale.isConnected]);

  useEffect(() => {
    if (!isScaleDebugActive()) return undefined;
    return subscribeScaleDebug(setScaleDebugLines);
  }, []);

  const brewRatio = actualDoseG > 0 && actualYieldG > 0 ? (parseFloat(actualYieldG) / parseFloat(actualDoseG)).toFixed(1) : '0.0';
  const perfectShotSnapshot = perfectShotCelebration?.snapshot;
  const perfectShotYieldRing = Boolean(perfectShotCelebration?.showYieldRing);
  const yieldTileCelebrating = perfectShotYieldRing && perfectShotSnapshot;
  const yieldDisplayValue = yieldTileCelebrating
    ? perfectShotSnapshot.yieldG
    : actualYieldG;
  const yieldRatioLine = yieldTileCelebrating
    ? formatPerfectShotRatioLabel(
        brewRatioOneDecimal(perfectShotSnapshot.doseG, perfectShotSnapshot.yieldG),
      )
    : `1:${brewRatio}`;

  // Timer Logic (0.1s resolution for mobile fullscreen display)
  const elapsedShotTicks = useCallback(() => shotStartedAtRef.current == null
    ? 0 : Math.floor((performance.now() - shotStartedAtRef.current) / 100), []);

  useEffect(() => {
    if (!timerRunning || flowAutoStopTimerFrozen) return undefined;
    const interval = setInterval(() => {
      if (shotStartedAtRef.current != null) setTimerTicks(elapsedShotTicks());
    }, 100);
    return () => clearInterval(interval);
  }, [timerRunning, flowAutoStopTimerFrozen, elapsedShotTicks]);

  const resetFlowAutoStop = useCallback(() => {
    const series = timemoreScale.liveFlowSeries;
    flowAutoStopDetectorRef.current = createFlowEndDetector();
    flowAutoStopAppliedRef.current = series.length;
    flowAutoStopLastTRef.current = series.length ? series[series.length - 1].tS : null;
    flowAutoStopEpochRef.current = timemoreScale.flowSeriesEpoch;
    setFlowAutoStopTimerFrozen(false);
  }, [timemoreScale]);

  useEffect(() => {
    if (!timerRunning || !preInfusionPhase) {
      if (!timerRunning) scaleAutoEndPreinfusionRef.current = false;
      return;
    }
    if (!timerUsePreInfusion) return;
    const scaleConnected = timemoreScale.isConnected;
    const targets = preinfusionAutoEndTargets(activeRecipe?.flairProfile, preinfusionScaleCtx);
    if (targets.trigger === 'manual') return;
    if (targets.trigger === 'weight' && !scaleConnected) return;
    if (targets.trigger === 'weight' && !timemoreScale.weightTriggersPrimed) return;
    if (targets.timeS == null && targets.weightG == null) return;
    if (scaleAutoEndPreinfusionRef.current) return;
    if (
      !shouldAutoEndPreinfusion(targets, {
        preInfusionElapsedS: timerSeconds,
        liveRelativeWeightG: timemoreScale.liveRelativeWeightG,
      })
    ) {
      return;
    }
    scaleAutoEndPreinfusionRef.current = true;
    shotDiagnosticsRef.current?.extractionPhaseStart();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- auto end at recipe time/weight
    setPreInfusionSeconds(timerSeconds);
    setPreInfusionPhase(false);
    if (scaleConnected) {
      void timemoreScale.notifyPreInfusionEnded();
    }
  }, [
    timerRunning,
    preInfusionPhase,
    timerSeconds,
    timemoreScale.isConnected,
    timemoreScale.liveRelativeWeightG,
    timemoreScale.weightTriggersPrimed,
    timerUsePreInfusion,
    preinfusionScaleCtx,
    activeRecipe?.flairProfile,
    scaleFeatureEnabled,
    timemoreScale,
  ]);

  const formatTime = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const formatTimerLive = (totalSeconds) => {
    const whole = Math.floor(totalSeconds);
    const mins = Math.floor(whole / 60);
    const secs = whole % 60;
    const tenths = Math.floor((totalSeconds - whole) * 10);
    if (mins > 0) {
      return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
    }
    return `0:${String(secs).padStart(2, '0')}.${tenths}`;
  };

  const prepareShotDiagnostics = useCallback(() => {
    const trace = createShotDeviceDiagnostics(flowAutoStopSettings(
      normalizeScaleFlowAutoStopEnabled(settingsSetting?.scaleFlowAutoStopEnabled),
      scaleFlowAutoStopLegacyAlgorithm(settingsSetting),
    ));
    shotDiagnosticsRef.current = trace;
    timemoreScale.recordScaleConnection();
    return trace;
  }, [settingsSetting, timemoreScale]);

  const handleStartTimer = useCallback(async ({ fromBrewGuide = false, tareAlreadyDone = false, standalone = false } = {}) => {
    if (timerStartingRef.current || shotStartedAtRef.current != null || yieldSettleTimerRef.current) return;
    armShotBackGuard();
    const start = { fromBrewGuide, cancelled: false };
    timerStartingRef.current = start;
    setTimerStartPending(true);
    if (!fromBrewGuide && !standalone) setDialShotPending(true);
    if (!tareAlreadyDone || !shotDiagnosticsRef.current) prepareShotDiagnostics();
    setWeighingViewOpen(false);
    if (fromBrewGuide) syncBrewGuideTimerActive(true);
    else syncBrewGuideTimerActive(false);
    scaleAutoEndPreinfusionRef.current = false;
    resetFlowAutoStop();
    setFrozenShotWeightG(null);
    setTimerTicks(0);
    setPreInfusionSeconds(0);
    setScaleShotMetrics(null);
    try {
      await timemoreScale.notifyShotStarted({ tareAlreadyDone, skipPreInfusion: standalone });
    } catch {
      if (!start.cancelled) shotDiagnosticsRef.current?.event('scale-timer-start-failed');
    }
    if (start.cancelled) {
      // Scale preparation can send a start command after the user cancels.
      // Keep other starts out until this attempt has stopped its scale session.
      try {
        await timemoreScale.notifyShotCancelled();
      } finally {
        timerStartingRef.current = null;
      }
      return;
    }
    timerStartingRef.current = null;
    setTimerStartPending(false);
    setLabPressureShotMetrics(null);
    if (timerUsePreInfusion) setPreInfusionPhase(true);
    else setPreInfusionPhase(false);
    shotStartedAtRef.current = performance.now();
    const wallMs = Date.now();
    setLiveChartOriginMs(wallMs);
    shotDiagnosticsRef.current?.start(wallMs, shotStartedAtRef.current);
    if (!timerUsePreInfusion) shotDiagnosticsRef.current?.extractionPhaseStart(wallMs);
    if (standalone) {
      standaloneCaptureRef.current = { id: crypto.randomUUID(), timestamp: new Date(wallMs).toISOString() };
      setPressureState('recording');
    }
    setTimerRunning(true);
  }, [armShotBackGuard, prepareShotDiagnostics, resetFlowAutoStop, syncBrewGuideTimerActive, timerUsePreInfusion, timemoreScale]);

  const cancelShotStart = useCallback(() => {
    const opts = shotCountdownStartOptsRef.current;
    const start = timerStartingRef.current;
    setShotCountdownValue(null);
    setTimerStartPending(false);
    shotCountdownStartOptsRef.current = null;
    if (opts || start) shotDiagnosticsRef.current = null;
    if (start) start.cancelled = true;
    else if (timemoreScale.isConnected) {
      void timemoreScale.notifyShotCancelled();
    }
    if (opts?.fromBrewGuide || start?.fromBrewGuide) {
      syncBrewGuideTimerActive(false);
      scaleAutoEndPreinfusionRef.current = false;
      setTimerRunning(false);
      setTimerTicks(0);
      setPreInfusionSeconds(0);
      setPreInfusionPhase(false);
    }
  }, [timemoreScale, syncBrewGuideTimerActive]);

  const releaseBrewGuideTimer = useCallback(() => {
    if (!brewGuideTimerActiveRef.current) return;
    shotDiagnosticsRef.current = null;
    cancelShotStart();
    syncBrewGuideTimerActive(false);
    scaleAutoEndPreinfusionRef.current = false;
    shotStartedAtRef.current = null;
    setTimerRunning(false);
    setTimerTicks(0);
    setPreInfusionSeconds(0);
    setPreInfusionPhase(false);
  }, [cancelShotStart, syncBrewGuideTimerActive]);

  const requestStartTimer = useCallback(
    (opts = {}) => {
      if (shotCountdownStartOptsRef.current || timerStartingRef.current
        || shotStartedAtRef.current != null || yieldSettleTimerRef.current) return false;
      const useCountdown = isShotStartCountdownActive(
        appSettings?.shotStartCountdown,
        flairEnabled
      );
      if (!useCountdown) {
        void handleStartTimer(opts);
        return true;
      }
      armShotBackGuard();
      if (opts.fromBrewGuide) {
        syncBrewGuideTimerActive(true);
        scaleAutoEndPreinfusionRef.current = false;
        setTimerRunning(false);
        setTimerTicks(0);
        setPreInfusionSeconds(0);
        setPreInfusionPhase(false);
      }
      prepareShotDiagnostics().event('countdown-started');
      shotCountdownStartOptsRef.current = opts;
      setShotCountdownValue(3);
      if (timemoreScale.isConnected) {
        void timemoreScale.notifyShotCountdownPrepare();
      }
      return true;
    },
    [appSettings?.shotStartCountdown, flairEnabled, timemoreScale,
      armShotBackGuard, handleStartTimer, prepareShotDiagnostics, syncBrewGuideTimerActive]
  );

  useEffect(() => {
    if (shotCountdownValue == null) return undefined;
    if (shotCountdownValue <= 0) {
      const opts = shotCountdownStartOptsRef.current;
      shotCountdownStartOptsRef.current = null;
      setShotCountdownValue(null);
      if (opts) void handleStartTimer({ ...opts, tareAlreadyDone: true });
      return undefined;
    }
    const tick = window.setTimeout(() => {
      setShotCountdownValue((v) => (v != null && v > 0 ? v - 1 : v));
    }, 1000);
    return () => window.clearTimeout(tick);
  }, [shotCountdownValue]);

  const handleEndPreInfusion = () => {
    shotDiagnosticsRef.current?.extractionPhaseStart();
    setPreInfusionSeconds(elapsedShotTicks() / 10);
    setPreInfusionPhase(false);
    if (timemoreScale.isConnected) {
      void timemoreScale.notifyPreInfusionEnded();
    }
  };

  const clearYieldSettleTimer = useCallback(() => {
    if (yieldSettleTimerRef.current) {
      window.clearTimeout(yieldSettleTimerRef.current);
      yieldSettleTimerRef.current = null;
    }
  }, []);

  const persistManualShotFields = (edit) => {
    if (!activeBean || dialSaveRef.current || standaloneCaptureRef.current) return;
    const fields = {
      time: String(actualTimeS), yieldG: String(actualYieldG), dose: String(actualDoseG),
      taste: tasteProfile, rating: shotRating, notes, excludeFromLearning, knownIssueReason,
      ...edit,
    };
    if (!fields.time && !fields.yieldG) {
      clearManualShotDraft(manualDraftId.current);
      manualDraftId.current = null;
      return;
    }
    manualDraftId.current ??= generateId();
    writeManualShotDraft({ ...fields, id: manualDraftId.current, beanId: activeBean.id });
    armShotBackGuard();
  };
  const persistAutoStopTime = useEffectEvent((time) => persistManualShotFields({ time: String(time) }));

  const applyMeasuredShotYield = useCallback((yieldG) => {
    if (standaloneCaptureRef.current) {
      if (yieldG != null) setPressureDetails((details) => details.yield ? details
        : { ...details, yield: String(yieldG), yieldSource: 'scale' });
    } else if (yieldG != null && yieldG > 0) {
      dialYieldSourceRef.current = 'scale';
      setActualYieldG(String(yieldG));
    }
  }, []);

  const finalizeYieldSettle = useCallback(() => {
    clearYieldSettleTimer();
    setYieldSettleActive(false);
    const { yieldG, metrics } = timemoreScale.finalizeShotYieldSettle();
    shotDiagnosticsRef.current?.event('yield-settlement-completed', { measuredYieldG: yieldG });
    shotDiagnosticsRef.current?.freeze({ settled: true, yieldG });
    if (standaloneCaptureRef.current) applyMeasuredShotYield(yieldG);
    if (!yieldSettleUserEditedRef.current && yieldG != null && yieldG > 0) {
      if (!standaloneCaptureRef.current) applyMeasuredShotYield(yieldG);
      setFrozenShotWeightG(yieldG);
    } else {
      setFrozenShotWeightG(null);
    }
    setScaleShotMetrics(metrics);
    yieldSettleUserEditedRef.current = false;
  }, [clearYieldSettleTimer, timemoreScale, applyMeasuredShotYield]);

  const settleShot = useCallback(() => {
    clearYieldSettleTimer();
    yieldSettleUserEditedRef.current = false;
    const began = timemoreScale.notifyShotYieldSettleBegin();
    if (began) {
      setYieldSettleActive(true);
      yieldSettleTimerRef.current = window.setTimeout(finalizeYieldSettle, SHOT_YIELD_SETTLE_MS);
    } else {
      const { yieldG, metrics } = timemoreScale.notifyShotStopped();
      applyMeasuredShotYield(yieldG);
      setScaleShotMetrics(metrics);
      shotDiagnosticsRef.current?.freeze({ settled: false, yieldG });
    }
  }, [clearYieldSettleTimer, timemoreScale, finalizeYieldSettle, applyMeasuredShotYield]);

  // A candidate can hold the display only while the scale is still sending samples.
  useEffect(() => {
    if (!timerRunning || !flowAutoStopTimerFrozen) return undefined;
    const release = () => {
      if (shotStartedAtRef.current == null) return;
      shotDiagnosticsRef.current?.event('display-timer-resumed');
      setTimerTicks(elapsedShotTicks());
      setFlowAutoStopTimerFrozen(false);
    };
    if (!timemoreScale.isConnected || !normalizeScaleFlowAutoStopEnabled(settingsSetting?.scaleFlowAutoStopEnabled)) {
      release();
      return undefined;
    }
    const timeout = window.setTimeout(release, FLOW_AUTO_STOP_MAX_SAMPLE_GAP_S * 1000);
    return () => window.clearTimeout(timeout);
  }, [timerRunning, flowAutoStopTimerFrozen, timemoreScale.isConnected,
    timemoreScale.liveFlowSeries, settingsSetting?.scaleFlowAutoStopEnabled, elapsedShotTicks]);

  useEffect(() => {
    if (
      !timerRunning
      || shotStartedAtRef.current == null
      || !timemoreScale.isConnected
      || !normalizeScaleFlowAutoStopEnabled(settingsSetting?.scaleFlowAutoStopEnabled)
    ) {
      if (!timerRunning) {
        flowAutoStopDetectorRef.current = createFlowEndDetector();
        flowAutoStopAppliedRef.current = 0;
        flowAutoStopLastTRef.current = null;
        setFlowAutoStopTimerFrozen(false);
      }
      return;
    }
    const series = timemoreScale.liveFlowSeries;
    const flowEpoch = timemoreScale.flowSeriesEpoch;
    if (flowAutoStopEpochRef.current !== flowEpoch) {
      flowAutoStopDetectorRef.current = createFlowEndDetector();
      flowAutoStopAppliedRef.current = 0;
      flowAutoStopLastTRef.current = null;
      flowAutoStopEpochRef.current = flowEpoch;
    }
    if (!series.length) return;

    const legacyMode = scaleFlowAutoStopLegacyAlgorithm(settingsSetting);
    let applied = flowAutoStopAppliedRef.current;
    const lastT = flowAutoStopLastTRef.current;
    const prefixOk = applied > 0
      && applied <= series.length
      && series[applied - 1]?.tS === lastT;
    let detector = flowAutoStopDetectorRef.current;
    if (!prefixOk) {
      detector = createFlowEndDetector();
      applied = 0;
    }
    if (applied === series.length) return;
    for (let i = applied; i < series.length; i += 1) {
      detector = stepFlowEndDetector(detector, series[i], {
        enabled: true,
        legacyMode,
        preinfusionActive: preInfusionPhase,
        extractionActive: !preInfusionPhase,
        observe: shotDiagnosticsRef.current?.detector,
      });
    }
    flowAutoStopDetectorRef.current = detector;
    flowAutoStopAppliedRef.current = series.length;
    flowAutoStopLastTRef.current = series[series.length - 1].tS;

    const autoState = detector.auto;
    const timesFor = (endS) => flowEndDisplayedAndSavedTimes(endS, {
      includePreInfusion: timerUsePreInfusion,
      preInfusionSeconds,
    });
    if (flowEndAutoStopShouldFreezeTimer(autoState)) {
      const endExtractionS = flowEndAutoStopDisplayEndS(autoState);
      if (endExtractionS != null) {
        if (!flowAutoStopTimerFrozen) shotDiagnosticsRef.current?.event('display-timer-frozen');
        setFlowAutoStopTimerFrozen(true);
        setTimerTicks(timesFor(endExtractionS).displayedTicks);
      }
    } else if (flowAutoStopTimerFrozen && !flowEndAutoStopShouldStop(autoState)) {
      shotDiagnosticsRef.current?.event('display-timer-resumed');
      setFlowAutoStopTimerFrozen(false);
      setTimerTicks(elapsedShotTicks());
    }

    if (!flowEndAutoStopShouldStop(autoState)) return;

    const endExtractionS = flowEndAutoStopRecordedEndExtractionS(autoState);
    if (endExtractionS == null) return;
    shotDiagnosticsRef.current?.stop({
      mode: 'automatic', rule: flowAutoStopWinningRule(autoState),
      endExtractionS, monotonicMs: performance.now(),
    });
    shotStartedAtRef.current = null;
    resetFlowAutoStop();

    if (labCameraPressureEnabled) {
      try {
        const labMetrics = labPressureMetricsGetterRef.current?.() ?? {};
        setLabPressureShotMetrics(labMetrics);
      } catch {
        setLabPressureShotMetrics(null);
      }
    }
    setTimerRunning(false);
    const shotTimes = flowEndDisplayedAndSavedTimes(endExtractionS, {
      includePreInfusion: timerUsePreInfusion,
      preInfusionSeconds,
    });
    setActualTimeS(shotTimes.savedExtractionS);
    persistAutoStopTime(shotTimes.savedExtractionS);
    setTimerTicks(shotTimes.displayedTicks);
    if (standaloneCaptureRef.current) setPressureState('review');
    settleShot();
  }, [
    timerRunning,
    preInfusionPhase,
    timerUsePreInfusion,
    preInfusionSeconds,
    timemoreScale.isConnected,
    timemoreScale.liveFlowSeries,
    timemoreScale.flowSeriesEpoch,
    flowAutoStopTimerFrozen,
    settingsSetting?.scaleFlowAutoStopEnabled,
    settingsSetting?.scaleFlowAutoStopAlgorithm,
    timemoreScale,
    resetFlowAutoStop,
    settleShot,
    labCameraPressureEnabled,
    elapsedShotTicks,
  ]);

  const handleStopTimer = () => {
    if (shotStartedAtRef.current == null) return null;
    const stoppedAt = performance.now();
    const stoppedTicks = elapsedShotTicks();
    const pendingEndS = timemoreScale.isConnected
      ? flowEndAutoStopDisplayEndS(flowAutoStopDetectorRef.current.auto) : null;
    shotDiagnosticsRef.current?.stop({
      mode: 'manual', rule: 'manual', monotonicMs: stoppedAt,
      pendingCandidate: pendingEndS == null ? 'none' : 'rejected',
      pendingEndExtractionS: pendingEndS,
    });
    shotStartedAtRef.current = null;
    resetFlowAutoStop();
    if (labCameraPressureEnabled) {
      try {
        const labMetrics = labPressureMetricsGetterRef.current?.() ?? {};
        setLabPressureShotMetrics(labMetrics);
      } catch {
        setLabPressureShotMetrics(null);
      }
    }
    setTimerRunning(false);
    setTimerTicks(stoppedTicks);
    let extractionTicks = stoppedTicks;
    if (timerUsePreInfusion && !preInfusionPhase) {
      extractionTicks = Math.max(0, stoppedTicks - Math.round(preInfusionSeconds * 10));
    }
    const rounded = Math.round(extractionTicks / 10);
    setActualTimeS(rounded);
    persistManualShotFields({ time: String(rounded) });
    if (standaloneCaptureRef.current) setPressureState('review');
    settleShot();
    return rounded;
  };

  useEffect(() => () => clearYieldSettleTimer(), [clearYieldSettleTimer]);

  useEffect(() => {
    if (!yieldSettleActive) return;
    timemoreScale.recordYieldSettleSample();
  }, [yieldSettleActive, timemoreScale.liveRelativeWeightG, timemoreScale]);

  const handleCancelTimer = () => {
    setDialShotPending(false);
    shotDiagnosticsRef.current = null;
    cancelShotStart();
    clearYieldSettleTimer();
    setYieldSettleActive(false);
    setFrozenShotWeightG(null);
    yieldSettleUserEditedRef.current = false;
    scaleAutoEndPreinfusionRef.current = false;
    resetFlowAutoStop();
    shotStartedAtRef.current = null;
    setTimerRunning(false);
    setTimerTicks(0);
    setPreInfusionSeconds(0);
    setPreInfusionPhase(false);
    setLabPressureShotMetrics(null);
    labShotReplayDiscardRef.current?.();
  };

  const handleResetTimer = () => {
    setDialShotPending(false);
    shotDiagnosticsRef.current = null;
    cancelShotStart();
    setFrozenShotWeightG(null);
    resetFlowAutoStop();
    scaleAutoEndPreinfusionRef.current = false;
    shotStartedAtRef.current = null;
    setTimerRunning(false);
    setTimerTicks(0);
    setPreInfusionSeconds(0);
    setPreInfusionPhase(false);
    labShotReplayDiscardRef.current?.();
  };

  const discardDialShot = () => {
    if (dialSaveRef.current || yieldSettleTimerRef.current) return false;
    const hasUnsavedShot = dialShotPending || dialHasMeasurements;
    if (hasUnsavedShot && !window.confirm('Discard this unsaved shot?')) return false;
    clearManualShotDraft(manualDraftId.current);
    manualDraftId.current = null;
    handleResetTimer();
    if (!hasUnsavedShot) return true;
    setDoseOverride(null);
    setActualTimeS('');
    setActualYieldG('');
    dialYieldSourceRef.current = null;
    setTasteProfile('');
    setShotRating(null);
    setNotes('');
    setExcludeFromLearning(false);
    setKnownIssueReason('puck_prep');
    setValidationError('');
    setScaleShotMetrics(null);
    setLabPressureShotMetrics(null);
    return true;
  };

  const stashPendingGrind = (model, beanId, grindFields) => {
    const key = pendingGrindSessionKey(beanId, model);
    const snap = capturePendingGrindState(model, grindFields, appSettings);
    if (key && snap) pendingGrindByKeyRef.current[key] = snap;
  };

  const clearPendingGrind = (beanId, model) => {
    const key = pendingGrindSessionKey(beanId, model);
    if (key) delete pendingGrindByKeyRef.current[key];
  };

  const persistGrindUiToSettings = async (model, uiSnapshot) => {
    if (!activeBean?.id || !model || !uiSnapshot) return;
    await patchGlobalSettings(db, (currentSettings) =>
      patchGrindUiForBeanGrinder(currentSettings, activeBean.id, model, uiSnapshot)
    );
  };

  const handleSetteMacroChange = (value) => {
    setSetteMacro(value);
    const snap = grindUiSnapshotFromControls({
      setteMacro: value,
      setteMicro,
      sunbeamSetting,
      nicheZeroSetting,
      customGrindValue,
    });
    stashPendingGrind(grinderModel, activeBean?.id, snap);
    void persistGrindUiToSettings(grinderModel, snap);
  };

  const handleSetteMicroChange = (value) => {
    setSetteMicro(value);
    const snap = grindUiSnapshotFromControls({
      setteMacro,
      setteMicro: value,
      sunbeamSetting,
      nicheZeroSetting,
      customGrindValue,
    });
    stashPendingGrind(grinderModel, activeBean?.id, snap);
    void persistGrindUiToSettings(grinderModel, snap);
  };

  const handleSunbeamChange = (value) => {
    setSunbeamSetting(value);
    const snap = grindUiSnapshotFromControls({
      setteMacro,
      setteMicro,
      sunbeamSetting: value,
      nicheZeroSetting,
      customGrindValue,
    });
    stashPendingGrind(grinderModel, activeBean?.id, snap);
    void persistGrindUiToSettings(grinderModel, snap);
  };

  const handleNicheZeroChange = (value) => {
    setNicheZeroSetting(value);
    const snap = grindUiSnapshotFromControls({
      setteMacro,
      setteMicro,
      sunbeamSetting,
      nicheZeroSetting: value,
      customGrindValue,
    });
    stashPendingGrind(grinderModel, activeBean?.id, snap);
    void persistGrindUiToSettings(grinderModel, snap);
  };

  const handleCustomGrindChange = (value) => {
    setCustomGrindValue(value);
    const snap = grindUiSnapshotFromControls({
      setteMacro,
      setteMicro,
      sunbeamSetting,
      nicheZeroSetting,
      customGrindValue: value,
    });
    stashPendingGrind(grinderModel, activeBean?.id, snap);
    void persistGrindUiToSettings(grinderModel, snap);
  };

  useEffect(() => {
    if (!activeBean || !grinderModel) return;
    const uiState = resolveGrindControlUiStateWithPending({
      pendingGrindByKey: pendingGrindByKeyRef.current,
      lastSeenPersistedGrindByKey: lastSeenPersistedGrindByKeyRef.current,
      grinderModel,
      shots,
      activeBean,
      recipes,
      beans,
      mockDate: null,
      flairEnabled,
      settings: appSettings,
    });
    if (!uiState) return;
    if (uiState.setteMacro != null) setSetteMacro(uiState.setteMacro);
    if (uiState.setteMicro != null) setSetteMicro(uiState.setteMicro);
    if (uiState.sunbeamSetting != null) setSunbeamSetting(uiState.sunbeamSetting);
    if (uiState.nicheZeroSetting != null) setNicheZeroSetting(uiState.nicheZeroSetting);
    if (uiState.customGrindValue != null) setCustomGrindValue(uiState.customGrindValue);
  }, [
    effectiveBeanId,
    activeBean,
    grinderModel,
    beans,
    flairEnabled,
    recipes,
    shots,
    grindSettingsRestoreDeps(settingsSetting, effectiveBeanId, grinderModel),
  ]);

  const handleSaveGrinderSetup = async (modelOrPicker, options = {}) => {
    const { customGrinder: customGrinderChoice, settingsPatch = {} } = options;

    let model = modelOrPicker;
    let customGrinderPatch = {};
    if (modelOrPicker === CUSTOM_GRINDER_PICKER_ID) {
      const normalized = normalizeCustomGrinderProfile(customGrinderChoice);
      if (!normalized || normalized.name === UNSPECIFIED_GRINDER_ID) throw new Error('Choose a different grinder name.');
      model = normalized.name;
      customGrinderPatch = { customGrinder: normalized };
    } else if (!isCustomGrinderModel(modelOrPicker, { grinderModel: modelOrPicker, customGrinder: customGrinderChoice })) {
      customGrinderPatch = { customGrinder: undefined };
    }

    if (!isEditingBean) {
      brewTempDefaultRef.current = model;
      const nextTemp = defaultBrewTemperatureForGrinder(model);
      setNewRecipe((prev) => {
        const current = prev.brewTemperatureC;
        const isUnset = current === '' || current === null || current === undefined;
        const isFactoryDefault = current === 92 || current === 93;
        if (!isUnset && !isFactoryDefault) return prev;
        return current === nextTemp ? prev : { ...prev, brewTemperatureC: nextTemp };
      });
    }
    const currentSettings = (await db.settings.get('global')) || { id: 'global' };
    if (isPresetGrinderModel(model) && activeBean?.id) {
      const spec = getPresetGrinderSpec(model);
      const persisted = getGrindUiForBeanGrinder(currentSettings, activeBean.id, model);
      if (spec) {
        const defaultVal = defaultPresetGrindValue(spec, currentSettings);
        const persistedVal = persisted?.customGrindValue ?? defaultVal;
        const nextVal =
          resolveEffectiveZeroOffsetPresetDial(
            persistedVal,
            spec,
            currentSettings,
            false
          ) ?? persistedVal;
        setCustomGrindValue(nextVal);
      }
    }
    await patchGlobalSettings(db, (row) => {
      const patch = {
        grinderModel: model,
        grinderPickerSelection:
          modelOrPicker === CUSTOM_GRINDER_PICKER_ID ? CUSTOM_GRINDER_PICKER_ID : undefined,
        customGrinderSetupDraft:
          modelOrPicker === CUSTOM_GRINDER_PICKER_ID
            ? customGrinderChoice ?? row.customGrinderSetupDraft
            : undefined,
        ...customGrinderPatch,
        ...settingsPatch,
      };
      return patch;
    });
    setGrinderModel(model);
  };

  const saveSetup = async (setup, editing = false) => {
    if (editing && (shotBackLocked || timerStartingRef.current)) {
      throw new Error('Finish the active shot before changing setup.');
    }
    const experiencePreference = setup.experience;
    const patch = { experiencePreference };
    if (experiencePreference !== 'pressure') {
      Object.assign(patch, {
        brewGuideEnabled: setup.guide,
        flairEnabled: setup.flair,
        preInfusionEnabled: setup.preInfusion,
        smartScaleDeviceId: normalizeSmartScaleDeviceId(setup.scale),
        ...(setup.skill ? { setupEspressoExperience: setup.skill } : {}),
      });
      if (experiencePreference === 'brew' && (!editing || experience !== 'brew')) {
        patch[LAB_CAMERA_PRESSURE_KEY] = false;
      }
      const unchangedGrinder = editing && setup.grinder === grinderPickerValueForSettings(settingsSetting)
        && (setup.grinder !== CUSTOM_GRINDER_PICKER_ID
          || setup.customGrinder === settingsSetting?.customGrinder);
      if (unchangedGrinder) await patchGlobalSettings(db, patch);
      else await handleSaveGrinderSetup(setup.grinder, { customGrinder: setup.customGrinder, settingsPatch: patch });
    } else {
      await patchGlobalSettings(db, patch);
    }
    if (!editing) recordUsage(usageEnabled, 'onboarding_experience', { choice: experiencePreference });
    else {
      setSettingsGrinderPickerValue(experiencePreference === 'pressure' ? grinderPickerValueForSettings(settingsSetting) : setup.grinder);
      setSettingsCustomGrinderDraft(experiencePreference === 'pressure' ? settingsSetting?.customGrinder : setup.customGrinder);
      if (experiencePreference !== experience) setActiveTab(experiencePreference === 'pressure' ? 'pressure' : 'dial');
      else if (activeTab === 'brew' && !setup.guide) setActiveTab('dial');
      requestCloseSetup(true);
    }
  };

  const openSettings = () => {
    if (pressureState !== 'idle' || (dialShotPending && !timerRunning)) return;
    closeFromSectionRef.current = false;
    customGrinderSavedRef.current = false;
    setSettingsSection(null);
    setSettingsSetupOpen(false);
    setSettingsGrinderPickerValue(grinderPickerValueForSettings(settingsSetting));
    setSettingsCustomGrinderDraft(settingsSetting?.customGrinder ?? null);
    setCustomGrinderDraftDirty(false);
    setCustomGrinderSaveFailed(false);
    setCsvImportPreview(null);
    setCsvImportSummary('');
    setIsSettingsOpen(true);
  };

  const experienceSwitchLocked = dialShotPending || pressureState !== 'idle'
    || timerRunning || shotCountdownValue != null || timerStartPending || yieldSettleActive;

  const settingsCustomGrinderSelected = settingsGrinderPickerValue === CUSTOM_GRINDER_PICKER_ID;
  const invalidCustomGrinderDraft = settingsCustomGrinderSelected
    && !isCustomGrinderFormValid(settingsCustomGrinderDraft);
  const settingsHaveDraft = settingsCustomGrinderSelected && customGrinderDraftDirty;
  const shotBackLocked = experienceSwitchLocked || dialSaving || brewGuideTimerActive
    || (activeTab === 'dial' && dialHasMeasurements);
  const canExitBrewGuideStartup = activeTab === 'brew' && brewGuideTimerActive
    && (timerStartPending || shotCountdownValue != null) && !timerRunning && !yieldSettleActive;

  const persistManualShotEdit = (edit) => {
    const measurementEdit = 'time' in edit || 'yieldG' in edit;
    if (timerRunning || timerStartingRef.current || shotCountdownValue != null
      || (!measurementEdit && !manualDraftId.current)) return;
    // Write during the input event so process death or reload cannot race an effect.
    persistManualShotFields(edit);
  };

  useLayoutEffect(() => {
    if (grindConfirmation) return;
    if (shotBackLocked && !isSettingsOpen && !weighingViewOpen) {
      armShotBackGuard();
      return;
    }
    // Close only the temporary entry. The underlying tab keeps its original Back destination.
    if (shotBackLocked || !shotBackGuard.current) return;
    shotBackGuard.current = false;
    if (window.history.state?.shotBackGuard && !window.history.state?.overlay) window.history.back();
  });

  const navigationRef = useRef({ initialized: false, pending: null, restoring: false, firstLaunch: false });
  const navigationContextRef = useRef(null);
  useLayoutEffect(() => {
    navigationContextRef.current = { activeTab, experience, brewGuideEnabled, showPressureTab,
      locked: shotBackLocked,
      overlay: isSettingsOpen || weighingViewOpen || Boolean(grindConfirmation) };
  });
  const validNavigationTab = (tab, context) => {
    if (tab === 'pressure' && !context.showPressureTab) return 'dial';
    if (context.experience === 'pressure' && !['pressure', 'history', 'stats'].includes(tab)) return 'pressure';
    if (tab === 'brew' && !context.brewGuideEnabled) return 'dial';
    return ['dial', 'pressure', 'brew', 'beans', 'history', 'stats'].includes(tab) ? tab : 'dial';
  };
  const setActiveTab = (tab) => {
    const context = navigationContextRef.current;
    const requested = tab ?? (context.experience === 'pressure' ? 'pressure' : 'dial');
    if (context.overlay) {
      navigationRef.current.pending = requested;
      return;
    }
    const next = validNavigationTab(requested, context);
    if (!context.locked && (next === 'dial' || next === 'pressure' || next === 'brew')) {
      setLiveWorkflowEntry((entry) => entry + 1);
    }
    if (next === context.activeTab) return;
    if (navigationRef.current.initialized) {
      const nextState = { ...window.history.state, dialTab: next };
      const guarded = nextState.shotBackGuard;
      delete nextState.shotBackGuard;
      delete nextState.overlay;
      if (guarded) {
        // An explicit workflow handoff can turn the guard into a real tab visit.
        shotBackGuard.current = false;
        window.history.replaceState(nextState, '');
      } else {
        window.history.pushState(nextState, '');
      }
    }
    setSelectedTab(next);
  };
  const handleNavigationTab = (tab) => {
    if (activeTab === 'dial' && tab !== 'dial' && dialHasMeasurements
      && !discardDialShot()) return;
    if (activeTab === 'brew' && tab !== 'brew'
      && (brewGuideTimerActive || brewGuideTimerActiveRef.current)) {
      const start = timerStartingRef.current;
      const pendingBrewStart = (start?.fromBrewGuide && !start.cancelled)
        || shotCountdownStartOptsRef.current?.fromBrewGuide;
      // The scale can finish between rendering the enabled button and clicking it.
      if (tab !== 'dial' || !pendingBrewStart
        || shotStartedAtRef.current != null || yieldSettleTimerRef.current) return;
      releaseBrewGuideTimer();
    }
    setActiveTab(tab);
  };
  useLayoutEffect(() => {
    const navigation = navigationRef.current;
    if (settingsQueryResult === SETTINGS_QUERY_PENDING || navigation.initialized) return;
    if (showFirstLaunchWizard) {
      navigation.firstLaunch = firstLaunchDataLoaded;
      return;
    }
    const context = navigationContextRef.current;
    const draft = !manualDraftId.current && !dialHasMeasurements ? readManualShotDraft() : null;
    if (draft && !firstLaunchDataLoaded) return;
    const recover = draft && draft.beanId === activeBean?.id && !activeBean.isFinished
      && !historyShots.some((shot) => shot.id === draft.id);
    if (recover) {
      manualDraftId.current = draft.id;
      setActualTimeS(draft.time);
      setActualYieldG(draft.yieldG);
      setDoseOverride({ beanId: draft.beanId, value: draft.dose });
      setTasteProfile(draft.taste);
      setShotRating(draft.rating);
      setNotes(draft.notes);
      setExcludeFromLearning(draft.excludeFromLearning);
      setKnownIssueReason(draft.knownIssueReason);
      dialYieldSourceRef.current = draft.yieldG ? 'manual' : null;
    } else if (draft) {
      clearManualShotDraft(draft.id);
    }
    const previousTab = navigation.firstLaunch ? null : window.history.state?.dialTab;
    const next = recover ? 'dial' : validNavigationTab(previousTab ?? context.activeTab, context);
    const state = { ...window.history.state, dialTab: next };
    delete state.overlay;
    window.history.replaceState(state, '');
    navigation.initialized = true;
    if (next !== context.activeTab) setSelectedTab(next);
    if (recover) armShotBackGuard();
    if (state.shotBackGuard && !shotBackGuard.current) window.history.back();
  }, [activeBean, armShotBackGuard, dialHasMeasurements, firstLaunchDataLoaded, historyShots,
    settingsQueryResult, showFirstLaunchWizard]);
  useEffect(() => {
    const onPopState = (event) => {
      const nav = navigationRef.current;
      const context = navigationContextRef.current;
      if (!nav.initialized) return;
      if (context.overlay) {
        if (event.state?.overlay || !nav.pending) return;
        const next = validNavigationTab(nav.pending, context);
        nav.pending = null;
        window.history.replaceState({ ...window.history.state, dialTab: next }, '');
        setSelectedTab(next);
        return;
      }
      if (shotBackGuard.current && !event.state?.shotBackGuard) {
        // Restore synchronously so successive Back presses cannot reach the prior page.
        window.history.pushState({ ...event.state, dialTab: context.activeTab, shotBackGuard: true }, '');
        return;
      }
      if (nav.restoring) { nav.restoring = false; return; }
      if (nav.pending) {
        const next = validNavigationTab(nav.pending, context);
        nav.pending = null;
        window.history.replaceState({ ...window.history.state, dialTab: next }, '');
        setSelectedTab(next);
        return;
      }
      if (context.overlay) return;
      if (event.state?.shotBackGuard && !shotBackGuard.current) {
        window.history.back();
        return;
      }
      const next = validNavigationTab(event.state?.dialTab, context);
      if (context.locked && next !== context.activeTab) {
        nav.restoring = true;
        window.history.forward();
        return;
      }
      if (next !== context.activeTab && (next === 'dial' || next === 'pressure' || next === 'brew')) {
        setLiveWorkflowEntry((entry) => entry + 1);
      }
      setSelectedTab(next);
    };
    const protectShotOnAndroidBack = (event) => {
      const context = navigationContextRef.current;
      if (context.locked && !context.overlay) event.preventDefault();
    };
    window.addEventListener('popstate', onPopState);
    document.addEventListener('dialin-android-back', protectShotOnAndroidBack);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('dialin-android-back', protectShotOnAndroidBack);
    };
  }, []);
  const requestCloseGrindConfirmation = useOverlayHistoryClose(Boolean(grindConfirmation), () => {
    if (dialSaveRef.current) return false;
    setGrindConfirmation(null);
    return true;
  });
  const requestCloseSettings = useOverlayHistoryClose(isSettingsOpen, () => {
    if ((savingCustomGrinder && !customGrinderSavedRef.current) || savingSetup || csvBusy) return false;
    if (settingsHaveDraft && !customGrinderSavedRef.current && !window.confirm('Discard unsaved custom grinder changes?')) return false;
    customGrinderSavedRef.current = false;
    setIsSettingsOpen(false);
    setSettingsSection(null);
  });
  const requestCloseSection = useOverlayHistoryClose(isSettingsOpen && Boolean(settingsSection), () => {
    if (csvBusy || (savingCustomGrinder && !customGrinderSavedRef.current)) {
      closeFromSectionRef.current = false;
      return false;
    }
    setSettingsSection(null);
    if (closeFromSectionRef.current) {
      closeFromSectionRef.current = false;
      requestCloseSettings();
    }
  });
  const setupSavedRef = useRef(false);
  const setupDirtyRef = useRef(false);
  const closeSetupHistory = useOverlayHistoryClose(isSettingsOpen && settingsSetupOpen, () => {
    if (savingSetup && !setupSavedRef.current) return false;
    if (setupDirtyRef.current && !setupSavedRef.current && !window.confirm('Discard unsaved setup changes?')) return false;
    setupSavedRef.current = false;
    setupDirtyRef.current = false;
    setSettingsSetupOpen(false);
  });
  const requestCloseSetup = (saved = false) => {
    setupSavedRef.current = saved;
    closeSetupHistory();
  };
  const requestCloseHelp = useOverlayHistoryClose(isHowItWorksOpen, () => setIsHowItWorksOpen(false));
  const requestCloseReset = useOverlayHistoryClose(showResetConfirm, () => setShowResetConfirm(false));
  const closeSettings = () => {
    if (!settingsSection) requestCloseSettings();
    else {
      closeFromSectionRef.current = true;
      requestCloseSection();
    }
  };

  const handleSettingsCustomGrinderDraftChange = (draft) => {
    setSettingsCustomGrinderDraft(draft);
    setCustomGrinderDraftDirty(true);
  };

  const handleSettingsGrinderPickerChange = async (pickerValue) => {
    if (settingsHaveDraft && !window.confirm('Discard unsaved custom grinder changes?')) return;
    setSettingsGrinderPickerValue(pickerValue);
    setCustomGrinderSaveFailed(false);
    if (pickerValue === CUSTOM_GRINDER_PICKER_ID) {
      setCustomGrinderDraftDirty(true);
      return;
    }
    setSavingCustomGrinder(true);
    try {
      await handleSaveGrinderSetup(pickerValue);
      setCustomGrinderDraftDirty(false);
    } catch {
      setSettingsGrinderPickerValue(grinderPickerValueForSettings(settingsSetting));
      setCustomGrinderSaveFailed(true);
    } finally {
      setSavingCustomGrinder(false);
    }
  };

  const handleSaveCustomGrinderFromSettings = async () => {
    if (shotBackLocked || savingCustomGrinder || invalidCustomGrinderDraft) return false;
    setSavingCustomGrinder(true);
    setCustomGrinderSaveFailed(false);
    try {
      await handleSaveGrinderSetup(CUSTOM_GRINDER_PICKER_ID, { customGrinder: settingsCustomGrinderDraft });
      setCustomGrinderDraftDirty(false);
      return true;
    } catch {
      setCustomGrinderSaveFailed(true);
      return false;
    } finally {
      setSavingCustomGrinder(false);
    }
  };

  const handleSmartScaleDeviceChange = async (deviceId) => {
    if (isAndroidApp && (experienceSwitchLocked || timerStartingRef.current)) return;
    await patchGlobalSettings(db, {
      smartScaleDeviceId: normalizeSmartScaleDeviceId(deviceId),
    });
  };

  const handleToggleFlairSetting = async (val) => {
    setFlairEnabled(val);
    await patchGlobalSettings(db, { flairEnabled: val });
  };

  const handleTogglePreInfusion = async (val) => {
    setUsePreInfusion(val);
    await patchGlobalSettings(db, { preInfusionEnabled: val });
  };

  const handleShotStartCountdownChange = async (value) => {
    const normalized = normalizeShotStartCountdown(value);
    await patchGlobalSettings(db, { shotStartCountdown: normalized });
  };

  const handleToggleScaleFlowAutoStop = async (val) => {
    await patchGlobalSettings(db, { scaleFlowAutoStopEnabled: val });
  };

  const handleScaleFlowAutoStopAlgorithm = async (value) => {
    const next = value === SCALE_FLOW_AUTO_STOP_ALGORITHM_LEGACY
      ? SCALE_FLOW_AUTO_STOP_ALGORITHM_LEGACY
      : 'current';
    await patchGlobalSettings(db, { scaleFlowAutoStopAlgorithm: next });
  };

  const handleToggleShotScreenWeightGoals = async (val) => {
    await patchGlobalSettings(db, { [SHOT_SCREEN_WEIGHT_GOALS_KEY]: val });
  };

  const handleToggleDarkMode = async () => {
    const next = !darkMode;
    setDarkMode(next);
    await patchGlobalSettings(db, { darkMode: next });
  };

  const handleToggleBrewGuide = async (val) => {
    if (!val && activeTab === 'brew') setActiveTab('dial');
    await patchGlobalSettings(db, { brewGuideEnabled: val });
  };

  const handleToggleStatsForNerds = async (val) => {
    if (!val) setExpandedShotStatsIds(new Set());
    await patchGlobalSettings(db, { statsForNerdsEnabled: val });
  };

  const handleToggleLabCameraPressure = async (val) => {
    await patchGlobalSettings(db, { [LAB_CAMERA_PRESSURE_KEY]: val });
  };

  const handleToggleAnonymousUsage = async (enabled) => {
    if (!enabled) {
      allowUsagePageViews(false);
      setUsageSessionOff(true);
    }
    setUsageSaving(true);
    setUsageError(false);
    try {
      await patchGlobalSettings(db, { anonymousUsageStats: enabled });
      if (enabled) setUsageSessionOff(false);
    } catch {
      setUsageError(true);
    } finally {
      setUsageSaving(false);
    }
  };

  const handleSaveLabGaugeCalibration = async (calibration) => {
    if (!isVerifiedGaugeCalibration(calibration)) return;
    await patchGlobalSettings(db, {
      [LAB_GAUGE_TAP_CALIBRATION_KEY]: {
        calibration,
        savedAt: new Date().toISOString(),
        viewMoved: false,
      },
    });
    labZeroConfirmedSessionRef.current = true;
  };

  const handleToggleLabPressurePreview = async (val) => {
    await patchGlobalSettings(db, { [LAB_PRESSURE_CAMERA_PREVIEW_KEY]: val });
  };

  const handleShotGaugeVisibility = (showGauge) => {
    void patchGlobalSettings(db, (row) => shotGaugeVisibilityPatch(showGauge, row?.shotScreen));
  };

  const handleLabPressureReader = async (value) => {
    const next = value === LAB_PRESSURE_READER_LEGACY
      || value === LAB_PRESSURE_READER_BLOCKER
      || value === LAB_PRESSURE_READER_SCALE
      ? value
      : 'current';
    await patchGlobalSettings(db, { [LAB_PRESSURE_READER_KEY]: next });
  };

  const labShotsWithPressureLogged = historyShots.filter((s) => s.labPressureCurve?.length > 0).length;

  const refreshLabReplayShotId = useCallback(() => {
    void loadLastLabShotReplayMeta().then((meta) => {
      setLabReplayShotId(meta?.shotId ?? null);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    refreshLabReplayShotId();
  }, [refreshLabReplayShotId, historyShots.length]);

  const openLabShotReplay = useCallback(async (shotId) => {
    const data = await loadLastLabShotReplayWithBlob().catch(() => null);
    if (data?.meta.shotId !== shotId) return;
    setLabReplayPayload(data);
    setLabReplayOpen(true);
  }, []);

  const exportLabShotReplay = useCallback(async (shot, includeVideo = true) => {
    if (exportingShotRef.current) return;
    exportingShotRef.current = true;
    setShotExportStatus({ shotId: shot.id, busy: true, lines: ['Preparing export…'] });
    try {
      const replay = includeVideo ? await loadLastLabShotReplayWithBlob() : null;
      const outcomes = await exportLabShotFiles({ shot, includeVideo, replay });
      const lines = outcomes.map(({ name, savedAs, bytes, status, error }) => {
        const size = `${bytes.toLocaleString()} bytes`;
        if (status === 'saved') return savedAs ? `Saved ${savedAs} and verified ${size}.`
          : `Verified ${size} saved. Requested filename ${name}.`;
        if (status === 'cancelled') return `Cancelled ${name} (${size}).`;
        if (status === 'download') return `Download requested for ${name} (${size}).`;
        return `Failed to save ${name} (${size}). ${error}`;
      });
      setShotExportStatus({ shotId: shot.id, lines, failed: outcomes.some(({ status }) => status === 'failed') });
    } catch (error) {
      setShotExportStatus({ shotId: shot.id, failed: true, lines: [error.message || 'Could not prepare this export.'] });
    } finally {
      exportingShotRef.current = false;
    }
  }, []);

  const requestStartTimerWithLab = useCallback(
    (opts = {}) => {
      if (shotCountdownValue != null || timerRunning || dialShotPending || dialSaveRef.current) return;
      if (isShotScreenLayoutTest()) {
        requestStartTimer(opts);
        return;
      }
      const labOn = isLabCameraPressureEnabled(settingsSetting);
      const calibration = labGaugeTapCalibrationFromSettings(settingsSetting);
      const viewMoved = settingsSetting?.labGaugeTapCalibration?.viewMoved === true;
      if (labOn && (!calibration || viewMoved) && !isPressureSimAllowed()) {
        setLabCalibrateRequest((n) => n + 1);
        return;
      }
      if (
        labOn
        && calibration
        && !labZeroConfirmedSessionRef.current
        && !viewMoved
        && !isPressureSimAllowed()
      ) {
        labPendingStartOptsRef.current = opts;
        setLabZeroConfirmOpen(true);
        return;
      }
      requestStartTimer(opts);
    },
    [shotCountdownValue, timerRunning, dialShotPending, settingsSetting, requestStartTimer],
  );

  const startStandalonePressure = () => {
    if (experienceSwitchLocked || dialSaveRef.current || timerStartingRef.current || yieldSettleTimerRef.current) return;
    setPressureDetails({ name: '', dose: '', yield: '', rating: '', notes: '' });
    setPressureError('');
    setPressureState('starting');
    void handleStartTimer({ standalone: true });
  };

  const finishStandaloneReview = () => {
    standaloneCaptureRef.current = null;
    shotDiagnosticsRef.current = null;
    setPressureState('idle');
    setLabPressureShotMetrics(null);
    setScaleShotMetrics(null);
    setPressureError('');
    setActualTimeS('');
  };

  const openShotShare = async (id) => {
    const shot = await db.shots.get(id);
    if (shot) setShotToShare(shot);
    else if (id === lastSavedShotId) setLastSavedShotId(null);
  };

  const recordSavedShotUsage = (mode, shot, pressureMetrics) => {
    const hasScale = Boolean(shot.scaleFlowCurve?.length);
    const hasPressure = Boolean(shot.labPressureCurve?.length);
    recordUsage(usageEnabled, 'shot_recorded', { mode, sensors: usageSensors(hasScale, hasPressure) });
    recordUsage(usageEnabled, 'reader_confidence', { band: pressureMetrics?.readerConfidenceBand ?? 'none' });
  };

  const saveStandalonePressure = async (event) => {
    event.preventDefault();
    if (standaloneSaveRef.current || yieldSettleTimerRef.current || !standaloneCaptureRef.current) return;
    const shot = buildStandalonePressureShot({
      ...standaloneCaptureRef.current,
      durationS: actualTimeS,
      pressure: labPressureShotMetrics,
      scale: scaleShotMetrics,
      details: pressureDetails,
    });
    if (!shot) return;
    const trace = shotDiagnosticsRef.current;
    const timing = trace?.savedProfileTiming(shot, pressureDetails.yieldSource ?? null);
    if (timing) shot.shotProfileTiming = timing;
    const commitReplay = labShotReplayCommitRef.current?.capture();
    standaloneSaveRef.current = true;
    setPressureSaving(true);
    setPressureError('');
    let persistedId;
    try {
      persistedId = await db.shots.add(shot);
    } catch {
      setPressureError('Recording could not be saved. Try saving again.');
      setPressureSaving(false);
      standaloneSaveRef.current = false;
      return;
    }
    trace?.save(shot);
    recordSavedShotUsage('pressure', shot, labPressureShotMetrics);
    try {
      await commitReplay?.(shot.id);
    } finally {
      finishStandaloneReview();
      standaloneSaveRef.current = false;
      setPressureSaving(false);
      setHistoryFilterBeanId('all');
      setHistoryFavouritesOnly(false);
      setActiveTab('history');
      setLastSavedShotId(persistedId);
    }
  };

  const toggleShotEngineStats = (shotId) => {
    setExpandedShotStatsIds((prev) => {
      const next = new Set(prev);
      if (next.has(shotId)) next.delete(shotId);
      else next.add(shotId);
      return next;
    });
  };

  const handleSaveBrewAccessories = async (accessories) => {
    await patchGlobalSettings(db, {
      brewGuideAccessories: normalizeBrewAccessories(accessories),
      brewGuideSetupComplete: true,
    });
  };

  const patchBrewGuidanceSettings = async (patch) => {
    const merged = await patchGlobalSettings(db, patch);
    const touchesZeroOffset =
      patch
      && typeof patch === 'object'
      && (Object.prototype.hasOwnProperty.call(patch, 'df64Gen2ZeroOffset')
        || Object.prototype.hasOwnProperty.call(patch, 'df54ZeroOffset'));
    if (touchesZeroOffset && isPresetGrinderModel(grinderModel) && activeBean) {
      const spec = getPresetGrinderSpec(grinderModel);
      const beanShots = shots.filter(
        (s) => s.beanId === activeBean.id && s.grinderModel === grinderModel
      );
      if (spec?.zeroStartOffset && beanShots.length === 0) {
        const resolved = resolveEffectiveZeroOffsetPresetDial(
          customGrindValue,
          spec,
          merged,
          false
        );
        if (resolved !== null) setCustomGrindValue(resolved);
      }
    }
  };

  const rememberSelectedBeanId = async (beanId) => {
    if (!beanId) return;
    await patchBrewGuidanceSettings({ lastSelectedBeanId: beanId });
  };

  const selectActiveBean = (beanId) => {
    if (beanId !== activeBean?.id) setDoseOverride(null);
    setSelectedBeanId(beanId);
    void rememberSelectedBeanId(beanId);
  };

  const handleDismissBrewGuideIntro = () => {
    patchBrewGuidanceSettings({ brewGuideIntroSeen: true });
  };

  const handleUseQuickChecklist = () => {
    patchBrewGuidanceSettings({
      brewGuideGuidanceMode: BREW_GUIDANCE_MODES.quick,
      brewGuideGraduationDismissed: true,
    });
  };

  const handleNoBrewChecklist = () => {
    patchBrewGuidanceSettings({
      brewGuideGuidanceMode: BREW_GUIDANCE_MODES.none,
      brewGuideGraduationDismissed: true,
    });
  };

  const handleKeepFullBrewGuide = () => {
    patchBrewGuidanceSettings({ brewGuideGraduationDismissed: true });
  };

  const handleBrewGuidanceModeChange = async (mode) => {
    const next = normalizeBrewGuidanceMode(mode);
    await patchBrewGuidanceSettings({
      brewGuideGuidanceMode: next,
      ...(next !== BREW_GUIDANCE_MODES.full ? { brewGuideGraduationDismissed: true } : {}),
    });
  };

  const handleRevertToFullBrewGuide = () => {
    patchBrewGuidanceSettings({ brewGuideGuidanceMode: BREW_GUIDANCE_MODES.full });
  };

  const handleOpenBrewAccessories = () => {
    setBrewAccessoriesReturnTo('dial');
    setActiveTab('brew');
    setBrewAccessoriesOpenRequest((count) => count + 1);
  };

  const handleAccessoriesOpenHandled = () => {
    setBrewAccessoriesOpenRequest(0);
  };

  const handleExitBrewAccessories = (target) => {
    setBrewAccessoriesReturnTo('brew');
    setBrewAccessoriesOpenRequest(0);
    if (target === 'dial') setActiveTab('dial');
  };

  const handleLogoClick = () => {
    logoTapTesterRef.current?.handleTap();
  };

  const handleFactoryReset = async () => {
    await db.shots.clear();
    setLastSavedShotId(null);
    await db.recipes.clear();
    await db.beans.clear();
    await db.settings.clear();
    setShowResetConfirm(false);
    setActiveTab(null);
    setSelectedBeanId('');
    setGrinderModel('');
    setFlairEnabled(false);
    setUsePreInfusion(false);
    setIsSettingsOpen(false);
  };

  const sanitizeRating = (val) => {
    if (!val && val !== 0) return '';
    let num = parseFloat(val);
    if (isNaN(num)) return '';
    return Math.min(10.0, Math.max(1.0, num));
  };

  const handleSaveBean = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBeanSaveError('');
    const beanValidation = validateBeanFields(newBean);
    const recipeValidation = validateRecipeFields(newRecipe);
    const errors = { ...beanValidation.errors, ...recipeValidation.errors };
    setBeanFieldErrors(errors);
    const [firstInvalid] = Object.keys(errors);
    if (firstInvalid) {
      form.elements.namedItem(firstInvalid)?.focus();
      return;
    }

    try {
      const sanitized = sanitizeRating(newBean.rating);
      const beanToSave = {
        ...newBean,
        name: beanValidation.name,
        rating: sanitized !== '' ? sanitized : null,
        isDecaf: beanIsDecaf(newBean),
      };
      const beanId = isEditingBean ? newBean.id : generateId();
      const isFirstBeanAdd = beans.length === 0;
      await db.transaction('rw', db.beans, db.recipes, async () => {
        if (isEditingBean) {
          await db.beans.update(beanId, beanToSave);
        } else {
          await db.beans.add({ ...beanToSave, id: beanId, isFinished: false, thawHistory: [], createdAt: new Date().toISOString() });
        }
        const existingRecipe = isEditingBean ? await db.recipes.where('beanId').equals(beanId).first() : null;
        await persistBeanRecipeForBean(db, beanId, recipeValidation.recipe, existingRecipe, grinderModel);
      });
      if (!isEditingBean) {
        selectActiveBean(beanId);

        const currentSettings = await db.settings.get('global') || { id: 'global' };
        if (shouldNavigateToBrewAfterFirstBean(currentSettings, isFirstBeanAdd, Boolean(currentSettings.brewGuideEnabled))) {
          await patchBrewGuidanceSettings({ brewGuideFirstBeanNavDone: true });
          setIsEditingBean(false);
          setNewBean({ name: '', roaster: '', roastType: 'Medium', roastDate: '', storageType: 'bag', postThawStorage: 'bag', freezeDate: '', thawDate: '', thawHistory: [], rating: '', isFinished: false, isDecaf: false });
          setNewRecipe(createDefaultNewRecipe(grinderModel));
          setActiveTab('brew');
          return;
        }
      }

      setNewBean({ name: '', roaster: '', roastType: 'Medium', roastDate: '', storageType: 'bag', postThawStorage: 'bag', freezeDate: '', thawDate: '', thawHistory: [], rating: '', isFinished: false, isDecaf: false });
      setNewRecipe(createDefaultNewRecipe(grinderModel));
      setIsEditingBean(false);
      setActiveTab('dial');
    } catch (err) {
      console.error("Failed to save bean profile:", err);
      setBeanSaveError('Couldn’t save the coffee profile. Please try again.');
    }
  };

  const startEditBean = (bean, options = {}) => {
    const { focusFlairProfile = false } = options;
    const recipe = recipes.find(r => r.beanId === bean.id);
    const beanShotHistory = shots.filter((s) => s.beanId === bean.id);
    setBeanFieldErrors({});
    setBeanSaveError('');
    setNewBean(bean);
    if (recipe) {
      setNewRecipe(sanitizeRecipeFormState(recipe, grinderModel));
    } else {
      setNewRecipe(
        sanitizeRecipeFormState(
          { ...createDefaultNewRecipe(grinderModel), ...inferRecipeTargetsFromShots(beanShotHistory) },
          grinderModel
        )
      );
    }
    setIsEditingBean(true);
    setActiveTab('beans');
    if (focusFlairProfile) {
      pendingFocusFlairProfileRef.current = true;
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleEditOnBeansFromDial = () => {
    if (activeBean?.id) {
      startEditBean(activeBean, { focusFlairProfile: true });
      return;
    }
    setActiveTab('beans');
  };

  useEffect(() => {
    if (activeTab !== 'beans' || !isEditingBean || !pendingFocusFlairProfileRef.current) return;
    pendingFocusFlairProfileRef.current = false;
    const frame = requestAnimationFrame(() => {
      flairPressureProfileRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const firstField = flairPressureProfileRef.current?.querySelector('input, select');
      firstField?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeTab, isEditingBean, newBean.id]);

  const cancelEditBean = () => {
    setBeanFieldErrors({});
    setBeanSaveError('');
    pendingFocusFlairProfileRef.current = false;
    setIsEditingBean(false);
    setNewBean({ name: '', roaster: '', roastType: 'Medium', roastDate: '', storageType: 'bag', postThawStorage: 'bag', freezeDate: '', thawDate: '', thawHistory: [], rating: '', isFinished: false, isDecaf: false });
    setNewRecipe(createDefaultNewRecipe(grinderModel));
  };

  const handleUpdateBeanRating = async (beanId, val) => {
    const sanitized = sanitizeRating(val);
    await db.beans.update(beanId, { rating: sanitized !== '' ? sanitized : null });
  };

  const clearFinishUndoToast = useCallback(() => {
    if (finishUndoTimerRef.current) {
      clearTimeout(finishUndoTimerRef.current);
      finishUndoTimerRef.current = null;
    }
    setFinishUndoToast(null);
  }, []);

  useEffect(() => () => {
    if (finishUndoTimerRef.current) clearTimeout(finishUndoTimerRef.current);
  }, []);

  const scheduleFinishUndoToast = useCallback((payload) => {
    if (finishUndoTimerRef.current) clearTimeout(finishUndoTimerRef.current);
    setFinishUndoToast(payload);
    finishUndoTimerRef.current = setTimeout(() => {
      finishUndoTimerRef.current = null;
      setFinishUndoToast(null);
    }, TOAST_DURATION_MS);
  }, []);

  const handleUndoMarkFinished = async () => {
    if (!finishUndoToast?.snapshot) return;
    const { snapshot, wasSelected } = finishUndoToast;
    clearFinishUndoToast();
    await restoreBeanFromSnapshot(db, snapshot);
    if (wasSelected) {
      setSelectedBeanId(snapshot.id);
      void rememberSelectedBeanId(snapshot.id);
    }
  };

  const toggleFinishedSection = () => {
    setFinishedSectionOpen((prev) => {
      const next = !prev;
      writeBeansFinishedSectionOpen(next);
      return next;
    });
  };

  const handleMarkActive = async (beanId) => {
    clearFinishUndoToast();
    await persistBeanActive(db, beanId);
  };

  const handleToggleFinished = async (beanId, currentStatus) => {
    clearFinishUndoToast();
    if (currentStatus) {
      await persistBeanActive(db, beanId);
      return;
    }

    const bean = beans.find((b) => b.id === beanId);
    const snapshot = snapshotBeanRecord(bean);
    if (!snapshot) return;

    const wasSelected = effectiveBeanId === beanId;
    await persistBeanFinished(db, beanId);
    if (wasSelected) {
      const nextId = nextActiveBeanIdAfterFinish(beans, beanId);
      setSelectedBeanId(nextId);
      void rememberSelectedBeanId(nextId);
    }
    scheduleFinishUndoToast({ snapshot, wasSelected });
  };

  const handleDeleteBean = async (beanId) => {
    if (window.confirm("Are you sure you want to delete this coffee profile? This will permanently remove its recipe and all associated shot history.")) {
      const deletedShotIds = await db.transaction('rw', db.beans, db.recipes, db.shots, db.settings, async () => {
        const shotIds = await db.shots.where('beanId').equals(beanId).primaryKeys();
        await db.beans.delete(beanId);
        await db.recipes.where('beanId').equals(beanId).delete();
        await db.shots.bulkDelete(shotIds);
        await removeDeletedShotSelections(db, shotIds, beanId);
        return shotIds;
      });
      setLastSavedShotId((current) => deletedShotIds.includes(current) ? null : current);
      setHistoryFilterBeanId((current) => current === beanId ? 'all' : current);

      if (effectiveBeanId === beanId) {
        const remaining = beans.filter(b => b.id !== beanId && !b?.isFinished);
        const nextId = remaining.length > 0 ? remaining[0].id : '';
      setSelectedBeanId(nextId);
      void rememberSelectedBeanId(nextId);
      }
    }
  };

  const handleThawNewBag = async () => {
    if (!activeBean) return;
    const todayStr = formatLocalCalendarDate(new Date());
    const currentHistory = activeBean.thawHistory || [];
    const newHistoryEntry = { thawDate: activeBean.thawDate || null };
    
    await db.beans.update(activeBean.id, { 
      thawDate: todayStr,
      thawHistory: [...currentHistory, newHistoryEntry]
    });
  };

  const handleReverseThaw = async () => {
    if (!activeBean || !activeBean.thawHistory || activeBean.thawHistory.length === 0) return;
    const currentHistory = [...activeBean.thawHistory];
    const lastEntry = currentHistory.pop();

    await db.beans.update(activeBean.id, {
      thawDate: lastEntry.thawDate,
      thawHistory: currentHistory
    });
  };

  const handleDeleteShot = async (id) => {
    if (window.confirm("Delete this shot from History?")) {
      await db.transaction('rw', db.shots, db.settings, async () => {
        await db.shots.delete(id);
        await removeDeletedShotSelections(db, [id]);
      });
      setLastSavedShotId((current) => current === id ? null : current);
    }
  };

  const saveShotSelection = async (operation) => {
    setShotSelectionError('');
    try {
      await operation();
    } catch {
      setShotSelectionError('Could not save the shot selection. Please try again.');
    }
  };

  const handleToggleShotLearningExclusion = async (shot) => {
    const nextExcluded = !shot.excludeFromLearning;
    await db.shots.update(shot.id, {
      excludeFromLearning: nextExcluded,
      ...(nextExcluded ? { knownIssueReason: shot.knownIssueReason || 'other' } : {}),
    });
  };

  const handleLogShot = async (e) => {
    e.preventDefault();
    if (grindConfirmation || dialSaveRef.current || timerStartingRef.current || shotStartedAtRef.current != null
      || shotCountdownValue != null || timerStartPending || yieldSettleTimerRef.current) return;
    setValidationError('');

    const { errors, parsedTime, parsedYield, parsedDose } = validateShotFields({
      time: actualTimeS, yieldG: actualYieldG, dose: actualDoseG, taste: tasteProfile,
    });
    if (Object.keys(errors).length > 0) {
      setShotFieldHighlights({ ...EMPTY_SHOT_FIELD_HIGHLIGHTS, ...errors });
      const focusOrder = [
        ['dose', doseInputRef, 'input'],
        ['yield', yieldInputRef, 'input'],
        ['time', timeInputRef, 'input'],
        ['taste', tasteInputRef, 'button'],
      ];
      for (const [key, ref, focusSelector] of focusOrder) {
        if (!errors[key]) continue;
        ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (focusSelector === 'button') ref.current?.querySelector('button')?.focus();
        else ref.current?.querySelector('input')?.focus();
        break;
      }
      return;
    }
    setShotFieldHighlights(EMPTY_SHOT_FIELD_HIGHLIGHTS);

    const logGrinderModel = grinderModel || resolveActiveGrinderModel(appSettings);
    const pendingGrindKey = pendingGrindSessionKey(activeBean?.id, logGrinderModel);
    const pendingGrind = pendingGrindKey ? pendingGrindByKeyRef.current[pendingGrindKey] : null;
    const grindStateForSave = {
      setteMacro: pendingGrind?.setteMacro ?? setteMacro,
      setteMicro: pendingGrind?.setteMicro ?? setteMicro,
      sunbeamSetting: pendingGrind?.sunbeamSetting ?? sunbeamSetting,
      nicheZeroSetting: pendingGrind?.nicheZeroSetting ?? nicheZeroSetting,
      customGrindValue: pendingGrind?.customGrindValue ?? (
        isCustomGrinderModel(logGrinderModel, appSettings) ? effectiveCustomGrindValue : customGrindValue
      ),
    };
    const parsedGrind = parseGrindForShotSave(
      logGrinderModel,
      grindStateForSave,
      appSettings
    );
    if (!parsedGrind.ok) {
      setValidationError(parsedGrind.error);
      return;
    }
    if (!activeBean || !activeRecipe) {
      setValidationError('Missing active coffee profile or recipe.');
      return;
    }

    // The card can show a starting estimate from another recipe. Only current
    // recipe evidence or an explicit basket adjustment applies to this shot.
    const hasCurrentRecipeEvidence = !dynamicRec?.recommendedSetting
      || beanShotsForGrinder.some((shot) => shotMatchesRecipeContext(shot, activeRecipe, flairEnabled));
    const applicable = recommendationForGrindConfirmation({
      displayedRecommendation: hasCurrentRecipeEvidence && logGrinderModel === grinderModel
        ? displayDynamicRec : null,
      grinderModel: logGrinderModel,
      settings: appSettings,
      experience,
    });
    const draftId = manualDraftId.current;
    const save = (actualGrind) => persistDialShot({
      draftId,
      logGrinderModel,
      actualGrind,
      parsedTime,
      parsedYield,
      parsedDose,
      recommendationFollowed: resolveRecommendationFollowedForSave({
        displayedRecommendation: applicable?.recommendation,
        grinderModel: logGrinderModel,
        settings: appSettings,
        savedGrind: actualGrind,
      }),
    });
    if (applicable && resolveRecommendationFollowedForSave({
      displayedRecommendation: applicable.recommendation,
      grinderModel: logGrinderModel,
      settings: appSettings,
      savedGrind: parsedGrind,
    }) === false) {
      setGrindConfirmation({
        grinderModel: logGrinderModel,
        settings: appSettings,
        recordedGrind: parsedGrind,
        recommendedGrind: applicable.grind,
        recommendedSetting: applicable.recommendation.recommendedSetting,
        save,
      });
      return;
    }
    await save(parsedGrind);
  };

  const persistDialShot = async ({
    draftId, logGrinderModel, actualGrind, parsedTime, parsedYield, parsedDose, recommendationFollowed,
  }) => {
    if (dialSaveRef.current) return false;
    const {
      setteMacro: finalMacro,
      setteMicro: finalMicro,
      sunbeamSetting: finalSunbeam,
      nicheZeroSetting: finalNicheZero,
      customGrindValue: finalCustomGrind,
    } = actualGrind;
    const hasLogGrinder = logGrinderModel !== UNSPECIFIED_GRINDER_ID;
    const lastShotGrind = lastLearningShot ? {
      setteMacro: lastLearningShot.setteMacro,
      setteMicro: lastLearningShot.setteMicro,
      sunbeamSetting: lastLearningShot.sunbeamSetting,
      nicheZeroSetting: lastLearningShot.nicheZeroSetting,
      customGrindValue: lastLearningShot.customGrindValue,
    } : null;

    const referenceNow = new Date();

    const ageData = calculateEffectiveBeanAge(activeBean, null);
    const recentBeanShots = filterShotsForGrinderLearning(shots, {
      beanId: activeBean.id,
      grinderModel: logGrinderModel,
    });

    const savedTasteProfile = tasteProfileForSave(tasteProfile);

    const labPressureSave = buildLabPressureShotFields({
      labCameraPressureEnabled: labPressureShotMetrics != null || (dialShotPending && labCameraPressureEnabled),
      labPressureShotMetrics,
    });

    const rec = hasLogGrinder ? calculateRecommendation(
      { 
        beanId: activeBean.id,
        grinderModel: logGrinderModel,
        setteMacro: finalMacro, 
        setteMicro: finalMicro, 
        sunbeamSetting: finalSunbeam,
        nicheZeroSetting: finalNicheZero,
        customGrindValue: finalCustomGrind,
        wasPurged, 
        actualTime: parsedTime, 
        actualDose: parsedDose, 
        actualYield: parsedYield, 
        tasteProfile: savedTasteProfile, 
        lastShotGrind,
        recommendationFollowed,
        previousShot: lastLearningShot || null,
        excludeFromLearning,
      },
      activeRecipe,
      recentBeanShots,
      flairEnabled,
      {
        settings: appSettings,
        grinderLearningShots: filterShotsForGrinderModelLearning(shots, logGrinderModel),
      }
    ) : null;

    const shotRecord = {
      // If the app closes between the IndexedDB commit and draft removal, recovery can see the save.
      id: draftId ?? generateId(),
      beanId: activeBean.id,
      timestamp: referenceNow.toISOString(),
      grinderModel: logGrinderModel,
      setteMacro: finalMacro,
      setteMicro: finalMicro,
      sunbeamSetting: finalSunbeam,
      nicheZeroSetting: finalNicheZero,
      customGrindValue: finalCustomGrind,
      wasPurged,
      actualDoseG: parsedDose,
      actualYieldG: parsedYield,
      actualTimeS: parsedTime,
      tasteProfile: savedTasteProfile,
      shotRating: shotRating !== null ? shotRating : undefined,
      brewRatio: `1:${(parsedYield / parsedDose).toFixed(1)}`,
      beanAgeDays: ageData.daysOld,
      storageType: activeBean.storageType || 'bag',
      recommendationFollowed,
      targetTimeMinS: activeRecipe.targetTimeMinS,
      targetTimeMaxS: activeRecipe.targetTimeMaxS,
      targetDoseG: activeRecipe.targetDoseG,
      targetYieldG: activeRecipe.targetYieldG,
      brewTemperatureC: activeRecipe.brewTemperatureC || null,
      flairProfile: flairEnabled && activeRecipe.flairProfile ? { ...activeRecipe.flairProfile } : null,
      recommendation: rec,
      notes: preInfusionSeconds > 0 ? `Pre-infusion: ${preInfusionSeconds}s. ${notes}` : notes,
      ...(excludeFromLearning
        ? { excludeFromLearning: true, knownIssueReason: knownIssueReason || 'other' }
        : {}),
      ...(scaleShotMetrics?.scaleFlowCurve?.length
        ? {
            scaleFlowRateGs: scaleShotMetrics.scaleFlowRateGs ?? undefined,
            scaleFlowCurve: scaleShotMetrics.scaleFlowCurve,
          }
        : {}),
      ...labPressureSave.fields,
    };

    const trace = shotDiagnosticsRef.current;
    const timing = trace?.savedProfileTiming(shotRecord, dialYieldSourceRef.current);
    if (timing) shotRecord.shotProfileTiming = timing;
    const commitReplay = (dialShotPending || labPressureShotMetrics != null)
      ? labShotReplayCommitRef.current?.capture() : null;
    dialSaveRef.current = true;
    setDialSaving(true);
    setValidationError('');
    try {
      const persistedId = await db.transaction('rw', db.shots, db.settings, async () => {
        const id = await db.shots.add(shotRecord);
        if (hasLogGrinder) {
          // Read preferences inside the shot transaction to preserve concurrent settings changes.
          const settings = await db.settings.get('global') ?? { id: 'global' };
          const grindPatch = patchGrindUiForBeanGrinder(
            settings, activeBean.id, logGrinderModel, grindUiSnapshotFromControls(actualGrind),
          );
          const displayHoldClear = clearRecommendationCardDisplayHoldPatch(
            settings, activeBean.id, logGrinderModel,
          );
          await db.settings.put({ ...settings, ...grindPatch, ...displayHoldClear });
        }
        return id;
      });
      clearPendingGrind(activeBean.id, logGrinderModel);
      clearManualShotDraft(draftId);
      manualDraftId.current = null;
      try {
        trace?.save(shotRecord);
        recordSavedShotUsage(experience === 'combined' ? 'combined' : 'brew', shotRecord, labPressureShotMetrics);
      } catch (err) {
        console.warn('Shot saved but diagnostics could not be recorded:', err);
      }
      if (labCameraPressureEnabled) {
        try {
          await commitReplay?.(shotRecord.id);
        } catch (err) {
          console.warn('[lab-pressure] replay commit failed (shot curve kept):', err);
        }
      }
      setLastSavedShotId(persistedId);
      setApplyRecConfirmation('');
      setPendingBasketAdjustment(null);

      setActualTimeS('');
      setDoseOverride(null);
      setActualYieldG('');
      dialYieldSourceRef.current = null;
      setShotRating(null);
      setNotes('');
      setTasteProfile('');
      setExcludeFromLearning(false);
      setKnownIssueReason('puck_prep');
      setScaleShotMetrics(null);
      setLabPressureShotMetrics(null);
      handleResetTimer();

      const loggedPerfectShot = isPerfectShot({
        yieldG: parsedYield,
        targetYieldG: activeRecipe.targetYieldG,
        timeS: parsedTime,
        timeMinS: activeRecipe.targetTimeMinS,
        timeMaxS: activeRecipe.targetTimeMaxS,
        taste: savedTasteProfile,
      });

      if (loggedPerfectShot) {
        queueMicrotask(() => {
          triggerPerfectShotCelebration(pickCameo(), true, {
            doseG: parsedDose,
            yieldG: parsedYield,
          });
        });
      }

      const recScrollDelayMs = loggedPerfectShot ? PERFECT_SHOT_RECOMMENDATION_SCROLL_DELAY_MS : 100;
      setTimeout(() => {
        recommendationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, recScrollDelayMs);
      return true;
    } catch (err) {
      console.error("Database save failed:", err);
      setValidationError(`Error saving to database: ${err.message || 'Unknown IndexedDB Error.'}`);
      return false;
    } finally {
      dialSaveRef.current = false;
      setDialSaving(false);
    }
  };

  const lastShotOutcome =
    lastLoggedShot && activeRecipe
      ? classifyShotOutcome(lastLoggedShot, recipeContextForShot(lastLoggedShot, activeRecipe))
      : null;
  const hasDialGrinder = grinderModel !== UNSPECIFIED_GRINDER_ID;
  const beanShotsForGrinder = activeBean && hasDialGrinder
    ? filterShotsForGrinderLearning(shots, { beanId: activeBean.id, grinderModel })
    : [];
  const grinderShotsForLearning = grinderModel && hasDialGrinder
    ? filterShotsForGrinderModelLearning(shots, grinderModel)
    : [];
  const dynamicRec = hasDialGrinder ? getDialRecommendation({
    lastLoggedShot,
    lastLearningShot,
    activeBean,
    activeRecipe,
    beanShotsForGrinder,
    grinderShotsForLearning,
    grinderModel,
    flairEnabled,
    settings: appSettings,
  }) : null;
  const nicheLearningBlocksEvidence =
    isNicheZeroGrinderModel(grinderModel)
    && Boolean(dynamicRec?.nicheLearningNote)
    && !dynamicRec?.outlierGrindHeld;
  const recommendationEvidenceContext =
    (activeRecipe && beanShotsForGrinder.length > 0
      ? getRecommendationEvidenceContext(beanShotsForGrinder, activeRecipe, flairEnabled)
      : null) || dynamicRec?.evidenceContext;
  const hasLoggedShotForBean = beanShots.length > 0;
  const decafNoteSource = !beanIsDecaf(activeBean)
    ? null
    : hasLoggedShotForBean
      ? 'shots'
      : (grinderModel && getHistoricalRoastBaseline(grinderModel, activeBean?.roastType, recipes, shots, beans, 'decaf') !== null)
        ? 'decaf-history'
        : 'roast-baseline';
  const decafNote = decafNoteSource ? decafContextNote(activeBean, decafNoteSource) : null;
  const initialGrindSetting = activeBean && grinderModel && hasDialGrinder && beanShotsForGrinder.length === 0
    ? getInitialGrindRecommendation(
        grinderModel,
        activeBean.roastType,
        activeBean,
        recipes,
        shots,
        beans,
        null,
        flairEnabled,
        appSettings
      )
    : null;
  const initialGrindHintSource = (() => {
    if (!initialGrindSetting || beanShotsForGrinder.length > 0) return null;
    if (initialGrindSetting.initialSource) return initialGrindSetting.initialSource;
    if (!activeBean || !grinderModel) return null;
    const baseline = getHistoricalRoastBaseline(
      grinderModel,
      activeBean.roastType,
      recipes,
      shots,
      beans,
      beanIsDecaf(activeBean) ? 'decaf' : 'regular'
    );
    return baseline !== null ? 'roast-baseline' : 'app-default';
  })();

  const effectiveCustomGrindValue = (() => {
    if (isPresetGrinderModel(grinderModel)) {
      const spec = getPresetGrinderSpec(grinderModel);
      const resolved = resolveEffectiveZeroOffsetPresetDial(
        customGrindValue,
        spec,
        appSettings,
        beanShotsForGrinder.length > 0
      );
      if (resolved !== null) return resolved;
    }
    if (customGrindValue != null
      && (customGrindValue !== '' || isCustomGrinderModel(grinderModel, appSettings))) return customGrindValue;
    if (isPresetGrinderModel(grinderModel)) {
      const spec = getPresetGrinderSpec(grinderModel);
      if (spec) return defaultPresetGrindValue(spec, appSettings);
    }
    if (isCustomGrinderModel(grinderModel, appSettings)) {
      const profile = normalizeCustomGrinderProfile(appSettings?.customGrinder);
      if (profile) return defaultCustomGrindValue(profile);
    }
    return 15;
  })();

  const currentGrindLabel = hasDialGrinder ? formatCurrentGrindLabel(
    grinderModel,
    {
      setteMacro,
      setteMicro,
      sunbeamSetting,
      nicheZeroSetting,
      customGrindValue: effectiveCustomGrindValue,
    },
    appSettings
  ) : '';

  const basketAdjustmentBasis = buildBasketAdjustmentBasisRec(dynamicRec, grinderModel, {
    initialGrindSetting,
    hasBeanShotsForGrinder: beanShotsForGrinder.length > 0,
    grindFields: {
      setteMacro,
      setteMicro,
      sunbeamSetting,
      nicheZeroSetting,
      customGrindValue: effectiveCustomGrindValue,
    },
    settings: appSettings,
  });
  const basketScope = beanGrinderStorageKey(activeBean?.id, grinderModel);
  const basketDirection = (pendingBasketAdjustment?.scope === basketScope
    ? pendingBasketAdjustment.direction
    : resolveBasketAdjustmentDirection(
        getRecommendationCardDisplayHold(appSettings, activeBean?.id, grinderModel),
        basketAdjustmentBasis,
        grinderModel,
        appSettings
      ));
  const basketRec = applyBasketChangeToRecommendation(
    basketAdjustmentBasis, grinderModel, basketDirection, appSettings
  );
  const displayDynamicRec = basketRec?.basketChangeNote ? basketRec : dynamicRec;
  const displayedGrindLabel = displayDynamicRec?.recommendedSetting
    ? formatRecommendedGrindDisplay(grinderModel, displayDynamicRec.recommendedSetting, appSettings)
    : null;
  const grindRecommendationSummary = displayDynamicRec?.recommendedSetting
    ? formatGrindRecommendationSummary(grinderModel, displayDynamicRec, appSettings)
    : null;

  const initialGrindHint = (() => {
    if (!initialGrindHintSource) return null;
    switch (initialGrindHintSource) {
      case 'app-default':
        return buildAppDefaultInitialGrindHint(grinderModel, currentGrindLabel);
      case 'roast-baseline':
        return 'Starting grind from your dialled-in shots on other beans of this roast class.';
      case 'bean-history':
        return 'Starting grind from your logged shots on this bean (matching recipe).';
      case 'bean-history-other-recipe':
        return 'Starting grind from this bean; recipe differs from current targets — verify before brewing.';
      default:
        return null;
    }
  })();

  const timerWindowSeconds =
    (timerUsePreInfusion ? Number(activeRecipe?.flairProfile?.preinfusionTime) || 12 : 0) +
    (activeRecipe?.targetTimeMaxS || 32) +
    6;
  const timerDisplaySeconds =
    timerUsePreInfusion && timerRunning && !preInfusionPhase
      ? Math.max(0, timerSeconds - preInfusionSeconds)
      : timerSeconds;
  const timerProgress = timerRunning ? Math.min(1, timerSeconds / timerWindowSeconds) : 0;
  const scaleExtractionElapsedS =
    timerRunning && timerUsePreInfusion && !preInfusionPhase
      ? Math.max(0, timerSeconds - preInfusionSeconds)
      : timerRunning
        ? timerSeconds
        : 0;
  const scaleShowLiveReadout =
    scaleFeatureEnabled && timemoreScale.isConnected && (timerRunning || timemoreScale.liveWeightG > 0);
  const scaleShowFlow =
    scaleShowLiveReadout
    && timerRunning
    && (!timerUsePreInfusion || !preInfusionPhase);

  const applyRecommendation = async () => {
    if (!displayDynamicRec || !displayDynamicRec.recommendedSetting) return;
    const recSet = displayDynamicRec.recommendedSetting;
    const appliedLabel = displayedGrindLabel;
    
    const applyGrinder = grinderModel;
    const uiState = uiStateFromRecommendedSetting(applyGrinder, recSet, appSettings);
    if (uiState) {
      setGrinderModel(applyGrinder);
      if (uiState.setteMacro != null) setSetteMacro(uiState.setteMacro);
      if (uiState.setteMicro != null) setSetteMicro(uiState.setteMicro);
      if (uiState.sunbeamSetting != null) setSunbeamSetting(uiState.sunbeamSetting);
      if (uiState.nicheZeroSetting != null) setNicheZeroSetting(uiState.nicheZeroSetting);
      if (uiState.customGrindValue != null) setCustomGrindValue(uiState.customGrindValue);
      stashPendingGrind(applyGrinder, activeBean?.id, {
        setteMacro: uiState.setteMacro ?? setteMacro,
        setteMicro: uiState.setteMicro ?? setteMicro,
        sunbeamSetting: uiState.sunbeamSetting ?? sunbeamSetting,
        nicheZeroSetting: uiState.nicheZeroSetting ?? nicheZeroSetting,
        customGrindValue: uiState.customGrindValue ?? customGrindValue,
      });
      await patchGlobalSettings(db, (currentSettings) => {
        const recPatch = persistedSettingsPatchFromRecommendation(
          applyGrinder,
          recSet,
          currentSettings,
          activeBean?.id
        );
        const displayHoldPatch = displayDynamicRec.basketChangeNote
          ? patchRecommendationCardDisplayHold(currentSettings, activeBean?.id, applyGrinder, appliedLabel, basketDirection)
          : clearRecommendationCardDisplayHoldPatch(currentSettings, activeBean?.id, applyGrinder);
        return { ...recPatch, ...displayHoldPatch };
      });
    }

    if (grindSettingsRef.current) {
      grindSettingsRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightGrind(true);
      setTimeout(() => setHighlightGrind(false), 1500);
    }

    setPendingBasketAdjustment(null);
    setApplyRecConfirmation(appliedLabel);
    window.setTimeout(() => setApplyRecConfirmation(''), 4000);
  };

  const exportDataCSV = async () => {
    if (csvBusy) return;
    setCsvBusy(true);
    setCsvImportSummary('');
    try {
      const [allShots, allBeans, allRecipes] = await Promise.all([
        db.shots.orderBy('timestamp').reverse().toArray(),
        db.beans.toArray(),
        db.recipes.toArray(),
      ]);
      const rows = buildShotsCsvRows(allShots.filter((shot) => !isStandalonePressureShot(shot)), {
        beans: allBeans,
        recipes: allRecipes,
        formatShotGrindForHistory: (shot) => formatShotGrindForHistory(shot, appSettings),
        normalizeTasteProfile,
        formatRecFollowedForCsv,
        knownIssueReasonLabel,
      });
      const csvText = buildShotsCsvContent(SHOT_CSV_HEADERS, rows);
      const filename = `espresso_shots_${new Date().toISOString().slice(0, 10)}.csv`;
      if (isAndroidApp) {
        const file = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
        const receipt = await saveAndroidFile(file, filename);
        setCsvImportSummary(receipt.cancelled ? 'CSV export cancelled.' : `Saved ${receipt.filename || filename}.`);
      } else {
        downloadCsvFile(filename, csvText);
        setCsvImportSummary('CSV download requested. Check Downloads.');
      }
    } catch (error) {
      setCsvImportSummary(error?.message || 'Could not export CSV. Check storage and try again.');
    } finally {
      setCsvBusy(false);
    }
  };

  const reviewOrImportCsv = async (csvText, preview) => {
    setCsvBusy(true);
    setCsvImportSummary('');
    try {
      const result = await importShotsFromCsv(db, csvText, { settings: appSettings, preview });
      if (preview && result.imported > 0) setCsvImportPreview({ csvText, result });
      else {
        setCsvImportPreview(null);
        setCsvImportSummary(csvImportResultText(result));
        if (!preview && result.imported > 0) {
          void patchBrewGuidanceSettings({ brewGuideGraduationSuppressed: true });
        }
      }
    } catch (error) {
      setCsvImportSummary(error?.message || 'Import failed.');
    } finally {
      setCsvBusy(false);
    }
  };

  useEffect(() => {
    const unavailable = () => setCsvImportSummary('Android Files is unavailable. Enable a document picker and try again.');
    document.addEventListener('dialin-csv-picker-unavailable', unavailable);
    return () => document.removeEventListener('dialin-csv-picker-unavailable', unavailable);
  }, []);

  const handleImportCsvFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || csvBusy) return;
    setCsvBusy(true);
    setCsvImportPreview(null);
    try {
      await reviewOrImportCsv(await file.text(), true);
    } catch {
      setCsvImportSummary('Could not read the selected file. Save it locally and try again.');
      setCsvBusy(false);
    }
  };

  const beanAgeInfo = activeBean ? calculateEffectiveBeanAge(activeBean, null) : null;
  const beanFilteredShots = historyFilterBeanId === 'all' ? historyShots
    : historyFilterBeanId === 'standalone-pressure' ? historyShots.filter(isStandalonePressureShot)
      : shots.filter((shot) => shot.beanId === historyFilterBeanId);
  const filteredShots = historyFavouritesOnly ? beanFilteredShots.filter((shot) => favouriteIds.has(shot.id)) : beanFilteredShots;
  const showBeanConsistency = (beanId) => {
    setHistoryFilterBeanId(beanId);
    requestAnimationFrame(() => {
      const details = beanConsistencyRef.current;
      if (!details) return;
      details.open = true;
      details.querySelector('summary')?.focus();
    });
  };

  const totalShots = shots.length;
  const compliantShots = shots.filter(s => {
    const r = recipes.find(rec => rec.beanId === s.beanId);
    if (!r) return false;
    return s.actualTimeS >= (r.targetTimeMinS || 27) && s.actualTimeS <= (r.targetTimeMaxS || 32);
  }).length;
  const complianceRate = totalShots > 0 ? Math.round((compliantShots / totalShots) * 100) : 0;
  const avgExtractionTime = totalShots > 0 ? Math.round(shots.reduce((acc, s) => acc + (s.actualTimeS || 0), 0) / totalShots) : 0;

  const tasteCounts = {
    very_sour: shots.filter(s => s.tasteProfile === 'very_sour').length,
    sour: shots.filter(s => s.tasteProfile === 'sour').length,
    balanced: shots.filter((s) => normalizeTasteProfile(s.tasteProfile) === BALANCED_TASTE_PROFILE).length,
    bitter: shots.filter(s => s.tasteProfile === 'bitter').length,
    very_bitter: shots.filter(s => s.tasteProfile === 'very_bitter').length,
  };

  const ui = getAppTheme(darkMode);
  const currentTheme = {
    primary: ui.primary,
    badge: ui.badge,
    text: ui.accentText,
    card: `${ui.card} shadow-sm`,
  };
  const inputClass = `${ui.input} border`;
  const labelClass = ui.label;
  const subTextClass = ui.sub;

  const previousGrindLabel = (() => {
    const shot = shots.find((s) => s.grinderModel === grinderModel);
    if (!shot) return '';
    return formatPreviousGrindLabel(grinderModel, shot, appSettings);
  })();

  const recommendedGrindDisplay = displayedGrindLabel ?? currentGrindLabel;
  const guideSuggestedGrindLabel = displayedGrindLabel;

  const grinderBadgeLabel = getUiGrinderPresentation(grinderModel, appSettings).shortBadgeLabel;
  const showHeldbackEstimatedStartingCard =
    !dynamicRec
    && beanShotsForGrinder.length === 0
    && initialGrindHintSource === 'app-default'
    && isHeldbackEstimatedPresetId(grinderModel);

  const formatShotWhen = (timestamp) => {
    const d = new Date(timestamp);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return isToday ? `Today • ${time}` : `${d.toLocaleDateString()} • ${time}`;
  };

  const shotTimeTone = (timeS, minT, maxT) =>
    EXTRACTION_TIME_COLORS[extractionTimeStatus(timeS, minT, maxT)].label;

  const handleBrewStartTimer = () => {
    if (!requestStartTimer({ fromBrewGuide: true })) return false;
    setActualTimeS('');
    return true;
  };

  const shotCountdownOverlayVisible = shotCountdownValue != null && shotCountdownValue > 0;

  const handleBrewResetTimer = () => {
    syncBrewGuideTimerActive(false);
    handleResetTimer();
    setActualTimeS('');
  };

  useLayoutEffect(() => {
    if (activeTab === 'brew' && brewGuideEnabled) return;
    releaseBrewGuideTimer();
  }, [activeTab, brewGuideEnabled, releaseBrewGuideTimer]);

  const handleBrewHandoff = ({ timeS, yieldG } = {}) => {
    if (timeS != null && timeS !== '') setActualTimeS(timeS);
    if (yieldG != null && yieldG !== '' && Number(yieldG) > 0) {
      dialYieldSourceRef.current = null;
      setActualYieldG(yieldG);
    }
    setWasPurged(true);
    if (displayDynamicRec?.recommendedSetting) {
      const uiState = uiStateFromRecommendedSetting(grinderModel, displayDynamicRec.recommendedSetting, appSettings);
      if (uiState?.setteMacro != null) setSetteMacro(uiState.setteMacro);
      if (uiState?.setteMicro != null) setSetteMicro(uiState.setteMicro);
      if (uiState?.sunbeamSetting != null) setSunbeamSetting(uiState.sunbeamSetting);
      if (uiState?.nicheZeroSetting != null) setNicheZeroSetting(uiState.nicheZeroSetting);
      if (uiState?.customGrindValue != null) setCustomGrindValue(uiState.customGrindValue);
      stashPendingGrind(grinderModel, activeBean?.id, {
        setteMacro: uiState?.setteMacro ?? setteMacro,
        setteMicro: uiState?.setteMicro ?? setteMicro,
        sunbeamSetting: uiState?.sunbeamSetting ?? sunbeamSetting,
        nicheZeroSetting: uiState?.nicheZeroSetting ?? nicheZeroSetting,
        customGrindValue: uiState?.customGrindValue ?? customGrindValue,
      });
    }
    syncBrewGuideTimerActive(false);
    setBrewTimerHost(false);
    setShotFieldHighlights({ ...EMPTY_SHOT_FIELD_HIGHLIGHTS, taste: true });
    setActiveTab('dial');
    window.setTimeout(() => {
      tasteInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      tasteInputRef.current?.querySelector('button')?.focus();
    }, 200);
  };

  if (shouldDeferMainShellForFirstLaunch(settingsQueryResult, { hasExistingUserData })) {
    return null;
  }

  if (showFirstLaunchWizard) {
    if (!firstLaunchDataLoaded) return null;
    return <FirstLaunchWizard ui={ui} onComplete={saveSetup} />;
  }

  const savedShotNotice = lastSavedShotId != null && historyShots.some((shot) => shot.id === lastSavedShotId) && !timerRunning && !dialShotPending && pressureState === 'idle' && (
    <div className={`flex items-center justify-end gap-3 ${ui.text}`}>
      <span className="text-xs" role="status">Shot saved</span>
      <button type="button" onClick={() => void openShotShare(lastSavedShotId)}
        className={`min-h-9 text-xs font-bold ${ui.accentText}`} data-testid="saved-share-shot">Report issue</button>
      <button type="button" onClick={() => setLastSavedShotId(null)} aria-label="Dismiss shot saved" className="min-h-9 px-2">✕</button>
    </div>
  );

  return (
    <ShotLabPressureProvider
      settings={settingsSetting}
      onSaveCalibration={handleSaveLabGaugeCalibration}
      timerRunning={timerRunning}
      timerSeconds={timerSeconds}
      weighingViewOpen={weighingViewOpen}
      metricsGetterRef={labPressureMetricsGetterRef}
      shotDiagnosticsRef={shotDiagnosticsRef}
      ui={ui}
      flairProfile={activeTab === 'pressure' ? undefined : activeRecipe?.flairProfile}
      timerUsePreInfusion={timerUsePreInfusion}
      preInfusionPhase={preInfusionPhase}
      extractionElapsedS={scaleExtractionElapsedS}
      liveRelativeWeightG={timemoreScale.liveRelativeWeightG}
      scaleConnected={timemoreScale.isConnected}
      targetTimeMaxS={activeTab === 'pressure' ? undefined : activeRecipe?.targetTimeMaxS}
      labShotsLogged={labShotsWithPressureLogged}
      calibrateRequest={labCalibrateRequest}
      onCalibrationOpenChange={setLabCalibrationOpen}
      registerOpenCalibrate={(fn) => {
        labPressureOpenCalibrateRef.current = fn;
      }}
      preShotDialCheckSurface={
        (activeTab === 'pressure' && pressureState === 'idle' && !timerRunning)
        || (activeTab === 'dial' && activeBeansList.length > 0 && !timerRunning) || weighingViewOpen
      }
      shotReplayCommitRef={labShotReplayCommitRef}
      shotReplayDiscardRef={labShotReplayDiscardRef}
      onLabShotReplayStored={refreshLabReplayShotId}
      usageEnabled={usageEnabled}
    >
    <div data-app-shell className={`min-h-screen ${ui.page} relative`}>
      <LabPressurePreShotConfirm
        open={labZeroConfirmOpen}
        ui={ui}
        onYes={() => {
          labZeroConfirmedSessionRef.current = true;
          setLabZeroConfirmOpen(false);
          const opts = labPendingStartOptsRef.current || {};
          labPendingStartOptsRef.current = null;
          requestStartTimer(opts);
        }}
        onRecalibrate={() => {
          setLabZeroConfirmOpen(false);
          labPendingStartOptsRef.current = null;
          void patchGlobalSettings(db, (row) => ({
            [LAB_GAUGE_TAP_CALIBRATION_KEY]: {
              ...(row?.[LAB_GAUGE_TAP_CALIBRATION_KEY] || {}),
              viewMoved: true,
            },
          }));
          setLabCalibrateRequest((n) => n + 1);
        }}
        onCancel={() => {
          setLabZeroConfirmOpen(false);
          labPendingStartOptsRef.current = null;
        }}
      />
      <PwaInstallBanner ui={ui} darkMode={darkMode} />

      <WeighingView
        open={weighingViewOpen}
        onClose={() => setWeighingViewOpen(false)}
        ui={ui}
        liveWeightG={timemoreScale.liveWeightG}
        targetDoseG={activeRecipe?.targetDoseG}
        batteryPercent={timemoreScale.batteryPercent}
        onTare={timemoreScale.tare}
      />

      {shotCountdownOverlayVisible && (
        <div className="fixed inset-0 z-[65] flex flex-col items-center justify-center bg-[#121212] select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#9a9690] mb-6">Get ready</p>
          <p className="text-[clamp(5rem,28vw,8rem)] font-black tabular-nums text-[#ede9e3] leading-none">
            {shotCountdownValue}
          </p>
          <button
            type="button"
            onClick={cancelShotStart}
            className="mt-10 px-5 py-2.5 rounded-xl border border-[#3a3a3a] text-[#9a9690] text-sm font-semibold"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Adaptive live shot screen; explicit controls keep metric/camera taps safe. */}
      {timerRunning && pressureState !== 'recording' && !brewTimerHost && !brewGuideTimerActive && (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-[#121110] select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="shot-timer-header h-14 px-4 flex items-center justify-between border-b border-[#1e1e1e] shrink-0">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${timerRunning ? 'bg-[#3dd68c] animate-pulse' : 'bg-[#5a5754]'}`} />
              <span className="text-[11px] tracking-[0.14em] font-semibold text-[#9a9690] uppercase">
                {timerUsePreInfusion && preInfusionPhase
                  ? 'Pre-infusion'
                  : timerUsePreInfusion
                    ? `Extraction · pre ${preInfusionSeconds.toFixed(1)}s`
                    : 'Extracting'}
              </span>
            </div>
            <button
              type="button"
              data-timer-dismiss
              onClick={(e) => { e.stopPropagation(); handleCancelTimer(); }}
              className="w-9 h-9 rounded-full bg-[#1e1e1e] border border-[#262626] flex items-center justify-center"
              aria-label="Cancel timer"
            >
              <X className="w-4 h-4 text-[#9a9690]" />
            </button>
          </div>

          <div className="flex flex-col flex-1 min-h-0 overflow-y-auto px-4 py-3 w-full max-w-xl mx-auto">
            <AdaptiveShotScreen
              settings={settingsSetting}
              seconds={timerUsePreInfusion && !preInfusionPhase ? timerDisplaySeconds : timerSeconds}
              targetYieldG={activeRecipe?.targetYieldG}
              targetTimeS={activeRecipe?.targetTimeMaxS}
              scaleEnabled={scaleFeatureEnabled}
              flowGs={timemoreScale.displayFlowGs}
              flowSeries={alignedLiveFlow}
              yieldSettleActive={yieldSettleActive}
              frozenYieldG={frozenShotWeightG}
              onGaugeVisibilityChange={handleShotGaugeVisibility}
            />
            <p className="text-center text-xs text-[#a09880] mt-2 h-4 shrink-0">Total {timerSeconds.toFixed(1)}s · {timerUsePreInfusion && preInfusionPhase ? 'pre-infusing' : 'extraction'}</p>
          </div>

          <div className="shot-timer-footer px-4 pb-3 pt-1 space-y-2 max-w-md mx-auto w-full shrink-0">
            <div className="w-full h-1 bg-[#1e1e1e] rounded-full overflow-hidden pointer-events-none">
              <div
                className="h-full bg-[#c88a4b] transition-[width] duration-100 ease-linear"
                style={{ width: `${timerProgress * 100}%` }}
              />
            </div>

            <p className="shot-timer-hint text-center text-[11px] text-[#4a4846] pointer-events-none">
              {timerUsePreInfusion && preInfusionPhase
                ? 'End pre-infusion to begin extraction'
                : 'Stop shot to fill shot time'}
            </p>

            <div className="flex flex-col gap-3 pointer-events-auto">
              {timerUsePreInfusion && preInfusionPhase ? (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleEndPreInfusion(); }}
                  className="w-full min-h-[52px] rounded-[18px] bg-[#c88a4b] text-[#121212] font-bold text-[15px] active:scale-[0.99]"
                >
                  End pre-infusion
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleStopTimer(); }}
                  className="shot-timer-stop-btn w-full min-h-[56px] rounded-[20px] bg-[#c88a4b] text-[#121212] font-bold text-base active:scale-[0.99] "
                >
                  Stop shot
                </button>
              )}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleCancelTimer(); }}
                className="shot-timer-cancel-btn w-full min-h-[48px] rounded-[14px] bg-[#1e1e1e] border border-[#262626] text-[13px] font-medium text-[#6b6457]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main scrollable content — padded for fixed bottom nav (+ log bar on dial) */}
      <div className={`max-w-xl mx-auto px-4 pt-5 ${
        activeTab === 'dial' && activeBeansList.length > 0
          ? 'dial-form-content pb-40'
          : activeTab === 'beans'
            ? 'pb-32'
            : 'pb-24'
      }`}>
        
        <header className={`flex items-center justify-between pb-5 mb-6 border-b ${ui.headerBorder}`}>
          <div
            className="flex items-center gap-3 cursor-pointer select-none"
            onClick={handleLogoClick}
            title="Espresso Dial-In"
            data-testid="app-header-logo"
          >
            <img
              src={darkMode ? '/logo-header-dark.svg' : '/logo-header-light.svg'}
              alt="Espresso Dial-In"
              width={32}
              height={32}
              className="w-8 h-8"
            />
            <div>
              <h1 className={`text-base font-bold ${ui.text} tracking-tight leading-none`}>Espresso Dial-In</h1>
              <p className={`text-[10px] ${ui.muted} tracking-widest uppercase mt-0.5`}>Precision dial-in</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openSettings}
              disabled={pressureState !== 'idle' || (dialShotPending && !timerRunning) || dialSaving}
              className={`hit-target hit-target-y p-2 ${ui.ghostBtn} hover:text-[#c88a4b] transition-colors`}
              title="Settings"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* ── TAB CONTENT ─────────────────────────────────────────────────── */}

        {activeTab === 'pressure' && (
          <StandalonePressureRecorder
            ui={ui}
            state={pressureState}
            cameraAvailable={isPressureLabEnabled()}
            simulatedPressure={isPressureSimAllowed()}
            onEnableCamera={() => void handleToggleLabCameraPressure(true)}
            onStart={startStandalonePressure}
            onStop={handleStopTimer}
            onDiscard={() => {
              labShotReplayDiscardRef.current?.();
              finishStandaloneReview();
            }}
            onSave={saveStandalonePressure}
            onSettings={openSettings}
            onHistory={() => { setHistoryFilterBeanId('all'); setHistoryFavouritesOnly(false); setActiveTab('history'); }}
            elapsed={formatTimerLive(pressureState === 'review' ? actualTimeS : timerSeconds)}
            pressure={labPressureShotMetrics}
            details={pressureDetails}
            setDetails={setPressureDetails}
            saving={pressureSaving}
            settling={yieldSettleActive}
            error={pressureError}
            scale={scaleFeatureEnabled ? timemoreScale : null}
          />
        )}

        {activeTab === 'dial' && (
          <div className="space-y-4">
            {activeBeansList.length === 0 ? (
              <div className={`${ui.card} p-10 rounded-2xl text-center space-y-4`}>
                <p className="text-[#6b6457] text-sm">No active coffee bean profiles.</p>
                <button onClick={() => setActiveTab('beans')} className="bg-[#c88a4b] hover:bg-[#e0a660] text-[#121110] font-bold px-6 py-3 rounded-xl text-sm transition-colors">
                  Add Your First Bean
                </button>
              </div>
            ) : (
              <>
                {/* ── BEAN + RECIPE (top card) ─────────────────────────── */}
                <div className={`${ui.card} p-4 rounded-2xl space-y-3`} data-testid="dial-bean-card">
                  <select
                    data-testid="dial-bean-select"
                    style={{ minHeight: 44 }}
                    disabled={dialShotPending || dialSaving}
                    value={effectiveBeanId}
                    onChange={(e) => selectActiveBean(e.target.value)}
                    className={`bg-transparent ${ui.text} font-bold text-base focus:outline-none w-full truncate`}
                  >
                    {activeBeansList.map(b => (
                      <option key={b.id} value={b.id} className="bg-[#1a1815]">
                        {formatBeanDisplayName(b)}{beanIsDecaf(b) ? ' · Decaf' : ''}{b.rating ? ` [${Number(b.rating).toFixed(1)}]` : ''}
                      </option>
                    ))}
                  </select>
                  <div
                    className="flex items-center justify-between gap-2 min-w-0"
                    data-testid="dial-bean-actions"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      {activeBean?.storageType === 'frozen' && (
                        <button type="button" onClick={handleThawNewBag} className={`text-[10px] ${ui.accentText} font-semibold hover:underline shrink-0`}>
                          Thaw new bag
                        </button>
                      )}
                      {activeBean?.storageType === 'frozen' && activeBean.thawHistory?.length > 0 && (
                        <button type="button" onClick={handleReverseThaw} className={`text-[10px] ${ui.sub} flex items-center gap-1 shrink-0`}>
                          <RotateCcw className="w-3 h-3" /> Undo thaw
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={dialShotPending || dialSaving}
                      onClick={() => handleToggleFinished(activeBean.id, activeBean.isFinished)}
                      data-testid="mark-bean-finished"
                      className={`text-[11px] font-semibold px-3 py-2 rounded-lg border min-h-[40px] shrink-0 ${
                        activeBean.isFinished
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                          : `${ui.secondaryBtn}`
                      }`}
                    >
                      {activeBean.isFinished ? 'Mark beans as active' : 'Mark beans as finished'}
                    </button>
                  </div>

                  {activeRecipe && (
                    <div className="grid grid-cols-3 gap-2 text-center">
                      {[
                        { label: 'Target dose', value: `${activeRecipe.targetDoseG || 18}g` },
                        { label: 'Yield', value: `${activeRecipe.targetYieldG || 36}g` },
                        { label: 'Time', value: `${activeRecipe.targetTimeMinS || 27}–${activeRecipe.targetTimeMaxS || 32}s` },
                      ].map((cell) => (
                        <div key={cell.label} className={`${ui.cardInset} rounded-xl p-3`}>
                          <p className={`text-[9px] uppercase tracking-wider ${ui.muted} mb-1`}>{cell.label}</p>
                          <p className={`text-lg font-black ${ui.text}`}>{cell.value}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className={ui.sub}>
                      {activeBean?.storageType} • {activeBean?.roastType} roast
                      {beanIsDecaf(activeBean) ? ' • Decaf' : ''}
                      {activeRecipe?.brewTemperatureC ? ` • ${activeRecipe.brewTemperatureC}°C` : ''}
                    </span>
                    {beanAgeInfo && (
                      <span className={`${ui.badge} px-2 py-0.5 rounded-full text-[10px] font-semibold`}>
                        Effective age: {beanAgeInfo.daysOld} days
                      </span>
                    )}
                  </div>

                  {beanAgeInfo?.notice && (
                    <p className={`text-[10px] ${ui.accentText} ${ui.freezeHint} p-2.5 rounded-lg`}>{beanAgeInfo.notice}</p>
                  )}

                  {flairEnabled && activeRecipe && (
                    <div className={`pt-3 border-t ${ui.headerBorder} space-y-3`}>
                      <div className="flex items-end justify-between gap-2">
                        <p className={`text-[10px] uppercase tracking-wider ${ui.muted}`}>Pressure profile</p>
                        <button type="button" disabled={dialShotPending || dialSaving} onClick={handleEditOnBeansFromDial} className={`text-[10px] ${ui.accentText} font-semibold`}>
                          Edit on Beans
                        </button>
                      </div>
                      <div className={`${ui.cardInset} rounded-xl px-3 py-2`}>
                        <PressureProfileChart
                          profile={activeRecipe.flairProfile}
                          progress={timerRunning ? timerProgress : null}
                          liveFlowSamples={scaleLiveFlowOnProfile}
                          flowTimeOffsetSec={flowChartTimeOffsetSec}
                          scaleConnected={timemoreScale.isConnected}
                          extractionElapsedS={scaleExtractionElapsedS}
                          liveRelativeWeightG={timemoreScale.liveRelativeWeightG}
                          targetTimeMaxS={activeRecipe?.targetTimeMaxS}
                          targetYieldG={activeRecipe?.targetYieldG}
                          timerRunning={timerRunning}
                          timerUsePreInfusion={timerUsePreInfusion}
                          preInfusionPhase={preInfusionPhase}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* ── GRIND ADJUSTMENT HERO ───────────────────────────── */}
                {hasDialGrinder ? <div ref={recommendationRef} data-testid="grind-adjustment-card" className={`${ui.card} p-4 rounded-2xl space-y-3 shadow-[0_8px_28px_rgba(0,0,0,0.28)]`}>
                  <div className="flex justify-between items-center">
                    <p className={`text-[10px] font-bold uppercase tracking-[0.22em] ${ui.accentText}`}>Grind adjustment</p>
                    <span className={`text-[10px] ${ui.muted} tabular-nums`}>
                      {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>

                  {displayDynamicRec?.ageWarning && (
                    <div className={`flex items-start gap-2 text-xs ${ui.accentText} ${ui.freezeHint} p-3 rounded-xl`}>
                      <Flame className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{displayDynamicRec.ageWarning}</span>
                    </div>
                  )}

                  <div className="flex items-end gap-3 flex-wrap">
                    <p className={`text-5xl sm:text-6xl font-black font-mono leading-none ${ui.text}`}>{recommendedGrindDisplay}</p>
                    <div className="flex flex-col gap-1.5 mb-1">
                      <span className={`text-[10px] ${ui.cardInset} px-2.5 py-1 rounded-lg font-semibold ${ui.sub}`}>{grinderBadgeLabel}</span>
                      {showHeldbackEstimatedStartingCard && (
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md text-center ${ui.cardInset} ${ui.accentText}`}
                        >
                          Estimated
                        </span>
                      )}
                      {lastShotOutcome?.statusLabel && (
                        <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md text-center ${lastShotOutcome.isDialledIn ? ui.badge : `${ui.cardInset} ${ui.muted}`}`}>
                          {lastShotOutcome.statusLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {dynamicRec?.previousRecipeDisclaimer && (
                    <p className={`text-[10px] ${ui.muted} leading-relaxed`}>{dynamicRec.previousRecipeDisclaimer}</p>
                  )}
                  {grindRecommendationSummary && (
                    <p className={`text-sm ${ui.sub} leading-relaxed`}>{grindRecommendationSummary}</p>
                  )}
                  {displayDynamicRec?.basketChangeNote && (
                    <p className={`text-[10px] ${ui.accentText} font-semibold`}>{displayDynamicRec.basketChangeNote}</p>
                  )}
                  {recommendationEvidenceContext && !nicheLearningBlocksEvidence && (
                    <p className={`text-[10px] ${ui.muted}`}>{recommendationEvidenceContext}</p>
                  )}
                  {dynamicRec?.nicheLearningNote && !dynamicRec?.outlierGrindHeld && (
                    <p className={`text-[10px] ${ui.muted} leading-relaxed`}>{dynamicRec.nicheLearningNote}</p>
                  )}
                  {dynamicRec?.nicheEmpiricalValidationNote && (
                    <p className={`text-[10px] ${ui.muted} leading-relaxed`}>{dynamicRec.nicheEmpiricalValidationNote}</p>
                  )}
                  {decafNote && (
                    <p className={`text-[10px] ${ui.accentText} ${ui.freezeHint} p-2.5 rounded-lg`}>{decafNote}</p>
                  )}
                  {!dynamicRec && beanShotsForGrinder.length === 0 && (
                    <>
                      <p className={`text-sm ${ui.sub}`}>Start here, then log your first shot to begin dialling in.</p>
                      {initialGrindHint && (
                        <p className={`text-[10px] ${ui.muted}`}>{initialGrindHint}</p>
                      )}
                      {initialGrindSetting && !initialGrindHint && (
                        <p className={`text-[10px] ${ui.muted}`}>Based on previous bean history</p>
                      )}
                    </>
                  )}

                  {dynamicRec?.flairWaterTempAdvice && (
                    <div className={`text-xs ${ui.accentText} ${ui.freezeHint} p-3 rounded-xl`}>
                      {dynamicRec.flairWaterTempAdvice}
                    </div>
                  )}
                  {dynamicRec?.warning && (
                    <div className="flex items-start gap-1.5 bg-[rgba(180,60,60,0.08)] border border-[rgba(180,60,60,0.2)] p-2 rounded-lg text-[10px] leading-snug text-[#d08080]">
                      <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                      <span className="min-w-0">{dynamicRec.warning}</span>
                    </div>
                  )}
                  {dynamicRec?.subRecommendation && (
                    <p className={`text-xs ${ui.sub}`}>{dynamicRec.subRecommendation}</p>
                  )}

                  {applyRecConfirmation && applyRecConfirmation === displayedGrindLabel && (
                    <p className={`text-xs font-semibold ${ui.accentText}`} role="status">
                      Grind set to {applyRecConfirmation}.
                    </p>
                  )}

                  <div className={`space-y-2 pt-3 border-t ${ui.headerBorder}`}>
                    <p
                      data-testid="grind-card-last-shot-note"
                      className={`text-xs ${ui.muted} min-w-0 w-full leading-snug`}
                    >
                      {lastLoggedShot
                        ? `Last shot ${lastLoggedShot.actualTimeS || 0}s (${tasteProfileDisplayLabel(lastLoggedShot.tasteProfile)})${lastShotOutcome?.statusLabel ? ` · ${lastShotOutcome.statusLabel}` : ''}${lastLoggedShot.excludeFromLearning ? ` · kept in history, not used for learning${lastLoggedShot.knownIssueReason ? ` (${knownIssueReasonLabel(lastLoggedShot.knownIssueReason)})` : ''}` : ''}${lastLearningShot && lastLearningShot.id !== lastLoggedShot?.id ? ' · grind from earlier shot' : ''}${formatLastShotUserNoteSuffix(lastLoggedShot.notes)} · logging ${currentGrindLabel}`
                        : `Logging grind ${currentGrindLabel}`}
                    </p>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setBasketChangePromptOpen(true)}
                        className={`text-[10px] px-3 py-2 rounded-lg ${ui.secondaryBtn} font-semibold opacity-80`}
                      >
                        Changed basket
                      </button>
                      {displayDynamicRec?.recommendedSetting && (
                        <button
                          type="button"
                          onClick={applyRecommendation}
                          className={`text-xs px-4 py-2.5 rounded-xl flex items-center gap-1 min-h-[44px] shrink-0 transition-colors ${ui.applyRec}`}
                        >
                          Apply rec <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div> : (
                  <div className={`${ui.card} p-4 rounded-2xl text-sm ${ui.sub}`}>
                    <p>Shots are logged without a grinder. Choose a grinder in My setup to get recommendations for future shots.</p>
                    <button type="button" onClick={() => openSettings()} className={`min-h-11 font-semibold ${ui.accentText}`}>Open Settings</button>
                  </div>
                )}

                {basketChangePromptOpen && (
                  <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-4 bg-black/70">
                    <div className={`${ui.card} rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl`}>
                      <h3 className={`text-sm font-bold ${ui.text}`}>Basket change</h3>
                      <p className={`text-xs ${ui.muted}`}>
                        Apply a one-time grind tweak to the next recommendation only (not saved to your learning model).
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingBasketAdjustment({ scope: basketScope, direction: BASKET_FLOW_MORE_HOLES });
                          setBasketChangePromptOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 rounded-xl ${ui.secondaryBtn} text-sm font-semibold`}
                      >
                        More holes / faster flow
                        <span className={`block text-[10px] font-normal ${ui.muted} mt-0.5`}>Grind a little finer for the next suggestion</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingBasketAdjustment({ scope: basketScope, direction: BASKET_FLOW_FEWER_HOLES });
                          setBasketChangePromptOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 rounded-xl ${ui.secondaryBtn} text-sm font-semibold`}
                      >
                        Fewer holes / tighter flow
                        <span className={`block text-[10px] font-normal ${ui.muted} mt-0.5`}>Grind a little coarser for the next suggestion</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBasketChangePromptOpen(false)}
                        className={`w-full py-2.5 text-xs font-bold ${ui.ghostBtn}`}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {showBrewGraduationPrompt && (
                  <BrewGraduationPrompt
                    ui={ui}
                    onUseQuickChecklist={handleUseQuickChecklist}
                    onKeepFullGuide={handleKeepFullBrewGuide}
                    onNoChecklist={handleNoBrewChecklist}
                    onDismiss={handleKeepFullBrewGuide}
                  />
                )}

                {brewGuideEnabled && brewGuidanceMode === BREW_GUIDANCE_MODES.quick && activeBean && activeRecipe && (
                  <QuickChecklistCard
                    ui={ui}
                    accessories={brewGuideAccessories}
                    dial={{
                      beanName: activeBean?.name || '',
                      doseG: activeRecipe?.targetDoseG,
                      yieldG: activeRecipe?.targetYieldG,
                      timeMinS: activeRecipe?.targetTimeMinS,
                      timeMaxS: activeRecipe?.targetTimeMaxS,
                      brewTemperatureC: activeRecipe?.brewTemperatureC,
                      grinderModel,
                      grindLabel: currentGrindLabel,
                      suggestedGrindLabel: guideSuggestedGrindLabel,
                      previousGrindLabel,
                    }}
                    onOpenFullGuide={() => setActiveTab('brew')}
                    onRevertToFullGuide={handleRevertToFullBrewGuide}
                    onNoChecklist={handleNoBrewChecklist}
                    onEditAccessories={handleOpenBrewAccessories}
                  />
                )}

                {/* ── SHOT LOG FORM ─────────────────────────────────────── */}
                <form onSubmit={handleLogShot} noValidate className="space-y-3">

                  {validationError && (
                    <div className="bg-[rgba(180,60,60,0.12)] border border-[rgba(180,60,60,0.3)] p-3 rounded-xl text-xs text-[#d08080] font-semibold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{validationError}</span>
                    </div>
                  )}

                  <div className={`${ui.card} p-4 rounded-2xl space-y-3`}>
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className={`text-[10px] uppercase tracking-widest ${ui.muted} mb-1.5`}>Live shot timer</p>
                        <span className={`text-4xl font-black font-mono tabular-nums ${ui.text}`}>{formatTime(timerSeconds)}</span>
                        {scaleShowLiveReadout && (
                          <ShotTimerWeightReadout
                            variant="dial-inline"
                            timerRunning={timerRunning}
                            showFlow={scaleShowFlow}
                            displayFlowGs={timemoreScale.displayFlowGs}
                            darkMode={darkMode}
                            ui={ui}
                            yieldSettleActive={yieldSettleActive}
                            frozenYieldG={frozenShotWeightG}
                          />
                        )}
                        {!timerRunning && (
                          <ShotLabPressureIntegration variant="inline" ui={ui} />
                        )}
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button type="button" disabled={dialShotPending || dialSaving} onClick={() => requestStartTimerWithLab()} className="px-6 py-3.5 min-h-[48px] bg-[#c88a4b] hover:bg-[#e0a660] text-[#121110] rounded-xl font-bold flex items-center gap-2 transition-colors disabled:opacity-60">
                          <Play className="w-4 h-4 fill-current" /> Start
                        </button>
                        <button type="button" aria-label={dialShotPending || dialHasMeasurements ? 'Discard shot' : 'Reset timer'} disabled={yieldSettleActive || dialSaving} onClick={discardDialShot} className={`p-3.5 min-h-[48px] min-w-[48px] ${ui.secondaryBtn} rounded-xl`}>
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {dialShotPending && !timerRunning && (
                      <div role="status" className={`text-xs ${ui.sub}`}>
                        <p>Save or discard this shot before switching workflows.</p>
                        {Number.isFinite(labPressureShotMetrics?.labPressurePeakBar) && (
                          <p>Peak pressure {labPressureShotMetrics.labPressurePeakBar.toFixed(1)} bar</p>
                        )}
                      </div>
                    )}
                    {!dialShotPending && labCameraPressureEnabled && (
                      <LabPressureStartPanel
                        enabled={labCameraPressureEnabled}
                        calibrated={Boolean(labGaugeTapCalibrationFromSettings(settingsSetting))}
                        viewMoved={settingsSetting?.labGaugeTapCalibration?.viewMoved === true}
                        onRecalibrate={() => setLabCalibrateRequest((n) => n + 1)}
                        onDisable={experience === 'combined' ? () => void handleToggleLabCameraPressure(false) : undefined}
                        ui={ui}
                      />
                    )}
                    {experience === 'combined' && isPressureLabEnabled() && !labCameraPressureEnabled && !dialShotPending && (
                      <button type="button" onClick={() => void handleToggleLabCameraPressure(true)}
                        className={`min-h-11 text-xs font-semibold ${ui.accentText}`}>
                        Enable camera pressure (optional)
                      </button>
                    )}
                    {scaleFeatureEnabled && !devUrlSimScaleActive && (
                      <ScaleTimerControls
                        ui={ui}
                        simAllowed={timemoreScale.simAllowed}
                        bleAvailable={timemoreScale.bleAvailable}
                        transportKind={timemoreScale.transportKind}
                        onTransportKindChange={timemoreScale.setTransportKind}
                        connectStatus={timemoreScale.connectStatus}
                        connectError={timemoreScale.connectError}
                        isConnected={timemoreScale.isConnected}
                        liveWeightG={timemoreScale.liveWeightG}
                        batteryPercent={timemoreScale.batteryPercent}
                        timerRunning={timerRunning}
                        onOpenWeighingView={() => setWeighingViewOpen(true)}
                        onConnect={timemoreScale.connect}
                        reconnect={timemoreScale.reconnect}
                        connectionLocked={timemoreScale.connectionLocked}
                        onDisconnect={() => {
                          setWeighingViewOpen(false);
                          timemoreScale.disconnect();
                        }}
                        onTare={timemoreScale.tare}
                        scaleDebugLines={scaleDebugLines}
                      />
                    )}
                    {!dialShotPending && labCameraPressureEnabled && (
                      <LabPreShotDialUnderScale
                        labEnabled={labCameraPressureEnabled}
                        calibrated={Boolean(labGaugeTapCalibrationFromSettings(settingsSetting))}
                        timerRunning={timerRunning}
                        ui={ui}
                      />
                    )}
                    <p className="text-[10px] text-[#6b6457]">
                      {timerUsePreInfusion
                        ? 'Fullscreen timer: use End pre-infusion, then Stop shot.'
                        : 'Fullscreen timer: use Stop shot to finish.'}
                    </p>
                  </div>

                  {/* Grind setting */}
                  {hasDialGrinder && <div ref={grindSettingsRef} className={`${ui.card} p-4 rounded-2xl transition-all duration-300 ${highlightGrind ? 'ring-2 ring-[#c88a4b] border-[#c88a4b]/60' : ''}`}>
                    <div className="flex justify-between items-center mb-3">
                      <p className={`text-[10px] uppercase tracking-widest ${ui.muted}`}>Grind setting used</p>
                      <span className={`text-[10px] ${ui.accentText} font-semibold`}>{grinderModel}</span>
                    </div>

                    <GrinderGrindControls
                      grinderModel={grinderModel}
                      settings={appSettings}
                      setteMacro={setteMacro}
                      setteMicro={setteMicro}
                      sunbeamSetting={sunbeamSetting}
                      nicheZeroSetting={nicheZeroSetting}
                      customGrindValue={effectiveCustomGrindValue}
                      onSetteMacroChange={handleSetteMacroChange}
                      onSetteMicroChange={handleSetteMicroChange}
                      onSunbeamChange={handleSunbeamChange}
                      onCustomGrindChange={handleCustomGrindChange}
                      onNicheZeroChange={handleNicheZeroChange}
                      ui={ui}
                    />
                    <PresetGrinderAuxFields
                      grinderModel={grinderModel}
                      settings={appSettings}
                      inputClass={inputClass}
                      ui={ui}
                      onPatchSettings={(patch) => patchBrewGuidanceSettings(patch)}
                    />

                    <div className={`mt-4 flex items-center justify-between pt-3 border-t ${ui.modalDivider}`}>
                      <span className="text-sm text-[#a09880]">Grinder purged?</span>
                      <button
                        type="button"
                        onClick={() => setWasPurged(!wasPurged)}
                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors ${wasPurged ? 'bg-[rgba(200,138,75,0.12)] text-[#c88a4b] border border-[rgba(200,138,75,0.3)]' : 'bg-[rgba(180,60,60,0.1)] text-[#d08080] border border-[rgba(180,60,60,0.2)]'}`}
                      >
                        {wasPurged ? 'Yes — Purged' : 'No — Unpurged ⚠️'}
                      </button>
                    </div>
                  </div>}

                  {/* Dose / Yield / Time */}
                  <div className="grid grid-cols-3 gap-2">
                    <div
                      ref={doseInputRef}
                      className={`${ui.card} p-3 rounded-2xl transition-all duration-300 ${shotFieldAttentionClass(shotFieldHighlights.dose)}`}
                    >
                      <label htmlFor="shot-dose" className={`${ui.fieldLabel} block mb-2`}>Dose (g)</label>
                      <input
                        id="shot-dose"
                        type="number" step="any"
                        {...fieldErrorAttributes('shot-dose', shotFieldHighlights.dose)}
                        value={actualDoseG}
                        onChange={(e) => {
                          persistManualShotEdit({ dose: e.target.value });
                          setDoseOverride({ beanId: activeBean.id, value: e.target.value });
                          setShotFieldHighlights((prev) => ({ ...prev, dose: false }));
                        }}
                        className={`w-full bg-transparent ${ui.text} text-center text-xl font-black focus:outline-none`}
                      />
                      <FieldError field="shot-dose" error={shotFieldHighlights.dose} />
                    </div>
                    <div
                      ref={yieldInputRef}
                      data-testid="dial-yield-tile"
                      className={`${ui.card} p-3 rounded-2xl transition-all duration-300 ${shotFieldAttentionClass(shotFieldHighlights.yield)}${perfectShotYieldRing ? ' perfect-shot-yield-ring' : ''}`}
                      style={
                        perfectShotYieldRing
                          ? {
                              '--perfect-shot-celebration-duration': `${PERFECT_SHOT_CELEBRATION_MS}ms`,
                            }
                          : undefined
                      }
                    >
                      <label htmlFor="shot-yield" className={`${ui.fieldLabel} block mb-2`}>Yield (g) *</label>
                      <input
                        id="shot-yield"
                        type="number" step="0.1"
                        placeholder="e.g. 36"
                        {...fieldErrorAttributes('shot-yield', shotFieldHighlights.yield)}
                        value={yieldDisplayValue}
                        readOnly={yieldTileCelebrating}
                        onChange={(e) => {
                          if (yieldSettleActive) yieldSettleUserEditedRef.current = true;
                          dialYieldSourceRef.current = 'manual';
                          persistManualShotEdit({ yieldG: e.target.value });
                          setActualYieldG(e.target.value);
                          setShotFieldHighlights((prev) => ({ ...prev, yield: false }));
                        }}
                        className={`w-full bg-transparent ${ui.text} text-center text-xl font-black focus:outline-none ${darkMode ? 'placeholder:text-[#a09880]' : 'placeholder:text-[#6b6358]'} placeholder:font-medium${yieldTileCelebrating ? ' perfect-shot-yield-value' : ''}`}
                      />
                      <FieldError field="shot-yield" error={shotFieldHighlights.yield} />
                      <p
                        className={`text-[9px] text-center mt-1 ${yieldTileCelebrating ? 'perfect-shot-yield-ratio' : ui.accentText}`}
                        data-testid="dial-yield-ratio"
                      >
                        {yieldRatioLine}
                      </p>
                      {yieldSettleActive && (
                        <p className={`text-[10px] ${ui.muted} text-center mt-2`} role="status">
                          Reading final weight…
                        </p>
                      )}
                    </div>
                    <div
                      ref={timeInputRef}
                      data-testid="dial-time-tile"
                      className={`${ui.card} p-3 rounded-2xl transition-all duration-300 ${shotFieldAttentionClass(shotFieldHighlights.time)}`}
                    >
                      <label htmlFor="shot-time" className={`${ui.fieldLabel} block mb-2`}>Time (s) *</label>
                      <input
                        id="shot-time"
                        type="number"
                        step="any"
                        placeholder="e.g. 28"
                        {...fieldErrorAttributes('shot-time', shotFieldHighlights.time)}
                        value={actualTimeS}
                        onChange={(e) => {
                          persistManualShotEdit({ time: e.target.value });
                          setActualTimeS(e.target.value);
                          setShotFieldHighlights((prev) => ({ ...prev, time: false }));
                        }}
                        className={`w-full bg-transparent ${ui.text} text-center text-xl font-black focus:outline-none ${darkMode ? 'placeholder:text-[#a09880]' : 'placeholder:text-[#6b6358]'} placeholder:font-medium`}
                      />
                      <FieldError field="shot-time" error={shotFieldHighlights.time} />
                      {yieldTileCelebrating && (
                        <p className="text-[8px] perfect-shot-time-in-range text-center mt-1" data-testid="dial-time-in-range">
                          in range
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Taste selector */}
                  <div
                    className={`${ui.card} p-4 rounded-2xl space-y-3 transition-all duration-300 ${shotFieldAttentionClass(shotFieldHighlights.taste)}`}
                    ref={tasteInputRef}
                  >
                    <label className={ui.fieldLabel}>Extraction taste *</label>
                    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Extraction taste"
                      {...fieldErrorAttributes('shot-taste', shotFieldHighlights.taste)}
                    >
                      {[
                        { id: 'very_sour', label: 'V.Sour' },
                        { id: 'sour', label: 'Sour' },
                        { id: BALANCED_TASTE_PROFILE, label: 'Balanced' },
                        { id: 'bitter', label: 'Bitter' },
                        { id: 'very_bitter', label: 'V.Bitter' }
                      ].map(f => (
                        <button
                          type="button"
                          key={f.id}
                          onClick={() => {
                            persistManualShotEdit({ taste: f.id });
                            setTasteProfile(f.id);
                            setShotFieldHighlights((prev) => ({ ...prev, taste: false }));
                          }}
                          className={`py-3 text-[10px] font-bold rounded-xl border transition-all ${
                            tasteProfilesMatch(tasteProfile, f.id)
                              ? 'bg-[#c88a4b] border-[#c88a4b] text-[#121110]'
                              : `${ui.chip} ${darkMode ? 'hover:border-[#3d3830]' : 'hover:border-[#bfb3a1]'}`
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <FieldError field="shot-taste" error={shotFieldHighlights.taste} />

                    {/* Star rating */}
                    <div className={`flex items-center justify-between pt-2 border-t ${ui.modalDivider}`}>
                      <span className="text-xs text-[#6b6457]">Shot rating (optional)</span>
                      <div className="flex gap-1">
                        {[1,2,3,4,5].map(star => (
                          <button
                            type="button"
                            key={star}
                            aria-label={`Rate shot ${star} out of 5`}
                            aria-pressed={shotRating === star}
                            onClick={() => {
                              persistManualShotEdit({ rating: star });
                              setShotRating(star);
                            }}
                            className={`p-1 transition-colors ${shotRating !== null && star <= shotRating ? 'text-[#c88a4b]' : 'text-[#3d3830] hover:text-[#6b6457]'}`}
                          >
                            <Star className="w-5 h-5 fill-current" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Notes */}
                  <div
                    ref={notesCardRef}
                    data-testid="dial-notes-card"
                    className={`${ui.card} rounded-2xl p-3 relative overflow-hidden`}
                  >
                    <input
                      type="text"
                      placeholder="Notes — puck prep, channeling, batch size…"
                      value={notes}
                      onChange={(e) => {
                        persistManualShotEdit({ notes: e.target.value });
                        setNotes(e.target.value);
                      }}
                      className={`w-full ${inputClass} rounded-xl p-3 text-sm bg-transparent border-0`}
                    />
                    {perfectShotCelebration && (
                      <div className="perfect-shot-cameo-slot" data-testid="perfect-shot-cameo-slot">
                        <PerfectShotCelebration
                          variant={perfectShotCelebration.variant}
                          onComplete={clearPerfectShotCelebration}
                        />
                      </div>
                    )}
                  </div>

                  <div className={`${ui.card} p-4 rounded-2xl space-y-3`}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className={`font-bold block text-sm ${ui.text}`}>Known issue — don&apos;t use for learning</span>
                        <span className={`text-[10px] ${ui.muted}`}>Keep this shot in history without changing future grind advice.</span>
                      </div>
                      <SettingsToggle
                        checked={excludeFromLearning}
                        onChange={(value) => {
                          persistManualShotEdit({ excludeFromLearning: value });
                          setExcludeFromLearning(value);
                        }}
                        label="Known issue — don't use for learning"
                      />
                    </div>
                    {excludeFromLearning && (
                      <div className={`space-y-2 pt-1 border-t ${ui.modalDivider}`}>
                        <label className={ui.fieldLabel}>What happened?</label>
                        <select
                          value={knownIssueReason}
                          onChange={(e) => {
                            persistManualShotEdit({ knownIssueReason: e.target.value });
                            setKnownIssueReason(e.target.value);
                          }}
                          className={`w-full ${inputClass} border rounded-xl px-3 py-2.5 text-sm`}
                        >
                          {Object.entries(KNOWN_ISSUE_REASONS).map(([key, label]) => (
                            <option key={key} value={key}>{label}</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Submit — fixed above tab bar */}
                  <div className={`dial-log-dock fixed bottom-[4.25rem] left-0 right-0 p-3 ${ui.dock} backdrop-blur z-40`}>
                    <div className="max-w-xl mx-auto">
                      {savedShotNotice}
                      <button
                        type="submit"
                        disabled={yieldSettleActive || timerRunning || dialSaving}
                        className="w-full bg-[#c88a4b] hover:bg-[#e0a660] text-[#121110] font-black py-4 rounded-xl shadow-lg transition-colors text-sm tracking-wide disabled:opacity-60"
                      >
                        {dialSaving ? 'Saving shot…' : hasDialGrinder ? 'Log shot & calculate grind adjustment' : 'Log shot'}
                      </button>
                    </div>
                  </div>
                </form>
              </>
            )}
          </div>
        )}

        {activeTab === 'brew' && brewGuideEnabled && (
          <BrewGuide
            ui={ui}
            accessories={brewGuideAccessories}
            setupComplete={brewGuideSetupComplete}
            onSaveAccessories={handleSaveBrewAccessories}
            onOpenDial={() => setActiveTab('dial')}
            onOpenBeans={() => setActiveTab('beans')}
            hasActiveBean={activeBeansList.length > 0}
            onStartTimer={handleBrewStartTimer}
            onStopTimer={handleStopTimer}
            onResetTimer={handleBrewResetTimer}
            onEndPreInfusion={handleEndPreInfusion}
            onHandoff={handleBrewHandoff}
            onTimerHost={setBrewTimerHost}
            onPreparationActive={setBrewPreparing}
            guidanceMode={brewGuidanceMode}
            onUseQuickChecklist={handleUseQuickChecklist}
            onNoChecklist={handleNoBrewChecklist}
            accessoriesOpenRequest={brewAccessoriesOpenRequest}
            accessoriesReturnTo={brewAccessoriesReturnTo}
            onAccessoriesExit={handleExitBrewAccessories}
            onAccessoriesOpenHandled={handleAccessoriesOpenHandled}
            liveShotScreen={
              <AdaptiveShotScreen
              settings={settingsSetting}
              seconds={timerUsePreInfusion && !preInfusionPhase ? timerDisplaySeconds : timerSeconds}
              targetYieldG={activeRecipe?.targetYieldG}
              targetTimeS={activeRecipe?.targetTimeMaxS}
              scaleEnabled={scaleFeatureEnabled}
              flowGs={timemoreScale.displayFlowGs}
              flowSeries={alignedLiveFlow}
              yieldSettleActive={yieldSettleActive}
              frozenYieldG={frozenShotWeightG}
              onGaugeVisibilityChange={handleShotGaugeVisibility}
            />
            }
            scaleLiveReadoutEnabled={
              scaleFeatureEnabled && timemoreScale.isConnected
            }
            timer={{
              running: timerRunning,
              countdownActive: shotCountdownValue != null,
              startPending: timerStartPending,
              yieldSettleActive,
              frozenShotWeightG,
              label: formatTimerLive(usePreInfusion && !preInfusionPhase ? timerDisplaySeconds : timerSeconds),
              usePreInfusion,
              preInfusionPhase,
            }}
            dial={buildBrewGuideDialPayload({
              beanName: activeBean?.name,
              targetDoseG: activeRecipe?.targetDoseG,
              targetYieldG: activeRecipe?.targetYieldG,
              targetTimeMinS: activeRecipe?.targetTimeMinS,
              targetTimeMaxS: activeRecipe?.targetTimeMaxS,
              brewTemperatureC: activeRecipe?.brewTemperatureC,
              grinderModel,
              grindLabel: currentGrindLabel,
              suggestedGrindLabel: guideSuggestedGrindLabel,
              previousGrindLabel,
              flairEnabled,
              scaleConnected: scaleFeatureEnabled && timemoreScale.isConnected,
            })}
          />
        )}

        {activeTab === 'beans' && (
          <div className="space-y-6">
            <form onSubmit={handleSaveBean} className={`${ui.card} p-5 rounded-2xl space-y-4 relative overflow-hidden`}>
              {isEditingBean && (
                <div className="absolute top-0 left-0 right-0 bg-[#c88a4b] text-[#121110] text-[10px] font-black uppercase text-center py-1">
                  Editing Mode Active
                </div>
              )}
              
              <div className="flex justify-between items-center mb-2 pt-2">
                <h2 className={ui.pageTitle}>
                  {isEditingBean ? 'Edit coffee profile' : 'Configure new coffee profile'}
                </h2>
                {isEditingBean && (
                  <button type="button" onClick={cancelEditBean} className={`text-xs ${ui.ghostBtn} font-bold underline`}>
                    Cancel
                  </button>
                )}
              </div>
              
              <div>
                <label className={`${ui.fieldLabel} block mb-1`}>Bean name</label>
                <input
                  type="text"
                  name="name"
                  {...fieldErrorAttributes('bean-name', beanFieldErrors.name)}
                  placeholder="e.g. House Espresso Blend"
                  value={newBean.name}
                  onChange={(e) => {
                    setNewBean({ ...newBean, name: e.target.value });
                    setBeanFieldErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  className={`w-full ${inputClass} border rounded-lg p-2.5 text-sm`}
                />
                <FieldError field="bean-name" error={beanFieldErrors.name} />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={`text-xs uppercase font-bold ${labelClass} block mb-1`}>Roaster</label>
                  <input
                    type="text"
                    placeholder="e.g. Local Roaster"
                    value={newBean.roaster}
                    onChange={(e) => setNewBean({ ...newBean, roaster: e.target.value })}
                    className={`w-full ${inputClass} border rounded-lg p-2.5 text-sm`}
                  />
                </div>
                <div>
                  <label className={`text-xs uppercase font-bold ${labelClass} block mb-1`}>Roast Type</label>
                  <select
                    value={newBean.roastType}
                    onChange={(e) => setNewBean({ ...newBean, roastType: e.target.value })}
                    className={`w-full ${inputClass} border rounded-lg p-2.5 text-sm`}
                  >
                    <option value="Light">Light</option>
                    <option value="Medium">Medium</option>
                    <option value="Dark">Dark</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={`text-xs uppercase font-bold ${labelClass} block mb-1`}>Roast Date</label>
                  <input
                    type="date"
                    value={newBean.roastDate}
                    onChange={(e) => {
                      setNewBean({ ...newBean, roastDate: e.target.value });
                      if (e.target.value) setBeanFieldErrors((prev) => ({ ...prev, roastDate: '' }));
                    }}
                    name="roastDate"
                    {...fieldErrorAttributes('roast-date', beanFieldErrors.roastDate)}
                    className={`w-full ${inputClass} border rounded-lg p-2.5 text-sm ${beanFieldErrors.roastDate ? 'border-[rgba(180,60,60,0.55)]' : ''}`}
                  />
                  <FieldError field="roast-date" error={beanFieldErrors.roastDate} />
                </div>
                <div>
                  <label className={`text-xs uppercase font-bold ${labelClass} block mb-1`}>Storage Method</label>
                  <select
                    value={newBean.storageType}
                    onChange={(e) => setNewBean({ ...newBean, storageType: e.target.value })}
                    className={`w-full ${inputClass} border rounded-lg p-2.5 text-sm`}
                  >
                    <option value="bag">Standard Bag</option>
                    <option value="vacuum">Vacuum Sealed Bag</option>
                    <option value="frozen">Frozen Storage</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className={`font-bold block text-sm ${ui.text}`}>Decaf</span>
                  <span className={`text-[10px] ${ui.muted}`}>Caffeine has been removed. Grind advice still follows your shots.</span>
                </div>
                <SettingsToggle
                  checked={newBean.isDecaf === true}
                  onChange={(checked) => setNewBean({ ...newBean, isDecaf: checked })}
                  label="Decaf"
                />
              </div>

              {newBean.storageType === 'frozen' && (
                <div className={`space-y-3 ${ui.freezeHint} p-3 rounded-xl`}>
                  <div className="flex flex-col text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className={currentTheme.text}>💡 Ideal freezing window</span>
                      <strong className={ui.text}>{getIdealFreezeWindow(newBean.roastType).label}</strong>
                    </div>
                    <span className={`text-[9px] ${ui.sub} italic`}>Thaw to room temp while still sealed to prevent condensation.</span>
                  </div>
                  <div>
                    <label className={`text-[10px] uppercase font-bold ${labelClass} block mb-1`}>Freezing Date</label>
                    <input
                      type="date"
                      value={newBean.freezeDate}
                      onChange={(e) => setNewBean({ ...newBean, freezeDate: e.target.value })}
                      className={`w-full ${inputClass} border rounded-lg p-2 text-xs`}
                    />
                  </div>
                  <div>
                    <label className={`text-[10px] uppercase font-bold ${labelClass} block mb-1`}>Post-Thaw Storage Method</label>
                    <select
                      value={newBean.postThawStorage}
                      onChange={(e) => setNewBean({ ...newBean, postThawStorage: e.target.value })}
                      className={`w-full ${inputClass} border rounded-lg p-2 text-xs`}
                    >
                      <option value="bag">Standard Bag (After Thaw)</option>
                      <option value="vacuum">Vacuum Sealed Bag (After Thaw)</option>
                    </select>
                  </div>
                  <div>
                    <label className={`text-[10px] uppercase font-bold ${labelClass} block mb-1`}>Initial Thaw Date (Optional)</label>
                    <input
                      type="date"
                      value={newBean.thawDate}
                      onChange={(e) => setNewBean({ ...newBean, thawDate: e.target.value })}
                      className={`w-full ${inputClass} border rounded-lg p-2 text-xs`}
                    />
                  </div>
                </div>
              )}

              <div className={`border-t ${ui.modalDivider} pt-4 mt-2`}>
                <h3 className={`${ui.sectionTitle} mb-3`}>Target recipe profile</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Target dose', key: 'targetDoseG', suffix: 'g' },
                    { label: 'Yield', key: 'targetYieldG', suffix: 'g' },
                    { label: 'Min time', key: 'targetTimeMinS', suffix: 's' },
                    { label: 'Max time', key: 'targetTimeMaxS', suffix: 's' },
                    { label: 'Brew temp', key: 'brewTemperatureC', suffix: '°C' },
                  ].map(({ label, key, suffix }) => (
                    <div key={key} className={ui.metricCell}>
                      <label htmlFor={key} className={`${ui.fieldLabel} block mb-1`}>{label}</label>
                      <input
                        id={key}
                        name={key}
                        type="number"
                        step="any"
                        {...fieldErrorAttributes(key, beanFieldErrors[key])}
                        value={recipeFieldDisplayValue(newRecipe[key])}
                        onChange={(e) => {
                          setNewRecipe({ ...newRecipe, [key]: e.target.value });
                          setBeanFieldErrors((prev) => ({ ...prev, [key]: '' }));
                        }}
                        className={`w-full bg-transparent ${ui.text} text-center text-xl font-black focus:outline-none`}
                      />
                      <span className={`text-[9px] ${ui.muted} text-center block`}>{suffix}</span>
                      <FieldError field={key} error={beanFieldErrors[key]} />
                      {key === 'brewTemperatureC' && isSunbeamGrinderModel(grinderModel) && (
                        <span className={`text-[10px] ${ui.muted} text-center block mt-1`}>92°C is the Barista Max&apos;s default temperature.</span>
                      )}
                    </div>
                  ))}
                </div>

                {flairEnabled && (() => {
                  const preEndTrigger = newRecipe.flairProfile?.preinfusionEndTrigger || 'manual';
                  const taperStartTrig = newRecipe.flairProfile?.taperStartTrigger || 'weight';
                  const showPeakEndYield =
                    !scaleFeatureEnabled || taperStartTrig === 'weight';
                  return (
                  <div ref={flairPressureProfileRef} className={`pt-4 mt-2 border-t ${ui.modalDivider} space-y-3`}>
                    <h3 className={`${ui.sectionTitle}`}>Flair pressure profile</h3>

                    <div className={`${ui.cardInset} rounded-xl p-3 space-y-2`}>
                      <p className={`text-[10px] font-bold uppercase tracking-wide ${ui.accentText}`}>Pre-infusion</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0">
                          <span className={`text-[11px] leading-snug ${subTextClass} block mb-1`}>Pressure (bar)</span>
                          <input
                            type="number" step="0.1"
                            value={newRecipe.flairProfile?.preinfusionPressure || ''}
                            onChange={(e) => setNewRecipe({ ...newRecipe, flairProfile: { ...newRecipe.flairProfile, preinfusionPressure: e.target.value } })}
                            className={`w-full ${inputClass} border rounded-lg p-2 text-sm`}
                          />
                        </div>
                        <div className="min-w-0">
                          <span className={`text-[11px] leading-snug ${subTextClass} block mb-1`}>End trigger</span>
                          <select
                            value={preEndTrigger}
                            onChange={(e) => setNewRecipe({ ...newRecipe, flairProfile: { ...newRecipe.flairProfile, preinfusionEndTrigger: e.target.value } })}
                            className={`w-full ${inputClass} border rounded-lg p-2 text-sm`}
                          >
                            <option value="manual">Manual</option>
                            <option value="time">Time</option>
                            {scaleFeatureEnabled && <option value="weight">Weight</option>}
                          </select>
                        </div>
                        {preEndTrigger === 'time' && (
                          <div className="min-w-0 col-span-2 sm:col-span-1">
                            <span className={`text-[11px] leading-snug ${subTextClass} block mb-1`}>Time (s)</span>
                            <input
                              type="number" step="0.1"
                              value={newRecipe.flairProfile?.preinfusionTime || ''}
                              onChange={(e) => setNewRecipe({ ...newRecipe, flairProfile: { ...newRecipe.flairProfile, preinfusionTime: e.target.value } })}
                              className={`w-full ${inputClass} border rounded-lg p-2 text-sm`}
                            />
                          </div>
                        )}
                        {preEndTrigger === 'weight' && scaleFeatureEnabled && (
                          <div className="min-w-0 col-span-2 sm:col-span-1">
                            <span className={`text-[11px] leading-snug ${subTextClass} block mb-1`}>End at (g)</span>
                            <input
                              type="number" step="0.1"
                              value={newRecipe.flairProfile?.preinfusionEndWeightG || ''}
                              onChange={(e) => setNewRecipe({ ...newRecipe, flairProfile: { ...newRecipe.flairProfile, preinfusionEndWeightG: e.target.value } })}
                              className={`w-full ${inputClass} border rounded-lg p-2 text-sm`}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={`${ui.cardInset} rounded-xl p-3 space-y-2`}>
                      <p className={`text-[10px] font-bold uppercase tracking-wide ${ui.accentText}`}>Peak / hold</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0">
                          <span className={`text-[11px] leading-snug ${subTextClass} block mb-1`}>Pressure (bar)</span>
                          <input
                            type="number" step="0.1"
                            value={newRecipe.flairProfile?.peakPressure || ''}
                            onChange={(e) => setNewRecipe({ ...newRecipe, flairProfile: { ...newRecipe.flairProfile, peakPressure: e.target.value } })}
                            className={`w-full ${inputClass} border rounded-lg p-2 text-sm`}
                          />
                        </div>
                        {showPeakEndYield && (
                          <div className="min-w-0">
                            <span className={`text-[11px] leading-snug ${subTextClass} block mb-1`}>Peak ends at (g)</span>
                            <input
                              type="number" step="0.1"
                              value={newRecipe.flairProfile?.peakEndYield || ''}
                              onChange={(e) => setNewRecipe({ ...newRecipe, flairProfile: { ...newRecipe.flairProfile, peakEndYield: e.target.value } })}
                              className={`w-full ${inputClass} border rounded-lg p-2 text-sm`}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={`${ui.cardInset} rounded-xl p-3 space-y-2`}>
                      <p className={`text-[10px] font-bold uppercase tracking-wide ${ui.accentText}`}>Taper</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0">
                          <span className={`text-[11px] leading-snug ${subTextClass} block mb-1`}>Pressure (bar)</span>
                          <input
                            type="number" step="0.1"
                            value={newRecipe.flairProfile?.taperPressure || ''}
                            onChange={(e) => setNewRecipe({ ...newRecipe, flairProfile: { ...newRecipe.flairProfile, taperPressure: e.target.value } })}
                            className={`w-full ${inputClass} border rounded-lg p-2 text-sm`}
                          />
                        </div>
                        {scaleFeatureEnabled && (
                          <div className="min-w-0">
                            <span className={`text-[11px] leading-snug ${subTextClass} block mb-1`}>Start trigger</span>
                            <select
                              value={taperStartTrig}
                              onChange={(e) => setNewRecipe({ ...newRecipe, flairProfile: { ...newRecipe.flairProfile, taperStartTrigger: e.target.value } })}
                              className={`w-full ${inputClass} border rounded-lg p-2 text-sm`}
                            >
                              <option value="weight">Yield (g)</option>
                              <option value="time">Time (s)</option>
                            </select>
                          </div>
                        )}
                        {scaleFeatureEnabled && taperStartTrig === 'time' && (
                          <div className="min-w-0 col-span-2 sm:col-span-1">
                            <span className={`text-[11px] leading-snug ${subTextClass} block mb-1`}>Start at (s)</span>
                            <input
                              type="number" step="0.1"
                              value={newRecipe.flairProfile?.taperStartTimeS || ''}
                              onChange={(e) => setNewRecipe({ ...newRecipe, flairProfile: { ...newRecipe.flairProfile, taperStartTimeS: e.target.value } })}
                              className={`w-full ${inputClass} border rounded-lg p-2 text-sm`}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  );
                })()}
              </div>

              {beanSaveError && <p role="alert" className="text-xs text-[#d08080]">{beanSaveError}</p>}
              <button
                type="submit"
                className={`w-full ${currentTheme.primary} font-bold py-3.5 rounded-xl shadow-lg transition-colors mt-2`}
              >
                {isEditingBean ? 'Update Coffee Profile' : 'Save Coffee Profile'}
              </button>
            </form>

            <div className={`${ui.card} p-5 rounded-2xl space-y-4`}>
              <div className="flex items-center justify-between cursor-pointer select-none" onClick={() => setShowPastBeans(!showPastBeans)}>
                <h3 className={ui.sectionTitle}>Past logged beans & profiles</h3>
                {showPastBeans ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>

              {showPastBeans && (
                <div className={`space-y-3 pt-2 border-t ${ui.modalDivider}`}>
                  <PastBeansList
                    beans={beans}
                    finishedSectionOpen={finishedSectionOpen}
                    onToggleFinishedSection={toggleFinishedSection}
                    ui={ui}
                    subTextClass={subTextClass}
                    inputClass={inputClass}
                    currentTheme={currentTheme}
                    onEdit={startEditBean}
                    onToggleFinished={handleToggleFinished}
                    onMarkActive={handleMarkActive}
                    onDelete={handleDeleteBean}
                    onUpdateRating={handleUpdateBeanRating}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'history' && savedShotNotice}
        {activeTab === 'history' && (
          <div className="space-y-4">
            <div className={`flex flex-wrap justify-between items-center gap-x-3 gap-y-1 ${ui.card} p-3 rounded-2xl`}>
              <span className={ui.sectionTitle}>Filter history log</span>
              <div className="flex min-w-0 items-center gap-2">
                <select aria-label="Filter History by bean"
                  value={historyFilterBeanId}
                  onChange={(e) => setHistoryFilterBeanId(e.target.value)}
                  className={`${inputClass} border rounded-lg px-2 py-1.5 text-xs font-semibold min-h-11 min-w-0 max-w-[12rem]`}
                >
                  <option value="all">All shots</option>
                  {historyShots.some(isStandalonePressureShot) && <option value="standalone-pressure">Pressure recordings</option>}
                  {beans.map(b => (
                    <option key={b.id} value={b.id}>{formatBeanDisplayName(b)} {b.isFinished ? '(Finished)' : ''}</option>
                  ))}
                </select>
                <button type="button" aria-pressed={historyFavouritesOnly}
                  onClick={() => setHistoryFavouritesOnly((only) => !only)}
                  className={`min-h-11 rounded-lg px-2 text-xs font-semibold ${historyFavouritesOnly ? ui.chartToggleActive : ui.chartToggleIdle}`}>
                  Favourites
                </button>
              </div>
            </div>

            {beans.some(({ id }) => id === historyFilterBeanId) && (
              <BeanShotConsistency key={historyFilterBeanId} shots={beanFilteredShots} ui={ui}
                formatShotWhen={formatShotWhen} detailsRef={beanConsistencyRef} />
            )}
            {shotSelectionError && <p role="alert" className={`text-sm ${ui.text}`}>{shotSelectionError}</p>}
            {filteredShots.length === 0 ? (
              <p className={`text-sm ${subTextClass}`}>{historyFavouritesOnly ? 'No favourites match this filter.' : 'No shots logged yet.'}</p>
            ) : (
              filteredShots.map(s => {
                const standalone = isStandalonePressureShot(s);
                const hasReplay = s.id === labReplayShotId;
                const bean = beans.find(b => b.id === s.beanId);
                const favourite = favouriteIds.has(s.id);
                const tasteRating = shotTasteRating(s);
                const referenceEligible = canReferenceShot(s, bean);
                const reference = referenceEligible ? referenceShots.get(bean.id) : null;
                const referenceShot = canReferenceShot(reference, bean) ? reference : null;
                const grindStr = standalone ? null : formatShotGrindForHistory(s, appSettings);
                const recipeForShot = recipes.find(r => r.beanId === s.beanId);
                const minT = recipeForShot?.targetTimeMinS || 27;
                const maxT = recipeForShot?.targetTimeMaxS || 32;
                const { durationS, doseG, yieldG, ratio } = savedShotMeasurements(s);
                const shotOutcome = standalone ? {} : classifyShotOutcome(s, recipeContextForShot(s, recipeForShot || {}));
                const historyUserNote = standalone ? s.notes : formatHistoryShotUserNoteLine(s.notes);
                const historyDisplayName = standalone
                  ? (s.shotName || 'Pressure recording')
                  : bean ? `${formatBeanDisplayName(bean)} [${bean.rating ? Number(bean.rating).toFixed(1) : 'N/A'}]` : 'Unknown bean';
                return (
                  <div key={s.id} className={`${ui.card} p-4 rounded-2xl space-y-3`} data-testid="history-shot-card">
                    <div className="flex flex-wrap justify-between items-start gap-2">
                      <div className={`min-w-0 flex-1 ${historyDisplayName.length > 26 ? 'min-w-[min(12rem,100%)]' : ''}`}>
                        <span className={`text-sm font-bold ${ui.accentText}`}>
                          {historyDisplayName}
                        </span>
                        {shotOutcome.statusLabel && (
                          <span className={`ml-2 whitespace-nowrap text-[9px] font-bold uppercase tracking-wide ${shotOutcome.isDialledIn ? ui.accentText : ui.muted}`}>
                            {shotOutcome.statusLabel}
                          </span>
                        )}
                        <p className={`text-[10px] ${ui.muted} mt-0.5 flex flex-wrap items-center gap-x-1 gap-y-0.5`}>
                          <span className="whitespace-nowrap">{formatShotWhen(s.timestamp)}</span>
                          <span aria-hidden="true">•</span>
                          <span className={`${ui.strong} font-mono whitespace-nowrap`}>{standalone ? 'Pressure Tracker' : grindStr}</span>
                          {s.recommendationFollowed === false && (
                            <span className="text-rose-400 font-bold whitespace-nowrap">Rec not followed</span>
                          )}
                        </p>
                        {s.excludeFromLearning && (
                          <p className="mt-1">
                            <span
                              data-testid="history-learning-excluded-tag"
                              className={`${ui.chip} inline-block font-semibold px-1.5 py-0.5 rounded whitespace-nowrap text-[10px]`}
                            >
                              Not used for learning
                            </span>
                          </p>
                        )}
                        {historyUserNote && (
                          <p className={`text-[10px] ${ui.sub} mt-0.5`} data-testid="history-shot-user-note">
                            {historyUserNote}
                          </p>
                        )}
                        {s.excludeFromLearning && s.knownIssueReason && (
                          <p className={`text-[10px] ${ui.sub} mt-0.5`}>{knownIssueReasonLabel(s.knownIssueReason)}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {tasteRating !== null && (
                          <div className={`flex items-center ${ui.sub} text-xs font-semibold gap-0.5`}
                            aria-label={`Taste rating ${tasteRating} out of 5`}>
                            <Star aria-hidden="true" className="w-3.5 h-3.5 fill-current" /> {tasteRating}
                          </div>
                        )}
                        {!standalone && <button
                          type="button"
                          onClick={() => handleToggleShotLearningExclusion(s)}
                          aria-pressed={s.excludeFromLearning ? 'true' : 'false'}
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-1 rounded-md border ${
                            s.excludeFromLearning
                              ? 'bg-[rgba(200,138,75,0.12)] text-[#c88a4b] border-[rgba(200,138,75,0.35)]'
                              : `${ui.chip} ${ui.muted} border-[rgba(255,255,255,0.18)] hover:border-[rgba(255,255,255,0.28)]`
                          }`}
                          title={
                            s.excludeFromLearning
                              ? 'Turn learning back on for this shot'
                              : 'Mark as a known issue (puck prep, channeling, etc.) — exclude from learning'
                          }
                        >
                          {s.excludeFromLearning ? (
                            <>Include again</>
                          ) : (
                            <>
                              <Flag className="w-3 h-3 shrink-0 opacity-80" aria-hidden />
                              Mark as known issue
                            </>
                          )}
                        </button>}
                        <button type="button" aria-label="Delete shot" onClick={() => handleDeleteShot(s.id)} className={`${ui.muted} hover:text-rose-400 min-w-11 min-h-11 inline-flex items-center justify-center`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {standalone ? (
                      <p className={`flex flex-wrap gap-2 text-xs ${ui.text}`}>
                        {durationS != null && <span>{durationS} s</span>}
                        {doseG != null && <span>{doseG} g dose</span>}
                        {yieldG != null && <span>{yieldG} g yield</span>}
                        {ratio != null && <span>1:{ratio.toFixed(1)}</span>}
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 gap-2 text-xs" data-testid="history-shot-metric-tiles">
                        {[
                          { label: 'Grind', value: grindStr, tone: ui.text, compact: false },
                          { label: 'Dose/Yield', value: doseG == null && yieldG == null ? '—' : <>{doseG ?? '—'}/<wbr />{yieldG ?? '—'}g</>, tone: ui.text, compact: false },
                          { label: 'Time', value: durationS == null ? '—' : `${durationS}s`, tone: shotTimeTone(durationS, minT, maxT), compact: false },
                          { label: 'Taste', value: tasteProfileDisplayLabel(s.tasteProfile), tone: `${ui.sub} capitalize`, compact: true },
                        ].map((cell) => (
                          <div
                            key={cell.label}
                            className={`${ui.metricCell} flex flex-col items-center justify-center text-center px-1.5 py-2 min-h-[3.25rem]`}
                          >
                            <span className={`block text-[8px] uppercase tracking-wider ${ui.muted} mb-1 w-full`}>{cell.label}</span>
                            <strong
                              className={`font-black leading-tight max-w-full break-words ${cell.compact ? 'text-[10px]' : 'text-sm'} ${cell.tone}`}
                            >
                              {cell.value}
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}
                    {hasPhysicalShotChart(s) && <HistoryShotChart shot={s} ui={ui} smoothFlow={smoothFlow} smoothPressure={smoothPressure} />}
                    <div className="flex flex-wrap justify-end gap-3">
                      <button type="button" aria-label="Favourite shot" aria-pressed={favourite}
                        title={favourite ? 'Remove from favourites' : 'Add to favourites'}
                        onClick={() => saveShotSelection(() => toggleFavouriteShot(db, s.id))}
                        className={`mr-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg ${favourite ? ui.accentText : ui.muted}`}>
                        <Heart className={`size-4 ${favourite ? 'fill-current' : ''}`} aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => setPortableShotId(s.id)}
                        className={`min-h-11 rounded-lg px-3 text-xs font-bold ${ui.secondaryBtn}`}>
                        Share shot
                      </button>
                      <button type="button" onClick={() => void openShotShare(s.id)}
                        className={`min-h-11 text-xs font-bold ${ui.accentText}`} data-testid="history-share-shot" aria-label="Report issue using diagnostic JSON">
                        Report issue
                      </button>
                    {(hasReplay || Number.isFinite(s.actualTimeS) || s.labPressureCurve?.length > 0 || s.scaleFlowCurve?.length > 0
                      || readerStallDiagnosticsForShot(s.id) || shotDeviceDiagnosticsForShot(s.id)) && (
                      <div className="flex flex-wrap justify-end gap-3">
                        {hasReplay && (
                          <button type="button" onClick={() => void openLabShotReplay(s.id)}
                            className={`inline-flex items-center gap-1 min-h-11 text-xs font-bold ${ui.accentText}`}
                            data-testid="history-lab-shot-replay-play" aria-label="Play shot replay">
                            <Play className="w-4 h-4 fill-current" /> Replay
                          </button>
                        )}
                        <button type="button" disabled={shotExportStatus?.busy} onClick={() => void exportLabShotReplay(s, false)}
                          className={`inline-flex items-center gap-1 min-h-11 text-xs font-bold ${ui.accentText}`}
                          data-testid="history-shot-diagnostics-export">
                          <Download className="w-3.5 h-3.5" /> Export diagnostics
                        </button>
                        {hasReplay && (
                          <button type="button" disabled={shotExportStatus?.busy} onClick={() => void exportLabShotReplay(s)}
                            className={`inline-flex items-center gap-1 min-h-11 text-xs font-bold ${ui.accentText}`}
                            data-testid="history-lab-shot-replay-export" aria-label="Export shot replay">
                            <Download className="w-3.5 h-3.5" /> Export replay
                          </button>
                        )}
                      </div>
                    )}
                    </div>
                    {shotExportStatus?.shotId === s.id && (
                      <div role={shotExportStatus.failed ? 'alert' : 'status'} className={`space-y-1 break-words text-xs ${ui.sub}`}>
                        {shotExportStatus.lines.map((line) => <p key={line}>{line}</p>)}
                      </div>
                    )}

                    <ShotProfile shot={s} ui={ui} referenceShot={referenceShot} smoothFlow={smoothFlow} smoothPressure={smoothPressure}
                      onRatingChange={(rating) => saveShotTasteRating(db, s.id, rating)}
                      onOpenBeanConsistency={referenceEligible ? () => showBeanConsistency(bean.id) : null}
                      referenceDate={referenceShot ? formatShotWhen(referenceShot.timestamp) : null}
                      onReferenceChange={referenceEligible
                        ? (selected) => saveShotSelection(() => setReferenceShot(db, bean.id, s.id, selected))
                        : null} />

                    <div className={`flex flex-wrap items-center gap-2 text-[10px] ${ui.muted}`}>
                      {(s.brewTemperatureC || recipeForShot?.brewTemperatureC) && (
                        <span className={`${ui.tempPill} px-2 py-0.5 rounded-full font-semibold`}>
                          {s.brewTemperatureC || recipeForShot?.brewTemperatureC}°C
                        </span>
                      )}
                    </div>

                    {statsForNerdsEnabled && s.grinderModel !== UNSPECIFIED_GRINDER_ID && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => toggleShotEngineStats(s.id)}
                          className={`inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wide ${ui.muted} hover:text-[#c88a4b] ${ui.chip} px-2 py-1 rounded-md`}
                          aria-expanded={expandedShotStatsIds.has(s.id)}
                        >
                          <Info className="w-3 h-3" />
                          {expandedShotStatsIds.has(s.id) ? 'Hide logic' : 'View logic'}
                        </button>
                        {expandedShotStatsIds.has(s.id) && (
                          <div className="mt-2">
                            <ShotEngineStatsPanel shot={s} recipe={recipeForShot || {}} ui={ui} />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-1">
              <h2 className={ui.pageTitle}>Extraction analytics & statistics</h2>
              <div className={`flex ${ui.cardInset} p-0.5 rounded-lg text-[10px] font-semibold overflow-hidden`}>
                <button type="button" onClick={() => setChartType('timeline')} className={`min-w-11 min-h-11 px-2.5 py-1 rounded-md transition-colors ${chartType === 'timeline' ? ui.chartToggleActive : ui.chartToggleIdle}`}>Timeline</button>
                <button type="button" onClick={() => setChartType('scatter')} className={`min-w-11 min-h-11 px-2.5 py-1 rounded-md transition-colors ${chartType === 'scatter' ? ui.chartToggleActive : ui.chartToggleIdle}`}>Dose/Time</button>
                <button type="button" onClick={() => setChartType('taste')} className={`min-w-11 min-h-11 px-2.5 py-1 rounded-md transition-colors ${chartType === 'taste' ? ui.chartToggleActive : ui.chartToggleIdle}`}>Taste</button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Total', value: formatShotCount(totalShots) },
                { label: 'Target compliance', value: `${complianceRate}%` },
                { label: 'Avg extraction', value: `${avgExtractionTime}s` },
                { label: 'Active profiles', value: activeBeansList.length },
              ].map((stat) => (
                <div key={stat.label} className={`${ui.card} p-4 rounded-2xl`}>
                  <span className={`${ui.fieldLabel} block`}>{stat.label}</span>
                  <span className={`text-2xl font-black ${ui.text} mt-1 block tabular-nums`}>{stat.value}</span>
                </div>
              ))}
            </div>

            {chartType === 'timeline' && (
              <div className={`${ui.card} p-5 rounded-2xl space-y-3`}>
                <h3 className={ui.sectionTitle}>Recent extraction timeline (seconds)</h3>
                {shots.length < 2 ? (
                  <p className={`text-xs ${subTextClass}`}>Log at least 2 shots to view trend graph.</p>
                ) : (
                  <div className={`h-36 w-full overflow-hidden pt-6 px-1 border-b ${ui.headerBorder} pb-2`}>
                    <div
                      className="grid h-full items-end gap-1 min-w-0"
                      style={{ gridTemplateColumns: `repeat(${Math.min(shots.length, 15)}, minmax(0, 1fr))` }}
                    >
                      {shots.slice(0, 15).reverse().map((s, idx) => {
                        const heightPx = Math.min(Math.max(((s.actualTimeS || 0) / 45) * 110, 15), 110);
                        const recipeForShot = recipes.find(r => r.beanId === s.beanId);
                        const minT = recipeForShot?.targetTimeMinS || 27;
                        const maxT = recipeForShot?.targetTimeMaxS || 32;
                        const status = extractionTimeStatus(s.actualTimeS, minT, maxT);
                        const colors = EXTRACTION_TIME_COLORS[status];

                        return (
                          <div key={idx} className="flex min-w-0 flex-col items-center gap-1">
                            <span className={`text-[8px] font-mono tabular-nums truncate w-full text-center ${colors.label}`}>
                              {s.actualTimeS || 0}s
                            </span>
                            <div
                              style={{ height: `${heightPx}px` }}
                              className={`w-full max-w-full rounded-t transition-all ${colors.bar}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className={`flex flex-wrap justify-end gap-x-3 gap-y-1 text-[9px] ${ui.muted} pt-1`}>
                  <span className="flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${EXTRACTION_TIME_COLORS.under.dot}`} /> Under</span>
                  <span className="flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${EXTRACTION_TIME_COLORS.inRange.dot}`} /> In range</span>
                  <span className="flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${EXTRACTION_TIME_COLORS.over.dot}`} /> Over</span>
                </div>
              </div>
            )}

            {chartType === 'scatter' && (
              <div className={`${ui.card} p-5 rounded-2xl space-y-3`}>
                <h3 className={ui.sectionTitle}>Extraction time vs dose</h3>
                <div className={`h-36 w-full flex items-end gap-2 pt-6 px-2 border-b ${ui.headerBorder} pb-2`}>
                  {shots.slice(0, 12).map((s, idx) => (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[9px] font-mono">{s.actualDoseG || 0}g</span>
                      <div style={{ height: `${Math.min((s.actualTimeS || 0) * 3, 110)}px` }} className="w-full bg-[#c88a4b] rounded-t" />
                      <span className={`text-[9px] ${ui.muted}`}>{s.actualTimeS || 0}s</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {chartType === 'taste' && (
              <div className={`${ui.card} p-5 rounded-2xl space-y-3`}>
                <h3 className={ui.sectionTitle}>Taste profile breakdown</h3>
                <div className="space-y-2 text-xs">
                  {[
                    { label: 'Very sour', count: tasteCounts.very_sour, color: TASTE_CHART_COLORS.very_sour },
                    { label: 'Sour', count: tasteCounts.sour, color: TASTE_CHART_COLORS.sour },
                    { label: 'Balanced', count: tasteCounts.balanced, color: TASTE_CHART_COLORS.balanced },
                    { label: 'Bitter', count: tasteCounts.bitter, color: TASTE_CHART_COLORS.bitter },
                    { label: 'Very bitter', count: tasteCounts.very_bitter, color: TASTE_CHART_COLORS.very_bitter },
                  ].map(item => {
                    const pct = totalShots > 0 ? Math.round((item.count / totalShots) * 100) : 0;
                    return (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span className={subTextClass}>{item.label}</span>
                          <span>{formatShotCount(item.count)} ({pct}%)</span>
                        </div>
                        <div className={`h-2 w-full ${ui.progressTrack} rounded-full overflow-hidden`}>
                          <div style={{ width: `${pct}%` }} className={`h-full ${item.color} transition-all duration-500`} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className={`${ui.card} p-5 rounded-2xl space-y-4 overflow-hidden`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className={ui.sectionTitle}>Bean rating leaderboard</h3>
                <select
                  value={leaderboardFilter}
                  onChange={(e) => setLeaderboardFilter(e.target.value)}
                  className={`${inputClass} border rounded-lg px-2.5 py-1 text-xs font-semibold`}
                >
                  <option value="All">All Roasts</option>
                  <option value="Light">Light Roast</option>
                  <option value="Medium">Medium Roast</option>
                  <option value="Dark">Dark Roast</option>
                </select>
              </div>

              {beans.length === 0 ? (
                <p className={`text-xs ${subTextClass}`}>No beans configured yet.</p>
              ) : (
                <div className="space-y-2">
                  {[...beans]
                    .filter(b => leaderboardFilter === 'All' || b.roastType === leaderboardFilter)
                    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
                    .map((b, idx) => (
                      <div key={b.id} className={`flex items-center justify-between p-3 rounded-xl overflow-hidden ${ui.inset} text-xs`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`font-black ${ui.accentText} shrink-0`}>#{idx + 1}</span>
                          <div className="min-w-0">
                            <span className={`font-bold ${ui.text} block truncate`}>{b.name}</span>
                            <span className={`text-[10px] ${subTextClass}`}>{formatBeanRoasterRoastLine(b)}</span>
                          </div>
                        </div>
                        <span className={`text-sm font-black ${ui.badge} px-2.5 py-1 rounded-lg shrink-0`}>
                          ⭐ {b.rating ? Number(b.rating).toFixed(1) : 'N/A'}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {grindConfirmation && (
          <GrindConfirmationDialog
            confirmation={grindConfirmation}
            saving={dialSaving}
            error={validationError}
            onClose={requestCloseGrindConfirmation}
            ui={ui}
          />
        )}
        <HowItWorksModal open={isHowItWorksOpen} onClose={requestCloseHelp} ui={ui} />
        <BrewGuideIntroModal
          open={activeTab === 'brew' && showBrewGuideIntro}
          onContinue={handleDismissBrewGuideIntro}
          ui={ui}
          machineSettingsLine={brewGuideIntroMachineSettingsLine(grinderModel)}
        />

        {isSettingsOpen && (
          <div className="fixed inset-0 bg-black/70 flex items-end sm:items-center justify-center p-4 pb-24 sm:pb-4 z-50">
            <div role="dialog" aria-modal="true" aria-labelledby="preferences-title" ref={settingsDialogRef}
              onKeyDown={containSettingsTabFocus} inert={isHowItWorksOpen || showResetConfirm}
              className={`${ui.card} rounded-2xl max-w-sm w-full shadow-xl max-h-[min(85dvh,calc(100dvh-7rem))] flex flex-col overflow-hidden`}>
              <div className={`flex items-center justify-between gap-2 border-b p-6 pb-3 shrink-0 ${ui.modalDivider}`}>
                <div className="flex items-center gap-2">
                  <Sliders className={`w-5 h-5 shrink-0 ${ui.accentText}`} />
                  <h3 id="preferences-title" className={`text-base font-bold ${ui.text}`}>Preferences & Settings</h3>
                </div>
                {!settingsSetupOpen && <button type="button" aria-label="Close settings"
                  disabled={csvBusy || savingCustomGrinder} onClick={closeSettings}
                  className={`${ui.ghostBtn} min-h-12 min-w-12 px-2 text-sm font-bold`}>Done</button>}
              </div>

              <div key={settingsSetupOpen ? 'change-setup' : settingsSection ?? 'home'}
                className="space-y-4 text-xs overflow-y-auto flex-1 px-6 py-4">
                {settingsSetupOpen ? (
                  <>
                    <h4 tabIndex={-1} className={`text-base font-bold ${ui.text}`}>Change my setup</h4>
                    <FirstLaunchWizard ui={ui}
                      initial={{
                        experience,
                        grinder: settingsSetting?.grinderModel || settingsSetting?.customGrinder
                          ? grinderPickerValueForSettings(settingsSetting) : '',
                        customGrinder: settingsSetting?.customGrinder,
                        guide: settingsSetting?.brewGuideEnabled ?? true,
                        skill: settingsSetting?.setupEspressoExperience,
                        guideExplicit: settingsSetting?.brewGuideEnabled !== undefined,
                        scale: normalizeSmartScaleDeviceId(settingsSetting?.smartScaleDeviceId),
                        preInfusion: usePreInfusion,
                        flair: flairEnabled,
                      }}
                      onCancel={() => requestCloseSetup()}
                      onSavingChange={setSavingSetup}
                      onEdit={() => { setupDirtyRef.current = true; }}
                      onComplete={(setup) => saveSetup(setup, true)} />
                  </>
                ) : !settingsSection ? (
                  <>
                    <p className={ui.sub}>Toggles and selections save as you go. Setup and custom grinder edits have their own Save buttons.</p>
                    <div className="space-y-2">
                      {Object.entries(SETTINGS_SECTIONS).filter(([id]) => experience !== 'pressure' || id !== 'brew')
                        .map(([id, [label, description]]) => (
                          <button type="button" key={id} aria-label={label} aria-describedby={`settings-section-${id}`}
                            onClick={() => setSettingsSection(id)}
                            className={`w-full min-h-12 text-left rounded-xl p-3 ${ui.secondaryBtn}`}>
                            <span className={`block text-sm font-bold ${ui.text}`}>{label}</span>
                            <span id={`settings-section-${id}`} className={`block ${ui.sub}`}>{description}</span>
                          </button>
                        ))}
                    </div>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={requestCloseSection} disabled={csvBusy || savingCustomGrinder}
                      className={`min-h-12 text-sm font-semibold ${ui.accentText}`}>Back to Settings</button>
                    <h4 tabIndex={-1} className={`text-base font-bold ${ui.text}`}>{SETTINGS_SECTIONS[settingsSection][0]}</h4>
                    {settingsSection === 'setup' && <>
                      <button type="button" disabled={shotBackLocked || savingCustomGrinder}
                        onClick={() => {
                          if (settingsHaveDraft && !window.confirm('Discard unsaved custom grinder changes?')) return;
                          setCustomGrinderDraftDirty(false);
                          setSettingsGrinderPickerValue(grinderPickerValueForSettings(settingsSetting));
                          setSettingsCustomGrinderDraft(settingsSetting?.customGrinder ?? null);
                          setSettingsSetupOpen(true);
                        }}
                        className={`w-full min-h-12 rounded-xl px-3 font-bold disabled:opacity-40 ${ui.secondaryBtn}`}>Change my setup</button>
                      <p className={ui.sub}>Your setup is {experience === 'pressure' ? 'pressure tracking only' : experience === 'combined' ? 'dial-in and pressure tracking' : 'espresso dial-in'}.</p>
                      {experience !== 'pressure' && (
                  <div className={`${ui.cardInset} rounded-xl p-3 space-y-3`}>
                    <label htmlFor="settings-grinder" className={`block ${ui.fieldLabel}`}>Primary grinder</label>
                    <select
                      id="settings-grinder"
                      disabled={savingCustomGrinder || shotBackLocked}
                      value={settingsGrinderPickerValue || grinderPickerValueForSettings(settingsSetting)}
                      onChange={(e) => { void handleSettingsGrinderPickerChange(e.target.value); }}
                      className={`w-full ${inputClass} border rounded-lg p-2.5 font-semibold`}
                    >
                      <option value={UNSPECIFIED_GRINDER_ID}>Unspecified (manual logging)</option>
                      {listGrinderPickerOptions().map((option) => (
                        <option key={option.id} value={option.id}>{option.label}</option>
                      ))}
                    </select>
                    {(settingsGrinderPickerValue || grinderPickerValueForSettings(settingsSetting))
                      === NICHE_ZERO_GRINDER_ID && (
                      <div className="space-y-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
                        <p className={`text-[10px] font-bold uppercase tracking-wide ${ui.muted}`}>Niche Zero dial calibration</p>
                        <label className={`block ${ui.fieldLabel}`}>Dial zero offset (optional)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={settingsSetting?.nicheZeroDialZeroOffset ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            void patchBrewGuidanceSettings({
                              nicheZeroDialZeroOffset: raw === '' ? undefined : Number(raw),
                            });
                          }}
                          placeholder="0"
                          className={`w-full ${inputClass} border rounded-lg p-2.5 font-semibold`}
                        />
                        <p className={`text-[10px] ${ui.muted}`}>
                          Negative values allow dial readings below 0; positive values extend past 50. Leave blank for the default 0–50 range.
                        </p>
                      </div>
                    )}
                    {(settingsGrinderPickerValue || grinderPickerValueForSettings(settingsSetting))
                      === BCG820_GRINDER_ID && (
                      <div className="space-y-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
                        <label className={`block ${ui.fieldLabel}`}>Upper burr position (optional)</label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={settingsSetting?.bcg820UpperBurr ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            void patchBrewGuidanceSettings({
                              bcg820UpperBurr: raw === '' ? undefined : Number(raw),
                            });
                          }}
                          placeholder="Factory default ~6"
                          className={`w-full ${inputClass} border rounded-lg p-2.5 font-semibold`}
                        />
                      </div>
                    )}
                    {(settingsGrinderPickerValue || grinderPickerValueForSettings(settingsSetting))
                      === ENCORE_ESP_GRINDER_ID && (
                      <div className="space-y-2 border-t border-[rgba(255,255,255,0.06)] pt-3">
                        <label className={`block ${ui.fieldLabel}`}>Shims installed (optional diagnostic)</label>
                        <input
                          type="number"
                          min={0}
                          max={4}
                          value={settingsSetting?.encoreEspShims ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            void patchBrewGuidanceSettings({
                              encoreEspShims: raw === '' ? undefined : Number(raw),
                            });
                          }}
                          placeholder="0"
                          className={`w-full ${inputClass} border rounded-lg p-2.5 font-semibold`}
                        />
                        <p className={`text-[10px] ${ui.muted}`}>Each shim shifts the effective range by about five settings.</p>
                      </div>
                    )}
                    <PresetGrinderAuxFields
                      grinderModel={
                        settingsGrinderPickerValue || grinderPickerValueForSettings(settingsSetting)
                      }
                      settings={settingsSetting}
                      inputClass={inputClass}
                      ui={ui}
                      onPatchSettings={(patch) => patchBrewGuidanceSettings(patch)}
                    />
                    {settingsCustomGrinderSelected && (
                      <fieldset disabled={savingCustomGrinder} className="space-y-2">
                        <CustomGrinderForm
                          value={settingsCustomGrinderDraft}
                          onChange={handleSettingsCustomGrinderDraftChange}
                          showValidation
                          ui={ui}
                        />
                        <button
                          type="button"
                          onClick={() => { void handleSaveCustomGrinderFromSettings(); }}
                          disabled={invalidCustomGrinderDraft || savingCustomGrinder || shotBackLocked}
                          className={`w-full font-bold py-2.5 rounded-xl ${ui.secondaryBtn} disabled:opacity-40`}
                        >
                          Save custom grinder
                        </button>
                      </fieldset>
                    )}
                  </div>

                      )}
                  <details className={`${ui.cardInset} rounded-xl p-3 space-y-3`} open={showPressureTab || labCameraPressureEnabled}>
                    <summary className={`cursor-pointer min-h-8 font-bold ${ui.text}`}>Advanced camera pressure</summary>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className={`font-bold block ${ui.text}`}>Pressure from camera (beta)</span>
                        <span className={`text-[10px] ${ui.muted}`}>
                          Experimental camera-only Flair gauge reading on the shot screen. Display smoothing only; raw
                          samples are stored with logged shots.
                        </span>
                        {labCameraPressureEnabled && (
                          <div className="mt-2">
                            <ShotLabPressureIntegration variant="settings-hint" ui={ui} />
                          </div>
                        )}
                      </div>
                      <SettingsToggle
                        checked={labCameraPressureEnabled}
                        onChange={handleToggleLabCameraPressure}
                        label="Pressure from camera (beta)"
                      />
                    </div>
                    {labCameraPressureEnabled && (
                      <>
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <span className={`font-bold block ${ui.text}`}>Gauge setup camera preview</span>
                          <span className={`text-[10px] ${ui.muted}`}>
                            Preview during calibration and weighing. Customise the live shot camera in Tracking & graphs.
                          </span>
                        </div>
                        <SettingsToggle
                          checked={settingsSetting?.[LAB_PRESSURE_CAMERA_PREVIEW_KEY] === true}
                          onChange={handleToggleLabPressurePreview}
                          label="Gauge setup camera preview"
                        />
                      </div>
                      {import.meta.env.DEV && <div>
                        <span className={`font-bold block ${ui.text}`}>Pressure reader</span>
                        <span className={`text-[10px] ${ui.muted}`}>
                          Current uses the 5 and 10 taps. v4.13.21 uses the previous scale and v4.13.17 uses the previous tracker.
                        </span>
                        <select
                          value={
                            settingsSetting?.[LAB_PRESSURE_READER_KEY] === LAB_PRESSURE_READER_LEGACY
                            || settingsSetting?.[LAB_PRESSURE_READER_KEY] === LAB_PRESSURE_READER_BLOCKER
                            || settingsSetting?.[LAB_PRESSURE_READER_KEY] === LAB_PRESSURE_READER_SCALE
                              ? settingsSetting[LAB_PRESSURE_READER_KEY]
                              : 'current'
                          }
                          onChange={(e) => handleLabPressureReader(e.target.value)}
                          className={`mt-2 w-full ${inputClass} border rounded-lg p-2.5 font-semibold text-xs`}
                        >
                          <option value="current">Current</option>
                          <option value={LAB_PRESSURE_READER_SCALE}>v4.13.21</option>
                          <option value={LAB_PRESSURE_READER_BLOCKER}>v4.13.20</option>
                          <option value={LAB_PRESSURE_READER_LEGACY}>v4.13.17</option>
                        </select>
                      </div>}
                      </>
                    )}
                  </details>
                  <div className={`${ui.cardInset} rounded-xl p-3 space-y-2`}>
                    <label htmlFor="settings-smart-scale" className={`block ${ui.fieldLabel}`}>Smart scale</label>
                    <select
                      id="settings-smart-scale"
                      value={resolveSmartScalePickerValue(settingsSetting, {
                        devUrlSimActive: devUrlSimScaleActive,
                        scaleConnected: timemoreScale.isConnected,
                      })}
                      onChange={(e) => { void handleSmartScaleDeviceChange(e.target.value); }}
                      disabled={isAndroidApp && experienceSwitchLocked}
                      className={`w-full ${inputClass} border rounded-lg p-2.5 font-semibold`}
                    >
                      {listSmartScalePickerOptions().map((opt) => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                    <p className={`text-[10px] ${ui.muted}`}>
                      Active: {smartScaleActiveSummary(settingsSetting, {
                        devUrlSimActive: devUrlSimScaleActive,
                        scaleConnected: timemoreScale.isConnected,
                      })}. Manual shot logging always works.
                    </p>
                  </div>
                    </>}
                    {settingsSection === 'brew' && (
                  <div className={`${ui.cardInset} rounded-xl p-3 space-y-3`}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className={`font-bold block ${ui.text}`}>Enable Flair manual profile</span>
                        <span className={`text-[10px] ${ui.muted}`}>Pressure chart & water temp on Dial</span>
                      </div>
                      <SettingsToggle checked={flairEnabled} onChange={handleToggleFlairSetting} label="Enable Flair manual profile" />
                    </div>
                    <div className={`border-t ${ui.modalDivider} pt-3 flex items-center justify-between gap-3`}>
                      <div>
                        <span className={`font-bold block ${ui.text}`}>Track pre-infusion time</span>
                        <span className={`text-[10px] ${ui.muted}`}>Time the soak before the main extraction.</span>
                      </div>
                      <SettingsToggle checked={usePreInfusion} onChange={handleTogglePreInfusion} label="Track pre-infusion time" />
                    </div>
                    <div className={`border-t ${ui.modalDivider} pt-3 space-y-2`}>
                      <label className={`block ${ui.fieldLabel}`}>Shot start countdown</label>
                      <select
                        value={normalizeShotStartCountdown(settingsSetting?.shotStartCountdown)}
                        onChange={(e) => { void handleShotStartCountdownChange(e.target.value); }}
                        className={`w-full ${inputClass} border rounded-lg p-2.5 font-semibold text-xs`}
                      >
                        <option value={SHOT_START_COUNTDOWN_OFF}>Off</option>
                        <option value={SHOT_START_COUNTDOWN_ON}>On</option>
                        <option value={SHOT_START_COUNTDOWN_FLAIR_ONLY}>Flair only (default)</option>
                      </select>
                      <p className={`text-[10px] ${ui.muted}`}>
                        Optional 3-2-1 before the timer; tares the scale during the countdown when connected.
                      </p>
                    </div>
                    <div className={`border-t ${ui.modalDivider} pt-3 flex items-center justify-between gap-3`}>
                      <div>
                        <span className={`font-bold block ${ui.text}`}>Brew Guide</span>
                        <span className={`text-[10px] ${ui.muted}`}>Step-by-step help preparing and recording a shot. Grinder recommendations work with the guide off.</span>
                      </div>
                      <SettingsToggle checked={brewGuideEnabled} onChange={handleToggleBrewGuide} label="Brew Guide" />
                    </div>
                    {brewGuideEnabled && (
                      <div className={`border-t ${ui.modalDivider} pt-3 space-y-2`}>
                        <label className={`block ${ui.fieldLabel}`}>Brew guidance on Dial-In</label>
                        <select
                          value={brewGuidanceMode}
                          onChange={(e) => handleBrewGuidanceModeChange(e.target.value)}
                          className={`w-full ${inputClass} border rounded-lg p-2.5 font-semibold text-xs`}
                        >
                          <option value={BREW_GUIDANCE_MODES.full}>Full guide (Brew Guide tab)</option>
                          <option value={BREW_GUIDANCE_MODES.quick}>Quick checklist on Dial-In</option>
                          <option value={BREW_GUIDANCE_MODES.none}>No checklist</option>
                        </select>
                        <p className={`text-[10px] ${ui.muted}`}>
                          Quick checklist is a short reminder only. Detailed steps stay in Brew Guide.
                        </p>
                      </div>
                    )}
                  </div>

                    )}
                    {settingsSection === 'tracking' && <>
                  <details className={`${ui.cardInset} rounded-xl p-3`} open={showPressureTab || labCameraPressureEnabled}>
                    <summary className={`cursor-pointer min-h-8 font-bold ${ui.text}`}>Shot screen customisation</summary>
                    <div className="pt-2">
                      <ShotScreenCustomizer allowGauge={showPressureTab || labCameraPressureEnabled} settings={settingsSetting} ui={ui} onPatch={(patch) => { void patchGlobalSettings(db, patch); }} />
                    </div>
                  </details>
                  <div className={`${ui.cardInset} rounded-xl p-3 space-y-3`}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className={`font-bold block ${ui.text}`}>Smooth flow graphs</span>
                        <span className={`text-[10px] ${ui.muted}`}>
                          Reduces small fluctuations in Bluetooth scale readings. Turn off to see more detailed flow changes.
                        </span>
                      </div>
                      <SettingsToggle checked={smoothFlow} label="Smooth flow graphs"
                        onChange={(enabled) => void patchGlobalSettings(db, { smoothFlowGraphs: enabled })} />
                    </div>
                    {(showPressureTab || labCameraPressureEnabled || historyShots.some(({ labPressureCurve }) => labPressureCurve?.length > 0)) && (
                      <div className={`border-t ${ui.modalDivider} pt-3 flex items-center justify-between gap-3`}>
                        <div>
                          <span className={`font-bold block ${ui.text}`}>Smooth pressure graphs</span>
                          <span className={`text-[10px] ${ui.muted}`}>Reduces small fluctuations in plotted camera readings. Saved readings and pressure statistics stay the same.</span>
                        </div>
                        <SettingsToggle checked={smoothPressure} label="Smooth pressure graphs"
                          onChange={(enabled) => void patchGlobalSettings(db, { smoothPressureGraphs: enabled })} />
                      </div>
                    )}
                    {scaleFeatureEnabled && (
                      <>
                      <div className={`border-t ${ui.modalDivider} pt-3 flex items-center justify-between gap-3`}>
                        <div>
                          <span className={`font-bold block ${ui.text}`}>Auto-stop timer when flow ends</span>
                          <span className={`text-[10px] ${ui.muted}`}>
                            Stops when flow drops at lever lift; yield still settles from drips
                          </span>
                        </div>
                        <SettingsToggle
                          checked={normalizeScaleFlowAutoStopEnabled(settingsSetting?.scaleFlowAutoStopEnabled)}
                          onChange={handleToggleScaleFlowAutoStop}
                          label="Auto-stop timer when flow ends"
                        />
                      </div>
                      {normalizeScaleFlowAutoStopEnabled(settingsSetting?.scaleFlowAutoStopEnabled) && (
                        <div className={`border-t ${ui.modalDivider} pt-3`}>
                          <span className={`font-bold block ${ui.text}`}>Flow end detection</span>
                          <span className={`text-[10px] ${ui.muted}`}>
                            Current ends on the sharp drop (~37% of peak). Tail-off is the previous low-flow rule.
                          </span>
                          <select
                            value={scaleFlowAutoStopLegacyAlgorithm(settingsSetting)
                              ? SCALE_FLOW_AUTO_STOP_ALGORITHM_LEGACY
                              : 'current'}
                            onChange={(e) => handleScaleFlowAutoStopAlgorithm(e.target.value)}
                            className={`mt-2 w-full ${inputClass} border rounded-lg p-2.5 font-semibold text-xs`}
                          >
                            <option value="current">Current (sharp drop)</option>
                            <option value={SCALE_FLOW_AUTO_STOP_ALGORITHM_LEGACY}>Tail-off (legacy)</option>
                          </select>
                        </div>
                      )}
                      </>
                    )}
                    {scaleFeatureEnabled && (
                      <div className={`border-t ${ui.modalDivider} pt-3 flex items-center justify-between gap-3`}>
                        <div>
                          <span className={`font-bold block ${ui.text}`}>Show weight goals on shot screen</span>
                          <span className={`text-[10px] ${ui.muted}`}>
                            Compact stage targets on the full-screen timer when a scale is connected
                          </span>
                        </div>
                        <SettingsToggle
                          checked={shotScreenWeightGoalsEnabled}
                          onChange={handleToggleShotScreenWeightGoals}
                          label="Show weight goals on shot screen"
                        />
                      </div>
                    )}
                  </div>

                    </>}
                    {settingsSection === 'data' && <>
                  <div className={`pt-2 border-t ${ui.modalDivider} space-y-2`}>
                    <button
                      type="button"
                      onClick={exportDataCSV}
                      disabled={csvBusy}
                      className={`w-full font-bold min-h-12 px-2 rounded-xl flex items-center justify-center gap-2 ${ui.secondaryBtn}`}
                    >
                      <Download className="w-4 h-4" /> Export All Shots to CSV
                    </button>
                    <input
                      id="settings-csv-import"
                      type="file"
                      accept={isAndroidApp ? 'text/csv' : '.csv,text/csv'}
                      disabled={csvBusy}
                      className="peer sr-only"
                      onChange={(e) => { void handleImportCsvFile(e); }}
                    />
                    <label htmlFor="settings-csv-import"
                      className={`w-full font-bold min-h-12 px-2 rounded-xl flex items-center justify-center gap-2 cursor-pointer peer-focus-visible:outline peer-disabled:opacity-50 ${ui.secondaryBtn}`}>
                      <PlusCircle className="w-4 h-4" /> Import Shots from CSV
                    </label>
                    {csvImportPreview && (
                      <div className={`${ui.cardInset} rounded-xl p-3 space-y-2`}>
                        <p role="status">{csvImportResultText(csvImportPreview.result, true)}</p>
                        <div className="flex gap-2">
                          <button type="button" disabled={csvBusy} className={`${ui.secondaryBtn} min-h-11 px-3 rounded-lg`}
                            onClick={() => void reviewOrImportCsv(csvImportPreview.csvText, false)}>Confirm import</button>
                          <button type="button" disabled={csvBusy} className={`${ui.ghostBtn} min-h-11 px-3`}
                            onClick={() => setCsvImportPreview(null)}>Cancel import</button>
                        </div>
                      </div>
                    )}
                    {csvImportSummary && (
                      <p role="status" className={`text-xs ${ui.text} text-center px-2`}>{csvImportSummary}</p>
                    )}
                    <PortableShotBackup ui={ui} />
                    <FullAppTransfer ui={ui} blocked={shotBackLocked} />
                  </div>

                  <div className="pt-3 border-t border-rose-900/40 space-y-2">
                    <span className="font-bold text-rose-500 uppercase tracking-wider block">Danger Zone</span>
                    <button
                      onClick={() => setShowResetConfirm(true)}
                      className="w-full bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white font-bold py-2 rounded-xl border border-rose-800 transition-colors"
                    >
                      Perform Factory Reset
                    </button>
                  </div>
                    </>}
                    {settingsSection === 'appearance' && (
                  <div className={`flex items-center justify-between pt-2 border-t ${ui.modalDivider}`}>
                    <div>
                      <span className={`font-bold block ${labelClass}`}>Interface appearance</span>
                      <span className={`text-[10px] ${ui.muted}`}>Charcoal instrument (dark) or warm paper (light)</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleDarkMode}
                      className={`px-3 min-h-12 rounded-lg flex items-center gap-1 font-bold border ${ui.secondaryBtn}`}
                    >
                      {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                      {darkMode ? 'Dark' : 'Light'}
                    </button>
                  </div>

                    )}
                    {settingsSection === 'help' && <>
                  <div className={`${ui.cardInset} rounded-xl p-3 space-y-3`}>
                    <button
                      type="button"
                      onClick={() => setIsHowItWorksOpen(true)}
                      className={`w-full font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 ${ui.secondaryBtn}`}
                    >
                      <Coffee className="w-4 h-4" /> How the Engine Works
                    </button>
                    <div className={`border-t ${ui.modalDivider} pt-3 flex items-center justify-between gap-3`}>
                      <div>
                        <span className={`font-bold block ${ui.text}`}>Stats for Nerds</span>
                        <span className={`text-[10px] ${ui.muted}`}>Show recommendation logic on shot history cards</span>
                      </div>
                      <SettingsToggle checked={statsForNerdsEnabled} onChange={handleToggleStatsForNerds} label="Stats for Nerds" />
                    </div>
                    {!isAndroidApp && <>
                      <div className={`border-t ${ui.modalDivider} pt-3 flex items-center justify-between gap-3`}>
                        <div>
                          <span className={`font-bold block ${ui.text}`}>Anonymous usage stats</span>
                          <span className={`block text-[10px] ${ui.muted}`}>
                            Vercel page views help improve the app. Your shots, history and camera data stay on your device unless you choose to share them.
                          </span>
                        </div>
                        <SettingsToggle checked={usageEnabled} onChange={handleToggleAnonymousUsage}
                          disabled={usageSaving || settingsQueryResult === SETTINGS_QUERY_PENDING} label="Anonymous usage stats" />
                      </div>
                      {usageError && <p role="alert">Could not save your usage stats preference. Please try again.</p>}
                    </>}
                    {isAndroidApp && (
                      <a className={`flex min-h-11 items-center font-semibold underline ${ui.text}`}
                        href="https://jimbook42.github.io/espresso-dialin-privacy/">
                        Privacy Policy
                      </a>
                    )}
                  </div>

                      <BetaActions ui={ui} />
                      <p className={ui.sub}>Espresso Dial-In {APP_VERSION_LABEL}</p>
                    </>}
                  </>
                )}
              </div>

              {!settingsSetupOpen && settingsSection === 'setup' && (customGrinderSaveFailed || settingsHaveDraft) && (
                <div className={`shrink-0 px-6 py-3 border-t ${ui.modalDivider} ${ui.card}`}>
                  {customGrinderSaveFailed && <p role="alert" className={`mb-2 text-xs ${ui.text}`}>Couldn’t save your grinder. Please try again.</p>}
                  {settingsHaveDraft && (
                    <button type="button" disabled={savingCustomGrinder || invalidCustomGrinderDraft || shotBackLocked}
                      onClick={async () => {
                        if (await handleSaveCustomGrinderFromSettings()) {
                          customGrinderSavedRef.current = true;
                          closeSettings();
                        }
                      }}
                      className={`w-full ${currentTheme.primary} font-bold min-h-12 rounded-xl text-sm disabled:opacity-40`}>
                      Save & Close
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {showResetConfirm && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
            <div className={`${currentTheme.card} border p-6 rounded-2xl max-w-sm w-full space-y-4 shadow-xl`}>
              <div className={`flex items-center gap-2 text-rose-500 border-b pb-3 ${ui.modalDivider}`}>
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-base font-bold">Confirm Factory Reset</h3>
              </div>
              <p className={`text-xs ${ui.sub} leading-relaxed font-medium`}>
                Warning: This action will permanently delete all logged shots, recipes, and coffee bean profiles. Data cannot be recovered once deleted.
              </p>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={requestCloseReset}
                  className={`flex-1 ${ui.secondaryBtn} font-bold py-2.5 rounded-xl text-xs`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleFactoryReset}
                  className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-bold py-2.5 rounded-xl text-xs shadow"
                >
                  Yes, Delete All
                </button>
              </div>
            </div>
          </div>
        )}

        <footer className="text-center pt-8 pb-4">
          <span className={`text-[10px] ${subTextClass} tracking-widest uppercase opacity-60 font-mono`}>
            Espresso Dial-In • {APP_VERSION_LABEL}
          </span>
        </footer>

      </div>

      {finishUndoToast?.snapshot && (
        <FinishBeanToast
          beanName={finishUndoToast.snapshot.name || 'Bean'}
          onUndo={() => void handleUndoMarkFinished()}
          ui={ui}
        />
      )}

      {/* Fixed bottom tab bar */}
      <nav ref={observeDialNavigation} aria-label="Main navigation" inert={isSettingsOpen} className={`fixed bottom-0 left-0 right-0 ${isSettingsOpen ? 'z-40' : 'z-50'} ${ui.nav} backdrop-blur safe-area-pb`}>
        <div className="max-w-xl mx-auto flex items-stretch gap-1 p-1.5">
          {[
            ...(experience === 'pressure'
              ? [{ id: 'pressure', label: 'Pressure', icon: Gauge }]
              : []),
            ...(experience !== 'pressure' ? [{ id: 'dial', label: 'Dial', icon: Coffee }] : []),
            ...(experience === 'combined'
              ? [{ id: 'pressure', label: 'Pressure', icon: Gauge }]
              : []),
            ...(brewGuideEnabled
              ? [{ id: 'brew', label: 'Brew Guide', icon: ClipboardList }]
              : []),
            ...(experience !== 'pressure' ? [{ id: 'beans', label: 'Beans', icon: PlusCircle }] : []),
            { id: 'history', label: 'History', icon: History },
            { id: 'stats', label: 'Stats', icon: BarChart2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                disabled={(pressureState !== 'idle' && tab.id !== 'pressure')
                  || (brewGuideTimerActive && tab.id !== activeTab
                    && !(canExitBrewGuideStartup && tab.id === 'dial'))
                  || ((experienceSwitchLocked || dialSaving) && tab.id !== activeTab
                    && (activeTab === 'dial' || tab.id === 'pressure'))}
                onClick={() => handleNavigationTab(tab.id)}
                className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-2 min-h-[52px] rounded-xl transition-colors ${
                  isActive ? ui.tabActive : ui.muted
                }`}
              >
                {isActive && (
                  <span className="absolute top-1.5 left-3 w-1.5 h-1.5 rounded-full bg-[#c88a4b]" aria-hidden />
                )}
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5px]' : ''}`} />
                <span className="text-[9px] font-bold uppercase tracking-wide text-center leading-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {usageEnabled && <Analytics beforeSend={beforeUsagePageView} />}
      {portableShotId != null && (
        <PortableShotExport shotId={portableShotId} settings={appSettings} ui={ui} cardOptions={shotCardOptions}
          onCardOptionsChange={setShotCardOptions} onClose={() => setPortableShotId(null)} />
      )}
      {shotToShare && (
        <FeedbackShareDialog shot={shotToShare} ui={ui} onClose={() => setShotToShare(null)}
          onShotShare={(method) => recordUsage(usageEnabled, 'share_shot', { method })} />
      )}
      <LabShotReplayScreen
        open={labReplayOpen}
        onClose={() => {
          setLabReplayOpen(false);
          setLabReplayPayload(null);
        }}
        onDeleted={() => {
          setLabReplayShotId(null);
          setLabReplayPayload(null);
        }}
        blob={labReplayPayload?.blob ?? null}
        meta={labReplayPayload?.meta ?? null}
        ui={ui}
      />
    </div>
    </ShotLabPressureProvider>
  );
}
