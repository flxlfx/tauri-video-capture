import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { VideoPlayer } from "./components/VideoPlayer";
import { VideoWindow } from "./components/VideoWindow";

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
  },
  {
    path: "/video",
    element: <VideoWindow />,
  },
  {
    path: "/video-window",
    element: <VideoPlayer />,
  },
]);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <RouterProvider router={router} />,
  </React.StrictMode>
);
