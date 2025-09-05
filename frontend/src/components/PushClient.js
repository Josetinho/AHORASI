// src/components/PushClient.jsx
import { useEffect, useRef } from "react";
import axios from "axios";
import { Toast } from "primereact/toast";
import { setupMessaging, onForegroundMessage } from "../firebase";

export default function PushClient() {
  const toast = useRef(null);

  useEffect(() => {
    // Solo en build/preview (PWA); en dev (npm start) no hay SW
    if (process.env.NODE_ENV !== "production") return;

    let unsubscribe = () => {};

    (async () => {
      try {
        if (!("Notification" in window) || !navigator.serviceWorker) return;

        const perm = await Notification.requestPermission();
        if (perm !== "granted") return;

        // SW ya está registrado por tu PWA (registerSW)
        const swReg = await navigator.serviceWorker.getRegistration();
        const result = await setupMessaging(swReg);
        if (!result) return;

        const { messaging, token } = result;
        console.log('FCM token:', token);
        localStorage.setItem('fcmToken', token);


        // Enviar token al backend (añade tu JWT si lo guardas en localStorage)
        const authToken = localStorage.getItem("token"); // ajusta la clave si usas otra
        try {
          await axios.post(
            "/api/users/me/fcm-token",
            { token },
            { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} }
          );
        } catch (e) {
          // Es normal ver 404 hasta crear la ruta en el Paso 3
          if (e?.response?.status !== 404) console.error("Error guardando FCM token:", e);
        }

        // Mensajes en foreground → Toast
        onForegroundMessage(messaging, (payload) => {
          const { title, body } = payload.notification || {};
          if (title || body) {
            toast.current?.show({
              severity: "info",
              summary: title || "Notificación",
              detail: body || "",
              life: 4000,
            });
          }
        });
      } catch (err) {
        console.error("FCM init error:", err);
      }
    })();

    return () => unsubscribe();
  }, []);

  return <Toast ref={toast} position="bottom-right" />;
}
