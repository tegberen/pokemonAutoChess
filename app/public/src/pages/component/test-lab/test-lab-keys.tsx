import { preference } from "../../../preferences"
import { Modal } from "../modal/modal"

const KEYS: [string[], string][] = [
  [["H", "J", "K", "L"], "Move over both boards (arrows work too)"],
  [["F", "/"], "Open the search, Enter adds at the cursor or gives the item"],
  [["Ctrl+J", "Ctrl+K"], "Down and up in the search list (arrows work too)"],
  [["Esc"], "Leave the search, cancel a move or unselect"],
  [["X"], "Remove the unit"],
  [["Right click"], "Remove an item or a Wish on the left"],
  [["Space", "Enter", "M"], "Pick up the unit, again to drop it"],
  [["U"], "Undo"],
  [["E"], "Edit this board in the Team Planner"],
  [["Enter"], "In the Team Planner, write your changes to the board"],
  [["S"], "In the Team Planner, snapshot the board shown in the lab"],
  [["Tab"], "Switch sides, also while searching"],
  [["1", "2", "3"], "Pick a card when a choice is open"],
  [["G"], "Fight or stop"],
  [["R"], "Reset"]
]

export default function TestLabKeys(props: {
  show: boolean
  close: () => void
}) {
  const plannerKey = preference("keybindings").team_planner
  return (
    <Modal show={props.show} onClose={props.close} header="Test Lab Keys">
      <dl className="test-lab-keys">
        {[...KEYS, [[plannerKey], "Open the Team Planner"] as const].map(
          ([keys, effect]) => (
            <div key={effect}>
              <dt>
                {keys.map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
              </dt>
              <dd>{effect}</dd>
            </div>
          )
        )}
      </dl>
    </Modal>
  )
}
