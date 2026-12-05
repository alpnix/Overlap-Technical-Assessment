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

---

## Stage 2: Analytics page + trending post

### What changed

The page is now organised around one question: **what is working, and what should I do next?**

- **Breakout panel at the top of Overview** ([BreakoutPanel.tsx](stage-2/components/BreakoutPanel.tsx)). It leads with numbers, not sentences:
  - the clip, and a one-line header (platform, handle, posted time);
  - a metric row: Views, Engagement, Shares, Avg. watch time, each with a "vs typical" badge (265×, 1.7×, 0.35×);
  - a "Views since posting" chart: this post vs a typical post, with "Now" and "Closes" markers, plus two chips (cooling off at ~71 views/h, 1h 59m left).
- **Every number in the breakout panel is derived from `trendingPost`** in [lib/breakout.ts](stage-2/lib/breakout.ts); none are typed into the copy. The rest of the page is hand-written sample data, chosen to agree with it. That includes the previous-period views behind "+522%", the follower count, and the Posts tab's breakout row.
- **Next steps live in a drawer**, opened by the "Next steps (3)" button in the panel header. They come from the signals, not generic advice:
  - `isTailingOff` → post a follow-up before the window closes;
  - only one platform → cross-post;
  - `shareRateRatio` < 1 → ask for shares.

  The list is built from conditions, not fixed copy. One caveat: `getBreakout` is typed against this exact `as const` object, so supporting other posts would first need a wider type.
- **The rest of the page supports that story.** The 30-day KPIs are computed from one daily series. The chart marks the breakout day. The platform pane shows TikTok as the only connected account and ends with "Your breakout is only on TikTok". The Posts tab lists the breakout first (it's first in the sample data), highlights it, and adds a "vs typical" column.
- **Mobile:** the panel stacks, and the Posts table becomes labelled rows instead of scrolling sideways. The starter hides the platforms pane on mobile, so the "only on TikTok" footer only shows on wider screens. The cross-post action in the panel covers that case.
- **Same `.gitignore` trap as Stage 1:** added `!stage-2/lib/` so the new helper folder is tracked.

### Decisions

- **Rewrote the sample data to tell one coherent story.** The starter described `@overlapai` with 128k TikTok followers and 31.6k average views per post. That contradicts the breakout's own baseline: "8,469 views vs a typical 32" for `@volumebball`. **Why:** a breakout only reads as a breakout if the rest of the page agrees with the baseline. It's done in a separate commit so it's easy to revert.
- **"Now" is fixed to `trending.updatedAt`** (Jun 1, 5:22 PM PT), not the real clock. **Why:** with `Date.now()` every deadline in the data would already have passed. Times are formatted in Pacific time with a fixed locale, so the server and browser render match.
- **The page scrolls on desktop.** The starter was one fixed screen. **Why:** the breakout panel plus the chart don't fit at laptop heights without cramping the chart.
- **The video doesn't load until you press play** (`preload="none"`, with the thumbnail as poster). **Why:** the mp4 is ~95 MB.
- **Analytics first, actions one click away.** An earlier version put three action cards beside the numbers. It was too much text for a first glance, so they moved into a side drawer. It's a native `<dialog>` opened with `showModal()`, which gives Esc-to-close and keeps keyboard focus inside without extra code.
- **The "Views since posting" curve is an estimate.** The data has no hourly history, only the total (8,469) and the current pace (~71/h). The curve is a "fast start, then levelling off" shape, `views(t) = ceiling × (1 − e^(−t/τ))`, with τ solved so it ends at exactly those two real numbers. The UI says so under the chart. With real data, it would plot the actual analytics snapshots.
- **Action buttons are local state only** ("Planned"). **Why:** the app is frontend-only; this shows the intended workflow without faking a backend.

### How I read the data fields (assumptions)

The fields aren't documented, so these are my interpretations:

- `viewsRatio`, `velocityRatio`, `engagementRateRatio`, `shareRateRatio`: the post vs the account's baseline (`baselineSampleSize` = 185 TikTok posts). Typical views = `views / viewsRatio` = 32, which matches `trending.reason`.
- **Pace now** = `metricDeltas.views / elapsedHours` (20 views in ~17 min ≈ 71/hour). I read `elapsedHours` as the length of the last tracking interval.
- **Average pace** = views ÷ hours since `createdAt` (≈ 333/hour). It's computed in `getBreakout` but no longer shown; the chart's slope carries that comparison now.
- **Breakout window** = `trending.expiresAt` (7:21 PM). `trendingCandidateUntil` (9:21 PM) looks like a longer tracking window, so it's not shown.
- **Engagement rate** = (likes + comments + shares) ÷ views. My assumption is that the scorer uses the same formula.
- **Caption:** `final_post_text` is used, because `post` contains an invisible U+2063 character.
- **Unused fields:** `velocityRatio` (shown in an earlier version; the chart now shows pace), `growthRate`, `score`, `scoreDelta`, `engagementScore`, `lowAccountBreakout`, the `trendingSignals` block and the duplicate `analytics` block. Their meaning wasn't clear enough to put in front of a user, or they repeat `trending.metrics`. `trending.reason` was used only to cross-check the derived "8,469 vs a typical 32".
- **The timestamps and deltas don't fully agree.** The snapshot ids are 2:59 PM, `lastAnalyticsUpdate` is 4:44 PM, and `trending.updatedAt` is 5:22 PM. `metricDeltas` and `trendingSignals` agree on views but not on likes, comments or shares. So "pace now" may be a few hours old. With live data I'd confirm with the backend which snapshot each field comes from.

### How it was checked

- `npm run typecheck` and `npm run lint` pass.
- Headless Chrome screenshots at 1440×900, 1280×800 and 390×844: no console errors or hydration warnings, and no horizontal overflow on mobile.
- The drawer opens from the header button, closes with Esc, the close button or a backdrop click, and an action toggles to "Planned".

### Not done / next

- The search box, range chips and platform filter are still static, as in the starter.
- With real data, the "Breakout" panel should become a list when several posts are trending, and show an empty state when none are.
