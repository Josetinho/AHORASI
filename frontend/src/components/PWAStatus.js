import { useEffect, useRef } from "react";
import { Toast } from "primereact/toast";

export default function PWAStatus() {
  const toast = useRef(null);

  useEffect(() => {
    const show = (severity, summary, detail) =>
      toast.current?.show({ severity, summary, detail, life: 3000 });

    const onOnline = () =>
      show("success", "Conexión restaurada", "Las operaciones pendientes se enviarán.");
    const onOffline = () =>
      show("warn", "Sin conexión", "Estás en modo offline. Tus acciones se enviarán al reconectar.");

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  return <Toast ref={toast} position="bottom-right" />;
}
