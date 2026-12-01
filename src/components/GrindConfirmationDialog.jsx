import { useLayoutEffect, useRef, useState } from 'react';
import { formatCurrentGrindLabel, grindMatchesStoredRecommendation, parseGrindForShotSave } from '../grinders/grinderRegistry.js';
import { recommendedSettingFromGrindControls } from '../utils/basketChangeAdjustment.js';
import { GrinderGrindControls } from './GrindControls.jsx';

export function GrindConfirmationDialog({ confirmation, saving, error, onClose, ui }) {
  const { grinderModel, settings, recordedGrind, recommendedGrind, recommendedSetting, save } = confirmation;
  const [choice, setChoice] = useState('');
  const [otherControls, setOtherControls] = useState(recordedGrind);
  const dialogRef = useRef(null);
  const confirmingRef = useRef(false);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const label = (grind) => formatCurrentGrindLabel(grinderModel, grind, settings);
  const parsedOther = parseGrindForShotSave(grinderModel, otherControls, settings);
  const recordedSetting = recommendedSettingFromGrindControls(grinderModel, recordedGrind, settings);
  const otherIsDistinct = parsedOther.ok
    && !grindMatchesStoredRecommendation(grinderModel, parsedOther, recordedSetting, settings)
    && !grindMatchesStoredRecommendation(grinderModel, parsedOther, recommendedSetting, settings);
  const selectedGrind = {
    recommended: recommendedGrind,
    recorded: recordedGrind,
    other: otherIsDistinct ? parsedOther : null,
  }[choice];
  const editOther = (field) => (value) => setOtherControls((controls) => ({ ...controls, [field]: value }));

  const confirm = async (event) => {
    event.preventDefault();
    if (!selectedGrind || confirmingRef.current) return;
    confirmingRef.current = true;
    try {
      if (await save(selectedGrind)) {
        onClose();
        return;
      }
    } catch (saveError) {
      confirmingRef.current = false;
      throw saveError;
    }
    confirmingRef.current = false;
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="grind-confirmation-title"
      aria-describedby="grind-confirmation-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`${ui.card} fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-2xl p-5 shadow-xl backdrop:bg-black/70`}
    >
      <form onSubmit={confirm} className="space-y-4">
        <h2 id="grind-confirmation-title" className={`font-bold ${ui.text}`}>Confirm grind setting</h2>
        <p id="grind-confirmation-description" className={`text-sm ${ui.sub}`}>
          Your recorded grind setting differs from the recommendation. What setting was your grinder actually on?
        </p>
        <fieldset disabled={saving} aria-label="Actual grind setting" className="space-y-2">
          {[
            ['recommended', `${label(recommendedGrind)} — Recommended setting`, "I hadn't updated the app."],
            ['recorded', `${label(recordedGrind)} — Recorded setting`, 'My grinder was on a different setting to the recommendation.'],
            ['other', 'Another setting'],
          ].map(([value, title, description]) => (
            <label key={value} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl p-3 ${ui.cardInset}`}>
              <input
                type="radio"
                name="grind-confirmation-choice"
                value={value}
                checked={choice === value}
                onChange={() => setChoice(value)}
                aria-label={title}
                aria-describedby={description ? `grind-confirmation-${value}` : undefined}
                className="mt-1 accent-[#c88a4b]"
              />
              <span className="min-w-0">
                <span className={`block text-sm font-semibold ${ui.text}`}>{title}</span>
                {description && <span id={`grind-confirmation-${value}`} className={`block text-xs ${ui.sub}`}>{description}</span>}
              </span>
            </label>
          ))}
          {choice === 'other' && (
            <>
              <GrinderGrindControls
                grinderModel={grinderModel}
                settings={settings}
                setteMacro={otherControls.setteMacro}
                setteMicro={otherControls.setteMicro}
                sunbeamSetting={otherControls.sunbeamSetting}
                nicheZeroSetting={otherControls.nicheZeroSetting}
                customGrindValue={otherControls.customGrindValue}
                onSetteMacroChange={editOther('setteMacro')}
                onSetteMicroChange={editOther('setteMicro')}
                onSunbeamChange={editOther('sunbeamSetting')}
                onNicheZeroChange={editOther('nicheZeroSetting')}
                onCustomGrindChange={editOther('customGrindValue')}
                ui={ui}
              />
              {!otherIsDistinct && (
                <p className={`text-xs ${ui.sub}`}>{parsedOther.error || 'Adjust the dial to a different setting.'}</p>
              )}
            </>
          )}
        </fieldset>
        {error && <p role="alert" className={`text-sm ${ui.accentText}`}>{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className={`min-h-11 rounded-xl px-4 text-sm ${ui.secondaryBtn}`}>Cancel</button>
          <button type="submit" disabled={saving || !selectedGrind} className="min-h-11 rounded-xl bg-[#c88a4b] px-4 text-sm font-bold text-[#121110] disabled:opacity-50">
            {saving ? 'Saving shot…' : 'Confirm & log shot'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
