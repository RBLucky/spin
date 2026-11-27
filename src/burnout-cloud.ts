import * as THREE from 'three';
import type { CarState } from './physics.ts';
import { specialSmoke } from './crew-special.ts';

/** A bounded volume left at the burnout location, never attached to the camera.
 * The scene depth terminates each ray at real geometry; scenery outside the
 * cloud is copied unchanged. Extinction increases as tyre smoke accumulates.
 */
export function burnoutCloudState(s: CarState) {
  const density=specialSmoke(s);
  return {
    density,
    x:s.special.originX+s.special.vx*.6,
    z:s.special.originZ+s.special.vz*.6,
    yaw:s.special.yaw,
    time:s.special.elapsed,
  };
}

const vertexShader=`
varying vec2 vUv;
void main() {
  vUv=uv;
  gl_Position=vec4(position.xy,0.0,1.0);
}`;

const fragmentShader=`
precision highp float;
varying vec2 vUv;
uniform sampler2D sceneColor;
uniform sampler2D sceneDepth;
uniform mat4 inverseProjection;
uniform mat4 cameraWorld;
uniform vec3 eye;
uniform vec3 origin;
uniform float yaw;
uniform float clock;
uniform float density;
uniform float steps;
uniform vec3 lightColor;
uniform float exposure;

float hash(vec3 p) {
  p=fract(p*.3183099+vec3(.13,.37,.71));
  p*=17.0;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float noise(vec3 p) {
  vec3 i=floor(p), f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                 mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                 mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float turbulence(vec3 p) {
  return .57*noise(p)+.29*noise(p*2.07+11.3)+.14*noise(p*4.13-7.9);
}
vec3 local(vec3 p) {
  float c=cos(yaw),s=sin(yaw);
  return vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
}
float cloud(vec3 p) {
  // Smoke originates at the rear axle and rolls forward along both flanks.
  float spread=smoothstep(2.0,7.8,clock);
  vec3 centre=vec3(0.0,1.25+spread*.65,-1.25+spread*1.8);
  vec3 radius=vec3(1.55+spread*3.0,1.4+spread*1.35,1.8+spread*4.4);
  vec3 q=(p-centre)/radius;
  float n=turbulence(p*1.1+vec3(clock*.24,-clock*.32,clock*.11));
  float edge=1.0-smoothstep(.48,1.05,length(q)+(n-.5)*.32);
  float ground=smoothstep(.02,.25,p.y);
  float billow=.32+.9*n;
  return edge*ground*billow;
}
// Cheap self-shadow lookup: the same envelope with one noise octave, not three.
float shade(vec3 p) {
  float spread=smoothstep(2.0,7.8,clock);
  vec3 centre=vec3(0.0,1.25+spread*.65,-1.25+spread*1.8);
  vec3 radius=vec3(1.55+spread*3.0,1.4+spread*1.35,1.8+spread*4.4);
  vec3 q=(p-centre)/radius;
  float n=noise(p*1.1+vec3(clock*.24,-clock*.32,clock*.11));
  float edge=1.0-smoothstep(.48,1.05,length(q)+(n-.5)*.32);
  return edge*smoothstep(.02,.25,p.y)*(.32+.9*n);
}
void main() {
  vec4 background=texture2D(sceneColor,vUv);
  float depth=texture2D(sceneDepth,vUv).x;
  vec4 view=inverseProjection*vec4(vUv*2.0-1.0,depth*2.0-1.0,1.0);
  view/=view.w;
  vec3 surface=(cameraWorld*view).xyz;
  vec3 worldDir=normalize(surface-eye);
  float surfaceDistance=length(surface-eye);
  vec3 ro=local(eye-origin),rd=local(worldDir);
  vec3 inv=1.0/(rd+vec3(.000001));
  vec3 lo=(vec3(-5.5,0.0,-6.5)-ro)*inv;
  vec3 hi=(vec3(5.5,5.5,7.5)-ro)*inv;
  vec3 entry=min(lo,hi),exit=max(lo,hi);
  float first=max(0.0,max(entry.x,max(entry.y,entry.z)));
  float last=min(surfaceDistance,min(exit.x,min(exit.y,exit.z)));
  if(last<=first || density<=0.0) {
    gl_FragColor=background;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  float stride=(last-first)/steps;
  float jitter=hash(vec3(gl_FragCoord.xy,0.0));
  float transmittance=1.0;
  vec3 scattered=vec3(0.0);
  for(int i=0;i<56;i++) {
    if(float(i)>=steps || transmittance<.004)break;
    vec3 p=ro+rd*(first+(float(i)+jitter)*stride);
    float d=cloud(p)*density*5.8;
    float a=1.0-exp(-d*stride);
    // Self-shadowed grey body, warmer sunlit tops; no additive whiteout.
    float light=exp(-shade(p+vec3(-.6,1.0,.3))*density*1.9);
    vec3 color=mix(vec3(.19,.205,.22),vec3(.63,.64,.62)*lightColor,light);
    color*=exposure;
    scattered+=transmittance*a*color;
    transmittance*=1.0-a;
  }
  gl_FragColor=vec4(background.rgb*transmittance+scattered,background.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class BurnoutCloud {
  private target=new THREE.WebGLRenderTarget(1,1,{
    minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,type:THREE.HalfFloatType,
    depthBuffer:true,stencilBuffer:false,samples:4,
  });
  private screen=new THREE.Scene();
  private camera=new THREE.Camera();
  private size=new THREE.Vector2();
  private material=new THREE.ShaderMaterial({
    vertexShader,fragmentShader,depthTest:false,depthWrite:false,
    uniforms:{
      sceneColor:{value:null},sceneDepth:{value:null},
      inverseProjection:{value:new THREE.Matrix4()},cameraWorld:{value:new THREE.Matrix4()},
      eye:{value:new THREE.Vector3()},origin:{value:new THREE.Vector3()},
      yaw:{value:0},clock:{value:0},density:{value:0},steps:{value:48},
      lightColor:{value:new THREE.Color(1,1,1)},exposure:{value:1},
    },
  });
  constructor() {
    this.target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
    // Offscreen Three.js renders are linear HDR with no tone mapping. Composite
    // in that space, then apply the same tone map and output transfer once.
    this.target.texture.colorSpace=THREE.LinearSRGBColorSpace;
    this.material.toneMapped=true;
    const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.material);
    quad.frustumCulled=false;this.screen.add(quad);
  }
  /** Offscreen renders compile a separate shader variant of every scene material
   * (no tone mapping, linear output). Compile those and the composite ahead of
   * the show; otherwise they all compile on its first smoke frame and it freezes.
   * Cheap when nothing changed: compiled programs are cached. */
  warm(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera) {
    const previous=renderer.getRenderTarget();
    let pending:Promise<unknown>;
    try {
      // compileAsync reads the active target synchronously, then waits for the GPU.
      renderer.setRenderTarget(this.target);pending=renderer.compileAsync(scene,camera);
    } finally {
      renderer.setRenderTarget(previous);
    }
    renderer.compile(this.screen,this.camera);
    return pending;
  }
  render(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera,s:CarState,high:boolean) {
    const cloud=burnoutCloudState(s);
    if(cloud.density<=0) {renderer.render(scene,camera);return;}
    renderer.getDrawingBufferSize(this.size);
    if(this.target.width!==this.size.x||this.target.height!==this.size.y)
      this.target.setSize(this.size.x,this.size.y);
    const previous=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(this.target);renderer.render(scene,camera);
    } finally {
      renderer.setRenderTarget(previous);
    }
    const u=this.material.uniforms;
    u.sceneColor.value=this.target.texture;u.sceneDepth.value=this.target.depthTexture;
    u.inverseProjection.value.copy(camera.projectionMatrixInverse);
    u.cameraWorld.value.copy(camera.matrixWorld);u.eye.value.copy(camera.position);
    u.origin.value.set(cloud.x,0,cloud.z);u.yaw.value=cloud.yaw;
    u.clock.value=cloud.time;u.density.value=cloud.density;u.steps.value=high?48:28;
    u.lightColor.value.set(s.boundary.kind==='polygon'?0xffedda:0xf5f6ff);
    renderer.render(this.screen,this.camera);
  }
  dispose() {this.target.dispose();this.material.dispose();this.screen.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});}
}
