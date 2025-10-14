// src/components/VideoPlayer.tsx
// EXEMPLO de como criar um componente separado para o player (opcional)

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

interface VideoPlayerProps {
  className?: string;
  onError?: (error: Error) => void;
  onLoadedMetadata?: () => void;
}

export interface VideoPlayerRef {
  getVideoElement: () => HTMLVideoElement | null;
  play: () => Promise<void>;
  pause: () => void;
}

export const VideoPlayer = forwardRef<VideoPlayerRef, VideoPlayerProps>(
  ({ className = "", onError, onLoadedMetadata }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);

    useImperativeHandle(ref, () => ({
      getVideoElement: () => videoRef.current,
      play: async () => {
        if (videoRef.current) {
          await videoRef.current.play();
        }
      },
      pause: () => {
        if (videoRef.current) {
          videoRef.current.pause();
        }
      },
    }));

    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      const handleError = () => {
        const error = new Error("Erro ao reproduzir vídeo");
        onError?.(error);
      };

      const handleLoadedMetadata = () => {
        onLoadedMetadata?.();
      };

      video.addEventListener("error", handleError);
      video.addEventListener("loadedmetadata", handleLoadedMetadata);

      return () => {
        video.removeEventListener("error", handleError);
        video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      };
    }, [onError, onLoadedMetadata]);

    return (
      <video
        ref={videoRef}
        className={`video-element ${className}`}
        autoPlay
        playsInline
        muted
      />
    );
  }
);

VideoPlayer.displayName = "VideoPlayer";
