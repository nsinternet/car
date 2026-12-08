import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { buildProceduralCar, type CarRig } from '../engine/carBuilder';
import { createConfiguredRenderer, scheduleAfterDraw } from '../engine/webglGuard';
import type { CarCustomization, CarSpec } from '../types/game';

interface GarageCanvasProps {
  car: CarSpec;
  customization: CarCustomization;
}

export function GarageCanvas({ car, customization }: GarageCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const carRigRef = useRef<CarRig | null>(null);
  const isSoftwareRef = useRef(false);
  const requestRenderRef = useRef<() => void>(() => {});

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    const { renderer, isSoftwareGl } = createConfiguredRenderer(width, height, 'high');
    isSoftwareRef.current = isSoftwareGl;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090c14);
    scene.fog = new THREE.FogExp2(0x090c14, 0.032);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.set(5.4, 2.25, 5.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 1.1;
    controls.minDistance = 4.2;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.target.set(0, 0.72, 0);

    // 3-point studio lighting + softbox
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.4);
    keyLight.position.set(7, 11, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    scene.add(hemi);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 1.5);
    rimLight.position.set(-7, 4, -7);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xffffff, 4.5, 7, 2.2);
      softbox.position.set(0, 5.2, 0);
      softbox.lookAt(0, 0, 0);
      scene.add(softbox);
    }

    // Showroom turntable platform
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.35, metalness: 0.4 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.04;
    floor.receiveShadow = true;
    scene.add(floor);

    const turntable = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.85, 0.12, 48),
      new THREE.MeshStandardMaterial({ color: 0x131926, metalness: 0.65, roughness: 0.25 }),
    );
    turntable.position.y = -0.06;
    turntable.receiveShadow = true;
    scene.add(turntable);

    const ringGlow = new THREE.Mesh(
      new THREE.RingGeometry(3.52, 3.62, 64),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide }),
    );
    ringGlow.rotation.x = -Math.PI / 2;
    ringGlow.position.y = 0.01;
    scene.add(ringGlow);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const renderFrame = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          controls.update();
          renderer.render(scene, camera);
          scheduleAfterDraw(
            renderer,
            () => {
              renderBusy = false;
              if (renderDirty && !disposed) renderFrame();
            },
            (id) => {
              frameId = id;
            },
          );
        });
      }
    };
    requestRenderRef.current = renderFrame;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
      const tick = () => {
        if (disposed) return;
        controls.update();
        renderer.render(scene, camera);
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    } else {
      controls.addEventListener('change', renderFrame);
      renderFrame();
    }

    const onResize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderFrame();
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', renderFrame);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (carRigRef.current) {
      scene.remove(carRigRef.current.group);
      carRigRef.current = null;
    }
    const rig = buildProceduralCar(car, customization, isSoftwareRef.current);
    rig.group.rotation.y = Math.PI * 0.15;
    scene.add(rig.group);
    carRigRef.current = rig;
    requestRenderRef.current();
  }, [car, customization]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#090c14]/90 text-slate-200 text-sm">
          Restoring 3D showroom viewport...
        </div>
      )}
    </div>
  );
}
