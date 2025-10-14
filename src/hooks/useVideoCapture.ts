import { useCallback, useEffect, useRef, useState } from "react";
import {
  CaptureType,
  ScreenCaptureOptions,
  Status,
  StatusType,
  VideoDevice,
} from "../types/video.types";

interface UseVideoCaptureReturn {
  devices: VideoDevice[];
  selectedDevice: string;
  captureType: CaptureType;
  isCapturing: boolean;
  status: Status;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  setSelectedDevice: (deviceId: string) => void;
  setCaptureType: (type: CaptureType) => void;
  startCapture: () => Promise<void>;
  stopCapture: () => void;
}

export const useVideoCapture = (): UseVideoCaptureReturn => {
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

  const updateStatus = useCallback((message: string, type: StatusType) => {
    setStatus({ message, type });
  }, []);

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

  const startCapture = useCallback(async () => {
    if (captureType === "camera" && !selectedDevice) {
      updateStatus("Por favor, selecione um dispositivo", "warning");
      return;
    }

    try {
      let stream: MediaStream;

      if (captureType === "screen") {
        const constraints: ScreenCaptureOptions = {
          video: {
            mediaSource: "screen",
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

  // Carrega dispositivos na montagem
  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  return {
    devices,
    selectedDevice,
    captureType,
    isCapturing,
    status,
    videoRef,
    setSelectedDevice,
    setCaptureType,
    startCapture,
    stopCapture,
  };
};
