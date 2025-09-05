// Este es un modelo 3D simple de un traje usando Three.js
// Hacemos que THREE esté disponible globalmente para la carga dinámica
const createSuitModel = () => {
  const group = new window.THREE.Group();
  
  // Crear el cuerpo del traje
  const bodyGeometry = new window.THREE.BoxGeometry(1.5, 2, 0.5);
  const bodyMaterial = new window.THREE.MeshStandardMaterial({ 
    color: 0x111111,
    roughness: 0.5,
    metalness: 0.2
  });
  const body = new window.THREE.Mesh(bodyGeometry, bodyMaterial);
  body.position.y = 0.5;
  group.add(body);
  
  // Crear el cuello de la camisa
  const collarGeometry = new window.THREE.CylinderGeometry(0.4, 0.5, 0.1, 8);
  const collarMaterial = new window.THREE.MeshStandardMaterial({ 
    color: 0xffffff,
    roughness: 0.7,
    metalness: 0.1
  });
  const collar = new window.THREE.Mesh(collarGeometry, collarMaterial);
  collar.position.y = 1.5;
  collar.rotation.x = Math.PI / 2;
  group.add(collar);
  
  // Crear el nudo de la corbata
  const tieKnotGeometry = new window.THREE.BoxGeometry(0.2, 0.2, 0.1);
  const tieKnotMaterial = new window.THREE.MeshStandardMaterial({ 
    color: 0xcc0000,
    roughness: 0.5
  });
  const tieKnot = new window.THREE.Mesh(tieKnotGeometry, tieKnotMaterial);
  tieKnot.position.set(0, 1.5, 0.25);
  group.add(tieKnot);
  
  // Crear la parte inferior de la corbata
  const tieGeometry = new window.THREE.ConeGeometry(0.1, 0.5, 4);
  const tieMaterial = new window.THREE.MeshStandardMaterial({ 
    color: 0xcc0000,
    roughness: 0.5
  });
  const tie = new window.THREE.Mesh(tieGeometry, tieMaterial);
  tie.position.set(0, 1.2, 0.3);
  tie.rotation.x = Math.PI;
  group.add(tie);
  
  // Crear los botones
  const buttonGeometry = new window.THREE.SphereGeometry(0.05, 16, 16);
  const buttonMaterial = new window.THREE.MeshStandardMaterial({ 
    color: 0xcccccc,
    roughness: 0.3,
    metalness: 0.8
  });
  
  // Añadir botones
  for (let i = 0; i < 3; i++) {
    const button = new window.THREE.Mesh(buttonGeometry, buttonMaterial);
    button.position.set(0, 0.8 - (i * 0.3), 0.26);
    group.add(button);
  }
  
  return group;
};

// Hacer la función disponible globalmente
window.createSuitModel = createSuitModel;
