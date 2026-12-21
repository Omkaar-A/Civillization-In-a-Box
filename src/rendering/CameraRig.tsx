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
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F5' && host.mindOpen) {
        event.preventDefault();
        host.cycleCameraMode();
      }
    };
    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerup', onPointerUp);
    element.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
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
      const viewYaw = host.viewYaw;
      const pitch = host.viewPitch;

      if (host.cameraMode === 'first') {
        camera.position.set(x, ground + 0.85 * scale, z);
        const cosPitch = Math.cos(pitch);
        lookTarget.set(
          camera.position.x + Math.sin(viewYaw) * cosPitch,
          camera.position.y + Math.sin(pitch),
          camera.position.z + Math.cos(viewYaw) * cosPitch,
        );
      } else {
        const distance = host.cameraMode === 'back' ? 3 : 2;
        const direction = host.cameraMode === 'back' ? -1 : 1;
        const lookAhead = host.cameraMode === 'back' ? 1.5 : 0;
        const height = Math.max(ground + 0.4, ground + (1.8 + Math.sin(pitch) * 2) * scale);
        camera.position.set(
          x + Math.sin(viewYaw) * distance * direction,
          height,
          z + Math.cos(viewYaw) * distance * direction,
        );
        lookTarget.set(
          x + Math.sin(viewYaw) * lookAhead,
          ground + 1.0 * scale,
          z + Math.cos(viewYaw) * lookAhead,
        );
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
