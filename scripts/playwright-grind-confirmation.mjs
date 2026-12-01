import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startPreviewServer, waitForServer } from './lib/previewServer.mjs';
import { MANUAL_SHOT_DRAFT_KEY } from '../src/utils/manualShotDraft.js';
import { SETTE_GRINDER_ID, SUNBEAM_GRINDER_ID, UNSPECIFIED_GRINDER_ID } from '../src/grinders/grinderRegistry.js';

const server = startPreviewServer(4221);
const bean = { id: 'bean', name: 'QA coffee', roastType: 'Medium' };
const recipe = { id: 'recipe', beanId: bean.id, targetTimeMinS: 27, targetTimeMaxS: 32, targetDoseG: 18, targetYieldG: 36 };
const historicalShot = {
  ...recipe, id: 'previous', timestamp: '2026-11-30T04:00:00Z',
  grinderModel: SETTE_GRINDER_ID, setteMacro: 14, setteMicro: 'E',
  actualTimeS: 29, actualDoseG: 18, actualYieldG: 36, tasteProfile: 'balanced',
  recommendation: { recommendedSetting: { macro: 14, micro: 'E' } },
};
const input = (page, metric) => page.getByTestId(`dial-${metric}-tile`).locator('input');
const log = (page) => page.getByRole('button', { name: /^Log shot/ });
const dialog = (page) => page.getByRole('dialog', { name: 'Confirm grind setting' });
const confirm = (page) => dialog(page).getByRole('button', { name: 'Confirm & log shot' });
const readDraft = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), MANUAL_SHOT_DRAFT_KEY);

async function database(page, seed) {
  return page.evaluate((seed) => new Promise((resolve, reject) => {
    const open = indexedDB.open('EspressoDialDB');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(['beans', 'recipes', 'settings', 'shots'], seed ? 'readwrite' : 'readonly');
      const settings = tx.objectStore('settings');
      const shots = tx.objectStore('shots');
      if (seed) {
        tx.objectStore('beans').put(seed.bean);
        tx.objectStore('recipes').put(seed.recipe);
        settings.put(seed.settings);
        for (const shot of seed.shots) shots.put(shot);
      }
      const settingsRequest = settings.get('global');
      const shotsRequest = shots.getAll();
      tx.onabort = () => { db.close(); reject(tx.error); };
      tx.oncomplete = () => {
        db.close();
        resolve({ settings: settingsRequest.result, shots: shotsRequest.result });
      };
    };
  }), seed);
}

let browser;
async function scenario(name, options, check) {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const grinderModel = options.grinderModel ?? SETTE_GRINDER_ID;
  const recorded = options.recorded ?? { setteMacro: 14, setteMicro: 'G' };
  const settings = {
    id: 'global', grinderModel, lastSelectedBeanId: bean.id, experiencePreference: 'combined',
    grindUiByBeanGrinder: { [`${bean.id}::${grinderModel}`]: recorded },
    ...options.settings,
  };
  const previous = options.shots ?? [historicalShot];
  try {
    await page.goto(server.url);
    await page.getByText(/What would you like to do/).waitFor();
    await database(page, { bean, recipe: options.recipe ?? recipe, settings, shots: previous });
    await page.reload();
    await log(page).waitFor();
    await input(page, 'time').fill('30');
    await input(page, 'yield').fill('36');
    await page.getByRole('button', { name: 'Balanced', exact: true }).click();
    await page.getByTestId('dial-notes-card').locator('input').fill('QA shot draft');
    const draft = await readDraft(page);

    await check(page, draft);
    const saved = await database(page);
    assert.deepEqual(saved.shots.filter(({ id }) => id !== draft.id), previous);
    const shot = saved.shots.find(({ id }) => id === draft.id);
    assert.ok(shot);
    assert.equal(shot.actualTimeS, 30);
    assert.equal(shot.actualYieldG, 36);
    assert.equal(shot.actualDoseG, 18);
    assert.equal(shot.notes, 'QA shot draft');
    assert.equal(shot.targetTimeMinS, (options.recipe ?? recipe).targetTimeMinS);
    assert.equal(shot.recommendationFollowed, options.followed ?? null);
    if (grinderModel !== UNSPECIFIED_GRINDER_ID) {
      const expected = options.actual ?? recorded;
      assert.deepEqual(saved.settings.grindUiByBeanGrinder[`${bean.id}::${grinderModel}`], expected);
      assert.ok(shot.recommendation);
      for (const [field, value] of Object.entries(expected)) {
        assert.equal(shot[field], value);
        const inputField = { setteMacro: 'macro', setteMicro: 'micro', sunbeamSetting: 'setting' }[field] ?? field;
        assert.equal(shot.recommendation.inputGrind[inputField], value);
      }
    } else {
      assert.equal(shot.recommendation, null);
      assert.equal(shot.setteMacro, null);
    }
    assert.equal(await readDraft(page), null);
    assert.deepEqual(errors, []);
    console.log(`PASS ${name}`);
  } finally {
    await page.close();
  }
}

async function openConfirmation(page) {
  await log(page).click();
  await dialog(page).waitFor();
  assert.equal(await dialog(page).locator('input:checked').count(), 0);
  assert.equal(await confirm(page).isDisabled(), true);
}

async function saved(page) {
  await page.getByTestId('saved-share-shot').waitFor();
  await page.waitForFunction(() => !history.state?.overlay && !history.state?.shotBackGuard);
  assert.equal(await dialog(page).count(), 0);
}

try {
  await waitForServer(server.url);
  browser = await chromium.launch();

  await scenario('recommended setting, repeated taps and exact recommendation input', {
    actual: { setteMacro: 14, setteMicro: 'E' }, followed: true,
  }, async (page) => {
    await log(page).evaluate((button) => { button.click(); button.click(); });
    await dialog(page).waitFor();
    assert.equal(await dialog(page).count(), 1);
    await dialog(page).getByRole('radio', { name: '14-E — Recommended setting' }).check();
    await confirm(page).evaluate((button) => { button.click(); button.click(); });
    await saved(page);
    await page.reload();
    await page.getByTestId('grind-card-last-shot-note').getByText(/logging 14-E/).waitFor();
  });

  await scenario('cancel, Android Back and reload preserve the draft, then recorded setting saves', { followed: false }, async (page, draft) => {
    const initial = await database(page);
    await openConfirmation(page);
    await dialog(page).getByRole('radio', { name: /Recommended setting/ }).check();
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    await dialog(page).waitFor({ state: 'hidden' });
    assert.deepEqual(await database(page), initial);
    assert.deepEqual(await readDraft(page), draft);
    await openConfirmation(page);
    const consumed = await page.evaluate(() => !document.dispatchEvent(new Event('dialin-android-back', { cancelable: true })));
    assert.equal(consumed, true);
    await dialog(page).waitFor({ state: 'hidden' });
    await page.reload();
    assert.equal(await input(page, 'time').inputValue(), '30');
    assert.equal(await input(page, 'yield').inputValue(), '36');
    assert.deepEqual(await readDraft(page), draft);
    await openConfirmation(page);
    await dialog(page).getByRole('radio', { name: /Recommended setting/ }).check();
    await page.reload();
    assert.deepEqual(await readDraft(page), draft);
    await openConfirmation(page);
    await dialog(page).getByRole('radio', { name: '14-G — Recorded setting' }).check();
    await confirm(page).click();
    await saved(page);
  });

  await scenario('another Sette setting rejects the unchanged dial and uses the micro step', {
    actual: { setteMacro: 14, setteMicro: 'H' }, followed: false,
  }, async (page) => {
    await openConfirmation(page);
    await dialog(page).getByRole('radio', { name: 'Another setting' }).check();
    assert.equal(await confirm(page).isDisabled(), true);
    await dialog(page).getByRole('button', { name: 'Increase' }).last().click();
    await confirm(page).click();
    await saved(page);
  });

  await scenario('custom dial uses its configured fractional step and rejects duplicate choices', {
    grinderModel: 'QA stepless',
    recorded: { customGrindValue: 3.5 },
    actual: { customGrindValue: 3.75 },
    settings: { customGrinder: { name: 'QA stepless', dialType: 'stepless', min: 1, max: 10, step: 0.25, lowerIsFiner: true } },
    shots: [{ ...historicalShot, grinderModel: 'QA stepless', customGrindValue: 3,
      recommendation: { recommendedSetting: { customGrindValue: 3 } } }],
    followed: false,
  }, async (page) => {
    await openConfirmation(page);
    await dialog(page).getByRole('radio', { name: 'Another setting' }).check();
    assert.equal(await confirm(page).isDisabled(), true);
    const decrease = dialog(page).getByRole('button', { name: 'Decrease' });
    const increase = dialog(page).getByRole('button', { name: 'Increase' });
    await decrease.click();
    await decrease.click();
    assert.equal(await confirm(page).isDisabled(), true);
    await increase.click();
    await increase.click();
    await increase.click();
    await confirm(page).click();
    await saved(page);
  });

  await scenario('failed settings write rolls back the shot and retries exactly once', {
    actual: { setteMacro: 14, setteMicro: 'E' }, followed: true,
  }, async (page, draft) => {
    const initial = await database(page);
    await openConfirmation(page);
    await dialog(page).getByRole('radio', { name: /Recommended setting/ }).check();
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === 'settings') throw new DOMException('QA write failure', 'QuotaExceededError');
        return put.apply(this, args);
      };
      window.restoreSettingsWrite = () => { IDBObjectStore.prototype.put = put; };
    });
    await confirm(page).click();
    await dialog(page).getByRole('alert').getByText(/Error saving to database/).waitFor();
    assert.deepEqual(await database(page), initial);
    assert.deepEqual(await readDraft(page), draft);
    assert.equal(await dialog(page).getByRole('radio', { name: /Recommended setting/ }).isChecked(), true);
    await page.evaluate(() => window.restoreSettingsWrite());
    await confirm(page).evaluate((button) => { button.click(); button.click(); });
    await saved(page);
  });

  await scenario('an open confirmation retains the original recipe and recommendation', {
    actual: { setteMacro: 14, setteMicro: 'E' }, followed: true,
  }, async (page) => {
    await openConfirmation(page);
    const { settings } = await database(page);
    await database(page, { bean, recipe: { ...recipe, targetTimeMinS: 35, targetTimeMaxS: 40 }, settings, shots: [] });
    // The fixture writes through raw IDB, so notify Dexie's live query as a second session would.
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('x-storagemutated-1', {
      detail: { 'idb://EspressoDialDB/recipes/': { from: 'recipe', to: 'recipe', d: 1 } },
    })));
    await page.getByText('Based on your previous recipe', { exact: false }).waitFor({ state: 'attached' });
    await dialog(page).getByRole('radio', { name: '14-E — Recommended setting' }).check();
    await confirm(page).click();
    await saved(page);
  });

  for (const [name, options] of [
    ['matching setting', { recorded: { setteMacro: 14, setteMicro: 'E' }, followed: true }],
    ['no recommendation', { shots: [] }],
    ['stale recipe recommendation', { recipe: { ...recipe, targetTimeMinS: 35, targetTimeMaxS: 40 } }],
    ['recommendation from another grinder', { grinderModel: SUNBEAM_GRINDER_ID, recorded: { sunbeamSetting: 16 } }],
    ['unspecified grinder', { grinderModel: UNSPECIFIED_GRINDER_ID, recorded: {} }],
  ]) {
    await scenario(`${name} saves without confirmation`, options, async (page) => {
      await log(page).click();
      await saved(page);
    });
  }
} finally {
  await browser?.close();
  await server.kill();
}
