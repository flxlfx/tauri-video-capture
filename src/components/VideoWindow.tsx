import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useRef, useState } from "react";
import "./VideoWindow.css";

function VideoWindow() {
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Mostra que a janela carregou
  useEffect(() => {
    console.log("VideoWindow carregada!");
    setIsLoading(false);
  }, []);

  // Escuta eventos de captura
  useEffect(() => {
    const setupEventListeners = async () => {
      console.log("Configurando listeners de eventos...");

      // Escuta início de captura
      const unlistenStart = await listen("video-capture-start", (event) => {
        console.log("Evento recebido:", event.payload);
        const { streamId, captureType, deviceId } = event.payload as {
          streamId: string;
          captureType: string;
          deviceId: string;
        };

        startVideoCapture(streamId, captureType, deviceId);
      });

      // Escuta parada de captura
      const unlistenStop = await listen("video-capture-stop", () => {
        console.log("Evento de parada recebido");
        stopVideoCapture();
      });

      return () => {
        unlistenStart();
        unlistenStop();
      };
    };

    setupEventListeners();
  }, []);

  const startVideoCapture = useCallback(
    async (streamId: string, captureType: string, deviceId: string) => {
      try {
        console.log("Iniciando captura de vídeo:", {
          streamId,
          captureType,
          deviceId,
        });

        let stream: MediaStream;

        if (captureType === "screen") {
          const constraints = {
            video: {
              mediaSource: "screen" as const,
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              frameRate: { ideal: 30 },
            },
            audio: false,
          };

          stream = await navigator.mediaDevices.getDisplayMedia(constraints);
        } else {
          const constraints: MediaStreamConstraints = {
            video: {
              deviceId: { exact: deviceId },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              aspectRatio: { ideal: 16 / 9 },
            },
            audio: false,
          };

          stream = await navigator.mediaDevices.getUserMedia(constraints);
        }

        console.log("Stream criado:", stream);
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          console.log("Vídeo iniciado");
        }

        setIsVisible(true);
        console.log("Captura iniciada com sucesso");
      } catch (error) {
        console.error("Erro ao iniciar captura de vídeo:", error);
      }
    },
    []
  );

  const stopVideoCapture = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsVisible(false);
  }, []);

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  if (isLoading) {
    return (
      <div className="video-waiting">
        <div className="waiting-content">
          <h2>Carregando...</h2>
          <p>Inicializando janela de vídeo</p>
        </div>
      </div>
    );
  }

  if (!isVisible) {
    return (
      <div className="video-waiting">
        <div className="waiting-content">
          <h2>Aguardando Captura</h2>
          <p>
            Use os controles na janela principal para iniciar a captura de vídeo
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="video-container">
      <video ref={videoRef} className="video-element" autoPlay playsInline />
    </div>
  );
}

export default VideoWindow;
