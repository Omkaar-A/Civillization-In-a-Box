import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SimHost } from '../app/SimHost';
import { timeOfDay } from '../simulation/time';

export function DayNightLights({ host }: { host: SimHost }) {
  const sun = useRef<THREE.DirectionalLight>(null!);
  const ambient = useRef<THREE.AmbientLight>(null!);
  const { scene } = useThree();
  const target = useMemo(() => new THREE.Object3D(), []);
  const daySky = useMemo(() => new THREE.Color('#9db8d2'), []);
  const nightSky = useMemo(() => new THREE.Color('#0b1020'), []);
  const sunDay = useMemo(() => new THREE.Color('#fff1d6'), []);
  const sunNight = useMemo(() => new THREE.Color('#8fa8d8'), []);

  useFrame(() => {
    const t = timeOfDay(host.world.tick + host.alpha);
    const angle = t * Math.PI * 2;
    const daylight = Math.max(0, Math.sin(angle));
    const light = sun.current;
    if (!light) return;
    if (daylight > 0.02) {
      light.position.set(Math.cos(angle) * 50, Math.sin(angle) * 50, 25);
      light.intensity = 0.25 + daylight * 1.1;
      light.color.copy(sunNight).lerp(sunDay, daylight);
    } else {
      light.position.set(-30, 45, -20);
      light.intensity = 0.22;
      light.color.copy(sunNight);
    }
    if (ambient.current) ambient.current.intensity = 0.12 + daylight * 0.3;
    const background = scene.background;
    if (background instanceof THREE.Color) {
      background.lerpColors(nightSky, daySky, daylight);
    }
  });

  return (
    <>
      <primitive object={target} position={[host.world.width / 2, 0, host.world.height / 2]} />
      <ambientLight ref={ambient} intensity={0.4} />
      <directionalLight
        ref={sun}
        castShadow
        target={target}
        position={[30, 50, 25]}
        intensity={1}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-far={150}
      />
    </>
  );
}
