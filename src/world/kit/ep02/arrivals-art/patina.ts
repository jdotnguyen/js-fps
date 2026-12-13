import * as THREE from 'three';

// Use positional wear instead of a sheet of chipped paint repeated on every panel.
// These are MeshStandardMaterial subclasses so the room merger's AO clone inherits
// the compile hook too. All local indirect light shares the scripted blackout.
const grain = `
varying vec3 vTerminal;
float fleck(vec2 p) {
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}
float grain(vec2 p) {
  vec2 q=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(fleck(q),fleck(q+vec2(1,0)),f.x),
             mix(fleck(q+vec2(0,1)),fleck(q+vec2(1,1)),f.x),f.y);
}
float spill(vec3 d) {return 1./(1.+dot(d,d));}
`;

const lacquer = `
vec3 p=vTerminal;
vec3 n=inverseTransformDirection(normal,viewMatrix);
vec2 q=abs(n.y)>.7 ? p.xz : vec2(p.x+p.z,p.y);
float a=grain(q*2.43), b=grain(q*19.7), grit=grain(q*184.);
float trail=grain(q*vec2(43.,12.4)+a*1.47);
float rust=smoothstep(1.53,1.85,a*.67+b*.52+trail*.63+grit*.39);
float leaf=mix(.83,1.19,b*.52+grit*.48)*(.72+.51*a)*(.84+.27*trail);
#ifdef COACH_FINISH
  float exposed=step(1.45,abs(vCoachX));
  rust*=exposed;
  leaf=mix(.96+.08*grit,leaf,exposed);
#endif
vec3 coat=leaf*mix(vec3(1.),vec3(.23,.14,.09),rust);
vec3 toEye=normalize(cameraPosition-p);
float grazing=pow(1.-abs(dot(toEye,n)),3.);
vec3 keyLight;
vec3 bounce=vec3(.77,.81,.86);
if (p.z>46.) {
  keyLight=vec3(65.45,1.26,49.09);
  bounce=vec3(.41,.34,.29)
    +vec3(4.6,2.5,.82)*spill((p-keyLight)*3.42)
    +vec3(3.6,1.63,.53)*spill((p-vec3(62.45,3.05,47.23))*3.6)
    +vec3(.57,.71,.77)*spill(p-vec3(64.7,3.1,48.));
} else if (p.x>78.) {
  float bay=abs(mod(p.z-30.,2.32)-1.16);
  float wallLamp=abs(abs(abs(p.z-36.)-3.86)-1.52);
  keyLight=vec3(83.1,3.39,round((p.z-36.)/1.9)*1.9+36.);
  bounce=vec3(.48,.57,.68)*(.55+.47*bay)
    +vec3(6.1,2.76,.77)*spill(vec3((p.x-80.78)*3.5,(p.y-1.63)*4.4,5.3*wallLamp))
    +vec3(2.28,1.07,.41)*spill(vec3((p.x-86.36)*1.72,(p.y-1.55)*2.32,2.11*bay))
    +vec3(2.26,1.06,.39)*spill(vec3((p.x-83.61)*3.,(p.y-2.6)*2.84,(p.z-30.8)*3.));
} else {
  float bay=abs(mod(p.x-56.,5.)-2.5);
  float row=abs(p.z-36.);
  keyLight=vec3(round((p.x-58.5)/5.)*5.+58.5,4.43,36.+sign(p.z-36.)*4.03);
  bounce=vec3(.47,.58,.69)*(.41+.21*bay)
    +vec3(1.46,.95,.58)*spill(vec3(bay,(p.y-4.21)*.84,row-4.26))
    +vec3(3.44,1.71,.53)*spill(vec3((2.5-bay)*2.4,(p.y-2.17)*2.7,(row-4.43)*2.14))
    +vec3(2.81,1.37,.59)*spill(vec3(p.x-54.65,p.y-2.58,row-5.3)*1.67)
    +vec3(.51,.74,.99)*spill(vec3(bay*.4,p.y-7.4,row*.65));
}
float facing=.61+.19*n.y+.12*n.x+.12*n.z;
vec3 l=normalize(keyLight-p);
float shine=pow(max(0.,dot(n,normalize(toEye+l))),26.);
float bevel=.26+.76*max(0.,dot(l,n))+.19*n.y;
vec3 spec=vec3(.83,.79,.67)*(shine*1.36+grazing*bevel*.54)*(.26+grit);
float foot=clamp((p.y+(p.x>78.? .6:0.))*1.75,0.,1.);
diffuseColor.rgb*=coat;
totalEmissiveRadiance*=coat*(bounce*(facing+.21*bevel)+spec)*(.34+.66*foot);
#ifdef USE_COLOR
  totalEmissiveRadiance*=mix(vec3(.33),vec3(1.),vColor.rgb);
#endif
`;

// Broad image of a practical on a rippled deck. Project the reflected eye
// ray onto the height of the light. No extra camera, render pass or light slot.
const glint = `
vec3 glint(vec3 lamp, vec3 ray, vec3 tint, float radius) {
  vec3 delta=lamp-vTerminal;
  vec2 d=delta.xz-ray.xz*delta.y/max(.09,ray.y);
  vec2 along=normalize(ray.xz+vec2(.0001));
  vec2 across=vec2(-along.y,along.x);
  vec2 ellipse=vec2(dot(d,along)*.22,dot(d,across)*1.43)/radius;
  float blur=dot(ellipse,ellipse);
  return tint*(.23/(.88+.21*blur)+2.26/(1.+blur*blur));
}
`;
const deck = `
vec2 p=vTerminal.xz;
vec2 q=p*vec2(1.,1.25);
vec2 gap=abs(fract(q)-.5);
vec2 px=min(fwidth(q)*.65,vec2(.02));
float seam=min(gap.x,gap.y);
float plate=max(1.-smoothstep(.002,.01+px.x,gap.x),1.-smoothstep(.002,.01+px.y,gap.y));
float rim=(1.-smoothstep(.013,.02+max(px.x,px.y),seam))*(1.-plate);
float screw=1.-smoothstep(.008,.016,length(gap-vec2(.043)));
float wet=grain(p*3.81)*.45+grain(p*13.7)*.28+grain(p*69.1)*.27;
float grit=grain(p*157.);
float scratch=grain(vec2(p.x*4.+p.y*.9,p.y*269.));
float tin=.59+.24*fleck(floor(q+.5))+.33*wet+.14*grit;
vec3 viewDir=normalize(vTerminal-cameraPosition);
vec3 ray=reflect(viewDir,normalize(vec3(.07*(grit-.5),1.,.14*(wet+scratch-1.))));
vec3 amber=vec3(1.,.47,.18), cool=vec3(.59,.81,1.);
vec3 sheen=vec3(0.);
if (p.y>46.) {
  sheen+=glint(vec3(65.46,1.23,48.97),ray,amber,.28);
  sheen+=glint(vec3(62.53,2.85,47.18),ray,amber,.23);
  sheen+=glint(vec3(64.7,3.03,48.),ray,cool,.42);
} else if (p.x>78.) {
  for(int i=0;i<5;i++) {
    float z=31.16+float(i)*2.32;
    sheen+=glint(vec3(80.76,1.57,z),ray,amber,.27);
    sheen+=glint(vec3(83.08,3.32,z),ray,cool,.46);
    sheen+=glint(vec3(86.47,1.9,z),ray,amber,.24);
  }
} else {
  for(int i=0;i<3;i++) {
    float x=63.5+5.*float(i);
    sheen+=glint(vec3(x,3.87,32.04),ray,amber,.48);
    sheen+=glint(vec3(x,3.87,39.96),ray,amber,.48);
    sheen+=glint(vec3(x,7.01,36.),ray,cool,.74);
  }
  sheen+=glint(vec3(55.,3.,36.),ray,cool,.55);
}
float breaks=smoothstep(.39,.79,wet*.71+grit*.19+scratch*.29);
float textureGain=tin*(1.-.96*plate+.67*rim+.86*screw);
diffuseColor.rgb*=textureGain;
totalEmissiveRadiance*=textureGain*(vec3(.24)+sheen*(.09+breaks*breaks*3.1));
`;

export class StationMetal extends THREE.MeshStandardMaterial {
  override customProgramCacheKey() { return 'station-lacquer'; }

  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms) {
    const floor = this instanceof WetSteel;
    shader.vertexShader = 'varying vec3 vTerminal;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\nvTerminal=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader = grain + (floor ? glint : '') + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{\n' + (floor ? deck : lacquer) + '\n}\n');
    if (this.defines?.COACH_FINISH) {
      shader.vertexShader = 'varying float vCoachX;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nvCoachX=position.x;');
      shader.fragmentShader = 'varying float vCoachX;\n' + shader.fragmentShader;
    }
  }
}

class WetSteel extends StationMetal {
  override customProgramCacheKey() { return 'station-wet-steel'; }
}

export function dampFloor() {
  const mat = new WetSteel({
    roughness: 0.36, metalness: 0.25, color: 0x655f56,
    emissive: 0x464850, emissiveIntensity: 0.65,
  });
  mat.name = 'station-deck';
  return mat;
}
