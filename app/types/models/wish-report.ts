import type { ArmoryOptions } from "../enum/ArmoryOptions"
import type { Blessing } from "../enum/Blessing"

export interface IWishReportRow {
  blessing: Blessing
  picks: number
  pickRate: number
  averagePlace: number
  firstRate: number
}

export interface IWishReportMode {
  games: number
  players: number
  rows: IWishReportRow[]
}

export interface IDuoGiftReportRow {
  gift: ArmoryOptions
  offers: number
  picks: number
  pickRate: number
  averagePlace: number
  firstRate: number
}

export interface IDuoGiftReport {
  players: number
  lostGifts: number
  rows: IDuoGiftReportRow[]
}

export interface IWishReport {
  updatedAt: string
  since: string
  solo: IWishReportMode
  duo: IWishReportMode
  duoGifts: IDuoGiftReport
}
