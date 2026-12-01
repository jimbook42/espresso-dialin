import { describe, expect, it } from 'vitest';
import { recommendationForGrindConfirmation, resolveRecommendationFollowedForSave } from './recommendationFollowed.js';
import { NICHE_ZERO_GRINDER_ID, SETTE_GRINDER_ID, SUNBEAM_GRINDER_ID, UNSPECIFIED_GRINDER_ID } from '../grinders/grinderRegistry.js';
import { DF64_GEN2_GRINDER_ID, FELLOW_OPUS_GRINDER_ID } from '../grinders/presetGrinders/catalog.js';

describe('resolveRecommendationFollowedForSave', () => {
  it('matches on-screen 9b rec even when last learning shot stored a different rec', () => {
    const displayed = {
      recommendedSetting: { customGrindValue: 9.5 },
    };
    const followed = resolveRecommendationFollowedForSave({
      displayedRecommendation: displayed,
      grinderModel: DF64_GEN2_GRINDER_ID,
      savedGrind: { customGrindValue: 9.5 },
      settings: { df64Gen2ZeroOffset: 0 },
    });
    expect(followed).toBe(true);
  });

  it('returns null when the dial-in screen shows no recommendation', () => {
    expect(
      resolveRecommendationFollowedForSave({
        displayedRecommendation: null,
        grinderModel: DF64_GEN2_GRINDER_ID,
        savedGrind: { customGrindValue: 9 },
      })
    ).toBe(null);
  });

  it('returns false when grind differs from displayed rec (manual adjust)', () => {
    const followed = resolveRecommendationFollowedForSave({
      displayedRecommendation: { recommendedSetting: { customGrindValue: 10 } },
      grinderModel: DF64_GEN2_GRINDER_ID,
      savedGrind: { customGrindValue: 9 },
      settings: { df64Gen2ZeroOffset: 0 },
    });
    expect(followed).toBe(false);
  });

  it('uses displayed rec after a deleted test shot would change lastLearningShot', () => {
    const followed = resolveRecommendationFollowedForSave({
      displayedRecommendation: { recommendedSetting: { macro: 12, micro: 'C' } },
      grinderModel: 'Sette 270Wi',
      savedGrind: { setteMacro: 12, setteMicro: 'C' },
    });
    expect(followed).toBe(true);
  });
});

describe('recommendationForGrindConfirmation', () => {
  it.each([
    [SETTE_GRINDER_ID, { macro: '14', micro: 'E' }, { setteMacro: 14, setteMicro: 'E' }],
    [SUNBEAM_GRINDER_ID, { setting: 18 }, { sunbeamSetting: 18 }],
    [NICHE_ZERO_GRINDER_ID, { nicheZeroSetting: '14.5' }, { nicheZeroSetting: 14.5 }],
    [FELLOW_OPUS_GRINDER_ID, { customGrindValue: 2.25 }, { customGrindValue: 2.25 }],
  ])('resolves the canonical setting for %s', (grinderModel, recommendedSetting, savedGrind) => {
    const displayedRecommendation = { recommendedSetting };
    const result = recommendationForGrindConfirmation({ grinderModel, displayedRecommendation });
    expect(result.grind).toMatchObject(savedGrind);
    expect(resolveRecommendationFollowedForSave({
      grinderModel, savedGrind, displayedRecommendation: result.recommendation,
    })).toBe(true);
  });

  it.each([
    { experience: 'pressure' },
    { grinderModel: UNSPECIFIED_GRINDER_ID },
    { displayedRecommendation: null },
    { displayedRecommendation: { recommendedSetting: {} } },
    { displayedRecommendation: { recommendedSetting: { macro: 14, micro: 'E' }, previousRecipeDisclaimer: 'Starting point' } },
  ])('ignores an inapplicable recommendation for %j', (overrides) => {
    expect(recommendationForGrindConfirmation({
      grinderModel: SETTE_GRINDER_ID,
      displayedRecommendation: { recommendedSetting: { macro: 14, micro: 'E' } },
      ...overrides,
    })).toBeNull();
  });
});
