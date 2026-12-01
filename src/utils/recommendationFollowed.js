import {
  UNSPECIFIED_GRINDER_ID,
  getGrinderDefinitionById,
  grindMatchesStoredRecommendation,
  parseGrindForShotSave,
  uiStateFromRecommendedSetting,
} from '../grinders/grinderRegistry.js';
import { recommendedSettingFromGrindControls } from './basketChangeAdjustment.js';

export function recommendationForGrindConfirmation({ displayedRecommendation, grinderModel, settings, experience }) {
  if (experience === 'pressure' || grinderModel === UNSPECIFIED_GRINDER_ID
    || !displayedRecommendation?.recommendedSetting || displayedRecommendation.previousRecipeDisclaimer
    || !getGrinderDefinitionById(grinderModel, settings)) return null;

  const controls = uiStateFromRecommendedSetting(grinderModel, displayedRecommendation.recommendedSetting, settings);
  if (!controls) return null;
  const grind = parseGrindForShotSave(grinderModel, controls, settings);
  if (!grind.ok) return null;
  const recommendedSetting = recommendedSettingFromGrindControls(grinderModel, grind, settings);
  return recommendedSetting ? { recommendation: { ...displayedRecommendation, recommendedSetting }, grind } : null;
}

/**
 * Whether the user followed the grind recommendation shown on the Dial-in screen when logging.
 * Uses the same displayed recommendation object as the UI (not a recomputed last-shot snapshot).
 * @returns {true|false|null} null when the screen shows no recommendation to follow.
 */
export function resolveRecommendationFollowedForSave({
  displayedRecommendation,
  grinderModel,
  savedGrind,
  settings = null,
}) {
  const recSetting = displayedRecommendation?.recommendedSetting;
  if (!recSetting || !grinderModel) {
    return null;
  }
  const matches = grindMatchesStoredRecommendation(
    grinderModel,
    savedGrind,
    recSetting,
    settings
  );
  return matches ? true : false;
}

/** CSV export label; does not rewrite stored shot records. */
export function formatRecFollowedForCsv(shot) {
  if (shot?.recommendationFollowed === true) return 'Yes';
  if (shot?.recommendationFollowed === false) return 'No';
  return 'N/A';
}

/** @returns {true|false|null} */
export function parseRecFollowedFromCsv(cell) {
  const text = String(cell ?? '').trim().toLowerCase();
  if (text === 'yes') return true;
  if (text === 'no') return false;
  return null;
}
