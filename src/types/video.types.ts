export interface VideoDevice {
  deviceId: string;
  label: string;
}

export type CaptureType = "camera" | "screen";

export type StatusType = "success" | "error" | "warning" | "info";

export interface Status {
  message: string;
  type: StatusType;
}

export interface ScreenCaptureOptions {
  video: {
    mediaSource: "screen" | "window" | "tab";
    width?: { ideal: number };
    height?: { ideal: number };
    frameRate?: { ideal: number };
  };
  audio?: boolean;
}
