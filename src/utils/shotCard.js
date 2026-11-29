import { buildShotProfile, formatSavedDose } from './shotProfile.js';
import { LIVE_FLOW_STROKE, typicalFlowRange } from '../scales/flowPlotRange.js';

export const CARD_WIDTH = 1200;
export const CARD_BRAND = 'ESPRESSO DIAL-IN';

export async function encodeShotCardPng(canvas) {
  const context = canvas.getContext('2d');
  const background = context.getImageData(0, 0, 1, 1).data;
  const accent = context.getImageData(75, 67, 1, 1).data;
  if (background[3] !== 255 || accent[3] !== 255 || background.slice(0, 3).every((value, i) => value === accent[i])) {
    throw new Error('The shot card did not render visible content.');
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (blob?.type !== 'image/png' || blob.size < 57) throw new Error('Could not create the PNG.');
  const header = new DataView(await blob.slice(0, 24).arrayBuffer());
  const end = new DataView(await blob.slice(-12).arrayBuffer());
  if (header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a
    || header.getUint32(8) !== 13 || header.getUint32(12) !== 0x49484452
    || header.getUint32(16) !== canvas.width || header.getUint32(20) !== canvas.height
    || end.getUint32(0) !== 0 || end.getUint32(4) !== 0x49454e44 || end.getUint32(8) !== 0xae426082) {
    throw new Error('The shot card PNG is invalid or incomplete.');
  }
  return blob;
}

// The same canvas is used for the preview and the exported PNG.
export function drawShotCard(canvas, { shot, bean, grind, referenceShot, options, smoothFlow = true, smoothPressure = true }) {
  const entries = [{ shot, bean, grind, title: referenceShot ? 'YOUR SHOT' : 'SHOT PROFILE' },
    ...(referenceShot ? [{ shot: referenceShot, bean, grind: referenceShot.grinderModel, title: 'BEAN REFERENCE' }] : [])];
  const profiles = entries.map(({ shot: item }) => buildShotProfile({
    ...item,
    labPressureCurve: item.labPressureCurve?.map((point) => point?.gap ? { ...point, breakBefore: true } : point),
    scaleFlowCurve: item.scaleFlowCurve?.map((point) => point?.gap ? { ...point, breakBefore: true } : point),
  }, { smoothFlow, smoothPressure }));
  const timedDomains = profiles.map((profile) => {
    const origin = profile.extractionStartS;
    return [Math.min(0, profile.minTimeS - origin), Math.max(1, profile.maxTimeS - origin)];
  });
  const sharedTime = referenceShot && profiles.every((profile) => profile.aligned)
    ? [Math.min(...timedDomains.map(([start]) => start)), Math.max(...timedDomains.map(([, end]) => end))]
    : null;
  const tracks = profiles.map((p) => [
    { label: 'PRESSURE', unit: 'bar', points: p.displayPressure, key: 'bar', color: '#c97868' },
    { label: 'WEIGHT', unit: 'g', points: p.weight, key: 'weightG', color: '#739c82' },
    { label: smoothFlow ? 'ESTIMATED FLOW · SMOOTH' : 'ESTIMATED FLOW · DETAIL', unit: 'g/s', points: p.flow, key: 'flowGs', color: LIVE_FLOW_STROKE,
      hadIntervals: p.averageFlowGs != null },
  ].filter((t) => t.points.length || t.hadIntervals));
  const sectionHeight = (i) => 340 + tracks[i].length * 180 + (options.notes && entries[i].shot.notes ? 100 : 0);
  canvas.width = CARD_WIDTH;
  canvas.height = 170 + entries.reduce((sum, _, i) => sum + sectionHeight(i), 0) + 65;
  const ctx = canvas.getContext('2d');
  const text = (s, x, y, size, color = '#f9f4eb', weight = 400, max = 1060) => {
    ctx.font = `${weight} ${size}px sans-serif`; ctx.fillStyle = color;
    let value = String(s ?? '');
    while (ctx.measureText(value).width > max && value.length > 1) value = value.slice(0, -2) + '…';
    ctx.fillText(value, x, y);
  };
  ctx.fillStyle = '#171b19'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#d3925b'; ctx.fillRect(70, 65, 52, 5);
  text(options.brand ? CARD_BRAND : 'ESPRESSO', 70, 115, 25, '#d6a77e', 700);
  text(referenceShot ? 'A shot & its reference' : 'A moment in the cup', 70, 158, 40, '#fff9f1', 700);
  let y = 210;
  entries.forEach((entry, i) => {
    const p = profiles[i];
    ctx.fillStyle = '#242b27'; ctx.fillRect(50, y - 20, 1100, sectionHeight(i) - 15);
    text(entry.title, 80, y + 20, 22, '#d6a77e', 700);
    text(options.bean && entry.bean?.name ? entry.bean.name : 'Espresso shot', 80, y + 65, 36, '#fff9f1', 700, 1030);
    const details = [];
    if (options.grinder && entry.grind) details.push(entry.grind);
    if (options.date && entry.shot.timestamp) {
      const d = new Date(entry.shot.timestamp); if (!Number.isNaN(d.valueOf())) details.push(d.toLocaleDateString());
    }
    text(details.join('  ·  '), 80, y + 101, 21, '#c7cfc8');
    const metrics = [['DOSE', p.doseG, 'g'], ['YIELD', p.yieldG, 'g'], ['TIME', p.durationS, 's'], ['RATIO', p.ratio, '']];
    metrics.forEach(([label, value, unit], n) => {
      const x = 80 + n * 260;
      text(label, x, y + 150, 19, '#9eaea3', 700);
      const measurement = value == null ? '—' : label === 'RATIO' ? `1:${value.toFixed(1)}`
        : label === 'DOSE' ? formatSavedDose(value) : `${value.toFixed(1)} ${unit}`;
      text(measurement, x, y + 188, 30, '#fff9f1', 700, 230);
    });
    let chartY = y + 230;
    tracks[i].forEach((track) => {
      if (!track.points.length) {
        text('FLOW', 80, chartY + 10, 15, track.color, 700);
        text('Too few consecutive scale readings to plot flow', 165, chartY + 53, 21, '#c7cfc8');
        chartY += 180;
        return;
      }
      const left = 165, right = 1080, top = chartY + 20, bottom = chartY + 125;
      const origin = p.aligned ? p.extractionStartS : 0;
      const [minT, maxT] = p.aligned ? sharedTime ?? timedDomains[i]
        : [Math.min(0, track.points[0].tS), Math.max(1, track.points.at(-1).tS)];
      const [minV, maxV] = track.key === 'flowGs' ? typicalFlowRange(track.points) : track.points.reduce(([low, high], point) =>
        [Math.min(low, point[track.key]), Math.max(high, point[track.key])], [0, 1]);
      const outside = (point) => point[track.key] < minV || point[track.key] > maxV;
      const xAt = (point) => left + (point.tS - origin - minT) / (maxT - minT) * (right - left);
      const yAt = (point) => bottom - (point[track.key] - minV) / (maxV - minV) * (bottom - top);
      text(track.label, 80, chartY + 10, 15, track.color, 700, 1000);
      text(`${maxV.toFixed(1)} ${track.unit}`, 80, chartY + 53, 16, '#c7cfc8');
      text(`${minV.toFixed(1)}`, 80, bottom, 16, '#c7cfc8');
      ctx.strokeStyle = '#516057'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bottom); ctx.lineTo(right, bottom); ctx.stroke();
      ctx.strokeStyle = track.color; ctx.fillStyle = track.color; ctx.lineWidth = 4; ctx.beginPath();
      track.points.forEach((point, n) => {
        if (outside(point)) return;
        if (!n || point.breakBefore || outside(track.points[n - 1])) ctx.moveTo(xAt(point), yAt(point));
        else ctx.lineTo(xAt(point), yAt(point));
      });
      ctx.stroke();
      // Dots preserve isolated observations, including zero-valued samples.
      track.points.forEach((point) => {
        const y = outside(point) ? (point[track.key] > maxV ? top : bottom) : yAt(point);
        ctx.beginPath(); ctx.arc(xAt(point), y, outside(point) ? 6 : 3, 0, Math.PI * 2); ctx.fill();
      });
      if (track.points.some(outside)) text('EDGE MARKERS SHOW OFF-SCALE FLOW', 570, chartY + 10, 14, track.color);
      // Mark gaps above the trace so adjacent dots cannot visually hide a break.
      track.points.forEach((point, index) => {
        if (!index || !point.breakBefore) return;
        const previous = track.points[index - 1];
        const middle = (previous.tS + point.tS) / 2;
        const x = left + (middle - origin - minT) / (maxT - minT) * (right - left);
        ctx.strokeStyle = '#f9d59c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 5, top - 16);
        ctx.lineTo(x, top - 5);
        ctx.lineTo(x + 5, top - 16);
        ctx.stroke();
      });
      if (track.points.some((point, index) => index > 0 && point.breakBefore)) {
        text('GAPS ▾', right - 75, chartY + 10, 14, '#f9d59c', 700);
      }
      text(`${minT.toFixed(1)} s`, left, bottom + 26, 16, '#c7cfc8');
      text(`${maxT.toFixed(1)} s`, right - 65, bottom + 26, 16, '#c7cfc8');
      chartY += 180;
    });
    if (!tracks[i].length) text('Manual shot · no sensor curves recorded', 80, chartY + 30, 21, '#c7cfc8');
    if (tracks[i].length) text(p.aligned ? 'Time from extraction start' : 'Sensor recording time · alignment uncertain', 80, chartY + 15, 17, '#c7cfc8');
    if (options.notes && entry.shot.notes) text(`Notes: ${entry.shot.notes.replace(/\s+/g, ' ')}`, 80, chartY + 60, 20, '#c7cfc8');
    y += sectionHeight(i);
  });
  if (options.brand) text(CARD_BRAND, 70, canvas.height - 35, 18, '#9eaea3', 700);
  return canvas;
}
