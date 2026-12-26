// texts displayed through Transfer.DISPLAY_TEXT

import type { Ability } from "../enum/Ability"

export type DisplayText =
  | `ability.${Ability}`
  | "fully_grown"
  | "mulch_in_order"
  | "belly_full"
  | "not_hungry"
  | "full"
  | "already_held"
  | "bark"
  | "request_sent"
  | "send_from_bench"
  | "send_during_preparation"
  | "partner_bench_full"
  | "preparation_phase_only"
  | "from_bench_only"
