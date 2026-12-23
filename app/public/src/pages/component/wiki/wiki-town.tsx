import { useTranslation } from "react-i18next"
import {
  GUILD_VISIT_STAGE,
  MIRROR_WORLD_OMEN_STAGE,
  type GuildBounty,
  getSecretBazaarHeal,
  SECRET_BAZAAR_GOLD,
  SECRET_BAZAAR_GOLD_IF_BENCH_FULL,
  SECRET_BAZAAR_HEAL,
  SECRET_BAZAAR_STAGE,
  SECRET_BAZAAR_SWEETS,
  SECRET_BAZAAR_TAILORED_GEM_CHANCE,
  SecretBazaarStalls,
  SecretBazaarVisitors,
  TownEncounterSellPrice,
  TownEncountersByStage
} from "../../../../../config"
import { GameMode } from "../../../../../types/enum/Game"
import { GuildBountyItems, Item } from "../../../../../types/enum/Item"
import { Pkm, PkmIndex } from "../../../../../types/enum/Pokemon"
import {
  type TownEncounter,
  TownEncounters
} from "../../../../../types/enum/TownEncounter"
import { isIn } from "../../../../../utils/array"
import { addIconsToDescription } from "../../utils/descriptions"
import PokemonPortrait from "../pokemon-portrait"

// Shaymin only comes before Giratina and has its own entry
const TownEncountersInWiki = Object.values(TownEncounters).filter(
  (encounter) => encounter !== Pkm.SHAYMIN_SKY
)

export default function WikiTown() {
  const { t: tBase } = useTranslation(); const t = tBase as any
  return (
    <div id="wiki-town">
      <div className="my-box" style={{ marginBottom: "0.5em" }}>
        <p>{t("wiki.town.town_encounters_hint")}</p>
        <p>{t("wiki.town.town_encounters_hint2")}</p>
      </div>
      <WikiSecretBazaar />
      <WikiGuild />
      <WikiShaymin />
      <ul>
        {TownEncountersInWiki.map((encounter: TownEncounter) => (
          <li key={encounter} className="my-box">
            <header>
              <h2>
                <PokemonPortrait portrait={{ index: PkmIndex[encounter] }} />{" "}
                {t(`pkm.${encounter}`)}
              </h2>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  textAlign: "end"
                }}
              >
                {t("stages")}:<br />
                {Object.keys(TownEncountersByStage)
                  .filter((s) => encounter in TownEncountersByStage[s])
                  .map((s) => s)
                  .join(", ")}
              </span>
            </header>
            <p className="description">
              {addIconsToDescription(
                t(`town_encounter_description.${encounter}`, {
                  cost: TownEncounterSellPrice[encounter] ?? 0
                })
              )}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}

const GuildBountiesWithWikiNote = [
  Item.XERNEAS_BOUNTY,
  Item.HOOPA_BOUNTY,
  Item.DIANCIE_BOUNTY
] as const

function WikiGuild() {
  const { t } = useTranslation()
  return (
    <section className="wiki-secret-bazaar">
      <div className="my-box">
        <header>
          <h2>
            <PokemonPortrait
              portrait={{ index: PkmIndex[Pkm.WIGGLYTUFF] }}
            />{" "}
            {t("guild.title")}
          </h2>
          <span>
            {t("stage")} {GUILD_VISIT_STAGE}
          </span>
        </header>
        <p>{t("guild.wiki_hint")}</p>
      </div>
      <ul>
        {GuildBountyItems.map((bounty: GuildBounty) => (
          <li key={bounty} className="my-box">
            <header>
              <h2>
                <img
                  className="wiki-guild-bounty-icon"
                  src={`assets/item/${bounty}.png`}
                  alt=""
                  width={40}
                  height={40}
                />{" "}
                {t(`item.${bounty}`)}
              </h2>
            </header>
            <p className="description">
              {addIconsToDescription(t(`item_description.${bounty}`))}
            </p>
            {isIn(GuildBountiesWithWikiNote, bounty) && (
              <details className="wiki-guild-note">
                <summary>
                  {t("guild.wiki_details")}
                  <span className="wiki-guild-note-chevron" />
                </summary>
                <p className="description">
                  {t(`guild.wiki_bounty.${bounty}`)}
                </p>
              </details>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function WikiShaymin() {
  const { t } = useTranslation()
  return (
    <section className="wiki-secret-bazaar">
      <div className="my-box">
        <header>
          <h2>
            <PokemonPortrait portrait={{ index: PkmIndex[Pkm.SHAYMIN_SKY] }} />{" "}
            {t("pkm.SHAYMIN_SKY")}
          </h2>
          <span>
            {t("stage")} {MIRROR_WORLD_OMEN_STAGE}
          </span>
        </header>
        <p>{t("mirror_world.wiki_hint")}</p>
      </div>
    </section>
  )
}

function WikiSecretBazaar() {
  const { t: tBase } = useTranslation()
  const t = tBase as any
  const amounts = {
    heal: SECRET_BAZAAR_HEAL,
    doubleUpHeal: getSecretBazaarHeal(GameMode.DOUBLE_UP),
    gold: SECRET_BAZAAR_GOLD,
    sweets: SECRET_BAZAAR_SWEETS,
    gemChance: SECRET_BAZAAR_TAILORED_GEM_CHANCE * 100,
    goldIfBenchFull: SECRET_BAZAAR_GOLD_IF_BENCH_FULL
  }

  return (
    <section className="wiki-secret-bazaar">
      <div className="my-box">
        <header>
          <h2>
            <PokemonPortrait portrait={{ index: PkmIndex[Pkm.KIRLIA] }} />{" "}
            {t("secret_bazaar.title")}
          </h2>
          <span>
            {t("stage")} {SECRET_BAZAAR_STAGE}
          </span>
        </header>
        <p>{t("secret_bazaar.wiki_hint")}</p>
      </div>
      <ul>
        {SecretBazaarStalls.filter((stall) => stall !== Pkm.SWALOT).map(
          (stall) => (
            <li key={stall} className="my-box">
              <header>
                <h2>
                  <PokemonPortrait portrait={{ index: PkmIndex[stall] }} />{" "}
                  {t(`pkm.${stall}`)}
                </h2>
              </header>
              <p className="description">
                {addIconsToDescription(
                  t(`secret_bazaar.wiki_stall.${stall}`, amounts)
                )}
              </p>
            </li>
          )
        )}
      </ul>
      <div className="my-box">
        <header>
          <h2>
            <PokemonPortrait portrait={{ index: PkmIndex[Pkm.SWALOT] }} />{" "}
            {t(`pkm.${Pkm.SWALOT}`)}
          </h2>
        </header>
        <p>{t("secret_bazaar.wiki_swalot")}</p>
        <ul>
          {SecretBazaarVisitors.map((visitor) => (
            <li key={visitor} className="wiki-secret-bazaar-visitor">
              <PokemonPortrait portrait={{ index: PkmIndex[visitor] }} />
              <div>
                <strong>{t(`pkm.${visitor}`)}</strong>
                <p className="description">
                  {addIconsToDescription(
                    t(`secret_bazaar.wiki_bag.${visitor}`, amounts)
                  )}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
