// The picture after the 3D scene: soft glow, a little blur far away (like a toy landscape), colours,
// a vignette and red edges when the child gets hit. Weak computers simply skip all of it.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { camera, renderer, scene } from './core';

/** level 2: everything, 1: no blur far away, 0: plain picture */
export const post = { level: 2, focus: 14, range: 30, blur: 1, hurt: 0, sat: 1.12, glow: 0.5, exposure: 0.85, threshold: 2.2, contrast: 0.3 };
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), post.glow, 0.6, 1.25);
const U = {
  tDiffuse: { value: rt.texture }, tDepth: { value: rt.depthTexture }, res: { value: new THREE.Vector2(4, 4) }, cNear: { value: 0.1 }, cFar: { value: 500 },
  focus: { value: 14 }, range: { value: 30 }, blur: { value: 1 }, hurt: { value: 0 }, sat: { value: 1.1 }, time: { value: 0 }, exposure: { value: 1 }, contrast: { value: 0.18 },
};
const quad = new FullScreenQuad(new THREE.ShaderMaterial({
  uniforms: U, toneMapped: false, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `#include <packing>
    uniform sampler2D tDiffuse, tDepth; uniform vec2 res; uniform float cNear, cFar, focus, range, blur, hurt, sat, time, exposure, contrast; varying vec2 vUv;
    float zAt(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cNear, cFar); }
    vec3 neutral(vec3 c){ float x=min(c.r,min(c.g,c.b)); c-=x<.08?x-6.25*x*x:.04; float p=max(c.r,max(c.g,c.b)); if(p<.76) return c;
      float d=.24, np=1.-d*d/(p+d-.76); c*=np/p; return mix(c,vec3(np),1.-1./(.15*(p-np)+1.)); }
    const vec2 P[12]=vec2[](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      if(blur>0.){ float z=zAt(vUv), coc=clamp((z-focus)/range,0.,1.)*blur*res.y/260.;
        if(coc>.35){ vec3 a=c; float w=1.; for(int i=0;i<12;i++){ vec2 uv=vUv+P[i]*coc/res; float k=smoothstep(focus,focus+range*.25,zAt(uv)); a+=texture2D(tDiffuse,uv).rgb*k; w+=k; } c=a/w; } }
      c=neutral(c*exposure);
      float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,sat),0.);
      c=sRGBTransferOETF(vec4(c,1.)).rgb;
      c=mix(c,c*c*(3.-2.*c),contrast);
      vec2 q=(vUv-.5)*vec2(res.x/res.y,1.); float e=dot(q,q);
      c*=mix(vec3(1.),vec3(.78,.84,.98),smoothstep(.12,.75,e));
      c=mix(c,vec3(.92,.16,.24),hurt*smoothstep(.1,.55,e));
      c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+time)*43758.5453)-.5)/255.;
      gl_FragColor=vec4(c,1.);
    }`,
}));
export function setPostSize(w: number, h: number, ratio: number) {
  const W = Math.max(4, Math.round(w * ratio)), H = Math.max(4, Math.round(h * ratio)); rt.setSize(W, H); bloom.setSize(W, H); U.res.value.set(W, H);
}
export function render(dt: number) {
  if (post.level <= 0) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  bloom.strength = post.glow; bloom.threshold = post.threshold; U.exposure.value = post.exposure; U.contrast.value = post.contrast; if (post.glow > 0.01) bloom.render(renderer, null as unknown as THREE.WebGLRenderTarget, rt, dt, false);
  post.hurt = Math.max(0, post.hurt - dt * 1.8);
  Object.assign(U.cNear, { value: camera.near }); U.cFar.value = camera.far; U.focus.value = post.focus; U.range.value = post.range; U.blur.value = post.level > 1 ? post.blur : 0; U.hurt.value = Math.min(0.42, post.hurt); U.sat.value = post.sat; U.time.value = (U.time.value + 0.37) % 100;
  renderer.setRenderTarget(null); quad.render(renderer);
}
