export const COMMUNITY_TABS = ["gazette", "elo", "level", "daily-duel"] as const

export type CommunityTab = (typeof COMMUNITY_TABS)[number]
