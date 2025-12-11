import { useState, useEffect, useCallback } from 'react';
import { ControllerBindings } from '../types/hardware';

interface UseControllerBindingsOptions {
  roomId?: string | null;
  enabled?: boolean;
}

const STORAGE_KEY_PREFIX = 'controller-bindings';

export function useControllerBindings(options: UseControllerBindingsOptions = {}) {
  const { roomId, enabled = true } = options;
  const [bindings, setBindings] = useState<ControllerBindings>({});
  const [isLoading, setIsLoading] = useState(true);

  // Generate storage key based on context
  const getStorageKey = useCallback(() => {
    if (roomId) {
      return `${STORAGE_KEY_PREFIX}-room-${roomId}`;
    }
    return `${STORAGE_KEY_PREFIX}-local`;
  }, [roomId]);

  // Load bindings from localStorage
  const loadBindings = useCallback(() => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }

    try {
      const storageKey = getStorageKey();
      const saved = localStorage.getItem(storageKey);
      
      if (saved) {
        const parsed = JSON.parse(saved);
        console.log('[Controller Bindings] Loaded from localStorage:', parsed);
        setBindings(parsed);
      } else {
        console.log('[Controller Bindings] No saved bindings found');
      }
    } catch (error) {
      console.error('[Controller Bindings] Failed to load:', error);
    } finally {
      setIsLoading(false);
    }
  }, [enabled, getStorageKey]);

  // Save bindings to localStorage
  const saveBindings = useCallback((newBindings: ControllerBindings) => {
    if (!enabled) return;

    try {
      const storageKey = getStorageKey();
      localStorage.setItem(storageKey, JSON.stringify(newBindings));
      console.log('[Controller Bindings] Saved to localStorage:', newBindings);
      setBindings(newBindings);
    } catch (error) {
      console.error('[Controller Bindings] Failed to save:', error);
    }
  }, [enabled, getStorageKey]);

  // Update a single binding
  const updateBinding = useCallback((controllerId: string, slot: number, playerId: string | null) => {
    setBindings(prev => {
      const newBindings = { ...prev };
      
      if (!newBindings[controllerId]) {
        newBindings[controllerId] = {};
      }

      if (playerId === null) {
        delete newBindings[controllerId][slot];
        // Clean up empty controller entries
        if (Object.keys(newBindings[controllerId]).length === 0) {
          delete newBindings[controllerId];
        }
      } else {
        newBindings[controllerId][slot] = playerId;
      }

      // Save to localStorage
      try {
        const storageKey = getStorageKey();
        localStorage.setItem(storageKey, JSON.stringify(newBindings));
        console.log('[Controller Bindings] Updated binding:', { controllerId, slot, playerId });
      } catch (error) {
        console.error('[Controller Bindings] Failed to save update:', error);
      }

      return newBindings;
    });
  }, [getStorageKey]);

  // Clear all bindings
  const clearBindings = useCallback(() => {
    setBindings({});
    try {
      const storageKey = getStorageKey();
      localStorage.removeItem(storageKey);
      console.log('[Controller Bindings] Cleared all bindings');
    } catch (error) {
      console.error('[Controller Bindings] Failed to clear:', error);
    }
  }, [getStorageKey]);

  // Export bindings as JSON
  const exportBindings = useCallback(() => {
    const dataStr = JSON.stringify(bindings, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `controller-bindings-${roomId || 'local'}-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
    console.log('[Controller Bindings] Exported bindings');
  }, [bindings, roomId]);

  // Import bindings from JSON file
  const importBindings = useCallback((file: File) => {
    return new Promise<void>((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const content = e.target?.result as string;
          const imported = JSON.parse(content);
          
          // Validate structure
          if (typeof imported !== 'object') {
            throw new Error('Invalid bindings format');
          }

          saveBindings(imported);
          console.log('[Controller Bindings] Imported bindings:', imported);
          resolve();
        } catch (error) {
          console.error('[Controller Bindings] Import failed:', error);
          reject(error);
        }
      };

      reader.onerror = () => {
        reject(new Error('Failed to read file'));
      };

      reader.readAsText(file);
    });
  }, [saveBindings]);

  // Get bindings for a specific controller
  const getControllerBindings = useCallback((controllerId: string) => {
    return bindings[controllerId] || {};
  }, [bindings]);

  // Get player's bound slot on a controller
  const getPlayerSlot = useCallback((controllerId: string, playerId: string): number | null => {
    const controllerBindings = bindings[controllerId];
    if (!controllerBindings) return null;

    for (const [slot, boundPlayerId] of Object.entries(controllerBindings)) {
      if (boundPlayerId === playerId) {
        return parseInt(slot);
      }
    }
    return null;
  }, [bindings]);

  // Check if a slot is available
  const isSlotAvailable = useCallback((controllerId: string, slot: number): boolean => {
    return !bindings[controllerId]?.[slot];
  }, [bindings]);

  // Load bindings on mount
  useEffect(() => {
    loadBindings();
  }, [loadBindings]);

  return {
    bindings,
    isLoading,
    saveBindings,
    updateBinding,
    clearBindings,
    exportBindings,
    importBindings,
    getControllerBindings,
    getPlayerSlot,
    isSlotAvailable,
  };
}
