// src/components/VideoPlayer.tsx
// EXEMPLO de como criar um componente separado para o player (opcional)

import { getCurrentWindow } from "@tauri-apps/api/window";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";

import "./VideoWindow.css";

export interface VideoPlayerRef {
  getVideoElement: () => HTMLVideoElement | null;
  play: () => Promise<void>;
  pause: () => void;
}

export const VideoWindow = () => {
  const [searchParams] = useSearchParams();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const deviceId = searchParams.get("deviceId");
  const captureType = searchParams.get("captureType");

  console.log("Device ID:", deviceId);
  console.log("Capture Type:", captureType);

  const startCapture = useCallback(async () => {
    if (captureType === "camera" && !deviceId) {
      console.error("Device ID is required");
      return;
    }

    try {
      let stream: MediaStream;

      if (captureType === "screen") {
        const constraints = {
          video: {
            mediaSource: "screen" as const,
            width: { ideal: 2560 },
            height: { ideal: 1080 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        };

        stream = await navigator.mediaDevices.getDisplayMedia(constraints);
      } else {
        const constraints: MediaStreamConstraints = {
          video: {
            deviceId: { exact: deviceId ?? undefined },
            width: { ideal: 2560 },
            height: { ideal: 1440 },
            aspectRatio: { ideal: 16 / 9 },
          },
          audio: false,
        };

        stream = await navigator.mediaDevices.getUserMedia(constraints);
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      console.log(
        `${
          captureType === "screen" ? "Captura de tela" : "Captura de câmera"
        } iniciada com sucesso`,
        "success"
      );
    } catch (error) {
      console.error("Erro ao iniciar captura:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      console.error(`Erro ao iniciar captura: ${errorMessage}`);
    }
  }, [deviceId, captureType]);

  const updateAspectRatio = useCallback(() => {
    if (!containerRef.current) return;

    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;

    containerRef.current.style.width = `${windowWidth}px`;
    containerRef.current.style.height = `${windowHeight}px`;
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      const currentWindow = getCurrentWindow();
      if (isFullscreen) {
        await currentWindow.setDecorations(true);
        setIsFullscreen(false);
      } else {
        await currentWindow.setDecorations(false);
        setIsFullscreen(true);
      }
    } catch (error) {
      console.error("Erro ao alternar fullscreen:", error);
    }
  }, [isFullscreen]);

  const closeWindow = useCallback(async () => {
    try {
      const currentWindow = getCurrentWindow();
      await currentWindow.close();
    } catch (error) {
      console.error("Erro ao fechar janela:", error);
    }
  }, []);

  useEffect(() => {
    startCapture();
  }, [startCapture]);

  useEffect(() => {
    updateAspectRatio();
    window.addEventListener("resize", updateAspectRatio);
    return () => window.removeEventListener("resize", updateAspectRatio);
  }, [updateAspectRatio]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (isFullscreen) {
          toggleFullscreen();
        } else {
          closeWindow();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen, toggleFullscreen, closeWindow]);

  return (
    <main className="video-wrapper1">
      <div ref={containerRef} className="video-container1">
        <video ref={videoRef} className="video-element1" autoPlay playsInline />
        {!isFullscreen && (
          <div className="video-controls">
            <button onClick={toggleFullscreen} className="control-btn">
              _
            </button>
            <button onClick={closeWindow} className="control-btn close-btn">
              X
            </button>
          </div>
        )}
      </div>
    </main>
  );
};
