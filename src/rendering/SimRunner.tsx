import { useFrame } from '@react-three/fiber';
import type { SimHost } from '../app/SimHost';

export function SimRunner({ host }: { host: SimHost }) {
  useFrame((_, delta) => {
    host.advance(Math.min(delta * 1000, 250));
  });
  return null;
}
