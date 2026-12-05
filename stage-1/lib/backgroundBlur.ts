import { FilesetResolver, ImageSegmenter, type MPMask } from "@mediapipe/tasks-vision";

// The WASM version must match the installed @mediapipe/tasks-vision version.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";

/**
 * Loads the MediaPipe person segmentation model.
 * Tries the GPU first and falls back to the CPU if WebGL is unavailable.
 */
export async function createSegmenter(): Promise<ImageSegmenter> {
  const wasm = await FilesetResolver.forVisionTasks(WASM_URL);

  const load = (delegate: "GPU" | "CPU") =>
    ImageSegmenter.createFromOptions(wasm, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: "VIDEO",
      outputConfidenceMasks: true,
      outputCategoryMask: false
    });

  try {
    return await load("GPU");
  } catch {
    return load("CPU");
  }
}

/**
 * Draws "blurred video + sharp person" onto the output canvas.
 *
 * Each frame:
 *   1. Draw the whole frame blurred (the background).
 *   2. Cut the person out of a sharp copy of the frame using the mask.
 *   3. Draw the sharp person on top of the blurred background.
 */
export function createBlurRenderer(output: HTMLCanvasElement, blurPx = 12) {
  const outputCtx = output.getContext("2d")!;

  // Sharp frame with everything except the person erased.
  const personCanvas = document.createElement("canvas");
  const personCtx = personCanvas.getContext("2d")!;

  // The model's mask, stored as transparency: opaque = person.
  const maskCanvas = document.createElement("canvas");
  const maskCtx = maskCanvas.getContext("2d")!;
  let maskImage: ImageData | null = null;

  // Small canvas used only by the fallback blur below.
  const tinyCanvas = document.createElement("canvas");
  const tinyCtx = tinyCanvas.getContext("2d")!;

  // Safari has historically not supported `ctx.filter`; when it is missing the
  // property is undefined instead of a string.
  const supportsCanvasFilter = typeof outputCtx.filter === "string";

  function drawBlurredBackground(video: HTMLVideoElement, width: number, height: number) {
    if (supportsCanvasFilter) {
      // Draw slightly larger than the canvas so the blur doesn't pull in
      // transparent pixels and leave dark edges.
      outputCtx.filter = `blur(${blurPx}px)`;
      outputCtx.drawImage(video, -blurPx, -blurPx, width + blurPx * 2, height + blurPx * 2);
      outputCtx.filter = "none";
      return;
    }

    // Fallback "blur": shrink the frame a lot, then stretch it back up.
    // The browser's smoothing turns the lost detail into a soft blur.
    tinyCanvas.width = Math.max(1, Math.round(width / 16));
    tinyCanvas.height = Math.max(1, Math.round(height / 16));
    tinyCtx.drawImage(video, 0, 0, tinyCanvas.width, tinyCanvas.height);
    outputCtx.imageSmoothingQuality = "high";
    outputCtx.drawImage(tinyCanvas, 0, 0, width, height);
  }

  function updateMaskCanvas(mask: MPMask) {
    if (maskCanvas.width !== mask.width || maskCanvas.height !== mask.height) {
      maskCanvas.width = mask.width;
      maskCanvas.height = mask.height;
      maskImage = null;
    }
    maskImage ??= maskCtx.createImageData(mask.width, mask.height);

    // Each value is "how sure the model is this pixel is a person" (0 to 1).
    // We only need it as the alpha channel; the colour channels are ignored.
    const confidence = mask.getAsFloat32Array();
    for (let i = 0; i < confidence.length; i++) {
      maskImage.data[i * 4 + 3] = confidence[i] * 255;
    }
    maskCtx.putImageData(maskImage, 0, 0);
  }

  function draw(video: HTMLVideoElement, personMask: MPMask) {
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) return;

    if (output.width !== width || output.height !== height) {
      output.width = personCanvas.width = width;
      output.height = personCanvas.height = height;
    }

    updateMaskCanvas(personMask);

    // 1. Blurred background.
    drawBlurredBackground(video, width, height);

    // 2. Sharp person: draw the frame, then keep only the pixels where the
    //    mask is opaque. Along the person's outline the mask has in-between
    //    values, so the edge fades softly instead of being a hard cut-out.
    personCtx.globalCompositeOperation = "copy";
    personCtx.drawImage(video, 0, 0, width, height);
    personCtx.globalCompositeOperation = "destination-in";
    personCtx.drawImage(maskCanvas, 0, 0, width, height);
    personCtx.globalCompositeOperation = "source-over";

    // 3. Person on top of the background.
    outputCtx.drawImage(personCanvas, 0, 0);
  }

  return { draw };
}
