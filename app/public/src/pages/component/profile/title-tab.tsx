import { type CSSProperties, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  countScholarFinishes,
  SCHOLAR_FINISHES_PER_SYNERGY,
  ScholarSynergies,
  THEME_BY_TITLE,
  TITLES_UNLOCKING_THEMES,
  type TitleUnlockingTheme
} from "../../../../../config"
import { Blessings } from "../../../../../config/game/blessings"
import { Title } from "../../../../../types"
import { PRISMATIC_ULTRA_HEROES } from "../../../../../types/enum/Blessing"
import { SynergyArray } from "../../../../../types/enum/Synergy"
import { isIn } from "../../../../../utils/array"
import { useAppDispatch, useAppSelector } from "../../../hooks"
import {
  fetchTitles,
  type ITitleStatistic
} from "../../../models/title-statistic"
import { setTitle } from "../../../stores/NetworkStore"
import { addIconsToDescription } from "../../utils/descriptions"
import { cc } from "../../utils/jsx"
import { Checkbox } from "../checkbox/checkbox"

const HIDDEN_TITLES = new Set<Title>([
  Title.COLLECTOR,
  Title.DUCHESS,
  Title.ELITE_FOUR_MEMBER,
  Title.DUKE,
  Title.ACE_TRAINER,
  Title.VANQUISHER,
  Title.DENTIST,
  Title.ARCHEOLOGIST,
  Title.BOTANIST,
  Title.BOT_BUILDER,
  Title.GYM_LEADER,
  Title.GYM_CHALLENGER,
  Title.GYM_TRAINER,
  Title.OUTSIDER
])

const EASTER_EGG_TITLES = new Set<Title>([Title.SHADY])

const JAC_TITLES = new Set<Title>([
  Title.VICTORIOUS,
  Title.FINISHER,
  Title.IKEBANA,
  Title.WHALE,
  Title.ANCIENT,
  Title.THE_SCRIBBLER,
  Title.THE_MISFIT,
  Title.CHAMPION,
  Title.SHOW_OFF,
  Title.ULTRA,
  Title.DUELIST,
  Title.HOT_STREAK,
  Title.PRIDE,
  Title.IRIDESCENT,
  Title.STARRY,
  Title.WHIMSY,
  Title.SCHOLAR,
  Title.DERPY,
  Title.ARTIST,
  Title.SHINY,
  Title.META,
  Title.SHADY,
  Title.WILD,
  Title.BEACH_BUM,
  Title.BLESSED
])

export function TitleTab({ canPickTitle }: { canPickTitle: boolean }) {
  const [showUnlocked, setShowUnlocked] = useState<boolean>(true)
  const [showUltraHeroes, setShowUltraHeroes] = useState<boolean>(false)
  const [showScholarSynergies, setShowScholarSynergies] =
    useState<boolean>(false)
  const [showBeachBumWaves, setShowBeachBumWaves] = useState<boolean>(false)
  const { t } = useTranslation()
  const dispatch = useAppDispatch()
  const user = useAppSelector((state) => state.network.profile)
  const ultraHeroesWon = user?.ultraHeroesWon ?? []
  const scholarFinishes = user?.scholarFinishes ?? []
  const tideWavePropertiesSent = user?.tideWavePropertiesSent ?? []
  const beachBumWavesSentCount = SynergyArray.filter((synergy) =>
    tideWavePropertiesSent.includes(synergy)
  ).length
  const beachBumProgressPercent =
    (beachBumWavesSentCount / SynergyArray.length) * 100
  const [titles, setTitles] = useState<ITitleStatistic[]>([])
  const visibleTitleNames = Object.values(Title).filter(
    (title) =>
      !HIDDEN_TITLES.has(title) &&
      (!EASTER_EGG_TITLES.has(title) || isIn(user?.titles ?? [], title))
  )
  const nbTitlesUnlocked = user
    ? visibleTitleNames.filter((title) => isIn(user.titles, title)).length
    : 0

  useEffect(() => {
    fetchTitles().then((res) => {
      visibleTitleNames.forEach((title) => {
        if (!res.some((t) => t.name === title)) {
          res.push({ name: title, rarity: 0 })
        }
      })
      setTitles(
        res.filter(
          (title) =>
            !HIDDEN_TITLES.has(title.name) &&
            (!EASTER_EGG_TITLES.has(title.name) ||
              isIn(user?.titles ?? [], title.name))
        )
      )
    })
  }, [])

  const renderTitle = (title: ITitleStatistic) => {
    const unlocked = user?.titles.includes(title.name) ?? false

    return (
      <li
        key={title.name}
        style={{
          background: `linear-gradient(to right, var(--color-bg-primary) 0% ${
            title.rarity * 100
          }%, var(--color-bg-secondary) ${title.rarity * 100}% 100%)`
        }}
        className={cc("my-box", {
          clickable: canPickTitle,
          unlocked,
          selected: user?.title === title.name
        })}
        onClick={() => {
          if (unlocked && canPickTitle) dispatch(setTitle(title.name))
        }}
      >
        <span className="title-name">{t(`title.${title.name}`)}</span>
        <div className="title-description">
          <p>
            {addIconsToDescription(t(`title_description.${title.name}`))}
            {title.name === Title.ULTRA && (
              <button
                type="button"
                className={cc("title-ultra-toggle", {
                  open: showUltraHeroes
                })}
                onClick={(event) => {
                  event.stopPropagation()
                  setShowUltraHeroes(!showUltraHeroes)
                }}
              >
                ^
              </button>
            )}
            {title.name === Title.SCHOLAR && (
              <button
                type="button"
                className={cc("title-ultra-toggle", {
                  open: showScholarSynergies
                })}
                onClick={(event) => {
                  event.stopPropagation()
                  setShowScholarSynergies(!showScholarSynergies)
                }}
              >
                ^
              </button>
            )}
            {title.name === Title.BEACH_BUM && (
              <button
                type="button"
                className={cc("title-ultra-toggle", {
                  open: showBeachBumWaves
                })}
                onClick={(event) => {
                  event.stopPropagation()
                  setShowBeachBumWaves(!showBeachBumWaves)
                }}
              >
                ^
              </button>
            )}
          </p>
          {title.name === Title.BEACH_BUM && showBeachBumWaves && (
            <>
              <div
                className="title-beach-bum-progress"
                style={
                  {
                    "--beach-bum-progress": `${beachBumProgressPercent}%`
                  } as CSSProperties
                }
              >
                <div className="title-beach-bum-lane">
                  <div className="title-beach-bum-track">
                    <div className="title-beach-bum-fill" />
                  </div>
                  <img
                    className="title-beach-bum-surfer"
                    src="/assets/titles/beach-bum-surfer.png"
                    alt=""
                    width="47"
                    height="46"
                  />
                </div>
                <span className="title-beach-bum-count">
                  {beachBumWavesSentCount}/{SynergyArray.length}
                </span>
              </div>
              <div className="title-ultra-heroes">
                {SynergyArray.map((synergy) => {
                  const waveName = t(`tide_guardian.prefix.${synergy}`)
                  return (
                    <img
                      key={synergy}
                      src={`/assets/types/${synergy}.svg`}
                      alt={waveName}
                      title={waveName}
                      width="32"
                      height="32"
                      className={cc({
                        won: tideWavePropertiesSent.includes(synergy)
                      })}
                    />
                  )
                })}
              </div>
            </>
          )}
          {title.name === Title.SCHOLAR && showScholarSynergies && (
            <div className="title-ultra-heroes">
              <span>
                {scholarFinishes.length}/
                {ScholarSynergies.length * SCHOLAR_FINISHES_PER_SYNERGY}
              </span>
              {ScholarSynergies.map((synergy) => {
                const finishes = countScholarFinishes(scholarFinishes, synergy)
                const synergyName = t(`synergy.${synergy}`)
                const progress = `${finishes}/${SCHOLAR_FINISHES_PER_SYNERGY}`
                return (
                  <span
                    key={synergy}
                    className="title-scholar-synergy"
                    title={`${synergyName} ${progress}`}
                  >
                    <img
                      src={`/assets/types/${synergy}.svg`}
                      alt={synergyName}
                      width="32"
                      height="32"
                      className={cc({
                        won: finishes >= SCHOLAR_FINISHES_PER_SYNERGY
                      })}
                    />
                    <small>{finishes}</small>
                  </span>
                )
              })}
            </div>
          )}
          {title.name === Title.ULTRA && showUltraHeroes && (
            <div className="title-ultra-heroes">
              <span>
                {
                  PRISMATIC_ULTRA_HEROES.filter((hero) =>
                    isIn(ultraHeroesWon, hero)
                  ).length
                }
                /{PRISMATIC_ULTRA_HEROES.length}
              </span>
              {PRISMATIC_ULTRA_HEROES.map((hero) => (
                <img
                  key={hero}
                  src={`/assets/blessings/${Blessings[hero].icon}.svg`}
                  alt={t(`blessing.${hero}.name`)}
                  title={t(`blessing.${hero}.name`)}
                  width="32"
                  height="32"
                  className={cc({ won: isIn(ultraHeroesWon, hero) })}
                />
              ))}
            </div>
          )}
          {isIn(TITLES_UNLOCKING_THEMES, title.name) && (
            <p>
              <img src="/assets/ui/palette.svg" height="24" width="24" />{" "}
              {t("profile.progress.unlocks_theme", {
                theme: t(
                  `theme.${THEME_BY_TITLE[title.name as TitleUnlockingTheme]}`
                )
              })}
            </p>
          )}
        </div>
        <span className="title-rarity">
          {(title.rarity * 100).toFixed(3)}%
        </span>
      </li>
    )
  }

  const sortedTitles = [...titles].sort((a, b) =>
    t(`title.${a.name}`).localeCompare(t(`title.${b.name}`))
  )
  const titleGroups = [
    {
      key: "jac",
      label: t("profile.titles.jac", { defaultValue: "JAC Titles" }),
      hint: t("profile.titles.jac_hint", {
        defaultValue: "Special titles from community events and challenges"
      }),
      titles: sortedTitles.filter(
        (title) =>
          JAC_TITLES.has(title.name) &&
          (showUnlocked || user?.titles.includes(title.name) === true)
      )
    },
    {
      key: "unlocked",
      label: t("profile.titles.unlocked", { defaultValue: "Unlocked Titles" }),
      hint: t("profile.titles.unlocked_hint", {
        defaultValue: "Ready to equip"
      }),
      titles: sortedTitles.filter(
        (title) =>
          !JAC_TITLES.has(title.name) && user?.titles.includes(title.name)
      )
    },
    {
      key: "locked",
      label: t("profile.titles.locked", { defaultValue: "Locked Titles" }),
      hint: t("profile.titles.locked_hint", {
        defaultValue: "Complete their challenge to unlock them"
      }),
      titles: showUnlocked
        ? sortedTitles.filter(
            (title) =>
              !JAC_TITLES.has(title.name) && !user?.titles.includes(title.name)
          )
        : []
    }
  ]

  return user && titles ? (
    <div className="title-tab">
      <div className="title-tab-toolbar">
        <Checkbox
          checked={showUnlocked}
          onToggle={setShowUnlocked}
          label={t("toggle_locked")}
          isDark
        />
        <p>
          {t("profile.progress.titles_unlocked", {
            count: nbTitlesUnlocked,
            total: visibleTitleNames.length
          })}
        </p>
      </div>
      {canPickTitle && (
        <ul className="titles title-current">
          <li
            key="no-title"
            className={cc("clickable", "my-box", {
              unlocked: true,
              selected: user.title === ""
            })}
            onClick={() => dispatch(setTitle(""))}
          >
            <span className="title-name">{t("title.no_title")}</span>
            <span className="title-description">
              {t("profile.titles.clear_hint", {
                defaultValue: "Display your name without a title"
              })}
            </span>
          </li>
        </ul>
      )}
      {titleGroups.map(
        (group) =>
          group.titles.length > 0 && (
            <section className={`title-group title-group-${group.key}`} key={group.key}>
              <header>
                <div>
                  <h3>{group.label}</h3>
                  <p>{group.hint}</p>
                </div>
                <span className="title-group-count">{group.titles.length}</span>
              </header>
              <ul className="titles">{group.titles.map(renderTitle)}</ul>
            </section>
          )
      )}
    </div>
  ) : null
}
