import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { SimHost } from '../app/SimHost';
import { useWorldVersion } from '../app/hooks';
import { DayNightLights } from './DayNightLights';
import { EventMarkers } from './EventMarkers';
import { QualityRenderer } from './QualityRenderer';
import { CameraRig } from './CameraRig';
import { Buildings } from './Buildings';
import { GlassBox } from './GlassBox';
import { Inhabitants } from './Inhabitants';
import { SimRunner } from './SimRunner';
import { TerrainMesh } from './TerrainMesh';
import { Vegetation } from './Vegetation';
import { Water } from './Water';

export function Scene({ host }: { host: SimHost }) {
  useWorldVersion(host);
  const { width, height } = host.world;
  const maxDpr = host.quality === 'ultra' ? 3 : host.quality === 'high' ? 2 : host.quality === 'medium' ? 1.5 : 1;

  return (
    <Canvas
      shadows={host.quality !== 'low'}
      dpr={[1, maxDpr]}
      camera={{ position: [width * 0.9, height * 1.1, width * 1.1], fov: 42 }}
      gl={{ antialias: host.quality !== 'low', powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.25;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <color attach="background" args={['#0b1020']} />
      <fog attach="fog" args={['#9db8d2', 55, 160]} />
      <DayNightLights host={host} />
      <SimRunner host={host} />
      <QualityRenderer quality={host.quality} />
      <CameraRig host={host} />
      <TerrainMesh host={host} />
      <Vegetation host={host} />
      <Water host={host} />
      <Buildings host={host} />
      <EventMarkers host={host} />
      <GlassBox width={width} height={height} />
      <Inhabitants host={host} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width / 2, -0.92, height / 2]} receiveShadow>
        <planeGeometry args={[300, 300]} />
        <meshStandardMaterial color="#14171d" roughness={1} />
      </mesh>
      <OrbitControls
        makeDefault
        target={[width / 2, 1.5, height / 2]}
        minDistance={8}
        maxDistance={120}
        maxPolarAngle={Math.PI / 2 - 0.04}
        enableDamping
      />
    </Canvas>
  );
}
