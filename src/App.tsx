// Remove the WebviewWindow import since it's not exported
import { webviewWindow } from "@tauri-apps/api";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import {
  CaptureType,
  Status,
  StatusType,
  VideoDevice,
} from "./types/video.types";

function App() {
  const [devices, setDevices] = useState<VideoDevice[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string>("");
  const [captureType, setCaptureType] = useState<CaptureType>("camera");
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [status, setStatus] = useState<Status>({
    message: "Aguardando seleção de dispositivo",
    type: "info",
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Atualiza status
  const updateStatus = useCallback((message: string, type: StatusType) => {
    setStatus({ message, type });
  }, []);

  // Carrega dispositivos de vídeo disponíveis
  const loadDevices = useCallback(async () => {
    try {
      // Primeiro tenta listar dispositivos sem permissão
      let mediaDevices = await navigator.mediaDevices.enumerateDevices();
      let videoDevices = mediaDevices
        .filter((device) => device.kind === "videoinput")
        .map((device, index) => ({
          deviceId: device.deviceId,
          label: device.label || `Câmera ${index + 1}`,
        }));

      // Se não há labels (dispositivos sem permissão), tenta solicitar permissão
      if (videoDevices.some((device) => device.label.includes("Câmera"))) {
        try {
          // Solicita permissão de câmera para acessar todos os dispositivos
          const stream = await navigator.mediaDevices.getUserMedia({
            video: true,
          });
          // Para o stream imediatamente
          stream.getTracks().forEach((track) => track.stop());

          // Lista dispositivos novamente com permissão
          mediaDevices = await navigator.mediaDevices.enumerateDevices();
          videoDevices = mediaDevices
            .filter((device) => device.kind === "videoinput")
            .map((device, index) => ({
              deviceId: device.deviceId,
              label: device.label || `Câmera ${index + 1}`,
            }));
        } catch (permissionError) {
          console.warn(
            "Permissão de câmera negada, usando dispositivos básicos"
          );
        }
      }

      setDevices(videoDevices);

      if (videoDevices.length === 0) {
        updateStatus("Nenhum dispositivo de vídeo encontrado", "error");
      } else {
        updateStatus(
          `${videoDevices.length} dispositivo(s) encontrado(s)`,
          "success"
        );
      }
    } catch (error) {
      console.error("Erro ao listar dispositivos:", error);
      updateStatus("Erro ao listar dispositivos", "error");
    }
  }, [updateStatus]);

  // Ajusta proporção 16:9 no redimensionamento
  const updateAspectRatio = useCallback(() => {
    if (!containerRef.current) return;

    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight - 90;
    const aspectRatio = 16 / 9;

    let width = windowWidth - 16;
    let height = width / aspectRatio;

    if (height > windowHeight) {
      height = windowHeight;
      width = height * aspectRatio;
    }

    containerRef.current.style.width = `${width}px`;
    containerRef.current.style.height = `${height}px`;
  }, []);

  // Inicia captura de vídeo
  const startCapture = useCallback(async () => {
    if (captureType === "camera" && !selectedDevice) {
      updateStatus("Por favor, selecione um dispositivo", "warning");
      return;
    }

    try {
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
            deviceId: { exact: selectedDevice },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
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

      setIsCapturing(true);
      updateStatus(
        `${
          captureType === "screen" ? "Captura de tela" : "Captura de câmera"
        } iniciada com sucesso`,
        "success"
      );
    } catch (error) {
      console.error("Erro ao iniciar captura:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      updateStatus(`Erro ao iniciar captura: ${errorMessage}`, "error");
    }
  }, [selectedDevice, captureType, updateStatus]);

  // Para captura de vídeo
  const stopCapture = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsCapturing(false);
    updateStatus("Captura interrompida", "info");
  }, [updateStatus]);

  // Handler para mudança de dispositivo
  const handleDeviceChange = useCallback(
    (deviceId: string) => {
      if (isCapturing) {
        stopCapture();
      }
      setSelectedDevice(deviceId);
    },
    [isCapturing, stopCapture]
  );

  // Handler para mudança de tipo de captura
  const handleCaptureTypeChange = useCallback(
    (type: CaptureType) => {
      if (isCapturing) {
        stopCapture();
      }
      setCaptureType(type);
    },
    [isCapturing, stopCapture]
  );

  // Carrega dispositivos na montagem
  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  // Configura listener de redimensionamento
  useEffect(() => {
    updateAspectRatio();
    window.addEventListener("resize", updateAspectRatio);
    return () => window.removeEventListener("resize", updateAspectRatio);
  }, [updateAspectRatio]);

  // Configura tracking da posição do mouse no vídeo
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleMouseMove = (event: MouseEvent) => {
      const rect = video.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      console.log(`Posição do mouse no vídeo: x=${x}, y=${y}`);
    };

    video.addEventListener("mousemove", handleMouseMove);

    return () => {
      video.removeEventListener("mousemove", handleMouseMove);
    };
  }, [isCapturing]);

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const openVideoWindow = async () => {
    try {
      // Verifique se WebviewWindow está definido antes de criar a janela
      if (typeof webviewWindow !== "undefined") {
        const videoWindow = new WebviewWindow("videoPlayer", {
          url: `/video?deviceId=${encodeURIComponent(
            selectedDevice
          )}&captureType=${captureType}`,
          title: "S",
          width: 2590,
          height: 1440,
          center: true,
          resizable: true,
          alwaysOnTop: false,
          skipTaskbar: false,
          decorations: true,
        });

        // Opcional: aguardar a janela ser criada
        await videoWindow.once("tauri://created", () => {
          console.log("Janela de vídeo criada!");
        });

        // Opcional: tratar erros
        await videoWindow.once("tauri://error", (e: any) => {
          console.error("Erro ao criar janela:", e);
        });
      } else {
        throw new Error("WebviewWindow não está definido.");
      }
    } catch (error) {
      console.error("Erro:", error);
    }
  };

  return (
    <div className="app-container">
      <header className="controls">
        <div className="control-group">
          <label htmlFor="captureType">Tipo de Captura:</label>
          <select
            id="captureType"
            className="capture-type-select"
            value={captureType}
            onChange={(e) =>
              handleCaptureTypeChange(e.target.value as CaptureType)
            }
            disabled={isCapturing}
          >
            <option value="camera">Câmera</option>
            <option value="screen">Captura de Tela</option>
          </select>
        </div>

        {captureType === "camera" && (
          <div className="control-group">
            <label htmlFor="deviceSelect">Dispositivo de Captura:</label>
            <select
              id="deviceSelect"
              className="device-select"
              value={selectedDevice}
              onChange={(e) => handleDeviceChange(e.target.value)}
              disabled={isCapturing}
            >
              <option value="">Selecione um dispositivo</option>
              {devices.map((device) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="button-group">
          <button
            className="btn btn-primary"
            onClick={startCapture}
            disabled={
              isCapturing || (captureType === "camera" && !selectedDevice)
            }
          >
            Iniciar Captura
          </button>
          <button
            className="btn btn-secondary"
            onClick={stopCapture}
            disabled={!isCapturing}
          >
            Parar Captura
          </button>

          <button className="btn btn-secondary" onClick={openVideoWindow}>
            Abrir Player de Vídeo
          </button>
        </div>

        <div className={`status ${status.type}`}>{status.message}</div>
      </header>

      <main className="video-wrapper">
        <div ref={containerRef} className="video-container">
          <video
            ref={videoRef}
            className="video-element"
            autoPlay
            playsInline
          />
        </div>
      </main>
    </div>
  );
}

export default App;
