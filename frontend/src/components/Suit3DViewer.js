import React, { Suspense, useRef, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { Button } from 'primereact/button';

// Componente para cargar el modelo GLB
function Model({ url }) {
  const { scene } = useGLTF(url);
  const modelRef = useRef();
  const { camera } = useThree();

  useEffect(() => {
    if (scene) {
      // grupo para contener el modelo y centrarlo
      const modelGroup = new THREE.Group();
      scene.parent.add(modelGroup);
      modelGroup.add(scene);
      
      // Calcular el bounding box del modelo
      const box = new THREE.Box3().setFromObject(scene);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      
      // Calcular el factor de escala
      const targetSize = 4;
      const scale = targetSize / Math.max(size.x, size.y, size.z);
      
      // Aplicar escala y centrar el modelo
      scene.scale.set(scale, scale, scale);
      scene.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
      
      // Posicionar el grupo en el origen
      modelGroup.position.set(0, 0, 0);
      
      // Ajustar la cámara
      const maxDim = Math.max(size.x, size.y, size.z) * scale;
      const cameraZ = maxDim * 2.5;
      
      camera.position.set(0, maxDim * 0.5, cameraZ);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      
      // Asegurarse de que el modelo esté centrado en el grupo
      scene.updateMatrixWorld();
      
      return () => {
        // Limpiar al desmontar
        if (scene.parent) {
          scene.parent.remove(scene);
        }
      };
    }
  }, [scene, camera]);

  useFrame(() => {
    if (modelRef.current) {
      modelRef.current.rotation.y += 0.003;
    }
  });

  return <primitive 
    object={scene} 
    ref={modelRef}
    scale={1}
  />;
}

// Componente principal del visor 3D
function Suit3DViewer() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  if (error) {
    return (
      <div className="flex justify-content-center align-items-center" style={{ height: '400px', backgroundColor: '#f8f9fa' }}>
        <div className="text-center p-4">
          <i className="pi pi-exclamation-triangle" style={{ fontSize: '2rem', color: '#f44336', marginBottom: '1rem' }}></i>
          <h3>Error al cargar el modelo 3D</h3>
          <p>{error.message}</p>
          <Button 
            label="Reintentar" 
            icon="pi pi-refresh" 
            className="p-button-outlined p-button-rounded"
            onClick={() => window.location.reload()}
          />
        </div>
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: '70vh', position: 'relative', backgroundColor: '#f8f9fa' }}>
      {loading ? (
        <div className="flex justify-content-center align-items-center" style={{ height: '100%' }}>
          <i className="pi pi-spin pi-spinner" style={{ fontSize: '2rem' }}></i>
        </div>
      ) : (
        <Canvas
          camera={{ position: [5, 2, 5], fov: 45 }}
          style={{ background: '#f8f9fa' }}
          shadows
        >
          <color attach="background" args={['#f8f9fa']} />
          
          {/* Luces */}
          <ambientLight intensity={0.8} />
          <directionalLight
            position={[5, 5, 5]}
            intensity={1.2}
            castShadow
          />
          <directionalLight position={[-5, 5, -5]} intensity={0.5} />
          <pointLight position={[0, 5, 5]} intensity={0.5} />
          
          {/* Suelo para sombras */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]} receiveShadow>
            <planeGeometry args={[10, 10]} />
            <shadowMaterial opacity={0.2} color="#cccccc" />
          </mesh>
          
          <Suspense fallback={null}>
            <Model url="/models/hombre_cueca.glb" />
          </Suspense>
          
          <OrbitControls 
            enableZoom={true}
            enablePan={false}
            enableRotate={true}
            minDistance={2}
            maxDistance={20}
            autoRotate
            autoRotateSpeed={0.5}
            target={[0, 0, 0]}
            enableDamping={true}
            dampingFactor={0.05}
            screenSpacePanning={false}
          />
          
          <Environment preset="city" />
        </Canvas>
      )}
      
      <div style={{
        position: 'absolute',
        bottom: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        color: 'white',
        backgroundColor: 'rgba(0,0,0,0.6)',
        padding: '8px 20px',
        borderRadius: '20px',
        fontSize: '14px',
        backdropFilter: 'blur(4px)',
        boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
        zIndex: 10
      }}>
        <i className="pi pi-arrows-alt mr-2"></i>
        <span>Arrastra para rotar • Rueda del mouse para hacer zoom</span>
      </div>
    </div>
  );
}

export default Suit3DViewer;