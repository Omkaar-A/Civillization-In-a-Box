import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { GraphicsQuality } from '../app/SimHost';

function PostProcessing({ quality }: { quality: GraphicsQuality }) {
  const { gl, scene, camera, size } = useThree();
  const bloom = useMemo(
    () => new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.35, 0.85),
    [],
  );
  const sma = useMemo(() => new SMAAPass(1, 1), []);
  const composer = useMemo(() => {
    const instance = new EffectComposer(gl);
    instance.addPass(new RenderPass(scene, camera));
    instance.addPass(bloom);
    instance.addPass(sma);
    instance.addPass(new OutputPass());
    return instance;
  }, [gl, scene, camera, bloom, sma]);

  useEffect(() => {
    bloom.enabled = quality === 'high' || quality === 'ultra';
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
    bloom.setSize(size.width, size.height);
    sma.setSize(size.width, size.height);
  }, [composer, bloom, sma, gl, quality, size.width, size.height]);

  useEffect(
    () => () => {
      composer.dispose();
      bloom.dispose();
      sma.dispose();
    },
    [composer, bloom, sma],
  );

  useFrame(() => composer.render(), 1);

  return null;
}

export function QualityRenderer({ quality }: { quality: GraphicsQuality }) {
  if (quality === 'low') return null;
  return <PostProcessing quality={quality} />;
}
