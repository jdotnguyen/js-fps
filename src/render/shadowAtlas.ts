import * as THREE from 'three';

/**
 * Shadow atlas (render-lighting spec "Shadow lights on High are not capped"). On High, shadowed room lights do not
 * each take a shadow-map texture unit: every one renders its depth into its own tile of one shared depth texture,
 * and its light data (position, cone, colour, shadow matrix, tile) goes into one float texture. Every lit material
 * samples both through one struct uniform, so the number of shadowed lights costs two texture units in total and
 * changes without recompiling a material. Three's own shadow pass draws each tile (caster filtering, skinning,
 * custom depth materials and frustum culling stay three's), redrawn only when the light's pool asks for it.
 *
 * The lit shaders get a loop after three's spot lights (`lights_fragment_begin`): each packed light is shaded like a
 * three `SpotLight` (same cone and distance falloff, same `RE_Direct`) and shadowed by a 5-tap soft PCF lookup into
 * its tile, matching three's `PCFShadowMap`. Positions are world space and turned into view space in the shader, so
 * every camera (room captures, camera feeds) shades them correctly.
 */

/** RGBA float texels per packed light in the data texture. */
export const TEXELS_PER_LIGHT = 9;
/** Most tiles an atlas grows to (8 x 8). */
export const MAX_ATLAS_TILES = 64;
/** Soft-PCF radius of an atlas shadow in tile texels (matches the pool's cones). */
const DEFAULT_RADIUS = 2;

/** The struct every lit material shares by reference (`atlasShadow` in the patched shaders). */
export interface AtlasShadowValue {
  map: THREE.Texture;
  data: THREE.DataTexture;
  count: number;
  /** One tile texel in tile UV (1 / tile size). */
  tileTexel: number;
}

const PARS_MARK = '// shadow-atlas pars';
const LOOP_MARK = '// shadow-atlas lights';
const LOOP_ANCHOR = '#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )';

/** Declarations appended to `lights_pars_begin`: only the built-in lit materials (and their copies) get them. */
export const ATLAS_PARS = /* glsl */ `
${PARS_MARK}
#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG ) || defined( TOON )
#define SHADOW_ATLAS
struct AtlasShadow {
	sampler2DShadow map;
	highp sampler2D data;
	int count;
	float tileTexel;
};
uniform AtlasShadow atlasShadow;

float atlasIgn( const in vec2 p ) {
	return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) );
}

// coord: tile UV in xy, biased depth in z. tile: atlas UV offset (xy), tile scale (z), PCF radius in texels (w).
float atlasShadowAt( const in vec3 coord, const in vec4 tile, const in float intensity ) {
	if ( coord.x < 0.0 || coord.x > 1.0 || coord.y < 0.0 || coord.y > 1.0 || coord.z > 1.0 ) return 1.0;
	float phi = atlasIgn( gl_FragCoord.xy ) * 6.283185307;
	float radius = tile.w * atlasShadow.tileTexel;
	float lo = 0.5 * atlasShadow.tileTexel;
	float shadow = 0.0;
	for ( int k = 0; k < 5; k ++ ) {
		float r = sqrt( ( float( k ) + 0.5 ) / 5.0 );
		float theta = float( k ) * 2.399963229728653 + phi;
		vec2 uv = clamp( coord.xy + vec2( cos( theta ), sin( theta ) ) * r * radius, vec2( lo ), vec2( 1.0 - lo ) );
		shadow += texture( atlasShadow.map, vec3( tile.xy + uv * tile.z, coord.z ) );
	}
	return mix( 1.0, shadow * 0.2, intensity );
}
#endif
`;

/** The loop inserted after three's spot lights in `lights_fragment_begin`. */
export const ATLAS_LOOP = /* glsl */ `
${LOOP_MARK}
#if defined( SHADOW_ATLAS ) && defined( RE_Direct )
{
	mat3 atlasRot = mat3( viewMatrix );
	// The view matrix is rigid, so its inverse is the transposed rotation: v * M is transpose( M ) * v.
	vec3 atlasWorld = ( geometryPosition - viewMatrix[ 3 ].xyz ) * atlasRot;
	vec3 atlasNormal = nonPerturbedNormal * atlasRot;
	for ( int i = 0; i < atlasShadow.count; i ++ ) {
		vec4 a0 = texelFetch( atlasShadow.data, ivec2( 0, i ), 0 ); // world position, distance
		vec4 a1 = texelFetch( atlasShadow.data, ivec2( 1, i ), 0 ); // world direction from target to light, decay
		vec4 a2 = texelFetch( atlasShadow.data, ivec2( 2, i ), 0 ); // colour x intensity, cone cos
		vec4 a3 = texelFetch( atlasShadow.data, ivec2( 3, i ), 0 ); // penumbra cos, bias, normal bias, shadow intensity
		vec3 lVector = ( viewMatrix * vec4( a0.xyz, 1.0 ) ).xyz - geometryPosition;
		directLight.direction = normalize( lVector );
		float spotAttenuation = getSpotAttenuation( a2.w, a3.x, dot( directLight.direction, normalize( atlasRot * a1.xyz ) ) );
		if ( spotAttenuation <= 0.0 ) continue;
		directLight.color = a2.rgb * spotAttenuation * getDistanceAttenuation( length( lVector ), a0.w, a1.w );
		directLight.visible = directLight.color != vec3( 0.0 );
		if ( ! directLight.visible ) continue;
		#ifdef USE_SHADOWMAP
		if ( receiveShadow ) {
			vec4 tile = texelFetch( atlasShadow.data, ivec2( 4, i ), 0 );
			mat4 shadowMatrix = mat4(
				texelFetch( atlasShadow.data, ivec2( 5, i ), 0 ),
				texelFetch( atlasShadow.data, ivec2( 6, i ), 0 ),
				texelFetch( atlasShadow.data, ivec2( 7, i ), 0 ),
				texelFetch( atlasShadow.data, ivec2( 8, i ), 0 )
			);
			vec4 shadowCoord = shadowMatrix * vec4( atlasWorld + atlasNormal * a3.z, 1.0 );
			shadowCoord.xyz /= shadowCoord.w;
			shadowCoord.z += a3.y;
			directLight.color *= atlasShadowAt( shadowCoord.xyz, tile, a3.w );
		}
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
}
#endif

`;

/** ShaderLib entries whose programs read the atlas (the lit built-in materials). */
const LIT_LIBS = ['standard', 'physical', 'lambert', 'phong', 'toon'] as const;

function placeholderDepth(): THREE.WebGLRenderTarget {
  const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  configureDepth(depth, 'shadow-atlas:placeholder');
  const rt = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RedFormat, depthTexture: depth });
  rt.texture.name = 'shadow-atlas:placeholder-color';
  return rt;
}

/** A depth texture three's PCF shadow lookups can sample with a hardware compare (as WebGLShadowMap sets it up). */
function configureDepth(depth: THREE.DepthTexture, name: string): void {
  depth.name = name;
  depth.format = THREE.DepthFormat;
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = THREE.LinearFilter;
  depth.magFilter = THREE.LinearFilter;
}

function dataTexture(rows: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Float32Array(TEXELS_PER_LIGHT * Math.max(1, rows) * 4), TEXELS_PER_LIGHT, Math.max(1, rows), THREE.RGBAFormat, THREE.FloatType);
  tex.name = 'shadow-atlas:lights';
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const placeholder = placeholderDepth();
const emptyData = dataTexture(1);

/** The one struct value every lit program reads. Shared by reference, never cloned (it is a plain object). */
export const atlasShadow: AtlasShadowValue = {
  map: placeholder.depthTexture!,
  data: emptyData,
  count: 0,
  tileTexel: 1,
};

let patched = false;
const prepared = new WeakSet<THREE.WebGLRenderer>();

/** True once the lit shaders carry the atlas loop (see `installShadowAtlas`). */
export function shadowAtlasInstalled(): boolean {
  return patched;
}

/**
 * Patch three's lit shaders (once per page) and give every lit material the shared `atlasShadow` uniform. Call
 * with each renderer that draws the game, before it renders anything: the placeholder atlas is allocated and
 * cleared in that renderer, so a material never samples a missing depth texture (which WebGL2 rejects for a
 * shadow sampler). Returns false, leaving three untouched, if three's shader text no longer has the expected
 * insertion point; the pools then skip the atlas.
 */
export function installShadowAtlas(renderer: THREE.WebGLRenderer): boolean {
  if (!patched) {
    const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
    const frag = chunks['lights_fragment_begin'] ?? '';
    if (!frag.includes(LOOP_ANCHOR)) {
      console.warn('[shadow-atlas] three.js lights_fragment_begin changed; the atlas stays off and High uses its native shadow spots only');
      return false;
    }
    if (!frag.includes(LOOP_MARK)) chunks['lights_fragment_begin'] = frag.replace(LOOP_ANCHOR, `${ATLAS_LOOP}${LOOP_ANCHOR}`);
    if (!(chunks['lights_pars_begin'] ?? '').includes(PARS_MARK)) chunks['lights_pars_begin'] = `${chunks['lights_pars_begin']}${ATLAS_PARS}`;
    const libs = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, THREE.IUniform> }>;
    for (const name of LIT_LIBS) {
      const lib = libs[name];
      if (lib) lib.uniforms['atlasShadow'] = { value: atlasShadow };
    }
    patched = true;
  }
  if (!prepared.has(renderer)) {
    renderer.initRenderTarget(placeholder);
    clearDepth(renderer, placeholder);
    prepared.add(renderer);
  }
  return true;
}

function clearDepth(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget): void {
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.clear(true, true, false);
  renderer.setRenderTarget(prev);
}

interface QueuedPass {
  scene: THREE.Object3D;
  camera: THREE.Camera;
  draw: () => void;
}
const queued = new WeakMap<THREE.WebGLRenderer, QueuedPass>();
const hooked = new WeakSet<object>();

/**
 * Draw `draw` (a frame's atlas tiles) inside the next `renderer.render` of `scene` from `camera`, right after three's
 * own shadow pass. Three's shadow pass only works inside a render (it needs the render's light state), so the atlas
 * tiles ride on it: the frame's main render draws them before any lit object samples them. A render of another
 * scene or camera (a water reflection, a feed) leaves the pass queued. A newer pass replaces an undrawn one.
 */
export function queueAtlasPass(renderer: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera, draw: () => void): void {
  hookShadowPass(renderer);
  queued.set(renderer, { scene, camera, draw });
}

function hookShadowPass(renderer: THREE.WebGLRenderer): void {
  const shadowMap = renderer.shadowMap;
  if (hooked.has(shadowMap)) return;
  hooked.add(shadowMap);
  const native = shadowMap.render;
  shadowMap.render = function (lights: THREE.Light[], scene: THREE.Scene, camera: THREE.Camera): void {
    native.call(shadowMap, lights, scene, camera);
    const pass = queued.get(renderer);
    if (!pass || pass.scene !== scene || pass.camera !== camera || !shadowMap.enabled) return;
    queued.delete(renderer);
    pass.draw();
  };
}

/** Square tile grid for `tiles` (the smallest side that holds them), capped at MAX_ATLAS_TILES. */
export function atlasSide(tiles: number): number {
  const n = Math.max(1, Math.min(MAX_ATLAS_TILES, Math.ceil(tiles)));
  return Math.ceil(Math.sqrt(n));
}

/** Tile `i`'s column and row in a `side` x `side` grid. */
export function tileCell(i: number, side: number): { col: number; row: number } {
  return { col: i % side, row: Math.floor(i / side) };
}

const tmpDir = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();
const tmpPos = new THREE.Vector3();

/**
 * One world's shadow atlas: its tile grid, depth target, light data and the per-tile shadow pass. The pool owns
 * which light holds which tile; this class only lays tiles out, packs lights and draws tiles.
 */
export class ShadowAtlas {
  /** Tile edge in texels. */
  readonly tileSize: number;
  private side = 0;
  private target: THREE.WebGLRenderTarget | null = null;
  private data: THREE.DataTexture;
  private rows = 0;
  private packed = 0;
  private readonly rect = new THREE.Vector4();
  private readonly extents = new THREE.Vector2(1, 1);
  private lastRedraws = 0;

  constructor(tileSize: number, tiles: number) {
    this.tileSize = Math.max(16, Math.floor(tileSize));
    this.data = dataTexture(1);
    this.grow(tiles);
  }

  /** Tiles the atlas holds now (side x side). */
  get capacity(): number {
    return this.side * this.side;
  }

  /** Atlas edge in texels. */
  get size(): number {
    return this.side * this.tileSize;
  }

  /** Tiles drawn by the last `render`. */
  get redraws(): number {
    return this.lastRedraws;
  }

  /** Lights packed by the last `endPack` (what the shaders loop over). */
  get count(): number {
    return this.packed;
  }

  /**
   * Hold at least `tiles` tiles (up to MAX_ATLAS_TILES). Growing drops the depth target, which is rebuilt at the
   * next render; the caller must redraw every tile. Returns true when the atlas grew.
   */
  grow(tiles: number): boolean {
    const side = atlasSide(tiles);
    if (side <= this.side) return false;
    this.side = side;
    if (this.target && atlasShadow.map === this.target.depthTexture) atlasShadow.map = placeholder.depthTexture!;
    this.target?.depthTexture?.dispose();
    this.target?.dispose();
    this.target = null;
    if (this.rows < this.capacity) {
      this.data.dispose();
      this.data = dataTexture(this.capacity);
      this.rows = this.capacity;
    }
    return true;
  }

  /**
   * Make `light` draw into tile `tile`: three's shadow pass then sizes the map to the whole atlas and draws only
   * the tile's viewport. Call whenever a light takes a tile.
   */
  bindLight(light: THREE.SpotLight, tile: number): void {
    const shadow = light.shadow;
    shadow.mapSize.set(this.tileSize, this.tileSize);
    const { col, row } = tileCell(tile, this.side);
    const extents = this.extents;
    const viewport = new THREE.Vector4(col, row, 1, 1);
    shadow.getFrameExtents = () => extents.set(this.side, this.side);
    shadow.getViewportCount = () => 1;
    shadow.getViewport = () => viewport;
  }

  /** Start a frame's packing. */
  beginPack(): void {
    this.packed = 0;
  }

  /** Pack one lit atlas light (its shadow matrix is refreshed from its current transform). */
  pack(light: THREE.SpotLight, tile: number): void {
    if (this.packed >= this.rows) return;
    const shadow = light.shadow;
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    shadow.updateMatrices(light);
    const d = this.data.image.data as Float32Array;
    const o = this.packed * TEXELS_PER_LIGHT * 4;
    tmpPos.setFromMatrixPosition(light.matrixWorld);
    tmpTarget.setFromMatrixPosition(light.target.matrixWorld);
    tmpDir.subVectors(tmpPos, tmpTarget).normalize();
    const { col, row } = tileCell(tile, this.side);
    const scale = 1 / this.side;
    d.set([tmpPos.x, tmpPos.y, tmpPos.z, light.distance], o);
    d.set([tmpDir.x, tmpDir.y, tmpDir.z, light.decay], o + 4);
    d.set([light.color.r * light.intensity, light.color.g * light.intensity, light.color.b * light.intensity, Math.cos(light.angle)], o + 8);
    d.set([Math.cos(light.angle * (1 - light.penumbra)), shadow.bias, shadow.normalBias, shadow.intensity], o + 12);
    d.set([col * scale, row * scale, scale, shadow.radius > 0 ? shadow.radius : DEFAULT_RADIUS], o + 16);
    d.set(shadow.matrix.elements, o + 20);
    this.packed++;
  }

  /** Publish this frame's packing to the shared uniform (the lit shaders loop over `count` lights). */
  endPack(): void {
    this.data.needsUpdate = true;
    this.publish();
  }

  /** Point the shared uniform at this atlas. */
  publish(): void {
    atlasShadow.data = this.data;
    atlasShadow.count = this.packed;
    atlasShadow.tileTexel = 1 / this.tileSize;
    // Until the first tile pass allocates the target, lights shade unshadowed against the cleared placeholder.
    atlasShadow.map = this.target?.depthTexture ?? placeholder.depthTexture!;
  }

  /** Light nothing for the coming draw (a side view, or the atlas is off), keeping the packed data. */
  hide(): void {
    if (atlasShadow.data === this.data) atlasShadow.count = 0;
  }

  /**
   * Draw every listed tile whose shadow asks for a pass (`shadow.needsUpdate`), through three's shadow pass, each
   * clearing and drawing only its own tile. Only valid inside a `renderer.render` (see `queueAtlasPass`).
   */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera, lights: readonly { light: THREE.SpotLight; tile: number }[]): void {
    this.lastRedraws = 0;
    let due = false;
    for (const l of lights) if (l.light.shadow.needsUpdate) due = true;
    if (!due) return;
    const target = this.ensureTarget(renderer);
    const shadowMap = renderer.shadowMap;
    const state = renderer.state;
    const prevNeeds = shadowMap.needsUpdate;
    const clear = renderer.clear;
    const rect = this.rect;
    // Three clears the whole map before a light's first viewport; limit that clear to the tile being drawn.
    renderer.clear = (color?: boolean, depth?: boolean, stencil?: boolean): void => {
      state.setScissorTest(true);
      state.scissor(rect);
      clear.call(renderer, color, depth, stencil);
      state.setScissorTest(false);
    };
    const batch: THREE.Light[] = [];
    try {
      for (const l of lights) {
        const shadow = l.light.shadow;
        if (!shadow.needsUpdate) continue;
        shadow.map = target;
        const { col, row } = tileCell(l.tile, this.side);
        rect.set(col * this.tileSize, row * this.tileSize, this.tileSize, this.tileSize);
        l.light.updateMatrixWorld();
        l.light.target.updateMatrixWorld();
        batch[0] = l.light;
        shadowMap.needsUpdate = true;
        shadowMap.render(batch, scene as THREE.Scene, camera);
        this.lastRedraws++;
        if (shadow.map !== target) {
          // Three rebuilt the map (a shadow type change): take the atlas back and draw this tile again next frame.
          shadow.map?.dispose();
          shadow.map = target;
          shadow.needsUpdate = true;
        }
      }
    } finally {
      renderer.clear = clear;
      shadowMap.needsUpdate = prevNeeds;
    }
    this.publish();
  }

  /** Release the GPU target and light data; the shared uniform falls back to the placeholder. */
  dispose(): void {
    if (atlasShadow.data === this.data) {
      atlasShadow.count = 0;
      atlasShadow.map = placeholder.depthTexture!;
      atlasShadow.data = emptyData;
    }
    this.target?.depthTexture?.dispose();
    this.target?.dispose();
    this.target = null;
    this.data.dispose();
  }

  private ensureTarget(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
    if (this.target) return this.target;
    const size = this.size;
    const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    configureDepth(depth, 'shadow-atlas:depth');
    // Three's shadow pass draws colour too; a one-channel byte target keeps that cheap.
    const target = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthTexture: depth, depthBuffer: true });
    target.texture.name = 'shadow-atlas:color';
    renderer.initRenderTarget(target);
    clearDepth(renderer, target);
    this.target = target;
    atlasShadow.map = depth;
    return target;
  }
}
