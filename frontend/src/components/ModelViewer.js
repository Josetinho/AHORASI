// src/components/ModelViewer.jsx
import React, { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { useGLTF, OrbitControls, Environment, Html } from '@react-three/drei';

function Model({ url }) {
  const { scene } = useGLTF(url, true);
  // Ajustes rápidos para encuadrar el modelo
  // Puedes cambiar el scale para que calce mejor en tu canvas:
  return <primitive object={scene} scale={1.2} />;
}

export default function ModelViewer({
  url,
  height = 220,
  exposure = 0.9,
  allowZoom = false,
}) {
  // Evita recrear la key al re-renderizar
  const canvasKey = useMemo(() => url, [url]);

  return (
    <div
      style={{
        width: '97%',
        height,
        marginBottom: '1.1rem',
        borderRadius: 16,
        overflow: 'hidden',
        border: '2px solid #e5d197',
        background: '#111',
      }}
    >
      <Canvas
        key={canvasKey}
        camera={{ position: [0.8, 1.2, 2.4], fov: 35 }}
        dpr={[1, 2]}
      >
        <Suspense
          fallback={
            <Html center style={{ color: '#fff', fontWeight: 700 }}>
              Cargando modelo…
            </Html>
          }
        >
          <ambientLight intensity={0.8} />
          <Environment preset="city" background={false} />
          <Model url={url} />
          <OrbitControls
            enableZoom={allowZoom}
            enablePan={false}
            minPolarAngle={Math.PI / 4}
            maxPolarAngle={(Math.PI / 4) * 3}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
