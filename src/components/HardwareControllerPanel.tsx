import { useState, useRef } from 'react';
import { Player } from '../types';
import { ControllerBindings } from '../types/hardware';
import type { ControllerChannelStatus } from '../hooks/useControllerChannel';
import type { ControllerPress } from '../lib/controllerChannel';

interface HardwareControllerPanelProps {
  players: Player[];
  controllerBindings: ControllerBindings;
  onBindController: (controllerId: string, playerBindings: Record<number, string>) => void;
  hardwareEnabled: boolean;
  onToggleHardware: (enabled: boolean) => void;
  hardwareStatus: ControllerChannelStatus;
  hardwareError?: string | null;
  tableCode: string;
  onTableCodeChange: (code: string) => void;
  lastPress?: ControllerPress | null;
  onTestPress?: (controllerId: string, playerSlot: number) => Promise<unknown>;
  onExportBindings?: () => void;
  onImportBindings?: (file: File) => Promise<void>;
  onClearBindings?: () => void;
  activePlayerId?: string;
}

const STATUS_LABEL: Record<ControllerChannelStatus, string> = {
  off: 'Off',
  connecting: 'Connecting…',
  connected: 'Listening',
  error: 'Connection problem',
};

export function HardwareControllerPanel({
  players,
  controllerBindings,
  onBindController,
  hardwareEnabled,
  onToggleHardware,
  hardwareStatus,
  hardwareError,
  tableCode,
  onTableCodeChange,
  lastPress,
  onTestPress,
  onExportBindings,
  onImportBindings,
  onClearBindings,
  activePlayerId,
}: HardwareControllerPanelProps) {
  const [showBindingModal, setShowBindingModal] = useState(false);
  const [newControllerId, setNewControllerId] = useState('');
  const [slot0Player, setSlot0Player] = useState('');
  const [slot1Player, setSlot1Player] = useState('');
  const [tableCodeDraft, setTableCodeDraft] = useState(tableCode);
  const [editingTableCode, setEditingTableCode] = useState(false);
  const hardwareConnected = hardwareStatus === 'connected';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onImportBindings) {
      try {
        await onImportBindings(file);
        alert('✅ Controller bindings imported successfully!');
      } catch (error) {
        alert('❌ Failed to import bindings: ' + (error as Error).message);
      }
      // Reset file input
      e.target.value = '';
    }
  };

  const handleClearBindings = () => {
    if (window.confirm('Are you sure you want to clear all controller bindings? This cannot be undone.')) {
      onClearBindings?.();
      alert('✅ All controller bindings cleared');
    }
  };

  const handleSaveBinding = () => {
    if (!newControllerId.trim() || !slot0Player) {
      alert('Enter a controller ID and pick at least the first player');
      return;
    }

    const playerBindings: Record<number, string> = { 0: slot0Player };
    if (slot1Player) playerBindings[1] = slot1Player;

    // Bindings live in this browser (localStorage); nothing to register on a server.
    onBindController(newControllerId.trim(), playerBindings);
    setShowBindingModal(false);
    setNewControllerId('');
    setSlot0Player('');
    setSlot1Player('');
  };

  const handleSaveTableCode = () => {
    onTableCodeChange(tableCodeDraft);
    setEditingTableCode(false);
  };

  const handleCopyTableCode = async () => {
    try {
      await navigator.clipboard.writeText(tableCode);
      alert('✅ Table code copied');
    } catch {
      alert('❌ Failed to copy to clipboard');
    }
  };

  const handleTestPress = async (controllerId: string, slot: number) => {
    const result = await onTestPress?.(controllerId, slot);
    if (result && result !== 'ok') alert(`Test press failed: ${String(result)}`);
  };

  const pressOwner = lastPress
    ? players.find((p) => p.id === controllerBindings[lastPress.controllerId]?.[lastPress.playerSlot])
    : undefined;

  const handleCopyPlayerIds = async () => {
    const text = players
      .map((p) => `${p.name}\t${p.id}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      alert('✅ Player IDs copied');
    } catch {
      alert('❌ Failed to copy to clipboard');
    }
  };

  return (
    <div style={{
      backgroundColor: '#1a1f2e',
      border: '1px solid #2d3748',
      borderRadius: '8px',
      padding: '16px',
      marginBottom: '16px',
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '12px',
      }}>
        <h3 style={{ margin: 0, color: '#fbbf24', fontSize: '18px', fontWeight: '600' }}>
          🕹️ Hardware Controllers
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '14px',
            color: hardwareConnected ? '#10b981' : '#6b7280',
          }}>
            <div style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: hardwareConnected ? '#10b981' : '#6b7280',
            }} />
            {STATUS_LABEL[hardwareStatus]}
          </div>
          <button
            onClick={() => onToggleHardware(!hardwareEnabled)}
            style={{
              backgroundColor: hardwareEnabled ? '#10b981' : '#6b7280',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              padding: '6px 12px',
              fontSize: '14px',
              cursor: 'pointer',
            }}
          >
            {hardwareEnabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </div>

      {hardwareEnabled && (
        <>
          <div style={{
            backgroundColor: '#0f1419',
            border: '1px solid #374151',
            borderRadius: '6px',
            padding: '12px',
            marginBottom: '12px',
            fontSize: '13px',
            color: '#cbd5e1',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ color: '#fbbf24', fontWeight: 600 }}>Table code</span>
              {editingTableCode ? (
                <>
                  <input
                    value={tableCodeDraft}
                    onChange={(e) => setTableCodeDraft(e.target.value)}
                    style={{
                      padding: '4px 8px',
                      backgroundColor: '#1a1f2e',
                      border: '1px solid #374151',
                      borderRadius: '6px',
                      color: '#e2e8f0',
                      fontFamily: 'monospace',
                    }}
                  />
                  <button className="ns-button" onClick={handleSaveTableCode} style={{ fontSize: '12px' }}>Save</button>
                </>
              ) : (
                <>
                  <code style={{ color: '#e2e8f0', fontSize: '14px' }}>{tableCode}</code>
                  <button className="ns-button" onClick={handleCopyTableCode} style={{ fontSize: '12px' }}>Copy</button>
                  <button
                    className="ns-button"
                    onClick={() => { setTableCodeDraft(tableCode); setEditingTableCode(true); }}
                    style={{ fontSize: '12px' }}
                  >
                    Change
                  </button>
                </>
              )}
            </div>
            <div style={{ marginTop: '6px', color: '#94a3b8', fontSize: '12px' }}>
              Flash this code into each controller (TABLE_CODE in the firmware). Only one device at the
              table should have controllers enabled, or each press is counted on every device.
            </div>
            {hardwareError && (
              <div style={{ marginTop: '6px', color: '#fca5a5', fontSize: '12px' }}>{hardwareError}</div>
            )}
            {lastPress && (
              <div style={{ marginTop: '6px', fontSize: '12px' }}>
                Last press: <strong>{lastPress.controllerId}</strong> button {lastPress.playerSlot}
                {' '}({lastPress.action}){pressOwner ? ` → ${pressOwner.name}` : ' → not bound'}
              </div>
            )}
          </div>

          <div style={{
            backgroundColor: '#0f1419',
            border: '1px solid #374151',
            borderRadius: '6px',
            padding: '12px',
            marginBottom: '12px',
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              marginBottom: '10px',
            }}>
              <div style={{ color: '#fbbf24', fontWeight: '600', fontSize: '14px' }}>
                Player IDs
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  onClick={handleCopyPlayerIds}
                  style={{
                    backgroundColor: '#334155',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 10px',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                  title="Copy name + UUID list"
                >
                  📋 Copy IDs
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '6px' }}>
              {players.map((p) => {
                const isActive = !!activePlayerId && p.id === activePlayerId;
                return (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '6px 8px',
                      borderRadius: '6px',
                      backgroundColor: isActive ? 'rgba(16, 185, 129, 0.12)' : 'transparent',
                      border: isActive ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid transparent',
                    }}
                  >
                    <div style={{ color: p.color || '#e2e8f0', fontSize: '13px', fontWeight: 600 }}>
                      {p.name}{isActive ? ' (ACTIVE)' : ''}
                    </div>
                    <div style={{ color: '#94a3b8', fontSize: '12px', fontFamily: 'monospace' }}>
                      {p.id}
                    </div>
                  </div>
                );
              })}
            </div>

          </div>

          <div style={{
            display: 'grid',
            gap: '8px',
            marginBottom: '12px',
          }}>
            {Object.entries(controllerBindings).map(([controllerId, bindings]) => (
              <div
                key={controllerId}
                style={{
                  backgroundColor: '#0f1419',
                  border: '1px solid #374151',
                  borderRadius: '6px',
                  padding: '12px',
                  display: 'grid',
                  gridTemplateColumns: '120px 1fr 1fr auto',
                  gap: '12px',
                  alignItems: 'center',
                }}
              >
                <div style={{ color: '#fbbf24', fontWeight: '600', fontSize: '14px' }}>
                  {controllerId}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '13px' }}>
                  Slot 0: <span style={{ color: '#e2e8f0' }}>{players.find(p => p.id === bindings[0])?.name || bindings[0]}</span>
                </div>
                <div style={{ color: '#94a3b8', fontSize: '13px' }}>
                  Slot 1: <span style={{ color: '#e2e8f0' }}>{players.find(p => p.id === bindings[1])?.name || bindings[1] || '—'}</span>
                </div>
                {onTestPress && (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      className="ns-button"
                      onClick={() => handleTestPress(controllerId, 0)}
                      disabled={!hardwareConnected}
                      style={{ fontSize: '12px' }}
                      title="Send a press through Supabase as if button 0 was pressed"
                    >
                      Test 0
                    </button>
                    {bindings[1] && (
                      <button
                        className="ns-button"
                        onClick={() => handleTestPress(controllerId, 1)}
                        disabled={!hardwareConnected}
                        style={{ fontSize: '12px' }}
                        title="Send a press through Supabase as if button 1 was pressed"
                      >
                        Test 1
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => setShowBindingModal(true)}
              style={{
                flex: 1,
                backgroundColor: '#8b5cf6',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                padding: '8px 16px',
                fontSize: '14px',
                cursor: 'pointer',
                fontWeight: '600',
              }}
            >
              ➕ Add Controller
            </button>
            
            {onExportBindings && (
              <button
                onClick={onExportBindings}
                style={{
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 16px',
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
                title="Export bindings to JSON file"
              >
                💾 Export
              </button>
            )}
            
            {onImportBindings && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
                <button
                  onClick={handleImportClick}
                  style={{
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '8px 16px',
                    fontSize: '14px',
                    cursor: 'pointer',
                  }}
                  title="Import bindings from JSON file"
                >
                  📂 Import
                </button>
              </>
            )}
            
            {onClearBindings && Object.keys(controllerBindings).length > 0 && (
              <button
                onClick={handleClearBindings}
                style={{
                  backgroundColor: '#ef4444',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 16px',
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
                title="Clear all bindings"
              >
                🗑️ Clear
              </button>
            )}
          </div>
        </>
      )}

      {showBindingModal && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000,
        }} onClick={() => setShowBindingModal(false)}>
          <div
            style={{
              backgroundColor: '#1a1f2e',
              border: '2px solid #fbbf24',
              borderRadius: '12px',
              padding: '24px',
              minWidth: '400px',
              maxWidth: '500px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 20px', color: '#fbbf24', fontSize: '20px' }}>
              Bind Hardware Controller
            </h3>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', color: '#94a3b8', fontSize: '14px', marginBottom: '6px' }}>
                Controller ID
              </label>
              <input
                type="text"
                value={newControllerId}
                onChange={(e) => setNewControllerId(e.target.value)}
                placeholder="e.g., controller-1 (must match CONTROLLER_ID in the firmware)"
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  backgroundColor: '#0f1419',
                  border: '1px solid #374151',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                  fontSize: '14px',
                }}
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', color: '#94a3b8', fontSize: '14px', marginBottom: '6px' }}>
                Slot 0 (First Button)
              </label>
              <select
                value={slot0Player}
                onChange={(e) => setSlot0Player(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  backgroundColor: '#0f1419',
                  border: '1px solid #374151',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                  fontSize: '14px',
                }}
              >
                <option value="">Select player...</option>
                {players.map(player => (
                  <option key={player.id} value={player.id}>
                    {player.name} ({player.faction || 'No faction'})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', color: '#94a3b8', fontSize: '14px', marginBottom: '6px' }}>
                Slot 1 (Second Button, optional)
              </label>
              <select
                value={slot1Player}
                onChange={(e) => setSlot1Player(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  backgroundColor: '#0f1419',
                  border: '1px solid #374151',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                  fontSize: '14px',
                }}
              >
                <option value="">Select player...</option>
                {players.map(player => (
                  <option key={player.id} value={player.id}>
                    {player.name} ({player.faction || 'No faction'})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={handleSaveBinding}
                style={{
                  flex: 1,
                  backgroundColor: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '10px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Save Binding
              </button>
              <button
                onClick={() => setShowBindingModal(false)}
                style={{
                  flex: 1,
                  backgroundColor: '#6b7280',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '10px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
