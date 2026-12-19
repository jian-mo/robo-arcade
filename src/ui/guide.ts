import { story, par, premise } from '../core/story'
import { dialog } from './dom'
import { isMechanism, gameInfo, type Stage } from '../core/stages'
export function guide(code = false, stage: Stage = 'grab') {
  dialog(
    'How to play',
    `
 <details><summary>Who gets the sleigh keys?</summary><p>${premise}</p><p>Open Scenes to launch Biscuit or practice on the chimes or jump to any challenge. Each scene’s top player gets their name on the box with the brass sleigh key. Post your score for Humans or AI to join the team race. You can also play without posting. The SANTA 2027 sticker marks next year’s prototype. Clean view hides it.</p></details>
 <p>${story[stage]} Beat ${par[stage]} simulated seconds for gold. Open Scenes for your achievement collection.</p>
 <p><strong>${gameInfo[stage].title}</strong> · ${gameInfo[stage].tip}</p>
 <details ${code ? '' : 'open'}><summary>First run</summary>
 ${
   isMechanism(stage)
     ? '<p>Top shows the bench layout. Use Front to check height and Wrist for alignment. Click a visible surface to measure it. Tap for a single step or hold for a continuous move. Watch both finger loads. Release and lift clear to let the mechanism settle.</p>'
     : stage === 'launch'
       ? '<p>Keep the jaws open. Hold F or Lower to press the star. Stop when the needle enters the green band. Hold R or Raise until the spring returns fully. The needle shows the deepest press. Use 5 mm steps for fine adjustments. A miss resets the sleigh, and the clock keeps running.</p>'
       : stage === 'chimes'
         ? '<p>Hold P to close the fingers. Use Top and WASD to line up over a key. In Front, hold F at 5 or 20 mm until the arm stops, then lift with R. Each press needs 11 mm of travel under 5 N. Avoid brushing the rim. Wait 0.3 seconds clear of the last key.</p>'
         : stage === 'bell'
           ? '<p>The fingers start above the bell. Hold Lower, let go when the red cap turns green, then hold Raise until both fingers are clear. Use the side view if you lose sight of the button.</p>'
           : stage === 'star'
             ? '<p>Use Top for the star and Front for height. Line up the round hole with the lit pin. Wait for the sign to change before pressing the bell. The spring must return after you lift.</p>'
             : stage === 'bowling'
               ? '<p>The ball is 94 mm wide and the jaws open to 80 mm. Use a horizontal stroke. A fallen pin counts once it tips more than 63 degrees. Keep the fingers on the launch side of the yellow line.</p>'
               : stage === 'train'
                 ? '<p>Align the two chimneys with the front edge. Use Top to check the rails, then release the cars close to the track and raise the tool. Both cars need to rest between their guides within 12° of straight ahead.</p>'
                 : stage === 'wind'
                   ? '<p>Set the signed angles shown on the cabinet before descending. E decreases yaw, I increases pitch and J decreases roll. Use Top and Wrist to center the jaws around the narrow sides. Close with P. Once both pads grip, tap Q to turn in 10° steps. If contact slips, open, let the key spring back and realign. After the latch lights up, open with O and raise with R.</p>'
                   : stage === 'sleigh'
                     ? '<p>Use Top to line up the fingers around a gift. Lower the tool near the middle of the box, close, then lift high enough to clear the side rails. Release over empty space and raise before crossing back.</p>'
                     : `<ol>
 <li>Free shows the cabinet. The amber sign shows the task and updates as you play. Switch to Front for a closer view or Top to line up the jaws. Click a visible surface to measure it. A point on the fur is on the outside of the toy.</li>
 <li>Open the jaws and move above Mochi, the plush reindeer with antlers. Inspect from another view before lowering. Keep the fingers on opposite sides.</li>
 <li>Close and check both finger forces. Lift in a small step. If Mochi slips, open the jaws, raise the arm and try a different angle or height.</li>
 <li>Move over the ${stage === 'express' ? 'open car' : stage === 'chimney' ? 'chimney' : 'chute'}, open the jaws and lift clear. If Mochi rests on the rim, guide him farther in. The game stops and saves your points automatically.</li>
 </ol>`
 }
 <p>Choose Scenes to switch games. All ten are open. Pick Today’s challenge to face the same layout as other players.</p>
 </details>
 <details><summary>Instructions for Skydive</summary>
 <p>Use the same controls as a human. Inspect the camera and tool readouts after each motion. The arm accepts a new command when its status reads Ready or Live. Tap a key for one step or hold for continuous motion. Release to brake. Use Stop to cancel a sequence.</p>
 <p>Use Tool for small corrections. Use point fills the coordinate form and leaves the final decision to you. Check the height before pressing Move arm. Program accepts short sequences. Never assume the last target was reached. Watch for blocked motion, a gap smaller than expected or a lost finger force.</p>
 <p>The clock starts on the first command. The simulator keeps moving while you think. Pause freezes local practice. The wall clock includes pauses.</p>
 </details>
 <details><summary>Keys and coordinates</summary>
 <p>In Front or Top, X increases to the right, Y toward the back, and Z upward from the deck. The origin is the center mark at X 0. Positions are in millimetres and rotations in degrees. The tool point sits between the fingertip pads.</p>
 <p>Tool mode uses W A S D to move back, left, forward and right. R raises and F lowers. Use the arrow keys for the wrist. Left and right turn it, up and down tilt it. Q and E also change yaw by 10°. Choose 5, 20 or 50 mm per step. I and K pitch the wrist up and down. J and L roll it left and right. Each tap adjusts 5° about the tool point. Hold to keep rotating. Direction keys preserve wrist tilt. Reach and joint limits may stop a move early.</p>
 <p>Joints mode uses Q W E R T Y U to decrease joints 1 through 7 and A S D F G H J to increase them. Joints can tilt the tool and reach outside the Cartesian controls.</p>
 <p>Tap O to open or P to close by 5 mm. Hold either key to keep moving. After a win, press Enter to advance or R to retry. Escape stops motion. Tap a direction for one step. Hold to keep moving. Combine keys for diagonals and release to brake. Tap Shift to cycle slow, normal and fast, even as you move. The selected step button shows your gear. Tool and joint modes remember separate speeds. Shift-drag still pans the Free camera. Leaving the page or losing focus stops a held direction. Shortcuts ignore typing in fields. Click the mode to restore focus.</p>
 </details>
 <details id="commands" ${code ? 'open' : ''}><summary>Motion program reference</summary>
 <p>One command per line. Up to 32 commands. Lines beginning with # are comments. Each move retains the previous gripper target.</p>
 <code>MOVE x y z [yaw [pitch roll]]\nGRIP opening\nJOINT number degrees\nWAIT milliseconds</code>
 <p>MOVE uses absolute coordinates. X −720 to 720, Y −365 to 350, Z 10 to 490. Yaw −90° to 90°. Optional pitch and roll each range from −80° to 80°. Omitted angles default to zero. The arm may be unable to reach points within these bounds. GRIP takes 0 to 80 mm. JOINT uses a relative change of −30° to 30°. WAIT takes 10 to 5000 ms.</p>
 <p>Example for exploring the controls</p>
 <code>MOVE -50 0 170\nGRIP 60\nWAIT 400\nGRIP 80</code>
 <p>Only these four motion instructions are allowed. Program execution stops on an unreachable point. Contact can block a motion even when the requested pose is reachable.</p></details>
 <details><summary>Cameras, guides and sensors</summary>
 <p>In Free, drag to orbit. Select Pan, hold Shift or use the right mouse button to drag the view sideways. Scroll, pinch or use the plus and minus buttons to zoom. Two fingers also pan. The curved arrow resets the camera. Tap a fixed view to switch back. Camera changes never move the arm or change your score.</p>
 <p>The wrist camera starts in the lower right on desktop and stays hidden on phones until you turn it on. Use Inset to hide or show it. Click the small window to swap it with the front view. Guides shows the tool center, its projection onto the deck and the last requested position in yellow. The arrows illustrate the jaws’ closing axes, with length proportional to measured force.</p>
 <p>Sensors maps normal loads into 4 × 4 cells on each pad. The numbers show force in newtons. Contact on the rest of the finger counts toward the total without lighting a cell. Look for uneven contact while closing. The nearest limit shows how much farther the closest joint can turn toward its stop.</p>
 <p>Tool to target measures distance from the last Cartesian goal. A large gap after movement may indicate a collision. Simulation rate is measured during live operation. Torque bars are scaled to each actuator limit.</p>
 </details>
 <details><summary>Scoring and replay</summary>
 <p>Choose New run and Today’s layout for the daily challenge. It changes at midnight UTC. After a run, Copy layout link starts a friend at the same position. The link never includes your score or commands.</p>
 <p>Each local run allows 180 seconds of simulation or 500 commands. Winning earns up to 1,000 points. The penalty is 2 points per simulated second, 1 per 20 mm of tool travel and 5 per newton-second above 5 N on the more heavily loaded finger. Unfinished runs score zero.</p>
 <p>On supported desktop devices WebGPU adds contact shading and portrait focus. The matte deck keeps the tool shadow visible without mirror images. The footer identifies the active graphics API. Video export uses the selected camera. On capable WebGPU browsers clips up to 40 seconds can export at 1600 × 1000 and 50 fps. Longer runs use a smaller video to limit memory.</p>
 <p>Music starts off. Two little toys live outside the rails. In Wide view, lift above the trim and try pressing their buttons with a fingertip. They add no points. The motor follows the arm’s speed and each object makes its own sound on contact. The score appears immediately after a confirmed delivery. Click the jukebox on the left shelf or choose Jukebox in the header. Select a record to play it. Pause music to keep only sound effects. Mute sound silences everything, including new video exports.</p>
 <p>The latest 20 completed takes are stored in this browser when storage is available. My runs reconstructs a take using the versioned commands, layout and physics. When you watch an older zero-point run, the game checks for missed deliveries. Download corrected run saves a new copy if one is found. The original stays intact. Export a run to keep it or share it. Recordings exclude your desktop, camera, microphone and prompts.</p>
 </details>
 <details><summary>What is simulated?</summary>
 ${isMechanism(stage) ? '<p>The arm, props and joints share a 500 Hz MuJoCo world. Your fingers must make physical contact to carry objects. The cabinet checks the result after you let go.</p>' : stage === 'launch' ? '<p>The button stores spring energy. A guided sleigh coasts uphill against gravity into a spring buffer. A catch at the arch trips the music box. Power varies with the layout. The marble and train follow simulated tracks.</p>' : stage === 'chimes' ? '<p>Three spring keys run in MuJoCo at 500 Hz. Each clean release flips a brass latch and lights one part of the shop. The left lamp, right lamp and garland respond to Low, Mid and High respectively. Biscuit stays in the basket.</p>' : '<p>A seven-joint Panda model and a compliant plush with articulated head, cheeks, ears and tail. The WebGPU renderer adds spring-driven dents under the fingers. Only MuJoCo contacts affect grasping and the score. No magnetic attachment or scripted grasp. Forces are simulated normal loads on the fingers. Local results are practice scores.</p>'}
 </details>`,
  )
  if (code) document.getElementById('commands')?.scrollIntoView({ block: 'center' })
}
