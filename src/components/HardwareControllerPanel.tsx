import { useState, useRef } from 'react';
import { Player } from '../types';
import { ControllerBindings } from '../types/hardware';

interface HardwareControllerPanelProps {
  players: Player[];
  controllerBindings: ControllerBindings;
  onBindController: (controllerId: string, playerBindings: Record<number, string>) => void;
  hardwareEnabled: boolean;
  onToggleHardware: (enabled: boolean) => void;
  hardwareConnected: boolean;
  onExportBindings?: () => void;
  onImportBindings?: (file: File) => Promise<void>;
  onClearBindings?: () => void;
}

export function HardwareControllerPanel({
  players,
  controllerBindings,
  onBindController,
  hardwareEnabled,
  onToggleHardware,
  hardwareConnected,
  onExportBindings,
  onImportBindings,
  onClearBindings,
}: HardwareControllerPanelProps) {
  const [showBindingModal, setShowBindingModal] = useState(false);
  const [newControllerId, setNewControllerId] = useState('');
  const [slot0Player, setSlot0Player] = useState('');
  const [slot1Player, setSlot1Player] = useState('');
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

  const handleSaveBinding = async () => {
    if (!newControllerId || !slot0Player || !slot1Player) {
      alert('Please fill in all fields');
      return;
    }

    const playerBindings = {
      0: slot0Player,
      1: slot1Player,
    };

    // Send to hardware bridge server - use env var or localhost
    const bridgeUrl = import.meta.env.VITE_HARDWARE_BRIDGE_API || 'http://localhost:3001';
    
    try {
      const response = await fetch(`${bridgeUrl}/api/register-controller`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          controllerId: newControllerId,
          playerBindings,
        }),
      });

      if (response.ok) {
        onBindController(newControllerId, playerBindings);
        setShowBindingModal(false);
        setNewControllerId('');
        setSlot0Player('');
        setSlot1Player('');
      } else {
        alert('Failed to register controller');
      }
    } catch (error) {
      console.error('Error registering controller:', error);
      alert('Failed to connect to hardware bridge server');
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
            {hardwareConnected ? 'Connected' : 'Disconnected'}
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
                  gridTemplateColumns: '120px 1fr 1fr',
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
                  Slot 1: <span style={{ color: '#e2e8f0' }}>{players.find(p => p.id === bindings[1])?.name || bindings[1]}</span>
                </div>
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
                placeholder="e.g., controller-1"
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
                Slot 1 (Second Button)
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
