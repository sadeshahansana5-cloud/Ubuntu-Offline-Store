import React from "react";
import { createRoot } from "react-dom/client";
import { UbuntuOfflineStore } from "./components/store/UbuntuOfflineStore";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <UbuntuOfflineStore />
  </React.StrictMode>,
);
