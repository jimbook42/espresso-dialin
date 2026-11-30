import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { startPreviewServer, waitForServer } from './lib/previewServer.mjs';

const server = startPreviewServer(4185);
const profile = await mkdtemp(join(tmpdir(), 'dialin-experience-'));
const galaxy = { width: 412, height: 915 };
const small = { width: 320, height: 640 };
const recording = JSON.parse(await readFile(new URL(
  './pressure-label/fixtures/batch-2026-11-03/source/lab-replay-a1efe497-pressure.json',
  import.meta.url,
), 'utf8'));
const savedRows = {
  settings: { id: 'global', grinderModel: 'Sette 270Wi', lastSelectedBeanId: 'legacy-bean', brewGuideEnabled: true,
    brewGuideIntroSeen: true, smartScaleDeviceId: 'manual', labCameraPressureEnabled: true,
    labGaugeTapCalibration: { viewMoved: true }, smoothFlowGraphs: false, smoothPressureGraphs: false },
  beans: { id: 'legacy-bean', name: 'Legacy coffee', isFinished: false, storageType: 'bag' },
  recipes: { id: 'legacy-recipe', beanId: 'legacy-bean', targetDoseG: 18, targetYieldG: 36, targetTimeMinS: 27, targetTimeMaxS: 32 },
  shots: { id: recording.shotId, beanId: 'legacy-bean', grinderModel: 'Sette 270Wi', timestamp: '2026-11-03T00:00:00Z',
    actualTimeS: 30, actualDoseG: 18, actualYieldG: 36, tasteProfile: 'balanced', shotRating: 4,
    labPressureCurve: recording.labPressureCurve },
};

function accessRows(page, rows = null) {
  return page.evaluate(({ rows, stores }) => new Promise((resolve, reject) => {
    const open = indexedDB.open('EspressoDialDB');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(stores, rows ? 'readwrite' : 'readonly');
      const result = {};
      for (const store of stores) {
        if (rows) {
          if (rows[store]) tx.objectStore(store).put(rows[store]);
        }
        else {
          const request = tx.objectStore(store).getAll();
          request.onsuccess = () => { result[store] = request.result; };
        }
      }
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  }), { rows, stores: Object.keys(savedRows) });
}

async function visit(page) {
  await page.addInitScript(() => {
    window.mediaRequests = [];
    const devices = navigator.mediaDevices;
    const request = devices.getUserMedia.bind(devices);
    devices.getUserMedia = (constraints) => {
      window.mediaRequests.push(constraints);
      return request(constraints);
    };
  });
  await page.goto(server.url);
}

function nav(page, name) {
  return page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name, exact: true });
}

async function current(page, name) {
  await page.waitForFunction((name) => (
    document.querySelector('nav[aria-label="Main navigation"] [aria-current="page"]')?.textContent === name
  ), name);
}

const press = (page, name) => page.getByRole('button', { name, exact: true }).click();
const goal = (page, name) => page.getByRole('radio', { name, exact: true });
const grinder = (page) => page.getByLabel('Which grinder do you use?', { exact: true });
const guide = (page) => page.getByRole('switch', { name: 'Brew Guide', exact: true });

async function chooseInSettings(page, label) {
  const settings = page.getByRole('dialog', { name: 'Preferences & Settings' });
  await press(settings, 'My setup');
  await press(settings, 'Change my setup');
  await goal(settings, label).check();
  await press(settings, 'Continue');
  if (label !== 'Track pressure only') {
    await press(settings, 'Continue');
    await press(settings, 'Continue');
  }
  await press(settings, 'Save setup');
  await settings.getByRole('heading', { name: 'My setup', exact: true }).waitFor();
  await press(settings, 'Close settings');
  await settings.waitFor({ state: 'hidden' });
}

async function checkMobile(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  for (const button of await navigation.getByRole('button').all()) {
    const box = await button.boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44);
  }
}

let browser;
let persistent;
try {
  await waitForServer(server.url);
  browser = await chromium.launch();
  const brew = await browser.newPage({ viewport: small, isMobile: true, hasTouch: true });
  await visit(brew);
  const defaultChoice = goal(brew, 'Dial in my espresso');
  await defaultChoice.focus();
  await defaultChoice.press('ArrowDown');
  assert.equal(await goal(brew, 'Track pressure only').isChecked(), true);
  await defaultChoice.check();
  await press(brew, 'Continue');
  await goal(brew, "I'm experienced.").check();
  assert.equal(await guide(brew).getAttribute('aria-checked'), 'false');
  await press(brew, 'Continue');
  assert.equal(await brew.getByRole('button', { name: 'Continue', exact: true }).isEnabled(), false);
  await grinder(brew).selectOption('Unspecified grinder');
  await brew.reload();
  assert.equal(await grinder(brew).inputValue(), 'Unspecified grinder');
  await press(brew, 'Continue');
  await brew.getByRole('heading', { name: 'Review your setup' }).waitFor();
  await press(brew, 'Back');
  assert.equal(await grinder(brew).inputValue(), 'Unspecified grinder');
  await press(brew, 'Continue');
  await press(brew, 'Finish');
  await current(brew, 'Dial');
  await brew.getByRole('button', { name: 'Add Your First Bean' }).waitFor();
  assert.equal(await nav(brew, 'Pressure').count(), 0);
  assert.equal(await nav(brew, 'Brew Guide').count(), 0);
  const { settings: [manualSettings] } = await accessRows(brew);
  assert.equal(manualSettings.grinderModel, 'Unspecified grinder');
  await checkMobile(brew);
  await accessRows(brew, {
    settings: { ...manualSettings, lastSelectedBeanId: 'manual-bean' },
    beans: { id: 'manual-bean', name: 'Manual coffee', roastType: 'Medium' },
    recipes: { id: 'manual-recipe', beanId: 'manual-bean', targetDoseG: 18, targetYieldG: 36, targetTimeMinS: 27, targetTimeMaxS: 32 },
  });
  await brew.reload();
  await current(brew, 'Dial');
  await brew.getByTestId('dial-time-tile').locator('input').fill('29');
  await brew.getByTestId('dial-yield-tile').locator('input').fill('36');
  await press(brew, 'Balanced');
  await press(brew, 'Log shot');
  await brew.getByTestId('saved-share-shot').waitFor();
  const { shots: [manualShot] } = await accessRows(brew);
  assert.equal(manualShot.grinderModel, 'Unspecified grinder');
  assert.equal(manualShot.setteMacro, null);
  assert.equal(manualShot.recommendation, null);
  await brew.getByTitle('Settings', { exact: true }).click();
  await chooseInSettings(brew, 'Both');
  await nav(brew, 'Pressure').click();
  await current(brew, 'Pressure');
  await checkMobile(brew);
  assert.deepEqual(await brew.evaluate(() => window.mediaRequests), []);
  console.log('PASS keyboard goal selection, experienced guide off, explicit manual grinder and interrupted setup/resume');

  const combined = await browser.newPage({ viewport: galaxy, isMobile: true, hasTouch: true });
  await visit(combined);
  await goal(combined, 'Both').check();
  await press(combined, 'Continue');
  await goal(combined, "I'm new to espresso.").check();
  assert.equal(await guide(combined).getAttribute('aria-checked'), 'true');
  await guide(combined).click();
  assert.equal(await guide(combined).getAttribute('aria-checked'), 'false');
  await guide(combined).click();
  await press(combined, 'Continue');
  const custom = await grinder(combined).locator('option').filter({ hasText: /custom grinder/i }).first().getAttribute('value');
  await grinder(combined).selectOption(custom);
  await combined.getByPlaceholder('e.g. DF64').fill('QA Grinder');
  await combined.getByLabel('Bluetooth scale (optional)').selectOption('timemore-dot');
  await press(combined, 'Continue');
  await combined.getByText('QA Grinder', { exact: true }).waitFor();
  await press(combined, 'Finish');
  await current(combined, 'Dial');
  await nav(combined, 'Brew Guide').waitFor();
  await nav(combined, 'Pressure').waitFor();
  const combinedRows = await accessRows(combined);
  assert.equal(combinedRows.settings[0].experiencePreference, 'combined');
  assert.equal(combinedRows.settings[0].grinderModel, 'QA Grinder');
  assert.equal(combinedRows.settings[0].smartScaleDeviceId, 'timemore-dot');
  assert.equal(combinedRows.settings[0].brewGuideEnabled, true);
  await nav(combined, 'Pressure').click();
  await current(combined, 'Pressure');
  await nav(combined, 'Dial').click();
  await combined.goBack();
  await current(combined, 'Pressure');
  await combined.goForward();
  await current(combined, 'Dial');
  await combined.reload();
  await current(combined, 'Dial');
  assert.deepEqual(await accessRows(combined), combinedRows);
  console.log('PASS Combined onboarding, guide override, custom grinder, supported scale and tab Back/Forward');

  const legacy = await browser.newPage({ viewport: galaxy, isMobile: true, hasTouch: true });
  await visit(legacy);
  await legacy.getByRole('heading', { name: 'Welcome' }).waitFor();
  await accessRows(legacy, savedRows);
  await legacy.reload();
  await current(legacy, 'Dial');
  await legacy.getByTestId('dial-bean-card').waitFor();
  await nav(legacy, 'Brew Guide').waitFor();
  await nav(legacy, 'Pressure').waitFor();
  const beforeSwitch = await accessRows(legacy);
  await legacy.getByTitle('Settings', { exact: true }).click();
  await chooseInSettings(legacy, 'Track pressure only');
  await current(legacy, 'Pressure');
  await checkMobile(legacy);
  await legacy.getByRole('button', { name: 'View shot history' }).click();
  await current(legacy, 'History');
  await legacy.getByTestId('history-shot-card').getByText('Legacy coffee', { exact: false }).waitFor();
  const legacyCard = legacy.getByTestId('history-shot-card');
  await legacyCard.getByText('4', { exact: true }).waitFor();
  await legacyCard.getByText('Shot profile', { exact: true }).tap();
  await legacyCard.getByRole('img', { name: 'Pressure (bar)' }).waitFor();
  await legacyCard.getByText('Approximate alignment', { exact: true }).waitFor();
  await legacyCard.getByText('No scale data', { exact: true }).waitFor();
  await legacy.setViewportSize(small);
  await checkMobile(legacy);
  await legacy.setViewportSize(galaxy);
  assert.deepEqual((await accessRows(legacy)).shots, beforeSwitch.shots);
  await legacy.getByTitle('Settings', { exact: true }).click();
  await chooseInSettings(legacy, 'Dial in my espresso');
  const afterSwitch = await accessRows(legacy);
  assert.deepEqual(afterSwitch, { ...beforeSwitch,
    settings: [{ ...beforeSwitch.settings[0], experiencePreference: 'brew',
      flairEnabled: false, preInfusionEnabled: false, labCameraPressureEnabled: false }] });
  assert.deepEqual(await legacy.evaluate(() => window.mediaRequests), []);
  console.log('PASS legacy Dial and Brew Guide, rated History and unchanged stored data at 412×915');

  for (let launch = 0; launch < 3; launch += 1) {
    persistent = await chromium.launchPersistentContext(profile, { viewport: galaxy, isMobile: true, hasTouch: true });
    const pressure = persistent.pages()[0];
    await visit(pressure);
    if (launch === 0) {
      await goal(pressure, 'Track pressure only').check();
      await press(pressure, 'Continue');
      await pressure.getByRole('heading', { name: 'Review your setup' }).waitFor();
      assert.equal(await grinder(pressure).count(), 0);
      await press(pressure, 'Finish');
    }
    await current(pressure, 'Pressure');
    const start = pressure.getByRole('button', { name: 'Start recording', exact: true });
    await start.waitFor();
    assert.equal(await start.isEnabled(), false);
    await pressure.getByRole('button', { name: 'Pressure settings' }).click();
    await press(pressure, 'My setup');
    assert.equal(await pressure.getByLabel('Primary grinder').count(), 0);
    assert.equal(await pressure.getByRole('switch', { name: 'Pressure from camera (beta)' }).isChecked(), false);
    assert.deepEqual(await pressure.evaluate(() => window.mediaRequests), []);
    const { beans, recipes, shots, settings } = await accessRows(pressure);
    assert.deepEqual({ beans, recipes, shots }, { beans: [], recipes: [], shots: [] });
    assert.deepEqual(settings, [{ id: 'global', experiencePreference: 'pressure' }]);
    await pressure.evaluate(() => navigator.serviceWorker.ready);
    await persistent.close();
    persistent = null;
  }
  console.log('PASS Pressure onboarding without beans, grinder or camera requests across three browser launches');
} finally {
  await persistent?.close();
  await browser?.close();
  await server.kill();
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
