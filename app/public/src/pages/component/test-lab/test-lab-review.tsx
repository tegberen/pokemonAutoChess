import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { Ability } from "../../../../../types/enum/Ability"
import type { Pkm } from "../../../../../types/enum/Pokemon"
import { cc } from "../../utils/jsx"
import { getAbilityCasters } from "../../utils/ability-casters"
import { LocalStoreKeys, useLocalStore } from "../../utils/store"

type ReviewedAbility = Exclude<Ability, Ability.DEFAULT>
type ReviewMark = "OK" | "Fix"

// abilities whose visual travels while the damage lands at the cast
const REVIEW_BATCHES = {
  COMMON: [
    Ability.NATURAL_GIFT,
    Ability.PYRO_BALL,
    Ability.STRING_SHOT,
    Ability.WHIRLPOOL,
    Ability.HEAT_CRASH,
    Ability.HURRICANE,
    Ability.SPIRIT_SHACKLE,
    Ability.TRIPLE_ARROWS,
    Ability.PSYCHO_CUT
  ],
  UNCOMMON: [
    Ability.WISE_YAWN,
    Ability.HYPNOSIS,
    Ability.WITHDRAW,
    Ability.LAST_RESPECTS,
    Ability.ROLLOUT,
    Ability.ICE_BALL,
    Ability.PARABOLIC_CHARGE,
    Ability.SLUDGE_WAVE,
    Ability.STICKY_WEB,
    Ability.MAGNET_BOMB,
    Ability.GUNK_SHOT,
    Ability.TOXIC,
    Ability.ICY_WIND,
    Ability.EERIE_SPELL,
    Ability.SPIKY_SHIELD,
    Ability.SHELL_SIDE_ARM
  ],
  RARE: [
    Ability.COUNTER,
    Ability.SILVER_WIND,
    Ability.GRUDGE,
    Ability.SOLAR_BEAM,
    Ability.MUD_SHOT,
    Ability.WATER_PULSE,
    Ability.POLLEN_PUFF,
    Ability.HORN_LEECH,
    Ability.MOON_DREAM,
    Ability.LAVA_PLUME,
    Ability.AERIAL_ACE,
    Ability.POWDER_SNOW,
    Ability.DRILL_RUN,
    Ability.ESPER_WING,
    Ability.BONE_ARMOR
  ],
  EPIC: [
    Ability.ROCK_WRECKER,
    Ability.AQUA_TAIL,
    Ability.CEASELESS_EDGE,
    Ability.WHIRLWIND,
    Ability.NIGHT_SHADE,
    Ability.FISSURE,
    Ability.ENTANGLING_THREAD,
    Ability.SPIKES,
    Ability.HYPER_VOICE,
    Ability.DRILL_PECK,
    Ability.SHADOW_BONE
  ],
  ULTRA: [Ability.SNIPE_SHOT, Ability.TRI_ATTACK, Ability.PSYCHIC],
  UNIQUE: [
    Ability.APPLE_ACID,
    Ability.FICKLE_BEAM,
    Ability.GOLD_RUSH,
    Ability.GRUDGE_DIVE,
    Ability.JET_PUNCH,
    Ability.MAKE_IT_RAIN,
    Ability.NUTRIENTS,
    Ability.PRESENT,
    Ability.PSYCHO_SHIFT,
    Ability.SYRUP_BOMB
  ],
  PASS_4: [
    Ability.WHIRLWIND,
    Ability.HAIL,
    Ability.DOUBLE_SHOCK,
    Ability.HYPER_DRILL,
    Ability.HYPERSPACE_FURY,
    Ability.DIG,
    Ability.LUSTER_PURGE,
    Ability.MIST_BALL
  ],
  PASS_3: [
    Ability.CIRCUIT_CANNON,
    Ability.SHOCKWAVE,
    Ability.AURASPHERE,
    Ability.FLAMETHROWER,
    Ability.SUCTION_HEAL,
    Ability.ORDER_UP,
    Ability.MAGICAL_LEAF,
    Ability.VOLT_SWITCH,
    Ability.MACH_PUNCH,
    Ability.MEGA_PUNCH,
    Ability.MAWASHI_GERI,
    Ability.THUNDEROUS_KICK,
    Ability.TRIPLE_KICK,
    Ability.ARM_THRUST,
    Ability.CROSS_CHOP,
    Ability.IRON_TAIL
  ],
  PASS_2: [
    Ability.WAVE_SPLASH,
    Ability.OCTAZOOKA,
    Ability.SHADOW_BALL,
    Ability.POLTERGEIST,
    Ability.ACROBATICS,
    Ability.EGG_BOMB,
    Ability.AURA_WHEEL,
    Ability.SURF,
    Ability.STRENGTH,
    Ability.GRAV_APPLE
  ],
  LEGENDARY: [
    Ability.ACID_SPRAY,
    Ability.BLEAKWIND_STORM,
    Ability.BURNING_JEALOUSY,
    Ability.FLEUR_CANNON,
    Ability.FREEZE_SHOCK,
    Ability.ICE_BURN,
    Ability.MALIGNANT_CHAIN,
    Ability.ORIGIN_PULSE,
    Ability.PRISMATIC_LASER,
    Ability.PSYSTRIKE,
    Ability.SANDSEAR_STORM,
    Ability.SECRET_SWORD,
    Ability.SPRINGTIDE_STORM,
    Ability.WILDBOLT_STORM,
    Ability.ZAP_CANNON
  ]
} satisfies Record<string, ReviewedAbility[]>

const REVIEW_ORDER: ReviewedAbility[] = Object.values(REVIEW_BATCHES).flat()

export function TestLabReview({
  onPick
}: {
  onPick: (caster: Pkm) => void
}) {
  const { t: translate } = useTranslation()
  const t = translate as (key: string) => string
  const casters = useMemo(getAbilityCasters, [])
  const [current, setCurrent] = useState<ReviewedAbility | null>(null)
  const [marks, setMarks] = useLocalStore<
    Partial<Record<ReviewedAbility, ReviewMark>>
  >(LocalStoreKeys.TEST_LAB_REVIEW, {})

  const pick = (ability: ReviewedAbility) => {
    const caster = casters.get(ability)
    if (!caster) return
    setCurrent(ability)
    onPick(caster)
  }

  const mark = (value: ReviewMark) => {
    if (!current) return
    setMarks({ ...marks, [current]: value })
    const next = REVIEW_ORDER[REVIEW_ORDER.indexOf(current) + 1]
    if (next) pick(next)
  }

  return (
    <>
      <div className="test-lab-row">
        {(["OK", "Fix"] as const).map((value) => (
          <button
            key={value}
            className={cc(
              "bubbly test-lab-main-button",
              value === "OK" ? "green" : "red"
            )}
            disabled={!current}
            onClick={() => mark(value)}
          >
            {value}
          </button>
        ))}
      </div>
      <div className="test-lab-list">
        {Object.entries(REVIEW_BATCHES).map(([rarity, abilities]) => (
          <div className="test-lab-review-batch" key={rarity}>
            <h4>{rarity.startsWith("PASS_")
                ? `Pass ${rarity.slice(5)}`
                : t(`rarity.${rarity}`)}</h4>
            {abilities.map((ability) => (
              <button
                key={ability}
                className={cc("my-box test-lab-choice", {
                  active: ability === current
                })}
                onClick={() => pick(ability)}
              >
                <span className="test-lab-name">
                  {t(`ability.${ability}`)}
                </span>
                <span>{marks[ability]}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}
