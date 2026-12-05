"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ImageSegmenter } from "@mediapipe/tasks-vision";
import { createBlurRenderer, createSegmenter } from "../lib/backgroundBlur";
import { Button } from "./ui/button";

type CameraState = "idle" | "requesting" | "ready" | "blocked" | "unsupported";
type BlurState = "off" | "loading" | "on" | "error";

const cameraConstraints: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: "user",
    width: { ideal: 1280 },
    height: { ideal: 720 }
  }
};

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

function getErrorMessage(error: unknown) {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    return "Camera permission was blocked. Allow camera access in the browser to continue.";
  }

  if (error instanceof DOMException && error.name === "NotFoundError") {
    return "No camera was found on this device.";
  }

  if (error instanceof DOMException && error.name === "NotReadableError") {
    return "The camera is being used by another app. Close it and press Start.";
  }

  if (error instanceof DOMException && error.name === "OverconstrainedError") {
    return "This camera does not support the requested resolution.";
  }

  return "The camera could not be started.";
}

export function CameraPreview() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const segmenterRef = useRef<ImageSegmenter | null>(null);
  const [cameraState, setCameraState] = useState<CameraState>("idle");
  const [blurState, setBlurState] = useState<BlurState>("off");
  const [message, setMessage] = useState("Waiting for camera permission.");

  const stopCamera = useCallback(() => {
    stopStream(streamRef.current);
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setCameraState("idle");
    setMessage("Camera stopped.");
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("unsupported");
      // Browsers hide the camera API on plain http pages (except localhost).
      setMessage(
        window.isSecureContext
          ? "This browser does not support camera capture."
          : "The camera only works over HTTPS or on localhost."
      );
      return;
    }

    setCameraState("requesting");
    setMessage("Requesting front camera.");
    stopStream(streamRef.current);
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia(cameraConstraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraState("ready");
      setMessage("Front camera is live.");
    } catch (error) {
      stopStream(streamRef.current);
      streamRef.current = null;
      setCameraState("blocked");
      setMessage(getErrorMessage(error));
    }
  }, []);

  useEffect(() => {
    void startCamera();

    return () => {
      stopStream(streamRef.current);
      streamRef.current = null;
    };
  }, [startCamera]);

  // Free the model when the component goes away.
  useEffect(() => {
    return () => {
      segmenterRef.current?.close();
      segmenterRef.current = null;
    };
  }, []);

  const toggleBlur = useCallback(async () => {
    if (blurState === "on") {
      setBlurState("off");
      return;
    }

    // The model is only downloaded the first time blur is turned on.
    if (!segmenterRef.current) {
      setBlurState("loading");
      try {
        segmenterRef.current = await createSegmenter();
      } catch {
        setBlurState("error");
        return;
      }
    }

    setBlurState("on");
  }, [blurState]);

  // The blur loop: runs only while the camera is live and blur is on.
  // When blur is off nothing runs, and the plain <video> is shown.
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const segmenter = segmenterRef.current;
    if (cameraState !== "ready" || blurState !== "on" || !video || !canvas || !segmenter) {
      return;
    }

    const renderer = createBlurRenderer(canvas);
    let frameId = 0;
    let lastVideoTime = -1;

    const renderFrame = () => {
      // Only process when the camera has delivered a new frame.
      // segmentForVideo is synchronous, so a slow frame delays the next one
      // instead of piling up work.
      if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        try {
          segmenter.segmentForVideo(video, performance.now(), (result) => {
            // The selfie model returns a single mask: "how likely is each pixel
            // to be a person". Only valid inside this callback.
            const personMask = result.confidenceMasks?.[0];
            if (personMask) {
              renderer.draw(video, personMask);
            }
          });
        } catch {
          // Without this, the loop would stop with a frozen frame on screen.
          // Switching to "error" removes the canvas so the plain video shows.
          setBlurState("error");
          return;
        }
      }
      frameId = requestAnimationFrame(renderFrame);
    };

    frameId = requestAnimationFrame(renderFrame);

    return () => cancelAnimationFrame(frameId);
  }, [cameraState, blurState]);

  const isReady = cameraState === "ready";
  const isRequesting = cameraState === "requesting";
  const isError = cameraState === "blocked" || cameraState === "unsupported";
  const showBlur = isReady && blurState === "on";

  return (
    <section className="camera-panel" aria-label="Live camera preview">
      <div className="camera-toolbar">
        <div className="camera-status" aria-live="polite">
          <p className="camera-status-label">Camera</p>
          <p className={isError ? "camera-status-value camera-error" : "camera-status-value"}>
            {message}
          </p>
          {blurState === "error" && (
            <p className="camera-status-value camera-error">
              Background blur is not available. Showing the normal camera.
            </p>
          )}
        </div>

        <div className="camera-actions">
          <Button
            variant={showBlur ? "glass" : "outline"}
            type="button"
            onClick={toggleBlur}
            disabled={!isReady || blurState === "loading"}
            aria-pressed={blurState === "on"}
          >
            {blurState === "loading" ? "Loading…" : blurState === "on" ? "Blur: On" : "Blur: Off"}
          </Button>
          <Button
            variant="glass"
            type="button"
            onClick={startCamera}
            disabled={isRequesting}
          >
            {isReady ? "Restart" : "Start"}
          </Button>
          <Button
            variant="outline"
            type="button"
            onClick={stopCamera}
            disabled={!isReady}
          >
            Stop
          </Button>
        </div>
      </div>

      <div className="camera-frame">
        <video
          ref={videoRef}
          className="camera-video"
          muted
          playsInline
          autoPlay
        />

        {/* Drawn on top of the video while blur is on. Until its first frame
            is drawn it is transparent, so the plain video shows through. */}
        {showBlur && <canvas ref={canvasRef} className="camera-video camera-canvas" />}

        {!isReady && (
          <div className="camera-placeholder">
            <p>{isRequesting ? "Waiting for the browser permission prompt." : message}</p>
          </div>
        )}
      </div>
    </section>
  );
}
