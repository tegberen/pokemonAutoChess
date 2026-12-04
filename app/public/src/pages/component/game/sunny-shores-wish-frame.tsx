import {
  type ReactNode,
  type SVGProps,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from "react"
import { getActiveSeason } from "../../../../../config/game/season"
import { BlessingTier } from "../../../../../types/enum/Blessing"
import { cc } from "../../utils/jsx"

export type SunnyShoresWishFrameKind = "lifebuoy" | "porthole"

const SUNNY_SHORES_SEASON_ID = "2026-12"

// read from the choice id rather than rolled, so a reconnect keeps the frame
export function getSunnyShoresWishFrameKind(
  choiceId: string
): SunnyShoresWishFrameKind | null {
  const preview = new URLSearchParams(window.location.search).get("wishFrame")
  if (preview === "lifebuoy" || preview === "porthole") return preview
  if (getActiveSeason()?.id !== SUNNY_SHORES_SEASON_ID) return null
  let characterSum = 0
  for (const character of choiceId) characterSum += character.charCodeAt(0)
  return characterSum % 2 === 0 ? "lifebuoy" : "porthole"
}

const SOCKET_ICON_SIZE = 48

const OUTLINE = "#2d334b"
const CORAL = "#e8604f"
const CORAL_SHADE = "#b8443a"
const HULL_WHITE = "#f4f7fc"
const FOAM = "#d2ecef"
const ROPE_TAN = "#b9915a"
const ROPE_TWIST = "#6b4a22"
const ROPE_LIGHT = "#dcbd85"
const ROPE_SHADE = "#8f6c3b"
const RAINBOW = [
  "#e58ee5",
  "#927fff",
  "#41bfcc",
  "#3bc95e",
  "#e6cb49",
  "#e53b3b"
]
const RAINBOW_RUN = 24
const PRISM_PERIOD = 72
const BOLT_HIGHLIGHT = "#ffffff"

type Point = [number, number]
type Box = { x: number; y: number; w: number; h: number; r: number }
type Tones = { lit: string; base: string; shade: string }

const round = (value: number) => Math.round(value * 100) / 100
const pointText = (point: Point) => `${round(point[0])},${round(point[1])}`

export function SunnyShoresWishFrame(props: {
  kind: SunnyShoresWishFrameKind
  tier: BlessingTier
  icon: string
  iconIsFlipping: boolean
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const prismId = `sunny-shores-prism-${useId().replace(/[^\w-]/g, "")}`
  const [card, setCard] = useState({ left: 0, top: 0, width: 0, height: 0 })

  // the frame is drawn beside the card, since the card clips its children
  useLayoutEffect(() => {
    const cardElement = rootRef.current?.previousElementSibling
    if (!(cardElement instanceof HTMLElement)) return
    const measure = () =>
      setCard({
        left: cardElement.offsetLeft,
        top: cardElement.offsetTop,
        width: cardElement.offsetWidth,
        height: cardElement.offsetHeight
      })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(cardElement)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      svgRef.current?.pauseAnimations()
    }
  }, [card.width > 0])

  const socketCentre: Point =
    props.kind === "lifebuoy" ? [card.width / 2, 0] : [card.width / 2, -2]

  return (
    <div
      ref={rootRef}
      className={cc(
        "sunny-shores-wish-frame",
        `blessing-tier-${props.tier.toLowerCase()}`
      )}
      style={{
        left: card.left,
        top: card.top,
        width: card.width,
        height: card.height
      }}
    >
      {card.width > 0 && (
        <svg
          ref={svgRef}
          width={card.width}
          height={card.height}
          viewBox={`0 0 ${card.width} ${card.height}`}
        >
          {props.kind === "porthole" &&
            props.tier === BlessingTier.PRISMATIC && (
              <PrismGradient id={prismId} />
            )}
          {props.kind === "lifebuoy" ? (
            <LifebuoyFrame
              width={card.width}
              height={card.height}
              centre={socketCentre}
              tier={props.tier}
            />
          ) : (
            <PortholeFrame
              width={card.width}
              height={card.height}
              centre={socketCentre}
              tier={props.tier}
              prismFill={`url(#${prismId})`}
              maskId={`${prismId}-brackets`}
            />
          )}
        </svg>
      )}
      <img
        key={props.icon}
        className={cc("sunny-shores-wish-icon", {
          "blessing-body-flip": props.iconIsFlipping
        })}
        src={`/assets/blessings/${props.icon}.svg`}
        alt=""
        width={SOCKET_ICON_SIZE}
        height={SOCKET_ICON_SIZE}
        style={{
          left: socketCentre[0] - SOCKET_ICON_SIZE / 2,
          top: socketCentre[1] - SOCKET_ICON_SIZE / 2
        }}
      />
    </div>
  )
}

function PrismGradient(props: { id: string }) {
  return (
    <defs>
      <linearGradient
        id={props.id}
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1="0"
        x2={PRISM_PERIOD}
        y2={PRISM_PERIOD}
        spreadMethod="repeat"
      >
        {RAINBOW.flatMap((colour, index) => [
          <stop
            key={`${colour}-from`}
            offset={index / RAINBOW.length}
            stopColor={colour}
          />,
          <stop
            key={`${colour}-to`}
            offset={(index + 1) / RAINBOW.length}
            stopColor={colour}
          />
        ])}
        <animateTransform
          attributeName="gradientTransform"
          type="translate"
          from="0 0"
          to={`${PRISM_PERIOD} ${PRISM_PERIOD}`}
          dur="4s"
          repeatCount="indefinite"
        />
      </linearGradient>
    </defs>
  )
}

function SocketGlass(props: { centre: Point; radius: number }) {
  const [cx, cy] = props.centre
  return (
    <>
      <circle
        cx={cx}
        cy={cy}
        r={props.radius}
        className="sunny-shores-socket-tint"
      />
      <circle
        cx={cx}
        cy={cy}
        r={props.radius}
        fill={OUTLINE}
        fillOpacity={0.65}
        stroke={OUTLINE}
        strokeWidth={3}
      />
    </>
  )
}

function roundedRectSampler(box: Box) {
  const straightTop = box.w - 2 * box.r
  const straightSide = box.h - 2 * box.r
  const cornerArc = (Math.PI / 2) * box.r
  type Segment =
    | { length: number; from: Point; direction: Point }
    | { length: number; centre: Point; startAngle: number }
  const segments: Segment[] = [
    {
      length: straightTop,
      from: [box.x + box.r, box.y],
      direction: [1, 0]
    },
    {
      length: cornerArc,
      centre: [box.x + box.w - box.r, box.y + box.r],
      startAngle: -Math.PI / 2
    },
    {
      length: straightSide,
      from: [box.x + box.w, box.y + box.r],
      direction: [0, 1]
    },
    {
      length: cornerArc,
      centre: [box.x + box.w - box.r, box.y + box.h - box.r],
      startAngle: 0
    },
    {
      length: straightTop,
      from: [box.x + box.w - box.r, box.y + box.h],
      direction: [-1, 0]
    },
    {
      length: cornerArc,
      centre: [box.x + box.r, box.y + box.h - box.r],
      startAngle: Math.PI / 2
    },
    {
      length: straightSide,
      from: [box.x, box.y + box.h - box.r],
      direction: [0, -1]
    },
    {
      length: cornerArc,
      centre: [box.x + box.r, box.y + box.r],
      startAngle: Math.PI
    }
  ]
  const length = segments.reduce((total, segment) => total + segment.length, 0)
  const pointAt = (distance: number) => {
    let remaining = distance
    for (const segment of segments) {
      if (remaining <= segment.length) {
        if ("direction" in segment) {
          const [dx, dy] = segment.direction
          return {
            point: [
              segment.from[0] + dx * remaining,
              segment.from[1] + dy * remaining
            ] as Point,
            tangent: segment.direction
          }
        }
        const angle = segment.startAngle + remaining / box.r
        return {
          point: [
            segment.centre[0] + box.r * Math.cos(angle),
            segment.centre[1] + box.r * Math.sin(angle)
          ] as Point,
          tangent: [-Math.sin(angle), Math.cos(angle)] as Point
        }
      }
      remaining -= segment.length
    }
    return { point: [box.x + box.r, box.y] as Point, tangent: [1, 0] as Point }
  }
  return { length, pointAt }
}

function ropeStrandPaths(box: Box) {
  const rail = roundedRectSampler(box)
  const strandCount = Math.round(rail.length / 6.5)
  const strandStep = rail.length / strandCount
  const along = 2.6
  const across = 3.4
  const strands: string[] = []
  const highlights: string[] = []
  for (let index = 0; index < strandCount; index++) {
    const {
      point: [x, y],
      tangent: [ux, uy]
    } = rail.pointAt(index * strandStep)
    const [outwardX, outwardY] = [uy, -ux]
    const from: Point = [
      x - ux * along + outwardX * across,
      y - uy * along + outwardY * across
    ]
    const to: Point = [
      x + ux * along - outwardX * across,
      y + uy * along - outwardY * across
    ]
    const highlightPoint = (weight: number): Point => [
      from[0] * (1 - weight) + to[0] * weight + outwardX * 0.9,
      from[1] * (1 - weight) + to[1] * weight + outwardY * 0.9
    ]
    strands.push(`M${pointText(from)}L${pointText(to)}`)
    highlights.push(
      `M${pointText(highlightPoint(0.25))}L${pointText(highlightPoint(0.65))}`
    )
  }
  return { strands: strands.join(""), highlights: highlights.join("") }
}

function RainbowCircle(props: {
  centre: Point
  radius: number
  strokeWidth: number
}) {
  const cycle = RAINBOW_RUN * RAINBOW.length
  const circumference = 2 * Math.PI * props.radius
  const pathLength = Math.max(1, Math.round(circumference / cycle)) * cycle
  return (
    <>
      {RAINBOW.map((colour, index) => {
        const start = -index * RAINBOW_RUN
        return (
          <circle
            key={colour}
            cx={props.centre[0]}
            cy={props.centre[1]}
            r={props.radius}
            pathLength={pathLength}
            fill="none"
            stroke={colour}
            strokeWidth={props.strokeWidth}
            strokeDasharray={`${RAINBOW_RUN} ${cycle - RAINBOW_RUN}`}
            strokeDashoffset={start}
          >
            <animate
              attributeName="stroke-dashoffset"
              from={start}
              to={start - cycle}
              dur="4s"
              repeatCount="indefinite"
            />
          </circle>
        )
      })}
    </>
  )
}

const LIFEBUOY_TIER_COLOURS: Record<BlessingTier, string> = {
  [BlessingTier.SILVER]: "#e6ecf5",
  [BlessingTier.GOLD]: "#ffd95a",
  [BlessingTier.PRISMATIC]: ""
}

function LifebuoyFrame(props: {
  width: number
  height: number
  centre: Point
  tier: BlessingTier
}) {
  const box: Box = { x: 0, y: 0, w: props.width, h: props.height, r: 24 }
  const [cx, cy] = props.centre
  const isPrismatic = props.tier === BlessingTier.PRISMATIC
  const tierColour = LIFEBUOY_TIER_COLOURS[props.tier]
  const ring = 2 * Math.PI * 48
  const rope = ropeStrandPaths(box)
  const railRect = (stroke: string, strokeWidth: number) => (
    <rect
      x={box.x}
      y={box.y}
      width={box.w}
      height={box.h}
      rx={box.r}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
  )
  const strandPath = (d: string, stroke: string, strokeWidth: number) => (
    <path
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  )
  const ringCircle = (radius: number, stroke: string, strokeWidth: number) => (
    <circle
      cx={cx}
      cy={cy}
      r={radius}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
  )
  return (
    <>
      {railRect(OUTLINE, 16)}
      {railRect(ROPE_SHADE, 11)}
      {strandPath(rope.strands, ROPE_TWIST, 7)}
      {strandPath(rope.strands, ROPE_TAN, 4.6)}
      {strandPath(rope.highlights, ROPE_LIGHT, 1.6)}
      {ringCircle(64, OUTLINE, 8)}
      {isPrismatic ? (
        <RainbowCircle centre={props.centre} radius={64} strokeWidth={4} />
      ) : (
        ringCircle(64, tierColour, 4)
      )}
      {ringCircle(48, OUTLINE, 32)}
      {ringCircle(48, CORAL, 25)}
      <circle
        cx={cx}
        cy={cy}
        r={48}
        fill="none"
        stroke={HULL_WHITE}
        strokeWidth={25}
        strokeDasharray={`${ring / 8} ${ring / 8}`}
        strokeDashoffset={ring / 16}
      />
      {ringCircle(38, CORAL_SHADE, 3)}
      {[22.5, 112.5, 202.5, 292.5].map((angle, index) => (
        <rect
          key={angle}
          x={cx - 4}
          y={cy - 65}
          width={8}
          height={34}
          rx={2}
          fill={
            isPrismatic ? RAINBOW[(index + 2) % RAINBOW.length] : tierColour
          }
          stroke={OUTLINE}
          strokeWidth={2.5}
          transform={`rotate(${angle} ${cx} ${cy})`}
        />
      ))}
      <SocketGlass centre={props.centre} radius={35} />
    </>
  )
}

const PORTHOLE_METALS: Record<BlessingTier, Tones> = {
  [BlessingTier.SILVER]: {
    lit: "#ffffff",
    base: "#c3cddf",
    shade: "#61738a"
  },
  [BlessingTier.GOLD]: {
    lit: "#ffd95a",
    base: "#ffc107",
    shade: "#c9a000"
  },
  [BlessingTier.PRISMATIC]: {
    lit: "#ffffff",
    base: "",
    shade: "#927fff"
  }
}

const HULL_TONES: Record<BlessingTier, Tones> = {
  [BlessingTier.SILVER]: { lit: "#ffffff", base: "#c3cddf", shade: "#61738a" },
  [BlessingTier.GOLD]: { lit: "#ffd95a", base: "#ffc107", shade: "#c9a000" },
  [BlessingTier.PRISMATIC]: {
    lit: "#ffffff",
    base: "#c8c6f2",
    shade: "#6c69a8"
  }
}

const FLAG_TONES = [
  { lit: CORAL, shade: CORAL_SHADE },
  { lit: "#ffffff", shade: "#c3cddf" }
]

function roundedRectHalves(box: Box) {
  const { x, y, w, h, r } = box
  const k = Math.SQRT1_2
  const bottomLeft = `${round(x + r - r * k)},${round(y + h - r + r * k)}`
  const topRight = `${round(x + w - r + r * k)},${round(y + r - r * k)}`
  const lit =
    `M${bottomLeft} A${r},${r} 0 0 1 ${x},${y + h - r} L${x},${y + r} ` +
    `A${r},${r} 0 0 1 ${x + r},${y} L${x + w - r},${y} ` +
    `A${r},${r} 0 0 1 ${topRight}`
  const shaded =
    `M${topRight} A${r},${r} 0 0 1 ${x + w},${y + r} ` +
    `L${x + w},${y + h - r} A${r},${r} 0 0 1 ${x + w - r},${y + h} ` +
    `L${x + r},${y + h} A${r},${r} 0 0 1 ${bottomLeft}`
  return [lit, shaded]
}

function Bunting(props: { from: Point; to: Point; flagPositions: number[] }) {
  const { from, to } = props
  const control: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 10]
  const pointAt = (t: number): Point => [
    (1 - t) ** 2 * from[0] + 2 * (1 - t) * t * control[0] + t ** 2 * to[0],
    (1 - t) ** 2 * from[1] + 2 * (1 - t) * t * control[1] + t ** 2 * to[1]
  ]
  const tangentAt = (t: number): Point => {
    const [dx, dy] = [0, 1].map(
      (axis) =>
        2 * (1 - t) * (control[axis] - from[axis]) +
        2 * t * (to[axis] - control[axis])
    )
    const length = Math.hypot(dx, dy)
    return [dx / length, dy / length]
  }
  const cord = `M${pointText(from)} Q${pointText(control)} ${pointText(to)}`
  const points = (list: Point[]) => list.map(pointText).join(" ")
  return (
    <>
      {props.flagPositions.map((t, index) => {
        const [px, py] = pointAt(t)
        const [ux, uy] = tangentAt(t)
        const [nx, ny] = [-uy, ux]
        const halfWidth = 8
        const hemDepth = 3.5
        const left: Point = [px - ux * halfWidth, py - uy * halfWidth]
        const right: Point = [px + ux * halfWidth, py + uy * halfWidth]
        const tip: Point = [px + nx * 20, py + ny * 20]
        const tones = FLAG_TONES[index % FLAG_TONES.length]
        return (
          <g key={t}>
            <polygon points={points([left, [px, py], tip])} fill={tones.lit} />
            <polygon
              points={points([[px, py], right, tip])}
              fill={tones.shade}
            />
            <polygon
              points={points([
                left,
                right,
                [right[0] + nx * hemDepth, right[1] + ny * hemDepth],
                [left[0] + nx * hemDepth, left[1] + ny * hemDepth]
              ])}
              fill={tones.shade}
            />
            <polygon
              points={points([left, right, tip])}
              fill="none"
              stroke={OUTLINE}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
          </g>
        )
      })}
      <path
        d={cord}
        fill="none"
        stroke={OUTLINE}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
      <path
        d={cord}
        fill="none"
        stroke={ROPE_TAN}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <path
        d={cord}
        fill="none"
        stroke={ROPE_TWIST}
        strokeWidth={2.5}
        strokeDasharray="1.5 2.5"
      />
    </>
  )
}

function PortholeRing(props: {
  centre: Point
  tier: BlessingTier
  prismFill: string
}) {
  const [cx, cy] = props.centre
  const metal = {
    ...PORTHOLE_METALS[props.tier],
    ...(props.tier === BlessingTier.PRISMATIC && { base: props.prismFill })
  }
  const partialArc = (
    radius: number,
    strokeWidth: number,
    stroke: string,
    startDegrees: number,
    sweepDegrees = 180,
    linecap: "butt" | "round" = "butt"
  ) => {
    const circumference = 2 * Math.PI * radius
    const sweepLength = (circumference * sweepDegrees) / 360
    return (
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap={linecap}
        strokeDasharray={`${sweepLength} ${circumference}`}
        strokeDashoffset={(-circumference * startDegrees) / 360}
      />
    )
  }
  const domedBolt = (x: number, y: number, radius: number) => (
    <g key={`${x},${y}`}>
      <circle
        cx={x}
        cy={y}
        r={radius}
        fill={metal.shade}
        stroke={OUTLINE}
        strokeWidth={1.6}
      />
      <circle
        cx={x - radius * 0.18}
        cy={y - radius * 0.18}
        r={radius * 0.68}
        fill={metal.base}
      />
      <circle
        cx={x - radius * 0.36}
        cy={y - radius * 0.36}
        r={radius * 0.3}
        fill={BOLT_HIGHLIGHT}
      />
    </g>
  )
  const barrelX = cx - 66
  const hingeLeaf = (y: number) => (
    <g key={`leaf-${y}`}>
      <rect
        x={barrelX + 6}
        y={y - 4}
        width={16}
        height={8}
        fill={metal.base}
        stroke={OUTLINE}
        strokeWidth={2.5}
      />
      <rect
        x={barrelX + 8}
        y={y - 2.5}
        width={12}
        height={2}
        fill={metal.lit}
      />
    </g>
  )
  const hingeKnuckle = (y: number, height: number) => (
    <g key={`knuckle-${y}`}>
      <rect
        x={barrelX - 7}
        y={y}
        width={14}
        height={height}
        rx={3}
        fill={metal.base}
        stroke={OUTLINE}
        strokeWidth={2.5}
      />
      <rect
        x={barrelX - 5}
        y={y + 2}
        width={3}
        height={height - 4}
        fill={metal.lit}
      />
      <rect
        x={barrelX + 2}
        y={y + 2}
        width={3}
        height={height - 4}
        fill={metal.shade}
      />
    </g>
  )
  const wingNutX = cx + 60
  return (
    <>
      {hingeLeaf(cy - 20)}
      {hingeLeaf(cy + 20)}
      {hingeKnuckle(cy - 32, 22)}
      {hingeKnuckle(cy - 10, 20)}
      {hingeKnuckle(cy + 10, 22)}
      <circle
        cx={cx}
        cy={cy}
        r={57}
        fill={metal.base}
        stroke={OUTLINE}
        strokeWidth={4}
      />
      {partialArc(54.5, 2.5, metal.lit, 135)}
      {partialArc(54.5, 2.5, metal.shade, 315)}
      <circle
        cx={cx}
        cy={cy}
        r={46}
        fill="none"
        stroke={OUTLINE}
        strokeWidth={2.5}
      />
      {partialArc(44, 3, metal.lit, 135)}
      {partialArc(44, 3, metal.shade, 315)}
      <circle
        cx={cx}
        cy={cy}
        r={40.5}
        fill="none"
        stroke={metal.shade}
        strokeWidth={2}
      />
      <SocketGlass centre={props.centre} radius={37} />
      {partialArc(34.5, 3, OUTLINE, 135)}
      {partialArc(28, 4, FOAM, 200, 42, "round")}
      {Array.from({ length: 6 }, (_, index) => {
        const angle = ((30 + index * 60) * Math.PI) / 180
        return domedBolt(
          cx + Math.cos(angle) * 52,
          cy + Math.sin(angle) * 52,
          4
        )
      })}
      <rect
        x={wingNutX - 7}
        y={cy - 8}
        width={14}
        height={16}
        rx={2}
        fill={metal.shade}
        stroke={OUTLINE}
        strokeWidth={2.5}
      />
      <rect
        x={wingNutX - 13}
        y={cy - 3.5}
        width={26}
        height={7}
        rx={3.5}
        fill={metal.base}
        stroke={OUTLINE}
        strokeWidth={2.5}
      />
      <rect
        x={wingNutX - 11}
        y={cy - 2.2}
        width={7}
        height={1.8}
        fill={metal.lit}
      />
      <circle
        cx={wingNutX}
        cy={cy}
        r={5}
        fill={metal.base}
        stroke={OUTLINE}
        strokeWidth={2.5}
      />
      <rect
        x={wingNutX - 2.5}
        y={cy - 2.5}
        width={2.5}
        height={2}
        fill={BOLT_HIGHLIGHT}
      />
    </>
  )
}

function PortholeFrame(props: {
  width: number
  height: number
  centre: Point
  tier: BlessingTier
  prismFill: string
  maskId: string
}) {
  const box: Box = { x: 0, y: 0, w: props.width, h: props.height, r: 16 }
  const [cx, cy] = props.centre
  const hull = HULL_TONES[props.tier]
  const insetBox = (offset: number): Box => ({
    x: box.x - offset,
    y: box.y - offset,
    w: box.w + 2 * offset,
    h: box.h + 2 * offset,
    r: box.r + offset
  })
  const rectOf = (
    outlineBox: Box,
    stroke: string,
    strokeWidth: number,
    extra: SVGProps<SVGRectElement> = {}
  ) => (
    <rect
      x={outlineBox.x}
      y={outlineBox.y}
      width={outlineBox.w}
      height={outlineBox.h}
      rx={outlineBox.r}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      {...extra}
    />
  )
  const bevel = (
    offset: number,
    strokeWidth: number,
    topLeftColour: string,
    bottomRightColour: string
  ): ReactNode => {
    const [lit, shaded] = roundedRectHalves(insetBox(offset))
    return (
      <>
        <path
          d={lit}
          fill="none"
          stroke={topLeftColour}
          strokeWidth={strokeWidth}
        />
        <path
          d={shaded}
          fill="none"
          stroke={bottomRightColour}
          strokeWidth={strokeWidth}
        />
      </>
    )
  }
  const cornerEye: Point = [
    box.x + box.r - box.r * Math.SQRT1_2,
    box.y + box.r - box.r * Math.SQRT1_2
  ]
  const boltOnRing = (angleDegrees: number): Point => [
    cx + Math.cos((angleDegrees * Math.PI) / 180) * 52,
    cy + Math.sin((angleDegrees * Math.PI) / 180) * 52
  ]
  const quarterArc = (Math.PI * box.r) / 2
  const topRun = box.w - 2 * box.r + quarterArc
  const sideRun = box.h - 2 * box.r + quarterArc
  const perimeter = 2 * topRun + 2 * sideRun
  const bracketLength = 26
  const bracketStroke = (
    strokeWidth: number,
    stroke: string,
    endInset = 0
  ) => {
    const length = bracketLength - 2 * endInset
    const dashes = [
      length,
      sideRun - length,
      length,
      topRun - length,
      length,
      sideRun - length,
      length,
      topRun - length
    ].join(" ")
    const start = box.w - 2 * box.r + quarterArc / 2 - length / 2
    return rectOf(box, stroke, strokeWidth, {
      pathLength: perimeter,
      strokeDasharray: dashes,
      strokeDashoffset: -start
    })
  }
  return (
    <>
      {rectOf(box, OUTLINE, 22)}
      {rectOf(box, hull.base, 18)}
      {bevel(6.5, 4, hull.lit, hull.shade)}
      {bevel(-2, 1.5, OUTLINE, OUTLINE)}
      {bevel(-6.5, 4, hull.shade, hull.lit)}
      {rectOf({ ...insetBox(-13), r: 6 }, CORAL, 3)}
      <Bunting
        from={cornerEye}
        to={boltOnRing(150)}
        flagPositions={[0.22, 0.42, 0.62]}
      />
      <Bunting
        from={boltOnRing(30)}
        to={[box.x + box.w - (cornerEye[0] - box.x), cornerEye[1]]}
        flagPositions={[0.38, 0.58, 0.78]}
      />
      <mask
        id={props.maskId}
        maskUnits="userSpaceOnUse"
        x={box.x - 20}
        y={box.y - 20}
        width={box.w + 40}
        height={box.h + 40}
      >
        {bracketStroke(22, "#ffffff", 1.5)}
      </mask>
      {bracketStroke(26, OUTLINE)}
      <g mask={`url(#${props.maskId})`}>
        {rectOf(box, hull.base, 22)}
        {rectOf(insetBox(8), hull.lit, 6)}
        {rectOf(insetBox(-8), hull.shade, 6)}
      </g>
      <PortholeRing
        centre={props.centre}
        tier={props.tier}
        prismFill={props.prismFill}
      />
    </>
  )
}
