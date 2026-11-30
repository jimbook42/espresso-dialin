import { useState } from 'react';
import { SettingsToggle } from './SettingsToggle.jsx';
import { CustomGrinderForm } from './CustomGrinderForm.jsx';
import { ExperienceChoices } from './ExperienceChoices.jsx';
import { isCustomGrinderFormValid } from '../grinders/customGrinder.js';
import { listGrinderPickerOptions, CUSTOM_GRINDER_PICKER_ID, UNSPECIFIED_GRINDER_ID } from '../grinders/grinderRegistry.js';
import {
  listSmartScalePickerOptions,
  smartScaleChoiceSummary,
  SMART_SCALE_MANUAL_ID,
  SMART_SCALE_NOT_LISTED_ID,
} from '../settings/scalePreference.js';

const draftKey = 'espresso-dialin.first-setup.v1';
const goals = [
  { id: 'brew', label: 'Dial in my espresso', description: 'Log shots, manage beans and get grinder recommendations.' },
  { id: 'pressure', label: 'Track pressure only', description: 'Use camera pressure tracking and review graphs. Skip dial-in and grinder setup.' },
  { id: 'combined', label: 'Both', description: 'Log and dial in shots while tracking pressure.' },
];
const skillChoices = [
  { id: 'new', label: "I'm new to espresso.", guide: true, recommendation: 'Recommended on while you learn the steps.' },
  { id: 'basics', label: 'I know the basics.', guide: true, recommendation: 'Try it on if a checklist would help. Turn it off if you already have a routine.' },
  { id: 'experienced', label: "I'm experienced.", guide: false, recommendation: 'Recommended off if you already have a routine.' },
];
const grinderOptions = listGrinderPickerOptions();
const scaleOptions = listSmartScalePickerOptions();

function stepsFor(draft) {
  return draft.experience === 'pressure' ? ['goal', 'summary'] : ['goal', 'guide', 'equipment', 'summary'];
}

function initialDraft(initial, editing) {
  const defaults = {
    step: 'goal', experience: 'brew', grinder: '', customGrinder: null, skill: '',
    guide: true, guideExplicit: false, scale: SMART_SCALE_MANUAL_ID, preInfusion: false, flair: false,
    ...initial,
  };
  if (editing) return defaults;
  try {
    const saved = JSON.parse(window.localStorage.getItem(draftKey));
    if (!saved || !goals.some(({ id }) => id === saved.experience) || !stepsFor(saved).includes(saved.step)) return defaults;
    return { ...defaults, ...saved };
  } catch {
    return defaults;
  }
}

function SetupToggle({ ui, title, description, value, onChange }) {
  return <div className={`flex items-center justify-between gap-3 ${ui.cardInset} rounded-xl p-3`}>
    <div>
      <p className={`text-sm font-bold ${ui.text}`}>{title}</p>
      <p className={`text-xs ${ui.sub}`}>{description}</p>
    </div>
    <SettingsToggle checked={value} onChange={onChange} label={title} />
  </div>;
}

export function FirstLaunchWizard({ ui, initial, onComplete, onCancel, onSavingChange, onEdit }) {
  const editing = Boolean(onCancel);
  const [draft, setDraft] = useState(() => initialDraft(initial, editing));
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const { step, experience, skill, guide, grinder, customGrinder, scale, preInfusion, flair } = draft;
  const dialIn = experience !== 'pressure';
  const pressure = experience !== 'brew';
  const steps = stepsFor(draft);
  const current = steps.indexOf(step);
  const pickerClass = `w-full ${ui.input} border rounded-lg p-2.5 text-sm font-semibold`;
  const grinderName = grinder === CUSTOM_GRINDER_PICKER_ID ? customGrinder?.name?.trim()
    : grinder === UNSPECIFIED_GRINDER_ID ? 'Unspecified (manual logging)'
      : grinderOptions.find(({ id }) => id === grinder)?.label || grinder;
  const skillChoice = skillChoices.find(({ id }) => id === skill);
  const grinderReady = grinder === CUSTOM_GRINDER_PICKER_ID
    ? isCustomGrinderFormValid(customGrinder) : Boolean(grinder);
  const canNext = step === 'guide' ? Boolean(skillChoice || editing) : step !== 'equipment' || grinderReady;
  const display = (enabled) => enabled ? 'On' : 'Off';

  function update(patch) {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (editing && Object.keys(patch).some((key) => key !== 'step')) onEdit?.();
    if (!editing) {
      try { window.localStorage.setItem(draftKey, JSON.stringify(next)); } catch { /* Setup can still be finished. */ }
    }
  }

  async function finish() {
    if (saving || (dialIn && !grinderReady)) return;
    setSaving(true);
    onSavingChange?.(true);
    setSaveFailed(false);
    try {
      await onComplete(draft);
      if (!editing) {
        try { window.localStorage.removeItem(draftKey); } catch { /* Settings already mark setup complete. */ }
      }
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  const content = (
    <div className="space-y-5">
      {!editing && <div className="flex flex-col items-center gap-2 text-center">
        <img src="/logo-header-dark.svg" alt="Espresso Dial-In" width={64} height={64} className="w-16 h-16" />
        <h1 className={`text-xl font-bold ${ui.text} tracking-tight`}>Welcome</h1>
      </div>}

      {step === 'goal' && (
        <>
          <ExperienceChoices value={experience} onChange={(value) => update({ experience: value })}
            options={goals} ui={ui} legend="What would you like to do?" />
          {pressure && <p className={`text-xs ${ui.sub}`}>
            Point the camera at a compatible espresso pressure gauge. The app will ask for camera access and guide you through calibration when you use it.
          </p>}
        </>
      )}

      {step === 'guide' && (
        <fieldset className="space-y-3">
          <legend className={`mb-2 text-base font-bold ${ui.text}`}>How experienced are you with making espresso?</legend>
          {skillChoices.map(({ id, label, guide: recommended }) => (
            <label key={id} className={`flex items-center gap-3 min-h-11 rounded-xl border px-3 ${ui.input} ${ui.text}`}>
              <input type="radio" name="espresso-experience" checked={skill === id} className="accent-[#c88a4b]"
                onChange={() => update({ skill: id, guide: draft.guideExplicit ? guide : recommended })} />
              {label}
            </label>
          ))}
          {skillChoice && <p className={`text-xs ${ui.sub}`}>{skillChoice.recommendation}</p>}
          <SetupToggle ui={ui} title="Brew Guide" value={guide}
            description="Step-by-step help preparing and recording your espresso shot."
            onChange={(value) => update({ guide: value, guideExplicit: true })} />
          <p className={`text-xs ${ui.sub}`}>
            The guide is optional. Dial-In and grinder recommendations work with it off. You can change it later in Settings.
          </p>
        </fieldset>
      )}

      {step === 'equipment' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="first-launch-grinder" className={`block text-base font-bold ${ui.text}`}>Which grinder do you use?</label>
            <select id="first-launch-grinder" value={grinder} onChange={(event) => update({ grinder: event.target.value })} className={pickerClass}>
              <option value="" disabled>Select your grinder</option>
              <option value={UNSPECIFIED_GRINDER_ID}>I don’t know or can’t find it</option>
              {grinderOptions.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              {grinder && grinder !== UNSPECIFIED_GRINDER_ID && !grinderOptions.some(({ id }) => id === grinder)
                && <option value={grinder}>{grinder}</option>}
            </select>
            {grinder === UNSPECIFIED_GRINDER_ID && <p className={`text-xs ${ui.sub}`}>
              You can log shots now. Grinder recommendations and learning start after you select a grinder.
            </p>}
            {grinder === CUSTOM_GRINDER_PICKER_ID && <CustomGrinderForm ui={ui} value={customGrinder}
              onChange={(value) => update({ customGrinder: value })} />}
          </div>
          <div className="space-y-2">
            <label htmlFor="first-launch-scale" className={`block font-bold ${ui.text}`}>Bluetooth scale (optional)</label>
            <select id="first-launch-scale" value={scale} className={pickerClass}
              onChange={(event) => update({ scale: event.target.value })}>
              {scaleOptions.map(({ id, label }) => <option key={id} value={id}>{id === SMART_SCALE_MANUAL_ID ? 'No scale / manual logging'
                : id === SMART_SCALE_NOT_LISTED_ID ? 'Scale not listed / manual logging' : label}</option>)}
            </select>
            <p className={`text-xs ${ui.sub}`}>Pair a supported scale when you’re ready to log a shot.</p>
          </div>
          <details className={`${ui.cardInset} rounded-xl p-3 space-y-2`}>
            <summary className={`cursor-pointer min-h-8 font-bold ${ui.text}`}>Optional machine features</summary>
            <SetupToggle ui={ui} title="Pre-infusion timer" value={preInfusion}
              description="Time how long the coffee grounds soak before the main extraction."
              onChange={(value) => update({ preInfusion: value })} />
            <SetupToggle ui={ui} title="Flair manual profile" value={flair}
              description="Show the manual pressure profile and water temperature for a Flair lever machine."
              onChange={(value) => update({ flair: value })} />
          </details>
        </div>
      )}

      {step === 'summary' && (
        <div className="space-y-3">
          <h2 className={`text-base font-bold ${ui.text}`}>Review your setup</h2>
          <dl className={`${ui.cardInset} ${ui.text} rounded-xl p-3 text-sm space-y-2`}>
            {[
              ['Dial-In', display(dialIn)],
              ['Pressure tracking', display(pressure)],
              ['Brew Guide', display(dialIn && guide)],
              ['Grinder', dialIn ? grinderName : 'Not applicable'],
              ['Smart scale', smartScaleChoiceSummary({ smartScaleDeviceId: scale })],
              ...(dialIn ? [['Pre-infusion timer', display(preInfusion)], ['Flair manual profile', display(flair)]] : []),
            ].map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-x-3">
              <dt>{label}</dt><dd className="font-bold">{value}</dd>
            </div>)}
          </dl>
          {pressure && <p className={`text-xs ${ui.sub}`}>Open Pressure when you’re ready to set up the gauge camera.</p>}
        </div>
      )}

      {saveFailed && <p role="alert" className={`text-sm ${ui.text}`}>Couldn’t save your setup. Please try again.</p>}
      <div className="flex gap-2">
        {(current > 0 || editing) && <button type="button" disabled={saving}
          onClick={() => current > 0 ? update({ step: steps[current - 1] }) : onCancel()}
          className={`flex-1 min-h-12 px-3 py-2 rounded-xl text-sm font-bold ${ui.secondaryBtn}`}>
          {current > 0 ? 'Back' : 'Cancel'}
        </button>}
        <button type="button" disabled={saving || !canNext}
          onClick={() => step === 'summary' ? void finish() : update({ step: steps[current + 1] })}
          className={`flex-1 min-h-12 px-3 py-2 rounded-xl text-sm font-bold disabled:opacity-40 ${ui.primary}`}>
          {step === 'summary' ? editing ? 'Save setup' : 'Finish' : 'Continue'}
        </button>
      </div>
    </div>
  );
  return editing ? content : (
    <div className={`min-h-dvh ${ui.page} flex items-center justify-center p-6`}>
      <div className={`${ui.card} p-5 sm:p-8 rounded-2xl max-w-md w-full shadow-2xl`}>{content}</div>
    </div>
  );
}
