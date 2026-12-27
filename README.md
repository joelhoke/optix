# Optix

Optix is a browser studio for optical illusions made of moving, colored grain. Pause to hide the subject in the grain. Play again and watch the two grain directions reveal it.

![Eight Optix gradients rendered with colored grain](examples/Optix-gradients.jpg)

## Try Optix

For a quick preview, download [Flight](examples/Flight.html), [Swim](examples/Swim.html), [Dog](examples/Dog.html), [Horse](examples/Horse.html) or [Prism](examples/Prism.html) and open the HTML file in a browser with WebGL 2. Each player runs offline. Click to pause or resume, and move the pointer to stir the grain.

To run the editor, use Node 22.13 or newer and npm.

```sh
git clone https://github.com/joelhoke/optix.git
cd optix
npm ci
npm run dev
```

Open the local URL printed by Vite. For a portable copy, run `npm run build` and open `dist/Optix.html` in your browser.

## Start a study

To edit one of the examples, use **My projects → Open .optix** and select [Flight](examples/Flight.optix), [Swim](examples/Swim.optix), [Dog](examples/Dog.optix), [Horse](examples/Horse.optix), [Prism](examples/Prism.optix) or [In motion](examples/In-motion.optix).

1. Pick Sphere, Vortex, Ripple, Bloom, Flight, Swim, Dog, Horse, Spark or Text. Changing presets keeps the palette, grain, duration and canvas ratio. Each preset has its own initial motion and placement.
2. For custom artwork, type a phrase or import a self-contained SVG or transparent PNG up to 8 MB. The alpha channel defines a static silhouette. Use clear edges and transparent holes. The project retains the original file and a cropped mask.
3. Choose **Place artwork** to pause on a frame. Drag the box to move it, the corners to scale it or the circular handle to rotate it. With the box focused, arrow keys nudge it and Shift makes larger steps. **Hide guides** returns to that exact moment with the placement overlay removed.
4. Set the canvas ratio above the preview and the loop duration below it. Drag the playhead to inspect a moment. Use Space or click the preview to pause and resume. The dice in Grain change the random seed.
5. Open the pointer icon beside **Place artwork** to set ripple strength. Moving the pointer or dragging sideways stirs the grain while playing. The ripples pause and resume with the artwork. A vertical swipe can scroll an embedding page.
6. Use **Motion** to separate the subject's movement from the grain passing through it. For a completely still subject choose **Fixed** and turn off **Animate shape** where available. Try Right at 1× inside and Left at 1× outside. A speed of 0× holds that grain field still. The reset arrow restores the preset motion.

If details are hard to follow, start with a larger subject, smaller grain and opposite directions. For a small display or heavily compressed video, slightly larger grain and slower playback may help. Each grain field and the artwork complete whole cycles over the same loop.

## Tune Flight and Swim

The [side-by-side motion study](examples/Motion-study.mp4) shows both silhouettes against a dark background so you can follow each stroke. In Studio, use **Place artwork** to inspect an individual pose.

- **Flight** leads the stroke with the shoulder. The wrist folds on recovery, the outer feathers flex in sequence, and the forked tail fans as the bird banks. The head stays relatively steady as the chest rises and falls.
- **Swim** sends a bend down the spine. The fins sweep with the body while the two lobes of the tail flex behind it.

Select the animal and enable **Motion → Animate shape**. **Wingbeats per cycle** or **Tail beats per cycle** sets the number of complete strokes from 1 to 6. Both default to 4, including when you open an older project. The **Cycles** value multiplies that count. For example, 3 wingbeats at 2× produce 6 wingbeats in one loop. Changing the beat count leaves drift, loop length and grain speed alone. For a close look at the stroke, set **Artwork** to **Fixed** and keep **Animate shape** enabled.

## Tune Dog and Horse

Choose **Artwork → Figurative** or use **Add object** to layer both animals. The [side-by-side motion study](examples/Dog-and-Horse.mp4) shows the silhouettes so you can follow the footwork.

- [Dog](examples/Dog.html) stretches out in midair, then curls its back to gather its paws for the next bound. The ears, tongue and tail follow the landing.
- [Horse](examples/Horse.html) trots in diagonal pairs. Each front knee lifts before the hoof reaches forward, and the mane and tail ripple behind the stride.

Both start with **Artwork** set to **Fixed** and **Animate shape** on, so they run in place. Select an animal and change **Motion → Strides per cycle** from 1 to 6 without affecting the grain speed. Dog starts at 6 and Horse at 5. **Cycles** multiplies the stride count for that animal.

## Combine text and graphics

Try [In motion](examples/In-motion.optix) to see two independent text objects and a rotating Spark. In **Artwork**, use **Add object** to keep your current artwork and add a new layer. The preset tiles in the main panel change the selected object.

- Choose **Add text** and press **Enter** for each line break. Blank lines are preserved. Each text block has its own typeface and alignment. **Line spacing** appears after the first line break.
- Choose **Import graphic** to select one or more transparent PNGs or SVGs, or drop them into Studio. Each file becomes a separate object. You can also choose a preset from the **Add object** dialog.
- Click a name in the list or click the artwork itself while placement guides are visible. Drag, resize or rotate the selection. In **Motion**, each object has its own movement and inside grain speed and direction. The background, palette, grain size and loop duration are shared.
- The first object in the list sits in front. Use the arrows to reorder it, the eye to hide it, or the copy and trash buttons to duplicate or remove it. You can hide the last remaining object.

## Color

New studies open with **Halation**. Open the palette menu to browse the [eight Optix gradients](examples/Optix-gradients.jpg) or find the original six under **Classics**. Existing projects keep their saved colors and shape.

Click the dice beside **Palette** to generate a variation. Each roll selects a different gradient shape, shifts the hues together, adjusts the spacing between stops and picks a new angle. The artwork, grain pattern and motion stay in place. Use **Undo** to return to a previous roll or the bookmark to save a favorite on this device.

Open **Stops & weights** to switch between Wave, Ribbon, Halo and Pools while keeping your colors. You can also turn the gradient, drag the stops or change a swatch's share of scattered grain. The other weights adjust proportionally. Use the color picker or six-digit hex values to edit two to eight swatches.

At 0% scatter the local gradient determines each grain's base color. At 100% scatter every grain draws from the whole palette. With 40% scatter and a 10% coral weight, roughly four of every hundred grains are scattered coral. Contrast adds brightness variation throughout the image.

## Save and share

- **My projects** lists local autosaves in this browser. Different origins, profiles or the standalone file may have separate storage. Download a backup before clearing browser data. Command or Control + S downloads an editable project. Command or Control + Z undoes an edit, and Shift adds redo.
- **Export → Project** saves an editable `.optix` file with all objects, including hidden ones, and their original artwork and text. Older projects open as one object. Use this version of Studio to reopen layered projects. Text uses local font families and can vary between systems. The exported player bakes text into masks to preserve its appearance. Only visible objects appear in videos and web players.
- **Export → Video** renders one silent loop as H.264 MP4 or VP9 WebM. Available formats depend on WebCodecs support at the selected resolution and frame rate. Use localhost or HTTPS if local browser permissions limit encoding. Fine noise needs high bitrates, so larger exports may take considerable memory. [Flight.mp4](examples/Flight.mp4) and [Swim.mp4](examples/Swim.mp4) each show a six-second, 180-frame loop at 1280 × 960.
- **Export → Web player** produces one self-contained HTML file. Put the file alongside the host page, then paste the supplied iframe snippet into that page. Visitors can click, tap or press Space while focused. Reduced-motion preferences start the player paused. Live pointer trails stay in the current viewing session. Placement guides never enter exports.

## Development and verification

The project uses React, TypeScript, Vite, WebGL 2 and Mediabunny. The studio runs locally and has no application backend.

```sh
npm test
npm run build
npm run preview
```

`npm run build` writes the static site to `dist/` and the single-file editor to `dist/Optix.html`. Run `npm run examples` to refresh the example project and player pairs after renderer changes. The videos are rendered separately.

During development, open `/checks.html` on the dev server. The browser checks render stills and frame differences, test both video formats when supported, decode timestamps and compare decoded motion with the source. They also check all presets, color weights, PNG and SVG round trips, touch events, pause behavior and iframe playback. The test page stays outside the production build.

`src/engine/art.ts` creates the motion masks. `src/engine/creatures.ts` draws the bird and fish from the layer phase and beat count. `src/engine/gaits.ts` calculates foot positions and joint angles for the dog and horse. `src/engine/renderer.ts` draws the background grain and then each visible object from back to front. All grain fields follow the same color and brightness rules. A paused frame needs no substitute image. `src/engine/playback.ts` owns time and gestures for the editor and web player. `src/video.ts` samples the same renderer at frame index divided by frame rate and omits the repeated endpoint.
