import * as THREE from 'three';
import type { PieceOutput } from './types.ts';

/**
 * Burnt props (level-kit "A charred prop", openspec ep02-lobby-fire-redo D9): a prop placed with `charred: true` has the
 * materials of its built object remapped before the room merges it. Each source material maps, once, to a charred copy
 * (cached per source, never editing it, so the same prop unburnt elsewhere is untouched): near-black with a dull sheen and a
 * little of the original value kept so shapes still read; glass sooty and near opaque; anything that glows (screens,
 * sign faces, lamps, shader displays) dead black glass. Its display ticks and hum stop; its collision is untouched.
 */

/** How much of the source colour's value a charred surface keeps (linear), on top of the char's own. */
export const CHAR_KEEP = 0.045;
const CHAR_BASE = 0.009;
const CHAR_TINT = new THREE.Color(1, 0.86, 0.74);

const lum = (c: THREE.Color): number => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

/** Does this material light itself up (a screen, sign face, lamp or shader display)? */
function glows(m: THREE.Material): boolean {
  if (m instanceof THREE.ShaderMaterial) return true;
  if (m instanceof THREE.MeshBasicMaterial) return true;
  const any = m as THREE.Material & { emissive?: THREE.Color; emissiveIntensity?: number; emissiveMap?: THREE.Texture | null; map?: THREE.Texture | null };
  if (any.emissiveMap) return true;
  if (any.emissive && lum(any.emissive) * (any.emissiveIntensity ?? 1) > 0.02) return true;
  if (any.map instanceof THREE.CanvasTexture) return true;
  return false;
}

function isGlass(m: THREE.Material): boolean {
  if (m instanceof THREE.MeshPhysicalMaterial && m.transmission > 0) return true;
  return m.transparent && m.opacity < 0.95;
}

/** The charred copies of a level's materials, cached per source material; disposed with the level. */
export class CharredMaterials {
  private readonly cache = new Map<THREE.Material, THREE.Material>();
  private deadGlass: THREE.MeshStandardMaterial | null = null;
  private soot: THREE.MeshStandardMaterial | null = null;

  /** The charred copy of `src` (the same object for the same source). */
  map(src: THREE.Material): THREE.Material {
    if (src.userData['charred']) return src;
    const hit = this.cache.get(src);
    if (hit) return hit;
    const out = this.make(src);
    this.cache.set(src, out);
    return out;
  }

  private make(src: THREE.Material): THREE.Material {
    if (src instanceof THREE.LineBasicMaterial) {
      const m = new THREE.LineBasicMaterial({ color: new THREE.Color(CHAR_BASE, CHAR_BASE, CHAR_BASE) });
      m.userData['charred'] = true;
      return m;
    }
    if (glows(src)) return this.dead();
    if (isGlass(src)) return this.sooty();
    const s = src as THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null; normalMap?: THREE.Texture | null; normalScale?: THREE.Vector2; aoMap?: THREE.Texture | null; vertexColors?: boolean };
    const v = CHAR_BASE + CHAR_KEEP * Math.min(1, s.color ? lum(s.color) : 0.5);
    const m = new THREE.MeshStandardMaterial({
      color: CHAR_TINT.clone().multiplyScalar(v),
      // Charcoal has a dull sheen: a torch shows it as burnt black, not as pale ash.
      roughness: 0.72,
      metalness: 0,
      side: src.side,
      vertexColors: s.vertexColors === true,
    });
    // The source's texture keeps its pattern faintly (scaled by the dark colour); its relief stays.
    if (s.map && !(s.map instanceof THREE.CanvasTexture)) m.map = s.map;
    if (s.normalMap) {
      m.normalMap = s.normalMap;
      if (s.normalScale) m.normalScale.copy(s.normalScale);
    }
    if (s.aoMap) m.aoMap = s.aoMap;
    m.name = `${src.name || src.type}:charred`;
    m.userData['charred'] = true;
    return m;
  }

  /** Dead black glass: a screen, sign or lamp burnt out. */
  private dead(): THREE.MeshStandardMaterial {
    if (!this.deadGlass) {
      this.deadGlass = new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.3, metalness: 0.2, side: THREE.DoubleSide });
      this.deadGlass.name = 'charred:dead-glass';
      this.deadGlass.userData['charred'] = true;
    }
    return this.deadGlass;
  }

  /** Glass blackened by soot, near opaque. */
  private sooty(): THREE.MeshStandardMaterial {
    if (!this.soot) {
      this.soot = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.85, metalness: 0, transparent: true, opacity: 0.94, depthWrite: false, side: THREE.DoubleSide });
      this.soot.name = 'charred:soot-glass';
      this.soot.userData['charred'] = true;
    }
    return this.soot;
  }

  dispose(): void {
    for (const m of this.cache.values()) m.dispose();
    this.cache.clear();
    this.deadGlass = null;
    this.soot = null;
  }
}

/** Burn a built prop in place: its materials charred, points hidden, display ticks and hum stopped. Colliders unchanged. */
export function charPiece(out: PieceOutput, materials: CharredMaterials): void {
  out.object.traverse((o) => {
    if (o instanceof THREE.Points) {
      o.visible = false;
      return;
    }
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Line)) return;
    const mat = o.material as THREE.Material | THREE.Material[];
    // A see-through glow (a lamp's halo, a light shaft, a hologram) goes out entirely rather than turning into a black card.
    if ((Array.isArray(mat) ? mat : [mat]).every((m) => glows(m) && (m.transparent || m.blending === THREE.AdditiveBlending))) {
      o.visible = false;
      return;
    }
    o.material = Array.isArray(mat) ? mat.map((m) => materials.map(m)) : materials.map(mat);
  });
  delete out.tick;
  delete out.soundLoops;
  delete out.fogEmitters;
}
