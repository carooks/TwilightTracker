// Hardware controller event types for physical turn progression

export type HardwareAction =
  | "ADVANCE_TURN"
  | "PASS"
  | "START_TURN"
  | "END_TURN"
  | "CONTROLLER_BOUND"
  | "HELLO"
  | string; // allow future extension

export interface HardwareEvent {
  type: HardwareAction;
  controllerId?: string;
  playerSlot?: number;
  playerId?: string | null;
  timestamp?: number;
  // For CONTROLLER_BOUND:
  playerBindings?: Record<number, string>;
}

export type ControllerBindings = Record<
  string,                     // controllerId
  Record<number, string>      // playerSlot -> playerId
>;
