import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SimHost } from '../app/SimHost';
import { useHostVersion } from '../app/hooks';
import { makeHeightSampler } from './terrainGeometry';

interface OrbitControlsLike {
  enabled: boolean;
  target: THREE.Vector3;
  update: () => void;
}

export function CameraRig({ host }: { host: SimHost }) {
  useHostVersion(host);
  const { camera, gl } = useThree();
  const controls = useThree((state) => state.controls) as unknown as OrbitControlsLike | null;
  const sampleHeight = useMemo(() => makeHeightSampler(host.world), [host.world]);
  const orbitPosition = useRef(new THREE.Vector3());
  const orbitTarget = useRef(new THREE.Vector3());
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const wasCustomView = useRef(false);

  useEffect(() => {
    const element = gl.domElement;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onPointerDown = (event: PointerEvent) => {
      if (!host.mindOpen) return;
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
      element.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging || !host.mindOpen) return;
      host.look(event.clientX - lastX, event.clientY - lastY);
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const onPointerUp = (event: PointerEvent) => {
      dragging = false;
      if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
    };
    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerup', onPointerUp);
    element.addEventListener('pointercancel', onPointerUp);
    return () => {
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('pointercancel', onPointerUp);
    };
  }, [gl, host]);

  useFrame(() => {
    const inhabitant = host.selectedId === null ? null : host.world.inhabitants[host.selectedId];
    const controlling = host.mindOpen && !!inhabitant?.alive;
    if (controls) controls.enabled = !controlling;

    if (controlling && inhabitant) {
      if (!wasCustomView.current) {
        orbitPosition.current.copy(camera.position);
        if (controls) orbitTarget.current.copy(controls.target);
      }
      const alpha = host.alpha;
      const x = inhabitant.prevX + (inhabitant.x - inhabitant.prevX) * alpha;
      const z = inhabitant.prevZ + (inhabitant.z - inhabitant.prevZ) * alpha;
      const scale = inhabitant.ageYears < 16 ? 0.65 : 1;
      const ground = sampleHeight(x, z);
      const viewYaw = host.cameraMode === 'first' ? host.viewYaw : inhabitant.facing;

      if (host.cameraMode === 'first') {
        camera.position.set(x, ground + 0.85 * scale, z);
        const cosPitch = Math.cos(host.viewPitch);
        lookTarget.set(
          camera.position.x + Math.sin(viewYaw) * cosPitch,
          camera.position.y + Math.sin(host.viewPitch),
          camera.position.z + Math.cos(viewYaw) * cosPitch,
        );
      } else if (host.cameraMode === 'back') {
        camera.position.set(
          x - Math.sin(viewYaw) * 3,
          ground + 1.8 * scale,
          z - Math.cos(viewYaw) * 3,
        );
        lookTarget.set(
          x + Math.sin(viewYaw) * 1.5,
          ground + 1.0 * scale,
          z + Math.cos(viewYaw) * 1.5,
        );
      } else {
        camera.position.set(
          x + Math.sin(viewYaw) * 2,
          ground + 1.8 * scale,
          z + Math.cos(viewYaw) * 2,
        );
        lookTarget.set(x, ground + 1.0 * scale, z);
      }
      camera.lookAt(lookTarget);
    } else if (wasCustomView.current) {
      camera.position.copy(orbitPosition.current);
      if (controls) {
        controls.target.copy(orbitTarget.current);
        controls.update();
      }
    }
    wasCustomView.current = controlling;
  });

  return null;
}
