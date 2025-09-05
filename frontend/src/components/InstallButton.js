import { useEffect, useState } from "react";
import { Button } from "primereact/button";

/**
 * Muestra un botón solo cuando el navegador dispara `beforeinstallprompt`.
 * En iOS Safari no existe este evento; el usuario debe usar "Compartir → Agregar a pantalla de inicio".
 */
export default function InstallButton({ className = "" }) {
  const [promptEvent, setPromptEvent] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();      // evita el mini-infobar
      setPromptEvent(e);
      setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const onInstall = async () => {
    if (!promptEvent) return;
    const { outcome } = await promptEvent.prompt(); // muestra el modal nativo
    setPromptEvent(null);
    setVisible(false);
    console.log("A2HS outcome:", outcome); // "accepted" | "dismissed"
  };

  if (!visible) return null;

  return (
    <Button
      label="Instalar app"
      icon="pi pi-download"
      onClick={onInstall}
      className={`p-button-rounded p-button-sm install-fab ${className}`}
    />
  );
}
