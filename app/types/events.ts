export enum GameEvent {
  VICTORY_ROAD = "VICTORY_ROAD",
  EXPEDITIONS = "EXPEDITIONS"
}

// one entry per month from January, repeating: null is a month without event
export const GameEvents: (GameEvent | null)[] = [null, GameEvent.VICTORY_ROAD]
