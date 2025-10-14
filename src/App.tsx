import { getCurrentWindow } from "@tauri-apps/api/window";
import ControlsWindow from "./components/ControlsWindow";
import VideoWindow from "./components/VideoWindow";

function App() {
  const currentWindow = getCurrentWindow();
  const windowLabel = currentWindow.label;

  console.log("Window label:", windowLabel);

  // Determina qual componente renderizar baseado na janela
  if (windowLabel === "main") {
    return <ControlsWindow />;
  } else if (windowLabel === "video") {
    return <VideoWindow />;
  }

  // Fallback: se não conseguir detectar, mostra controles
  console.log("Fallback: mostrando controles");
  return <ControlsWindow />;
}

export default App;
