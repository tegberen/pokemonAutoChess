import { GameObjects } from "phaser"
import ReactDOM from "react-dom/client"
import PokemonPortrait, {
  type PortraitOptions
} from "../../pages/component/pokemon-portrait"
import { addIconsToDescription } from "../../pages/utils/descriptions"

export class GameDialog extends GameObjects.DOMElement {
  dom: HTMLDivElement
  private root: ReactDOM.Root
  private dialogTitle?: string
  private portrait?: PortraitOptions

  constructor({
    scene,
    dialog,
    dialogTitle,
    portrait,
    extraClass
  }: {
    scene: Phaser.Scene
    dialog: string
    dialogTitle?: string
    portrait?: PortraitOptions
    extraClass?: string
  }) {
    super(scene, 0, 0)

    this.dom = document.createElement("div")
    this.dom.className = `my-container game-dialog ${extraClass ?? ""}`
    this.setElement(this.dom)
    this.root = ReactDOM.createRoot(this.dom)
    this.dialogTitle = dialogTitle
    this.portrait = portrait
    this.setDialog(dialog)
  }

  setDialog(dialog: string, portrait = this.portrait) {
    this.root.render(
      <>
        {portrait && (
          <div className="game-dialog-portrait">
            <PokemonPortrait portrait={portrait} />
          </div>
        )}
        {this.dialogTitle && (
          <div className="game-dialog-title">
            <p>{this.dialogTitle}</p>
          </div>
        )}
        <div className="game-dialog-text">{addIconsToDescription(dialog)}</div>
      </>
    )
  }
}
