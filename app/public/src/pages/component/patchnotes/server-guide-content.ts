import { Marked } from "marked"
import { RarityColor } from "../../../../../config/game/shop"
import { getPokemonData } from "../../../../../models/precomputed/precomputed-pokemon-data"
import { BlessingTier } from "../../../../../types/enum/Blessing"
import { Rarity } from "../../../../../types/enum/Game"
import { Pkm, PkmIndex } from "../../../../../types/enum/Pokemon"
import { Synergy } from "../../../../../types/enum/Synergy"
import { getPortraitSrc } from "../../../../../utils/avatar"

export const chapters = [
  {
    id: "pokemon",
    title: "Pokémon",
    heading: "Pokémon"
  },
  {
    id: "synergies",
    title: "Synergies",
    heading: "Synergies"
  },
  {
    id: "weather",
    title: "Weather",
    heading: "Weather"
  },
  {
    id: "items",
    title: "Items",
    heading: "Items"
  },
  {
    id: "events",
    title: "Game Mode",
    heading: "Game Mode"
  },
  {
    id: "misc",
    title: "Misc",
    heading: "Misc"
  },
  {
    id: "patchlog",
    title: "Patch Log",
    heading: "Patch Log"
  }
] as const

export type GuideChapterId = (typeof chapters)[number]["id"]
export type GuidePageId = "home" | GuideChapterId
export const guidePages = [
  { id: "home", title: "Overview" },
  ...chapters
] as const

// Keep the editable Markdown as the source of truth; each heading becomes a chapter.
export function chapterMarkdown(markdown: string, heading: string) {
  const lines = markdown.split(/\r?\n/)
  const start = lines.findIndex(
    (line) => /^## /.test(line) && line.replace(/^## /, "").trim() === heading
  )
  if (start < 0) return ""
  const level = 2
  let end = start + 1
  while (end < lines.length) {
    const next = lines[end].match(/^(#{1,3}) /)
    if (next && next[1].length <= level) break
    end++
  }
  return lines
    .slice(start + 1, end)
    .join("\n")
    .trim()
}

const pokemonNameAliases: Record<string, Pkm> = {
  ALCREMIE: Pkm.ALCREMIE_VANILLA,
  BURMY: Pkm.BURMY_PLANT,
  WORMADAM: Pkm.WORMADAM_PLANT,
  MAMOOSH: Pkm.MAMOSWINE,
  INTELLION: Pkm.INTELEON,
  "ALOLAN NINETALES": Pkm.ALOLAN_NINETALES,
  "GALAR WEEZING": Pkm.GALARIAN_WEEZING,
  HIPPOWDON: Pkm.HIPPODOWN,
  "BLOODMOON URSALUNA": Pkm.URSALUNA_BLOODMOON,
  DARTRIX: Pkm.DARTIX,
  "SHAYMIN (SKY)": Pkm.SHAYMIN_SKY,
  "CINDERACE (PIRATE)": Pkm.CINDERACE_PIRATE,
  "FERALIGATR (PIRATE)": Pkm.FERALIGATR_PIRATE,
  "URSHIFU (SINGLE STRIKE)": Pkm.URSHIFU_SINGLE,
  "URSHIFU (RAPID STRIKE)": Pkm.URSHIFU_RAPID,
  "UNFEZANT ♀": Pkm.UNFEZANT_FEMALE,
  "UNFEZANT ♂": Pkm.UNFEZANT
}

// Match the longest form names first; compile once, not once per table row.
const pokemonLabels = [
  ...Object.entries(pokemonNameAliases).map(([label, pokemon]) => ({
    label,
    pokemon
  })),
  // the log writes "Hisuian X" while the key is HISUI_X; without this the
  // plain "X" would match and show the regular form's portrait
  ...Object.values(Pkm)
    .filter((pokemon) => pokemon.startsWith("HISUI_"))
    .map((pokemon) => ({
      pokemon,
      label: `HISUIAN ${pokemon.slice("HISUI_".length).replaceAll("_", " ")}`
    })),
  ...Object.values(Pkm).map((pokemon) => ({
    pokemon,
    label: pokemon.replaceAll("_", " ")
  }))
]
  .sort((a, b) => b.label.length - a.label.length)
  .map(({ pokemon, label }) => ({
    pokemon,
    label,
    expression: new RegExp(
      `(^|[^A-Z])${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[^A-Z]|$)`,
      "g"
    )
  }))

function matchPokemons(subject: string) {
  let remaining = subject.toUpperCase()
  const positions = new Map<Pkm, number>()
  for (const { pokemon, label, expression } of pokemonLabels) {
    // a substring check first: ~1500 regexes per row made the log slow to open
    if (!remaining.includes(label)) continue
    remaining = remaining.replace(
      expression,
      (_, prefix: string, offset: number) => {
        if (!positions.has(pokemon))
          positions.set(pokemon, offset + prefix.length)
        return prefix + " ".repeat(label.length)
      }
    )
  }
  return [...positions.keys()].sort(
    (a, b) => positions.get(a)! - positions.get(b)!
  )
}

function isPokemonName(subject: string) {
  const onlyLetters = (text: string) => text.toUpperCase().replace(/[^A-Z]/g, "")
  const [pokemon] = matchPokemons(subject)
  return pokemon !== undefined && onlyLetters(pokemon) === onlyLetters(subject)
}

function pokemonPortraits(subject: string) {
  const portraits = document.createElement("span")
  portraits.className = "guide-pokemon-portraits"
  for (const pokemon of matchPokemons(subject).slice(0, 5)) {
    const image = document.createElement("img")
    image.src = getPortraitSrc(PkmIndex[pokemon])
    image.alt = ""
    image.dataset.tooltipId = "game-pokemon-detail-tooltip"
    image.dataset.tooltipContent = pokemon
    portraits.append(image)
  }
  return portraits
}

const rarityOrder = Object.values(Rarity)

function groupRowsByRarity(body: HTMLTableSectionElement) {
  const rows = Array.from(body.rows)
  const rarityOf = (row: HTMLTableRowElement) => {
    const index = rarityOrder.indexOf(row.dataset.rarity as Rarity)
    return index < 0 ? rarityOrder.length : index
  }
  rows.sort((a, b) => rarityOf(a) - rarityOf(b))
  let currentRarity: string | undefined
  for (const row of rows) {
    const rarity = row.dataset.rarity as Rarity | undefined
    if (rarity && rarity !== currentRarity) {
      const heading = body.insertRow()
      heading.className = "guide-patchlog-rarity"
      const cell = heading.insertCell()
      cell.colSpan = 2
      cell.style.color = RarityColor[rarity]
      cell.textContent = rarity.charAt(0) + rarity.slice(1).toLowerCase()
    }
    currentRarity = rarity
    body.append(row)
  }
}

function wrapTable(table: HTMLTableElement) {
  const wrapper = document.createElement("div")
  wrapper.className = "guide-table-scroll"
  table.replaceWith(wrapper)
  wrapper.append(table)
}

export function addPokemonPortraits(html: string) {
  const root = document.createElement("div")
  root.innerHTML = html
  root.querySelectorAll<HTMLUListElement>(":scope > ul").forEach((list) => {
    const entries = Array.from(list.children)
    // Leave ordinary prose lists intact rather than duplicating them into columns.
    if (!entries.every((item) => (item.textContent ?? "").includes(":"))) return
    const table = document.createElement("table")
    table.className = "guide-pokemon-table"
    let heading = list.previousElementSibling
    while (heading && heading.tagName !== "H3")
      heading = heading.previousElementSibling
    table.setAttribute("aria-label", (heading?.textContent ?? "") + " Pokémon")
    const head = table.createTHead().insertRow()
    for (const label of ["Pokémon", "Pool / types / ability"]) {
      const cell = document.createElement("th")
      cell.scope = "col"
      cell.textContent = label
      head.append(cell)
    }
    const body = table.createTBody()
    for (const item of entries) {
      const subject = (item.textContent ?? "").split(":", 1)[0].trim()
      const row = body.insertRow()
      row.id = sectionId("pokemon-" + subject)
      const nameCell = document.createElement("th")
      nameCell.scope = "row"
      const name = document.createElement("span")
      name.textContent = subject
      nameCell.append(pokemonPortraits(subject), name)
      row.append(nameCell)
      // Remove the subject without losing inline icons or markup in the effect.
      const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT)
      let node: Node | null
      while ((node = walker.nextNode())) {
        const colon = (node.textContent ?? "").indexOf(":")
        if (colon < 0) continue
        const range = document.createRange()
        range.setStart(item, 0)
        range.setEnd(node, colon + 1)
        range.deleteContents()
        break
      }
      const cell = row.insertCell()
      while (item.firstChild) cell.append(item.firstChild)
    }
    list.replaceWith(table)
    wrapTable(table)
  })
  return root.innerHTML
}

function appendWithArrows(target: Node, text: string) {
  text.split("→").forEach((part, index) => {
    if (index > 0) target.appendChild(patchLogSpan("guide-patchlog-arrow", "→"))
    if (part) target.appendChild(document.createTextNode(part))
  })
}

function patchLogSpan(className: string, text: string) {
  const span = document.createElement("span")
  span.className = className
  span.textContent = text
  return span
}

// mutes the value a change moved away from and brings the new one forward
function emphasiseValueChanges(cell: HTMLElement) {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (node.textContent?.includes("→")) nodes.push(node)
  }
  for (const node of nodes) {
    const text = node.textContent ?? ""
    const fragment = document.createDocumentFragment()
    let last = 0
    for (const match of text.matchAll(/(\S+)(\s*)→(\s*)([^\s,]+)/g)) {
      const index = match.index ?? 0
      appendWithArrows(fragment, text.slice(last, index))
      fragment.append(
        patchLogSpan("guide-patchlog-old", match[1]),
        match[2],
        patchLogSpan("guide-patchlog-arrow", "→"),
        match[3],
        patchLogSpan("guide-patchlog-new", match[4])
      )
      last = index + match[0].length
    }
    appendWithArrows(fragment, text.slice(last))
    node.replaceWith(fragment)
  }
}

function breakAtCommas(cell: HTMLElement) {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (node.textContent?.includes(", ")) nodes.push(node)
  }
  for (const node of nodes) {
    const fragment = document.createDocumentFragment()
    ;(node.textContent ?? "").split(/,\s+/).forEach((part, index) => {
      if (index > 0) fragment.append(document.createElement("br"))
      if (part) fragment.append(part)
    })
    node.replaceWith(fragment)
  }
}

// removed Wishes have no tier: their rows sit after the tier groups
export type PatchLogWish = { name: string; icon: string; tier?: BlessingTier }

function wishIconMatchers(wishes: PatchLogWish[]) {
  return wishes
    .flatMap(({ name, icon, tier }) => {
      const family = name.replace(/\s+I{1,3}$/, "")
      return family === name
        ? [{ label: name, icon, tier }]
        : [
            { label: name, icon, tier },
            { label: family, icon, tier }
          ]
    })
    .sort((a, b) => b.label.length - a.label.length)
    .map(({ label, icon, tier }) => ({
      icon,
      tier,
      label,
      lowerLabel: label.toLowerCase(),
      expression: new RegExp(
        `(^|[^A-Za-z])${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?(?=[^A-Za-z]|$)`,
        "i"
      )
    }))
}

function wishIcons(
  subject: string,
  matchers: ReturnType<typeof wishIconMatchers>
) {
  let remaining = subject
  const lowerSubject = subject.toLowerCase()
  const iconsByPosition: { icon: string; position: number }[] = []
  for (const { label, lowerLabel, icon, expression } of matchers) {
    if (!lowerSubject.includes(lowerLabel)) continue
    const match = expression.exec(remaining)
    if (!match) continue
    iconsByPosition.push({ icon, position: match.index })
    remaining = remaining.replace(
      expression,
      (_, prefix: string) => prefix + " ".repeat(label.length)
    )
  }
  // in the order the names are written, so each icon sits above its Wish
  const icons = new Set(
    iconsByPosition
      .sort((a, b) => a.position - b.position)
      .map(({ icon }) => icon)
  )
  const wrapper = document.createElement("span")
  wrapper.className = "guide-wish-icons"
  for (const icon of icons) {
    const image = document.createElement("img")
    image.src = `/assets/blessings/${icon}.svg`
    image.alt = ""
    wrapper.append(image)
  }
  return wrapper
}

const MAX_WISH_ICONS_ABOVE_NAMES = 3

// a long list of Wishes reads better with each icon right before its own
// name than with a block of icons above the names
function pairIconsWithWishNames(
  subject: HTMLElement,
  matchers: ReturnType<typeof wishIconMatchers>
) {
  if (subject.children.length > 0) return false
  const names = (subject.textContent ?? "")
    .split(",")
    .map((name) => name.trim())
  if (names.length <= MAX_WISH_ICONS_ABOVE_NAMES) return false
  subject.textContent = ""
  names.forEach((name, index) => {
    const icon = matchers.find(({ expression }) => expression.test(name))?.icon
    const pair = document.createElement("span")
    pair.className = "guide-wish-name"
    if (icon) {
      const image = document.createElement("img")
      image.src = `/assets/blessings/${icon}.svg`
      image.alt = ""
      pair.append(image)
    }
    pair.append(name)
    subject.append(pair)
    if (index < names.length - 1) subject.append(", ")
  })
  return true
}

function wishTier(
  subject: string,
  matchers: ReturnType<typeof wishIconMatchers>
) {
  const lowerSubject = subject.toLowerCase()
  return matchers.find(
    ({ lowerLabel, expression }) =>
      lowerSubject.includes(lowerLabel) && expression.test(subject)
  )?.tier
}

const tierOrder = [
  BlessingTier.SILVER,
  BlessingTier.GOLD,
  BlessingTier.PRISMATIC
]

const TierColor: Record<BlessingTier, string> = {
  [BlessingTier.SILVER]: "var(--color-rarity-common)",
  [BlessingTier.GOLD]: "var(--color-fg-gold)",
  [BlessingTier.PRISMATIC]: "var(--color-rarity-epic)"
}

// the Wishes twin of groupRowsByRarity, with the same heading rows
function groupRowsByTier(body: HTMLTableSectionElement) {
  const rows = Array.from(body.rows)
  const tierOf = (row: HTMLTableRowElement) => {
    const index = tierOrder.indexOf(row.dataset.tier as BlessingTier)
    return index < 0 ? tierOrder.length : index
  }
  rows.sort((a, b) => tierOf(a) - tierOf(b))
  let currentTier: string | undefined
  for (const row of rows) {
    const tier = row.dataset.tier as BlessingTier | undefined
    if (tier && tier !== currentTier) {
      const heading = body.insertRow()
      heading.className = "guide-patchlog-rarity"
      const cell = heading.insertCell()
      cell.colSpan = 2
      cell.style.color = TierColor[tier]
      cell.textContent = tier.charAt(0) + tier.slice(1).toLowerCase()
    }
    currentTier = tier
    body.append(row)
  }
}

// each named patch opens on its theme art, above the day it was released
const PATCH_LOG_COVERS: {
  [day: string]: {
    name: string
    tagline?: string
    theme: string
    focus: string
    credit?: string
  }
} = {
  "1 January 2027": {
    name: "Mega Bonds",
    theme: "cloudparade",
    focus: "50% 38%"
  },
  "27 November 2026": {
    name: "Sunny Shores",
    theme: "sunnyshores",
    focus: "55% 72%",
    credit: "cuzilla00 (Kura)"
  },
  "1 November 2026": {
    name: "A New Journey",
    theme: "newjourney",
    focus: "50% 22%"
  },
  "10 October 2026": {
    name: "Midnight Séance",
    tagline:
      "A letter arrived, signed by no one living in this world… (Pelipper Post Office)",
    theme: "halloween",
    focus: "50% 60%",
    credit: "Teatimerabbit"
  },
  "22 August 2026": {
    name: "Embers of the Past",
    theme: "embersofthepast",
    focus: "60% 50%"
  },
  "8 August 2026": {
    name: "Wish Festival",
    tagline: "A Wishing Star has appeared…",
    theme: "wishfestival",
    focus: "40% 50%"
  },
  "31 July 2026": {
    name: "Beyond the Forecast",
    theme: "beyondtheforecast",
    focus: "65% 35%"
  }
}

function patchLogCover(day: string, isNewest: boolean) {
  const cover = PATCH_LOG_COVERS[day]
  if (!cover) return null
  const figure = document.createElement("figure")
  figure.className = "guide-patch-cover"
  const image = document.createElement("img")
  image.src = `/assets/theme/${cover.theme}/custombg.webp`
  image.alt = ""
  image.style.objectPosition = cover.focus
  const caption = document.createElement("figcaption")
  const label = document.createElement("span")
  label.textContent = isNewest ? "New patch" : "Patch"
  const name = document.createElement("strong")
  name.textContent = cover.name
  caption.append(label, name)
  if (cover.tagline) {
    const tagline = document.createElement("em")
    tagline.textContent = cover.tagline
    caption.append(tagline)
  }
  figure.append(image, caption)
  if (cover.credit) {
    const credit = document.createElement("small")
    credit.className = "guide-patch-cover-credit"
    credit.textContent = `Art by ${cover.credit}`
    figure.append(credit)
  }
  return figure
}

// mixes Pokémon and Wish rows, so it gets the icons Fixes rows get
const HOTFIX_CATEGORY = "Hotfixes and Adjustments"

export function formatPatchLog(html: string, wishes: PatchLogWish[]) {
  const matchers = wishIconMatchers(wishes)
  const root = document.createElement("div")
  root.innerHTML = html
  let category = ""
  let hasCover = false
  for (const element of Array.from(root.children)) {
    if (element.tagName === "H3") {
      const cover = patchLogCover(element.textContent ?? "", !hasCover)
      if (cover) {
        // the newest cover opens the page, above the intro line
        if (hasCover) element.before(cover)
        else root.prepend(cover)
        hasCover = true
      }
      continue
    }
    const label = element.firstElementChild
    // a paragraph written all in italics is a dev note
    if (
      element.tagName === "P" &&
      element.childNodes.length === 1 &&
      label?.tagName === "EM"
    ) {
      element.className = "guide-patchlog-note"
      continue
    }
    if (
      element.tagName === "P" &&
      element.childNodes.length === 1 &&
      label?.tagName === "STRONG"
    ) {
      category = label.textContent ?? ""
      const heading = document.createElement("h5")
      heading.className = "guide-patchlog-category"
      heading.textContent = category
      element.replaceWith(heading)
      continue
    }
    if (element.tagName !== "UL") continue
    const table = document.createElement("table")
    table.className = "guide-patchlog-table"
    const body = table.createTBody()
    let isAfterPrismaticQuest = false
    let isAfterNewGameMode = false
    for (const item of Array.from(element.children)) {
      const row = body.insertRow()
      const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT)
      let separatorNode: Text | null = null
      while (walker.nextNode()) {
        if ((walker.currentNode.textContent ?? "").includes("|")) {
          separatorNode = walker.currentNode as Text
          break
        }
      }
      if (!separatorNode) {
        const cell = row.insertCell()
        cell.colSpan = 2
        if (item.querySelector(".guide-new-tag")) {
          cell.className = "guide-patchlog-new-entry"
        }
        while (item.firstChild) cell.append(item.firstChild)
        if (category === "Wishes") {
          const cellText = cell.textContent ?? ""
          const tier = wishTier(cellText, matchers)
          if (tier) row.dataset.tier = tier
          cell.prepend(wishIcons(cellText, matchers))
        }
        continue
      }
      const range = document.createRange()
      range.setStart(item, 0)
      range.setEnd(
        separatorNode,
        (separatorNode.textContent ?? "").indexOf("|") + 1
      )
      const subject = row.insertCell()
      subject.className = "guide-patchlog-subject"
      subject.append(range.extractContents())
      // the icon pass wraps any text holding a stat token in a span, so the
      // separator can end up nested rather than as the cell's last child
      const subjectTexts = document.createTreeWalker(subject, NodeFilter.SHOW_TEXT)
      let lastText: Node | null = null
      while (subjectTexts.nextNode()) lastText = subjectTexts.currentNode
      if (lastText) {
        lastText.textContent = (lastText.textContent ?? "").replace(
          /\s*\|\s*$/,
          ""
        )
      }
      if (category === "Pokémon") {
        const subjectText = subject.textContent ?? ""
        const [firstPokemon] = matchPokemons(subjectText)
        if (firstPokemon) row.dataset.rarity = getPokemonData(firstPokemon).rarity
        subject.prepend(pokemonPortraits(subjectText))
      } else if (category === "Fixes" || category === HOTFIX_CATEGORY) {
        const subjectText = subject.textContent ?? ""
        const portraits = pokemonPortraits(subjectText)
        const icons = wishIcons(subjectText, matchers)
        if (portraits.childElementCount > 0) subject.prepend(portraits)
        else if (icons.childElementCount > 0) subject.prepend(icons)
      } else if (category === "Abilities" || category === "Game Mode") {
        const portraits = pokemonPortraits(subject.textContent ?? "")
        if (portraits.childElementCount > 0) subject.prepend(portraits)
      } else if (category === "Wishes") {
        const subjectText = subject.textContent ?? ""
        const tier = wishTier(subjectText, matchers)
        if (tier) row.dataset.tier = tier
        if (!pairIconsWithWishNames(subject, matchers)) {
          subject.prepend(wishIcons(subjectText, matchers))
        }
        // the Quest rows that follow Prismatic Quest are its own quests
        if (subjectText.startsWith("Prismatic Quest")) {
          isAfterPrismaticQuest = true
        } else if (isAfterPrismaticQuest && subjectText.startsWith("Quest:")) {
          subject.classList.add("guide-patchlog-subrow")
        }
      } else if (category === "Game Mode") {
        // rows without the NEW tag below a new Scribble are its follow-ups
        if (subject.querySelector(".guide-new-tag")) {
          isAfterNewGameMode = true
        } else if (isAfterNewGameMode) {
          subject.classList.add("guide-patchlog-subrow")
        }
        // only a row that is a Pokemon's name: Smeargle Pack is a Scribble
        if (isPokemonName(subject.textContent ?? "")) {
          subject.prepend(pokemonPortraits(subject.textContent ?? ""))
        }
      }
      const change = row.insertCell()
      while (item.firstChild) change.append(item.firstChild)
      emphasiseValueChanges(change)
      if (category === "Pokémon") breakAtCommas(change)
    }
    if (category === "Pokémon") groupRowsByRarity(body)
    if (category === "Wishes") groupRowsByTier(body)
    element.replaceWith(table)
    wrapTable(table)
  }
  return root.innerHTML
}

export function sectionId(title: string) {
  return (
    "guide-section-" +
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
  )
}

export function formatGuideArticle(
  html: string,
  kind: "item" | "weather" | "synergy"
) {
  const root = document.createElement("div")
  root.innerHTML = html
  root.querySelectorAll("table").forEach((table) => {
    table.classList.add(`guide-${kind}-table`)
    table.setAttribute(
      "aria-label",
      kind === "item"
        ? "Items and effects"
        : kind === "weather"
          ? "Weather and effects"
          : "Pokemon and abilities"
    )
    table
      .querySelectorAll("thead th")
      .forEach((cell) => cell.setAttribute("scope", "col"))
    for (const body of Array.from(table.tBodies)) {
      for (const row of Array.from(body.rows)) {
        const nameCell = row.cells[0]
        const label = nameCell?.textContent?.trim()
        if (label) row.id = sectionId("entry-" + label)
        // the synergy table names a Pokemon in its first column, so show its portrait
        if (kind === "synergy" && nameCell && label) {
          nameCell.prepend(pokemonPortraits(label))
        }
      }
    }
    wrapTable(table)
  })
  // only the items chapter groups its h4 headings into entry cards
  if (kind !== "item") return root.innerHTML
  root.querySelectorAll("h4").forEach((heading) => {
    const section = document.createElement("section")
    section.className = "guide-item-entry"
    heading.before(section)
    section.append(heading)
    while (
      section.nextElementSibling &&
      !/^H[1-4]$/.test(section.nextElementSibling.tagName)
    ) {
      section.append(section.nextElementSibling)
    }
    const body = document.createElement("div")
    body.className = "guide-item-body"
    while (heading.nextSibling) body.append(heading.nextSibling)
    section.append(body)
  })
  return root.innerHTML
}

export const guideParser = new Marked({
  renderer: {
    heading({ tokens, depth, text }) {
      const synergy = Object.values(Synergy).find(
        (type) => type === text.replace(/^Rework /, "").toUpperCase()
      )
      if (depth === 4)
        return `<h4 id="${sectionId(text)}">${this.parser.parseInline(tokens)}</h4>`
      if (depth !== 3) return false
      const rarity = Object.values(Rarity).find(
        (value) => value === text.toUpperCase()
      )
      if (rarity) {
        return `<h3 id="${sectionId(text)}" class="guide-rarity-heading" style="color: ${RarityColor[rarity]}">${this.parser.parseInline(tokens)}</h3>`
      }
      const icon = synergy
        ? `<img class="synergy-icon" src="assets/types/${synergy}.svg" alt="" />`
        : ""
      return `<h3 id="${sectionId(text)}" class="guide-section-heading">${icon}${this.parser.parseInline(tokens)}</h3>`
    },
    link({ href, tokens }) {
      const text = this.parser.parseInline(tokens)
      // Only internal Wiki, Bookmarks and guide links get the button treatment.
      if (
        href.startsWith("#wiki/") ||
        href.startsWith("#meta/") ||
        href.startsWith("#guide/")
      ) {
        return `<a class="bubbly blue" href="${href}">${text}</a>`
      }
      return false
    }
  }
})
