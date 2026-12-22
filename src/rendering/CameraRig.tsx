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

type ViewMode = 'orbit' | 'custom' | 'restoring';

function constrainCamera(
  position: THREE.Vector3,
  width: number,
  height: number,
  sampleHeight: (x: number, z: number) => number,
): void {
  position.x = Math.max(0.2, Math.min(width - 0.2, position.x));
  position.z = Math.max(0.2, Math.min(height - 0.2, position.z));
  position.y = Math.max(position.y, sampleHeight(position.x, position.z) + 0.35);
}

export function CameraRig({ host }: { host: SimHost }) {
  useHostVersion(host);
  const { camera, gl } = useThree();
  const controls = useThree((state) => state.controls) as unknown as OrbitControlsLike | null;
  const sampleHeight = useMemo(() => makeHeightSampler(host.world), [host.world]);
  const orbitPosition = useRef(new THREE.Vector3());
  const orbitTarget = useRef(new THREE.Vector3());
  const currentPosition = useRef(new THREE.Vector3());
  const currentLook = useRef(new THREE.Vector3());
  const desiredPosition = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);
  const direction = useMemo(() => new THREE.Vector3(), []);
  const viewMode = useRef<ViewMode>('orbit');
  const hasOrbitSnapshot = useRef(false);

  useEffect(() => {
    const element = gl.domElement;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onPointerDown = (event: PointerEvent) => {
      if (!host.mindOpen || event.button !== 0) return;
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

  useFrame((_, delta) => {
    const inhabitant = host.selectedId === null ? null : host.world.inhabitants[host.selectedId];
    const controlling = host.mindOpen && !!inhabitant?.alive;
    const smoothing = 1 - Math.exp(-Math.min(delta, 0.1) * 10);

    if (controlling && inhabitant) {
      if (viewMode.current !== 'custom') {
        if (viewMode.current === 'orbit' && controls) {
          orbitPosition.current.copy(camera.position);
          orbitTarget.current.copy(controls.target);
          hasOrbitSnapshot.current = true;
        }
        viewMode.current = 'custom';
        currentPosition.current.copy(camera.position);
        if (controls) {
          currentLook.current.copy(controls.target);
        } else {
          camera.getWorldDirection(direction);
          currentLook.current.copy(camera.position).add(direction);
        }
      }
      if (controls) controls.enabled = false;

      const alpha = host.alpha;
      const x = inhabitant.prevX + (inhabitant.x - inhabitant.prevX) * alpha;
      const z = inhabitant.prevZ + (inhabitant.z - inhabitant.prevZ) * alpha;
      const scale = inhabitant.ageYears < 16 ? 0.65 : 1;
      const ground = sampleHeight(x, z);
      const viewYaw = host.cameraMode === 'first' ? host.viewYaw : inhabitant.facing;

      if (host.cameraMode === 'first') {
        desiredPosition.set(x, ground + 0.95 * scale, z);
        const cosPitch = Math.cos(host.viewPitch);
        desiredLook.set(
          desiredPosition.x + Math.sin(viewYaw) * cosPitch,
          desiredPosition.y + Math.sin(host.viewPitch),
          desiredPosition.z + Math.cos(viewYaw) * cosPitch,
        );
      } else if (host.cameraMode === 'back') {
        desiredPosition.set(
          x - Math.sin(viewYaw) * 3,
          ground + 1.8 * scale,
          z - Math.cos(viewYaw) * 3,
        );
        desiredLook.set(x + Math.sin(viewYaw) * 1.5, ground + 1.0 * scale, z + Math.cos(viewYaw) * 1.5);
      } else {
        desiredPosition.set(x + Math.sin(viewYaw) * 2, ground + 1.8 * scale, z + Math.cos(viewYaw) * 2);
        desiredLook.set(x, ground + 1.0 * scale, z);
      }
      constrainCamera(desiredPosition, host.world.width, host.world.height, sampleHeight);
      currentPosition.current.lerp(desiredPosition, smoothing);
      currentLook.current.lerp(desiredLook, smoothing);
      camera.position.copy(currentPosition.current);
      camera.lookAt(currentLook.current);
      return;
    }

    if (viewMode.current === 'custom') viewMode.current = 'restoring';
    if (viewMode.current === 'restoring') {
      if (!hasOrbitSnapshot.current) {
        viewMode.current = 'orbit';
        if (controls) controls.enabled = true;
        return;
      }
      if (controls) controls.enabled = false;
      currentPosition.current.lerp(orbitPosition.current, smoothing);
      currentLook.current.lerp(orbitTarget.current, smoothing);
      camera.position.copy(currentPosition.current);
      camera.lookAt(currentLook.current);
      if (camera.position.distanceTo(orbitPosition.current) < 0.05) {
        camera.position.copy(orbitPosition.current);
        if (controls) {
          controls.target.copy(orbitTarget.current);
          controls.enabled = true;
          controls.update();
        }
        viewMode.current = 'orbit';
      }
      return;
    }
    if (controls) controls.enabled = true;
  });

  return null;
}
