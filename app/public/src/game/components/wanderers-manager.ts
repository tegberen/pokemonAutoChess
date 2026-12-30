import { t } from "i18next"
import type Phaser from "phaser"
import { GameObjects } from "phaser"
import {
  HALLOWEEN_GHOST_GOLD_REWARD,
  OUTLAW_GOLD_REWARD
} from "../../../../config"
import type { GuildBounty } from "../../../../config/game/guild"
import type { Wanderer } from "../../../../models/colyseus-models/wanderer"
import PokemonFactory from "../../../../models/pokemon-factory"
import { Transfer } from "../../../../types"
import {
  GamePhaseState,
  Orientation,
  PokemonActionState
} from "../../../../types/enum/Game"
import { Item, ItemsTinkatonCanCopy } from "../../../../types/enum/Item"
import { Pkm } from "../../../../types/enum/Pokemon"
import {
  TINKATON_READY,
  WandererBehavior,
  WandererType
} from "../../../../types/enum/Wanderer"
import { getBenchSize, getFreeSpaceOnBench } from "../../../../utils/board"
import { clamp } from "../../../../utils/number"
import { chance } from "../../../../utils/random"
import { DEPTH } from "../depths"
import type GameScene from "../scenes/game-scene"
import { BoardMode } from "./board-manager"
import PokemonSprite from "./pokemon"
import PokemonSpecial from "./pokemon-special"
import { EmoteBubble, SWAP_SIGN_EMOTE } from "./emote-bubble"
import { playSound, SOUNDS } from "../../pages/utils/audio"
import { transformBoardCoordinates } from "../../pages/utils/utils"

const DEFAULT_WANDERER_SPEED = 0.25
// between the board and the Tide Guardian island, above Croagunk
const GUILD_VISITOR_X = 1488
const GUILD_VISITOR_Y = 610
const GUILD_VISITOR_ENTRANCE_Y = -60
// world pixels per second, an unhurried stroll
const GUILD_VISITOR_WALK_SPEED = 110
const GUILD_VISITOR_EMOTE_DURATION = 900
const GUILD_VISITOR_OUTLINE_THICKNESS = 3
const GUILD_REWARD_POPUP_MIN_Y = 300
const GUILD_VISITOR_PAUSE_BEFORE_GREETING = 600
const GUILD_VISITOR_DIALOG_DURATION = 5000
// the last piece of arena floor right of Croagunk
const TINKATON_X = 1470
const TINKATON_Y = 746
// starts where Croagunk's drop zone ends and stops above the extra bench slot
const TINKATON_DROP_ZONE = { x: 1490, y: 707, width: 96, height: 106 }
const TINKATON_REST_TINT = 0x777777
const TINKATON_FAREWELL_DURATION = 1500
const REDUCED_MOTION =
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false

/*
List of wanderers:
- Unowns: give shard when caught
- Halloween Ghost: replaces the Unowns in October, gives gold when caught
- Croagunk and Tinkaton: stand beside the bench to trade and copy items
- Wigglytuff: waits beside the board until the Guild reward is claimed
- Others: from Gotta catch em all scribble, added to bench when caught
*/

export default class WanderersManager {
  scene: GameScene
  croagunkSprite: PokemonSpecial | null = null
  croagunkSwapSign: EmoteBubble | null = null
  tinkatonSprite: PokemonSpecial | null = null
  tinkatonRestText: Phaser.GameObjects.Text | null = null
  tinkatonDropZone: Phaser.GameObjects.Zone | null = null
  isTinkatonReady = false
  itemForgedByTinkaton: Item | null = null
  guildVisitorSprite: PokemonSpecial | null = null
  guildVisitorWalk: Phaser.Tweens.Tween | null = null
  unownCatchPositionById = new Map<string, [number, number]>()

  constructor(scene: GameScene) {
    this.scene = scene
    scene.board?.player.wanderers.forEach((wanderer) => {
      this.addWanderer(wanderer)
    })
  }

  addWanderer(wanderer: Wanderer) {
    if (this.scene.board?.mode === BoardMode.VICTORY) return
    if (wanderer.type === WandererType.UNOWN) {
      this.addWanderingUnown(wanderer)
    } else if (wanderer.type === WandererType.UNOWN_SPELL) {
      this.addSpectatingUnown(wanderer)
    } else if (wanderer.type === WandererType.CATCHABLE) {
      this.addCatchableWanderer(wanderer)
    } else if (wanderer.type === WandererType.DIALOG) {
      this.addDialogWanderer(wanderer)
    } else if (wanderer.type === WandererType.OUTLAW) {
      this.addOutlawWanderer(wanderer)
    } else if (wanderer.type === WandererType.CROAGUNK_TRADE) {
      this.addCroagunkTrader(wanderer)
    } else if (wanderer.type === WandererType.TINKATON_COPY) {
      this.addTinkaton(wanderer)
    } else if (wanderer.type === WandererType.GUILD_REWARD) {
      this.addGuildVisitor(wanderer)
    } else if (wanderer.type === WandererType.HALLOWEEN_GHOST) {
      this.addHalloweenGhostWanderer(wanderer)
    }
  }

  addHalloweenGhostWanderer(wanderer: Wanderer) {
    this.addWandererPokemonSprite({
      wanderer,
      onClick: (wanderer, sprite, pointer) => {
        this.scene.room?.send(Transfer.WANDERER_CLICKED, { id: wanderer.id })
        this.scene.displayMoneyGain(
          pointer.x,
          pointer.y,
          HALLOWEEN_GHOST_GOLD_REWARD
        )
        sprite.destroy()
        return true
      }
    })
  }

  addWanderingUnown(wanderer: Wanderer) {
    this.addWandererPokemonSprite({
      wanderer,
      onClick: (wanderer, unownSprite, pointer) => {
        this.scene.room?.send(Transfer.WANDERER_CLICKED, { id: wanderer.id })
        this.unownCatchPositionById.set(wanderer.id, [pointer.x, pointer.y])
        this.displayUnownCatch(
          [pointer.x, pointer.y],
          unownSprite.pokemon.index
        )
        unownSprite.destroy()
        return true
      }
    })
  }

  addSpectatingUnown(wanderer: Wanderer) {
    this.addWandererPokemonSprite({ wanderer })
  }

  addCatchableWanderer(wanderer: Wanderer) {
    this.addWandererPokemonSprite({
      wanderer,
      onClick: (wanderer, sprite, pointer) => {
        let caught = false
        if (this.scene.board) {
          if (getFreeSpaceOnBench(
              this.scene.board.player.board,
              getBenchSize(
                this.scene.room?.state.blessingsByPlayerId.get(
                  this.scene.board.player.id
                )?.blessings
              )
            ) > 0) {
            caught = true
            this.scene.room?.send(Transfer.WANDERER_CLICKED, {
              id: wanderer.id
            })
            sprite.destroy()
          } else {
            this.scene.board.displayText(pointer.x, pointer.y, t("full"), true)
          }
        }
        return caught
      }
    })
  }

  addOutlawWanderer(wanderer: Wanderer) {
    this.addWandererPokemonSprite({
      wanderer,
      speed: 0.4,
      onClick: (wanderer, sprite, pointer) => {
        let caught = false
        if (this.scene.board) {
          caught = true
          this.scene.room?.send(Transfer.WANDERER_CLICKED, {
            id: wanderer.id
          })
          sprite.destroy()
          this.scene.board.displayText(
            pointer.x,
            pointer.y - 40,
            t("caught"),
            true
          )
          this.scene.displayMoneyGain(pointer.x, pointer.y, OUTLAW_GOLD_REWARD)
        }
        return caught
      }
    })
  }

  addDialogWanderer(wanderer: Wanderer) {
    const sprite = new PokemonSpecial({
      scene: this.scene,
      x: -100,
      y: 350,
      name: wanderer.pkm,
      animation: PokemonActionState.WALK,
      ...getDialogsBySpecialWanderer(wanderer)
    })
    this.addWandererPokemonSprite({
      wanderer,
      existingSprite: sprite,
      onClick: (wanderer, sprite) => {
        //this.scene.room?.send(Transfer.WANDERER_CLICKED, { id: wanderer.id }) // not needed for dialog wanderers for now
        if (sprite.detail) {
          sprite.closeDetail()
        } else {
          sprite.openDetail()
          setTimeout(() => {
            sprite.closeDetail()
          }, 3000)
        }
        return false
      }
    })

    if (wanderer.pkm === Pkm.XATU && wanderer.data && this.scene.board) {
      const { chest, chestGroup } = this.scene.board.addChest(590, 450)
      setTimeout(() => {
        this.scene.board?.openChest(
          chestGroup,
          chest,
          wanderer.data.split(";") as Item[]
        )
      }, 5000)
      setTimeout(() => {
        chestGroup.destroy(true, true)
      }, 8000)
    }

    if (wanderer.pkm === Pkm.LAPRAS) {
      setTimeout(() => {
        sprite.moveManager.setSpeed(350)
        sprite.moveManager.moveTo(15 * 48, -100)
        this.scene.cameras.main.fadeOut(1000, 0, 0, 0)
        setTimeout(() => {
          this.scene.cameras.main.fadeIn(1000, 0, 0, 0)
          sprite.destroy()
        }, 1200)
      }, 9000)
    }
  }

  addWandererPokemonSprite({
    wanderer,
    onClick,
    existingSprite,
    speed = DEFAULT_WANDERER_SPEED
  }: {
    wanderer: Wanderer
    existingSprite?: PokemonSprite
    speed?: number
    onClick?: (
      wanderer: Wanderer,
      pokemon: PokemonSprite,
      pointer: Phaser.Input.Pointer
    ) => boolean
  }): PokemonSprite {
    let caught = false
    const tweens: Phaser.Tweens.Tween[] = []
    let fromLeft = chance(1 / 2)
    if (wanderer.type === WandererType.DIALOG) {
      fromLeft = true // Xatu always comes from left to right to end where the chest is
    }
    if (wanderer.type === WandererType.UNOWN_SPELL) {
      fromLeft = false // Unown spell always comes from right to left to end near Smeargle
    }
    let startX = fromLeft ? -100 : +window.innerWidth + 100,
      startY = 100 + Math.round(Math.random() * 500),
      endX = fromLeft ? +window.innerWidth + 100 : -100,
      endY = 350
    let duration = clamp(window.innerWidth / speed, 4000, 6000)

    if (wanderer.behavior === WandererBehavior.SPECTATE) {
      endX = fromLeft ? 590 : 1512
      endY =
        wanderer.type === WandererType.DIALOG ||
        wanderer.type === WandererType.UNOWN_SPELL
          ? 500
          : 300 + Math.round(Math.random() * 200)
      duration = 4000
    }

    if (wanderer.behavior === WandererBehavior.RUN_THROUGH) {
      endY = 100 + Math.round(Math.random() * 500)
    }

    const sprite =
      existingSprite ??
      new PokemonSprite(
        this.scene,
        startX,
        startY,
        PokemonFactory.createPokemonFromName(wanderer.pkm, {
          shiny: wanderer.shiny
        }),
        "wanderer",
        false,
        false
      )
    sprite.orientation = startX < endX ? Orientation.RIGHT : Orientation.LEFT
    this.scene.animationManager?.animatePokemon(
      sprite,
      PokemonActionState.WALK,
      false
    )

    const tween = this.scene.tweens.add({
      targets: sprite,
      x: endX,
      y: endY,
      ease: "Linear",
      duration,
      onComplete: () => {
        if (wanderer.behavior === WandererBehavior.SPECTATE) {
          this.scene.animationManager?.animatePokemon(
            sprite,
            PokemonActionState.IDLE,
            false
          )
          if (wanderer.type === WandererType.DIALOG) {
            sprite.openDetail()
          } else if (wanderer.type === WandererType.UNOWN_SPELL) {
            sprite.orientation = Orientation.DOWN
            this.scene.animationManager?.animatePokemon(
              sprite,
              PokemonActionState.IDLE,
              false
            )
          }
          tweens.push(
            this.scene.add.tween({
              targets: [sprite],
              ease: "linear",
              duration: 5000,
              delay: 8000,
              x: startX,
              y: startY,
              onComplete: () => {
                sprite.destroy()
              },
              onStart: () => {
                sprite.closeDetail()
                sprite.orientation = Orientation.LEFT
                this.scene.animationManager?.animatePokemon(
                  sprite,
                  PokemonActionState.WALK,
                  false
                )
              }
            })
          )
        } else {
          sprite.destroy()
        }
      }
    })
    tweens.push(tween)

    sprite.draggable = false
    sprite.sprite.setInteractive()
    sprite.sprite.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (caught || !onClick) return
      caught = onClick(wanderer, sprite, pointer)
      if (caught) tweens.forEach((tween) => tween.destroy())
    })

    return sprite
  }

  displayUnownCatch(coordinates: number[], index: string) {
    const image = this.scene.add.existing(
      new GameObjects.Image(this.scene, 0, 0, `portrait-${index}`)
        .setScale(0.5, 0.5)
        .setOrigin(0, 0)
    )
    image.setDepth(DEPTH.TEXT_MINOR)

    const container = this.scene.add.existing(
      new GameObjects.Container(
        this.scene,
        coordinates[0],
        coordinates[1] - 50,
        [image]
      )
    )

    this.scene.add.tween({
      targets: [container],
      ease: "linear",
      duration: 1500,
      delay: 0,
      alpha: {
        getStart: () => 1,
        getEnd: () => 0
      },
      y: {
        getStart: () => coordinates[1] - 50,
        getEnd: () => coordinates[1] - 110
      },
      onComplete: () => {
        container.destroy()
      }
    })
  }

  displayUnownDuplicateTickets(wandererId: string, tickets: number) {
    const catchPosition = this.unownCatchPositionById.get(wandererId)
    this.unownCatchPositionById.delete(wandererId)
    if (!catchPosition) return
    const [x, y] = catchPosition

    const icon = new GameObjects.Image(this.scene, 0, 0, "season-tickets")
      .setDisplaySize(32, 32)
      .setOrigin(0, 0.5)
    const text = new GameObjects.Text(this.scene, 36, 0, `+${tickets}`, {
      fontSize: "25px",
      fontFamily: "Verdana",
      color: "#FFFFFF",
      strokeThickness: 2,
      stroke: "#000"
    }).setOrigin(0, 0.5)
    const container = this.scene.add.existing(
      new GameObjects.Container(this.scene, x + 48, y - 30, [icon, text])
    )
    container.setDepth(DEPTH.TEXT_MAJOR)

    this.scene.add.tween({
      targets: [container],
      ease: "linear",
      duration: 1500,
      alpha: { from: 1, to: 0 },
      y: REDUCED_MOTION ? y - 30 : { from: y - 30, to: y - 90 },
      onComplete: () => container.destroy()
    })
  }

  addCroagunkTrader(wanderer: Wanderer) {
    if (this.croagunkSprite) {
      this.croagunkSprite.destroy()
      this.croagunkSprite = null
    }
    const [x, y] = transformBoardCoordinates(7.5, 0.4)
    this.croagunkSprite = new PokemonSpecial({
      scene: this.scene,
      x,
      y,
      name: Pkm.CROAGUNK,
      orientation: Orientation.DOWNLEFT,
      dialog: t("npc_dialog.croagunk_trade"),
      dialogTitle: t("npc_dialog.croagunk_trade_title")
    })
    this.croagunkSprite.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) {
        this.scene.room?.send(Transfer.CANCEL_TRADE_OFFER)
      }
    })
  }

  showCroagunkSwapSign() {
    const uid = this.scene.uid!
    const boardPlayerId = this.scene.board?.player.id
    const partnerId =
      this.scene.room?.state.players.get(uid)?.doubleUpPartnerId
    if (boardPlayerId !== uid && boardPlayerId !== partnerId) return
    if (!this.croagunkSprite) return
    this.croagunkSwapSign?.destroy()
    const sign = new EmoteBubble(this.scene, SWAP_SIGN_EMOTE, false)
    this.croagunkSwapSign = sign
    this.croagunkSprite.add(sign)
    sign.setPosition(30, -90)
    setTimeout(() => {
      if (sign.scene) sign.destroy()
    }, 3000)
  }

  removeCroagunkTrader() {
    this.croagunkSprite?.destroy()
    this.croagunkSprite = null
  }

  addTinkaton(wanderer: Wanderer) {
    this.removeTinkaton()
    this.tinkatonSprite = new PokemonSpecial({
      scene: this.scene,
      x: TINKATON_X - 24,
      y: TINKATON_Y - 24,
      name: Pkm.TINKATON,
      orientation: Orientation.DOWNLEFT,
      dialog: t("npc_dialog.tinkaton_copy"),
      dialogTitle: t("pkm.TINKATON")
    })
    this.tinkatonRestText = new GameObjects.Text(this.scene, 6, 30, "", {
      fontSize: "22px",
      fontFamily: "Jost",
      fontStyle: "bold",
      color: "#FFFFFF",
      stroke: "#000000",
      strokeThickness: 3
    }).setOrigin(0.5)
    this.tinkatonSprite.add(this.tinkatonRestText)
    const { x, y, width, height } = TINKATON_DROP_ZONE
    this.tinkatonDropZone = this.scene.add
      .zone(x, y, width, height)
      .setRectangleDropZone(width, height)
      .setName("tinkaton-copy-zone")
    this.updateTinkatonRest(wanderer.data)
    this.updateTinkatonVisibility()
  }

  updateTinkatonRest(stagesLeft: string, previousStagesLeft?: string) {
    if (!this.tinkatonSprite) return
    const isReady = stagesLeft === TINKATON_READY
    this.isTinkatonReady = isReady
    this.tinkatonRestText?.setText(isReady ? "" : stagesLeft)
    if (isReady) this.tinkatonSprite.sprite.clearTint()
    else this.tinkatonSprite.sprite.setTint(TINKATON_REST_TINT)
    if (previousStagesLeft === TINKATON_READY && !isReady) {
      this.playTinkatonForge(this.tinkatonSprite)
    }
  }

  playTinkatonForge(tinkaton: PokemonSpecial) {
    this.scene.animationManager?.animatePokemon(
      tinkaton,
      PokemonActionState.ATTACK,
      false,
      false
    )
    if (!this.itemForgedByTinkaton || !tinkaton.visible) return
    const copy = this.scene.add
      .image(
        TINKATON_X,
        TINKATON_Y - 100,
        "item",
        `${this.itemForgedByTinkaton}.png`
      )
      .setScale(0.5)
      .setDepth(DEPTH.TEXT)
    this.itemForgedByTinkaton = null
    this.scene.tweens.add({
      targets: copy,
      y: REDUCED_MOTION ? copy.y : copy.y - 60,
      alpha: { from: 1, to: 0, ease: "Cubic.easeIn" },
      duration: 1500,
      ease: "Linear",
      onComplete: () => copy.destroy()
    })
  }

  // says why on the board when Tinkaton cannot copy the item right now
  canGiveItemToTinkaton(item: Item): boolean {
    const refusal =
      this.scene.room?.state.phase !== GamePhaseState.PICK
        ? t("preparation_phase_only")
        : !ItemsTinkatonCanCopy.includes(item)
          ? t("crafted_items_and_tools_only")
          : !this.isTinkatonReady
            ? t("tinkaton_is_resting")
            : null
    if (refusal === null) {
      this.itemForgedByTinkaton = item
      return true
    }
    this.scene.board?.displayText(
      TINKATON_X,
      TINKATON_Y - 40,
      refusal.toUpperCase(),
      true
    )
    return false
  }

  setTinkatonHighlighted(item: Item, isHighlighted: boolean) {
    if (!this.tinkatonSprite) return
    if (!isHighlighted) {
      this.scene.clearHovered(this.tinkatonSprite.sprite)
    } else if (
      this.isTinkatonReady &&
      this.scene.room?.state.phase === GamePhaseState.PICK &&
      ItemsTinkatonCanCopy.includes(item)
    ) {
      this.scene.setHovered(this.tinkatonSprite.sprite, 3)
    }
  }

  // only the player's own board shows their Tinkaton, not a scouted one
  updateTinkatonVisibility() {
    const isOwnBoard = this.scene.board?.player.id === this.scene.uid
    this.tinkatonSprite?.setVisible(isOwnBoard)
    this.tinkatonDropZone?.setVisible(isOwnBoard)
  }

  removeTinkaton(hasForgedLastCopy = false) {
    const tinkaton = this.tinkatonSprite
    this.tinkatonSprite = null
    this.tinkatonRestText = null
    this.tinkatonDropZone?.destroy()
    this.tinkatonDropZone = null
    if (!tinkaton) return
    if (!hasForgedLastCopy) {
      tinkaton.destroy()
      return
    }
    tinkaton.closeDetail()
    tinkaton.disableInteractive()
    this.scene.clearHovered(tinkaton.sprite)
    this.playTinkatonForge(tinkaton)
    this.scene.time.delayedCall(TINKATON_FAREWELL_DURATION, () =>
      tinkaton.destroy()
    )
  }

  addGuildVisitor(wanderer: Wanderer) {
    this.removeGuildVisitor()
    const visitor = new PokemonSpecial({
      scene: this.scene,
      x: GUILD_VISITOR_X - 24,
      y: (REDUCED_MOTION ? GUILD_VISITOR_Y : GUILD_VISITOR_ENTRANCE_Y) - 24,
      name: wanderer.pkm,
      orientation: Orientation.DOWN,
      animation: REDUCED_MOTION
        ? PokemonActionState.IDLE
        : PokemonActionState.WALK,
      dialog: t("npc_dialog.guild_reward"),
      dialogTitle: t(`item.${wanderer.data as GuildBounty}`)
    })
    this.guildVisitorSprite = visitor
    this.updateGuildVisitorVisibility()
    if (visitor.input) visitor.input.cursor = "pointer"
    visitor.on("pointerover", () =>
      this.scene.setHovered(visitor.sprite, GUILD_VISITOR_OUTLINE_THICKNESS)
    )
    visitor.on("pointerout", () => this.scene.clearHovered(visitor.sprite))
    visitor.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (pointer.button !== 0) return
      this.haltGuildVisitorWalk(visitor)
      this.claimGuildReward(wanderer)
    })

    const greet = () => {
      if (this.guildVisitorSprite !== visitor) return
      visitor.emoteAnimation()
      visitor.openDetail()
      this.scene.time.delayedCall(GUILD_VISITOR_DIALOG_DURATION, () => {
        if (visitor.active) visitor.closeDetail()
      })
    }
    if (REDUCED_MOTION) {
      greet()
      return
    }
    this.walkGuildVisitor(visitor, GUILD_VISITOR_Y, () => {
      visitor.orientation = Orientation.DOWNLEFT
      this.scene.animationManager?.animatePokemon(
        visitor,
        PokemonActionState.IDLE,
        false
      )
      this.scene.time.delayedCall(GUILD_VISITOR_PAUSE_BEFORE_GREETING, greet)
    })
  }

  walkGuildVisitor(
    visitor: PokemonSpecial,
    destinationY: number,
    onArrival: () => void
  ) {
    visitor.orientation =
      destinationY > visitor.y ? Orientation.DOWN : Orientation.UP
    this.playGuildVisitorWalk(visitor)
    const walk = this.scene.tweens.add({
      targets: visitor,
      y: destinationY,
      duration:
        (Math.abs(destinationY - visitor.y) / GUILD_VISITOR_WALK_SPEED) * 1000,
      onComplete: () => {
        if (this.guildVisitorWalk === walk) this.guildVisitorWalk = null
        onArrival()
      }
    })
    this.guildVisitorWalk = walk
  }

  playGuildVisitorWalk(visitor: PokemonSpecial) {
    visitor.animationLocked = false
    this.scene.animationManager?.animatePokemon(
      visitor,
      PokemonActionState.WALK,
      false
    )
  }

  // a click plays the emote, which would slide along the ground mid-walk
  haltGuildVisitorWalk(visitor: PokemonSpecial) {
    const walk = this.guildVisitorWalk
    if (!walk?.isPlaying()) return
    walk.pause()
    this.scene.time.delayedCall(GUILD_VISITOR_EMOTE_DURATION, () => {
      if (this.guildVisitorSprite !== visitor) return
      this.playGuildVisitorWalk(visitor)
      walk.resume()
    })
  }

  claimGuildReward(wanderer: Wanderer) {
    const room = this.scene.room
    const visitor = this.guildVisitorSprite
    const player = this.scene.uid
      ? room?.state.players.get(this.scene.uid)
      : undefined
    if (!room || !visitor || !player) return
    const say = (label: string) =>
      this.scene.board?.displayText(visitor.x, visitor.y - 60, label, true)
    if (player.choices.length > 0) {
      say(t("guild.finish_choice_first"))
      return
    }
    room.send(Transfer.WANDERER_CLICKED, { id: wanderer.id })
    // the server keeps the visitor when the Bloom! bounty has nothing to evolve
    if (wanderer.data === Item.XERNEAS_BOUNTY) {
      this.scene.time.delayedCall(1000, () => {
        if (this.guildVisitorSprite === visitor) say(t("guild.no_evolution"))
      })
    }
  }

  removeGuildVisitor(walksAway = false) {
    const visitor = this.guildVisitorSprite
    if (!visitor) return
    this.guildVisitorSprite = null
    this.guildVisitorWalk = null
    this.scene.tweens.killTweensOf(visitor)
    visitor.closeDetail()
    const hasClaimed =
      this.scene.room?.state.guildBountyClaimedByPlayerId.get(
        this.scene.uid ?? ""
      ) === true
    if (walksAway && hasClaimed) this.celebrateGuildReward(visitor)
    if (!walksAway || REDUCED_MOTION || !visitor.visible) {
      visitor.destroy()
      return
    }
    visitor.disableInteractive()
    this.scene.clearHovered(visitor.sprite)
    this.scene.time.delayedCall(
      hasClaimed ? GUILD_VISITOR_EMOTE_DURATION : 0,
      () => {
        if (!visitor.active) return
        this.walkGuildVisitor(visitor, GUILD_VISITOR_ENTRANCE_Y, () =>
          visitor.destroy()
        )
      }
    )
  }

  celebrateGuildReward({ x, y }: PokemonSpecial) {
    playSound(SOUNDS.CAROUSEL_UNLOCK)
    // claimed early in the walk, the visitor is still at the top of the screen
    const textY = Math.max(y, GUILD_REWARD_POPUP_MIN_Y) - 60
    this.scene.board?.displayText(x, textY, t("guild.reward_claimed"), true)
    const bounty = this.scene.room?.state.guildBountyByPlayerId.get(
      this.scene.uid ?? ""
    )
    if (!bounty) return
    const icon = this.scene.add
      .image(x, textY - 98, "item", `${bounty}.png`)
      .setScale(0.5)
      .setDepth(DEPTH.TEXT)
    // same path as displayText, so the icon rides right above the words
    this.scene.tweens.add({
      targets: icon,
      y: textY - 158,
      alpha: { from: 1, to: 0, ease: "Cubic.easeIn" },
      duration: 2000,
      ease: "Linear",
      onComplete: () => icon.destroy()
    })
  }

  // only the player's own board shows their visitor, not a scouted one
  updateGuildVisitorVisibility() {
    this.guildVisitorSprite?.setVisible(
      this.scene.board?.player.id === this.scene.uid
    )
  }

  updateCroagunkItem(myOffer: string, partnerOffer: string = "") {
    if (this.croagunkSprite) {
      const dishes: Item[] = []
      if (myOffer) dishes.push(myOffer as Item)
      if (partnerOffer) dishes.push(partnerOffer as Item)
      this.croagunkSprite.updateDishes(dishes)
    }
  }

}

function getDialogsBySpecialWanderer(wanderer: Wanderer): {
  dialog?: string
  dialogTitle?: string
} {
  if (wanderer.pkm === Pkm.CHATOT) {
    return {
      dialog: t("npc_dialog.here_are_your_reward", {
        reward: `30 GOLD`
      }),
      dialogTitle: t("npc_dialog.good_job")
    }
  }
  if (wanderer.pkm === Pkm.MAGNEMITE) {
    return {
      dialog: t("npc_dialog.magnemite")
    }
  }
  if (wanderer.pkm === Pkm.MAGNEZONE) {
    return {
      dialog: t("npc_dialog.magnezone")
    }
  }
  if (wanderer.pkm === Pkm.XATU) {
    return {
      dialog: t("npc_dialog.xatu")
    }
  }
  if (wanderer.pkm === Pkm.LAPRAS) {
    return {
      dialog: t("npc_dialog.lapras")
    }
  }
  if (wanderer.pkm === Pkm.TINKATON) {
    return {
      dialog: t("npc_dialog.tinkaton")
    }
  }
  if (wanderer.pkm === Pkm.KECLEON_PURPLE) {
    return {
      dialog: t("npc_dialog.kecleon_preview"),
      dialogTitle: t("npc_dialog.kecleon")
    }
  }
  return {}
}
