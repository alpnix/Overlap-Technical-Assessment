# Submission notes

Approach, tradeoffs, and browser/device assumptions for each stage.

## Stage 1: Realtime background blur

### How it works

Files: [lib/backgroundBlur.ts](stage-1/lib/backgroundBlur.ts) (model + drawing, no React) and [components/CameraPreview.tsx](stage-1/components/CameraPreview.tsx) (button, frame loop, errors).

1. **Find the person.** MediaPipe's `ImageSegmenter` with the selfie model returns one "mask" per frame, the same size as the video: a number from 0 to 1 per pixel meaning "how sure am I this is a person".
   - The library only does this step. The blur, compositing, loop, and toggle are mine.
   - **Not used:** drop-in blur processors (LiveKit/Twilio). **Why:** they would do the whole task.
2. **Draw three layers onto a `<canvas>`** that sits on top of the `<video>`:
   1. the whole frame blurred (`ctx.filter = "blur(12px)"`), which is the background;
   2. a sharp copy of the frame with everything except the person erased, using the mask as transparency (`destination-in`);
   3. layer 2 drawn on top of layer 1.

   Along the person's outline the mask has in-between values (e.g. 0.5), so the edge fades instead of being a hard cut-out.
3. **Frame loop:** `requestAnimationFrame`, but only processes a frame when the video has a new one (`video.currentTime` changed). `segmentForVideo` is synchronous, so a slow frame delays the next one instead of piling up work.
4. **Toggle:** the "Blur: Off / On" button.
   - The model downloads the first time blur is turned on.
   - When blur is off, the loop doesn't run at all and the plain `<video>` is shown, so it costs nothing.
5. **Mirroring:** CSS `scaleX(-1)` on both video and canvas (the starter already mirrored the video).

### Decisions and tradeoffs

- **CDN, not self-hosted,** for the WASM (jsDelivr, pinned to the installed version 1.2.3) and the model (Google's storage bucket). **Why:** simplest. **Cost:** needs internet the first time blur is enabled. If it fails, the app says so and keeps showing the normal camera.
- **Pinned `@mediapipe/tasks-vision@1.2.3`.** **Why:** 1.3.0 was released two days ago; 1.2.3 is the newest version that's been out for a few weeks.
- **GPU first, CPU fallback** when creating the segmenter. **Why:** GPU is faster, but some machines or browsers have no WebGL.
- **`ctx.filter` fallback:** if the browser lacks canvas filters (historically Safari), shrink the frame 16× and stretch it back, which gives a blocky-soft blur. **Why:** works everywhere with no shader code.
- **Main thread, no Web Worker.** **Why:** simplest. The page still ran at 60 animation frames/sec in the headless test, but that was a still image on software WebGL; it's not a real performance measurement.
- **Known cost:** each frame the mask is copied from the GPU and walked pixel by pixel in JS (~920k pixels at 720p). If real webcams stutter, first fix: run the model on a downscaled copy of the frame (e.g. 256px wide) so the mask is ~25× smaller (921,600 → 36,864 pixels). Then consider a Web Worker.
- **Blur strength fixed at 12px; no slider.** **Why:** keep the UI to one clear control.

### Errors and unsupported cases

- Already in the starter: permission blocked, no camera, no `getUserMedia`.
- Added: camera in use by another app (`NotReadableError`), resolution not supported (`OverconstrainedError`), and plain-http pages ("camera only works over HTTPS or on localhost").
- Blur failing to load: an error line appears and the plain camera keeps working. Pressing the button again retries.
- Blur crashing mid-stream (`segmentForVideo` throws): same as above. The canvas is removed so the plain video shows instead of a frozen frame.

**Known gaps:**
- If the page unmounts while the model is still downloading, that segmenter is never closed.
- The model URL ends in `float16/latest`, so only the library and its WASM are pinned, not the model.
- The `OverconstrainedError` message is likely unreachable: the camera request only uses `ideal` sizes, and browsers relax `ideal` sizes rather than throw.

### Starter bug fixed

The root `.gitignore` is a Python template whose `lib/` rule kept the starter's `stage-1/lib/utils.ts` out of the repo, so `button.tsx` failed to typecheck. Fixes:

- Added `!stage-1/lib/` to `.gitignore`.
- Recreated `cn()` as the standard shadcn helper; `clsx` and `tailwind-merge` were already dependencies.

### How it was checked

- `npm run typecheck` and `npm run lint` pass.
- Headless Chrome with a fake camera playing a still frame of a person:
  - Blur on: the canvas appears, the background is visibly blurred, and the person stays sharp. Left-edge detail dropped 0.82 → 0.50; centre/person 1.50 → 1.51.
  - Then checked, in order: blur off removes the canvas; blur on again reuses the loaded model; Stop clears the canvas; Start brings blur back.
  - The GPU delegate was used. The model returned one mask labelled `"selfie"`, at 1280×720.
- **Not checked yet:** a real webcam, Safari, Firefox, mobile.

### Assumptions

Desktop Chrome/Edge is primary. Safari, Firefox, and mobile are expected to work through the fallbacks above, but haven't been tested.
