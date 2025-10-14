import { emit } from "@tauri-apps/api/event";
import { useCallback, useEffect, useState } from "react";
import {
  CaptureType,
  Status,
  StatusType,
  VideoDevice,
} from "../types/video.types";
import "./ControlsWindow.css";

function ControlsWindow() {
  const [devices, setDevices] = useState<VideoDevice[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string>("");
  const [captureType, setCaptureType] = useState<CaptureType>("camera");
  const [isCapturing, setIsCapturing] = useState<boolean>(false);
  const [status, setStatus] = useState<Status>({
    message: "Aguardando seleção de dispositivo",
    type: "info",
  });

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

      // Cria e abre a janela de vídeo
      try {
        const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");

        // Verifica se a janela já existe
        let videoWindow = await WebviewWindow.getByLabel("video");

        if (!videoWindow) {
          console.log("Criando nova janela de vídeo...");
          // Cria nova janela se não existir
          videoWindow = new WebviewWindow("video", {
            url: "/",
            title: "Video Capture - Player",
            width: 800,
            height: 600,
            resizable: true,
            minWidth: 400,
            minHeight: 300,
            visible: false, // Cria invisível primeiro
          });

          // Aguarda a janela ser criada
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }

        console.log("Mostrando janela de vídeo...");
        await videoWindow.show();
        await videoWindow.setFocus();
        console.log("Janela de vídeo aberta com sucesso");
      } catch (error) {
        console.error("Erro ao abrir janela de vídeo:", error);
      }

      // Emite evento para janela de vídeo
      await emit("video-capture-start", {
        streamId: stream.id,
        captureType,
        deviceId: selectedDevice,
      });

      console.log("Evento enviado para janela de vídeo:", {
        streamId: stream.id,
        captureType,
        deviceId: selectedDevice,
      });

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
  const stopCapture = useCallback(async () => {
    try {
      await emit("video-capture-stop", {});

      // Oculta a janela de vídeo
      try {
        const { WebviewWindow } = await import("@tauri-apps/api/webviewWindow");
        const videoWindow = await WebviewWindow.getByLabel("video");
        if (videoWindow) {
          await videoWindow.hide();
        }
      } catch (error) {
        console.error("Erro ao ocultar janela de vídeo:", error);
      }

      setIsCapturing(false);
      updateStatus("Captura interrompida", "info");
    } catch (error) {
      console.error("Erro ao parar captura:", error);
      updateStatus("Erro ao parar captura", "error");
    }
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

  return (
    <div className="controls-container">
      <div className="controls-header">
        <h2>Controles de Captura</h2>
      </div>

      <div className="controls-content">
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
          <button
            className="btn"
            onClick={async () => {
              try {
                const { WebviewWindow } = await import(
                  "@tauri-apps/api/webviewWindow"
                );
                let videoWindow = await WebviewWindow.getByLabel("video");

                if (!videoWindow) {
                  console.log("Criando nova janela de vídeo...");
                  videoWindow = new WebviewWindow("video", {
                    url: "/",
                    title: "Video Capture - Player",
                    width: 800,
                    height: 600,
                    resizable: true,
                    minWidth: 400,
                    minHeight: 300,
                    visible: false, // Cria invisível primeiro
                  });
                  console.log("Janela criada:", videoWindow);

                  // Aguarda a janela ser criada
                  await new Promise((resolve) => setTimeout(resolve, 1000));
                } else {
                  console.log("Janela já existe:", videoWindow);
                }

                await videoWindow.show();
                console.log("Janela de vídeo mostrada");
              } catch (error) {
                console.error("Erro ao mostrar janela:", error);
              }
            }}
            style={{ background: "#10b981", color: "white" }}
          >
            Testar Janela
          </button>
          <button
            className="btn"
            onClick={async () => {
              try {
                const { WebviewWindow } = await import(
                  "@tauri-apps/api/webviewWindow"
                );
                const allWindows = await WebviewWindow.getAll();
                console.log("Todas as janelas:", allWindows);

                const videoWindow = await WebviewWindow.getByLabel("video");
                console.log("Janela de vídeo encontrada:", videoWindow);
              } catch (error) {
                console.error("Erro ao listar janelas:", error);
              }
            }}
            style={{ background: "#f59e0b", color: "white" }}
          >
            Debug Janelas
          </button>
          <button
            className="btn"
            onClick={async () => {
              try {
                const { WebviewWindow } = await import(
                  "@tauri-apps/api/webviewWindow"
                );
                console.log("Criando janela de teste...");

                const testWindow = new WebviewWindow("test", {
                  url: "/",
                  title: "Teste",
                  width: 400,
                  height: 300,
                  visible: true,
                });

                console.log("Janela de teste criada:", testWindow);
              } catch (error) {
                console.error("Erro ao criar janela de teste:", error);
              }
            }}
            style={{ background: "#8b5cf6", color: "white" }}
          >
            Teste Simples
          </button>
        </div>

        <div className={`status ${status.type}`}>{status.message}</div>
      </div>
    </div>
  );
}

export default ControlsWindow;
