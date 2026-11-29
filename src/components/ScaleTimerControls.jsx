import { formatScaleConnectionLabel } from '../scales/scaleBattery.js';
import { isWeighingChipEnabled } from './weighingViewFormat.js';

/** @param {number} g */
export function formatScaleLiveWeightLabel(g) {
  const n = Number(g);
  if (!Number.isFinite(n)) return '0.0 g';
  return `${n.toFixed(1)} g`;
}

/**
 * Compact scale connect / transport controls for the live shot timer card.
 */
export function ScaleTimerControls({
  ui,
  simAllowed,
  bleAvailable,
  transportKind,
  onTransportKindChange,
  connectStatus,
  connectError,
  isConnected,
  liveWeightG = 0,
  batteryPercent = null,
  timerRunning = false,
  onOpenWeighingView,
  onConnect,
  reconnect,
  connectionLocked = false,
  onDisconnect,
  onTare,
  scaleDebugLines = [],
}) {
  const canConnect = simAllowed || bleAvailable;
  if (!canConnect) {
    return (
      <p className={`text-[9px] ${ui.muted}`}>Web Bluetooth unavailable — use preview sim env if needed.</p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {simAllowed && !isConnected && (
        <select
          value={transportKind}
          disabled={connectStatus === 'connecting'}
          onChange={(e) => onTransportKindChange(e.target.value)}
          className={`${ui.chip} text-[10px] rounded-lg px-2 py-1 max-w-[120px]`}
          aria-label="Scale transport"
        >
          <option value="sim">Simulated</option>
          <option value="ble" disabled={!bleAvailable}>Bluetooth</option>
        </select>
      )}
      {!isConnected ? (
        <>
          {reconnect && connectStatus !== 'connecting' && (
            <button type="button" onClick={reconnect} disabled={connectionLocked}
              className={`text-[10px] font-bold px-3 py-1.5 rounded-lg ${ui.chip} disabled:opacity-40`}>
              Retry remembered scale
            </button>
          )}
          <button
            type="button"
            onClick={onConnect}
            disabled={connectionLocked || connectStatus === 'connecting' || (transportKind === 'ble' && !bleAvailable)}
            className="hit-target-y text-[10px] font-bold px-3 py-1.5 rounded-lg bg-[rgba(200,138,75,0.15)] text-[#c88a4b] border border-[rgba(200,138,75,0.3)] disabled:opacity-40"
          >
            {connectStatus === 'connecting' ? 'Connecting…' : reconnect ? 'Pair another scale' : 'Connect scale'}
          </button>
        </>
      ) : (
        <>
          <span className="text-[10px] font-semibold text-[#8a9d72]">
            {formatScaleConnectionLabel(batteryPercent)}
          </span>
          {isWeighingChipEnabled(isConnected, timerRunning) ? (
            <button
              type="button"
              onClick={onOpenWeighingView}
              className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-lg ${ui.chip} ${ui.text} active:opacity-80`}
              aria-label={`Open weighing view, ${formatScaleLiveWeightLabel(liveWeightG)}`}
            >
              {formatScaleLiveWeightLabel(liveWeightG)}
            </button>
          ) : (
            <span
              className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-lg ${ui.chip} ${ui.text} opacity-70`}
              role="status"
              aria-live="off"
              aria-disabled="true"
              aria-label={`Scale weight ${formatScaleLiveWeightLabel(liveWeightG)}`}
            >
              {formatScaleLiveWeightLabel(liveWeightG)}
            </span>
          )}
          {onTare && (
            <button
              type="button"
              onClick={onTare}
              className={`text-[10px] font-bold px-2 py-1 rounded-lg ${ui.chip} ${ui.muted}`}
            >
              Tare
            </button>
          )}
          <button
            type="button"
            onClick={onDisconnect}
            className={`text-[10px] font-bold px-2 py-1 rounded-lg ${ui.chip} ${ui.muted}`}
          >
            Disconnect
          </button>
        </>
      )}
      {connectStatus === 'error' && (
        <p role="status" className={`basis-full text-xs leading-relaxed ${ui.text}`}>{connectError || 'Could not connect. Check your scale and retry.'}</p>
      )}
      {scaleDebugLines.length > 0 && (
        <div className={`w-full text-[9px] font-mono ${ui.muted} space-y-0.5 pt-1`}>
          {scaleDebugLines.slice(0, 3).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
    </div>
  );
}
