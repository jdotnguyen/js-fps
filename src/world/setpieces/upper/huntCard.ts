import * as THREE from 'three';
import type { Interactions } from '../../../actors/interaction.ts';
import { canvasTexture } from '../../kit/upperIndustryShared.ts';

/** Like a level key pickup, but its spot depends on where the last encounter ends. */
export function dropAccessCard(room: THREE.Group, at: THREE.Vector3, interactions: Interactions, take: () => void) {
  const face = canvasTexture(384, 240, (ctx) => {
    ctx.fillStyle = '#e6dcbf';
    ctx.fillRect(0, 0, 384, 240);
    ctx.fillStyle = '#134345';
    ctx.fillRect(0, 18, 384, 70);
    ctx.fillStyle = '#f9f6e1';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText('THALASSA', 24, 69);
    ctx.fillStyle = '#1f2f32';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('FULL ACCESS', 24, 155);
    ctx.fillRect(24, 183, 170, 14);
    ctx.fillRect(24, 206, 105, 8);
  });
  const foil = new THREE.MeshBasicMaterial({ map: face });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.112), foil);
  card.rotation.x = -Math.PI / 2;
  card.position.copy(at);
  card.position.y += 0.032;
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.038, 0.015), new THREE.MeshBasicMaterial());
  led.position.set(0.06, -0.04, 0.005);
  card.add(led);
  room.add(card);
  const { x, y, z } = at;
  const off = interactions.add({
    id: 'ud_card',
    prompt: 'Take full-access card',
    box: { min: [x - 0.57, y - 0.12, z - 0.57], max: [x + 0.57, y + 0.68, z + 0.57] },
    use: take,
  });
  return {
    update(time: number) {
      const pulse = 0.5 + 0.5 * Math.sin(5 * time);
      foil.color.setScalar(1 + 1.6 * pulse);
      led.material.color.setRGB(0.12, 2 + pulse * 5, 1.7);
    },
    dispose() {
      off();
      card.removeFromParent();
      face.dispose();
      foil.dispose();
      card.geometry.dispose();
      led.geometry.dispose();
      led.material.dispose();
    },
  };
}
