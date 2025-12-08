import { GameState } from '../types';

interface DataExportPanelProps {
  gameState: GameState;
  onImportGame: (importedState: GameState) => void;
}

export function DataExportPanel({ gameState, onImportGame }: DataExportPanelProps) {
  // Export entire game state as JSON
  const handleExportJSON = () => {
    const dataStr = JSON.stringify(gameState, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `twilight-imperium-game-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Export turns as CSV
  const handleExportTurnsCSV = () => {
    if (gameState.turns.length === 0) {
      alert('No turns to export');
      return;
    }

    const headers = ['Player', 'Round', 'Phase', 'Start Time', 'End Time', 'Duration (seconds)'];
    const rows = gameState.turns.map((turn) => {
      const player = gameState.players.find((p) => p.id === turn.playerId);
      const playerName = player ? player.name : 'Unknown';
      const startTime = new Date(turn.startTime).toLocaleString();
      const endTime = new Date(turn.endTime).toLocaleString();
      const durationSeconds = (turn.durationMs / 1000).toFixed(2);

      return [
        playerName,
        turn.roundNumber,
        turn.phase,
        startTime,
        endTime,
        durationSeconds,
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `twilight-imperium-turns-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Export objectives as CSV
  const handleExportObjectivesCSV = () => {
    if (gameState.objectives.length === 0) {
      alert('No objectives to export');
      return;
    }

    const headers = ['Player', 'Type', 'Objective Name', 'VP Value', 'Round Scored'];
    const rows = gameState.objectives.map((obj) => {
      const player = gameState.players.find((p) => p.id === obj.playerId);
      const playerName = player ? player.name : 'Unknown';

      return [
        playerName,
        obj.type === 'public' ? 'Public' : 'Secret',
        obj.name,
        obj.vpValue,
        obj.roundScored,
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `twilight-imperium-objectives-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Export battles as CSV
  const handleExportBattlesCSV = () => {
    if (gameState.battles.length === 0) {
      alert('No battles to export');
      return;
    }

    const headers = [
      'Round',
      'Phase',
      'Location',
      'Attacker',
      'Defender',
      'Winner',
      'Loser',
      'Attacker Fleets',
      'Defender Fleets',
      'Notes',
    ];

    const rows = gameState.battles.map((battle) => {
      const getPlayerName = (playerId: string) => {
        const player = gameState.players.find((p) => p.id === playerId);
        return player ? player.name : 'Unknown';
      };

      return [
        battle.roundNumber,
        battle.phase,
        battle.location,
        getPlayerName(battle.attackerPlayerId),
        getPlayerName(battle.defenderPlayerId),
        getPlayerName(battle.winnerPlayerId),
        getPlayerName(battle.loserPlayerId),
        battle.attackerFleets || '',
        battle.defenderFleets || '',
        battle.notes || '',
      ];
    });

    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `twilight-imperium-battles-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Import game from JSON
  const handleImportJSON = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const importedState = JSON.parse(content) as GameState;

        // Basic validation
        if (!importedState.players || !Array.isArray(importedState.players)) {
          alert('Invalid game file: missing or invalid players data');
          return;
        }

        if (
          window.confirm(
            'This will overwrite your current game. Are you sure you want to continue?'
          )
        ) {
          onImportGame(importedState);
          alert('Game imported successfully!');
        }
      } catch (error) {
        alert('Error importing game: Invalid JSON file');
        console.error(error);
      }
    };

    reader.readAsText(file);
    // Reset input so same file can be selected again
    event.target.value = '';
  };

  return (
    <div>
      <h2 style={{ color: '#e5e7eb' }}>Data Export & Import</h2>

      {/* Export Section */}
      <div
        style={{
          marginBottom: '30px',
          padding: '20px',
          backgroundColor: '#0b1020',
          border: '1px solid #374151',
          borderRadius: '8px',
        }}
      >
        <h3 style={{ marginTop: 0, color: '#06b6d4' }}>Export Game Data</h3>
        <p style={{ color: '#9ca3af', marginBottom: '20px' }}>
          Download your game data in various formats for backup or analysis.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button
            onClick={handleExportJSON}
            style={{
              padding: '12px 20px',
              fontSize: '16px',
              backgroundColor: '#2563eb',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer',
              textAlign: 'left',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
          >
            {/* TODO: Replace emoji with icon */}
            {/* <img src="/assets/icon-export.svg" style={{width: '20px', marginRight: '8px', verticalAlign: 'middle'}} /> */}
            📦 Export Complete Game (JSON)
          </button>

          <button
            onClick={handleExportTurnsCSV}
            disabled={gameState.turns.length === 0}
            style={{
              padding: '12px 20px',
              fontSize: '16px',
              backgroundColor: gameState.turns.length > 0 ? '#10b981' : '#374151',
              color: gameState.turns.length > 0 ? 'white' : '#6b7280',
              border: 'none',
              borderRadius: '5px',
              cursor: gameState.turns.length > 0 ? 'pointer' : 'not-allowed',
              textAlign: 'left',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
          >
            📊 Export Turns (CSV) {gameState.turns.length > 0 && `(${gameState.turns.length})`}
          </button>

          <button
            onClick={handleExportObjectivesCSV}
            disabled={gameState.objectives.length === 0}
            style={{
              padding: '12px 20px',
              fontSize: '16px',
              backgroundColor: gameState.objectives.length > 0 ? '#10b981' : '#374151',
              color: gameState.objectives.length > 0 ? 'white' : '#6b7280',
              border: 'none',
              borderRadius: '5px',
              cursor: gameState.objectives.length > 0 ? 'pointer' : 'not-allowed',
              textAlign: 'left',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
          >
            🎯 Export Objectives (CSV) {gameState.objectives.length > 0 && `(${gameState.objectives.length})`}
          </button>

          <button
            onClick={handleExportBattlesCSV}
            disabled={gameState.battles.length === 0}
            style={{
              padding: '12px 20px',
              fontSize: '16px',
              backgroundColor: gameState.battles.length > 0 ? '#10b981' : '#374151',
              color: gameState.battles.length > 0 ? 'white' : '#6b7280',
              border: 'none',
              borderRadius: '5px',
              cursor: gameState.battles.length > 0 ? 'pointer' : 'not-allowed',
              textAlign: 'left',
              fontWeight: '600',
              transition: 'all 0.2s',
            }}
          >
            ⚔️ Export Battles (CSV) {gameState.battles.length > 0 && `(${gameState.battles.length})`}
          </button>
        </div>
      </div>

      {/* Import Section */}
      <div
        style={{
          padding: '20px',
          backgroundColor: '#0b1020',
          border: '2px solid #fbbf24',
          borderRadius: '8px',
        }}
      >
        <h3 style={{ marginTop: 0, color: '#fbbf24' }}>Import Game Data</h3>
        <p style={{ color: '#9ca3af', marginBottom: '20px' }}>
          Load a previously exported game from a JSON file.{' '}
          <strong style={{ color: '#dc2626' }}>
            This will overwrite your current game!
          </strong>
        </p>

        <label
          htmlFor="import-file"
          style={{
            display: 'inline-block',
            padding: '12px 20px',
            fontSize: '16px',
            backgroundColor: '#fbbf24',
            color: '#050814',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer',
            fontWeight: '600',
          }}
        >
          📂 Choose JSON File to Import
        </label>
        <input
          id="import-file"
          type="file"
          accept=".json"
          onChange={handleImportJSON}
          style={{ display: 'none' }}
        />
      </div>

      {/* Game Statistics */}
      <div
        style={{
          marginTop: '30px',
          padding: '20px',
          backgroundColor: '#0b1020',
          border: '1px solid #374151',
          borderRadius: '8px',
        }}
      >
        <h3 style={{ marginTop: 0, color: '#d946ef' }}>Current Game Statistics</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', color: '#e5e7eb' }}>
          <div>
            <strong style={{ color: '#06b6d4' }}>Players:</strong> {gameState.players.length}
          </div>
          <div>
            <strong style={{ color: '#06b6d4' }}>Current Round:</strong> {gameState.currentRound}
          </div>
          <div>
            <strong style={{ color: '#06b6d4' }}>Current Phase:</strong> {gameState.currentPhase}
          </div>
          <div>
            <strong style={{ color: '#06b6d4' }}>Turns Recorded:</strong> {gameState.turns.length}
          </div>
          <div>
            <strong style={{ color: '#06b6d4' }}>Objectives Scored:</strong> {gameState.objectives.length}
          </div>
          <div>
            <strong style={{ color: '#06b6d4' }}>Battles Logged:</strong> {gameState.battles.length}
          </div>
        </div>
      </div>
    </div>
  );
}
