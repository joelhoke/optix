import {
  pose,
  phaseFor,
  ratio,
  sorted,
  type Project,
  type Layer,
} from "../model";
import { gradientShapes } from "../gradients";
import {
  animated,
  aspectOf,
  bitmap,
  drawArt,
  type Art,
  type Mask,
} from "./art";

const vertex = `#version 300 es
void main() {
 vec2 point=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(point,0,1);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D artwork;
uniform vec2 size,center,extent,spin,flowA,flowB,gradient;
uniform float cells,contrast,scatter,seed;
uniform bool guide;
uniform vec4 stops[8],wave[12],bucket[8];
uniform int n,waves,layerPass,gradientShape;
out vec4 outColor;

// Independent random variables for position, brightness, scatter and swatch.
vec3 hash(vec2 p,float salt) {
 uvec3 v=uvec3(ivec3(mod(p,256.),seed+salt));
 v=v*1664525u+1013904223u;
 v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
 v^=v>>16u;
 v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
 return vec3(v)*(1./4294967296.);
}
vec3 grain(vec2 point,float salt) {
 // Jittered sites give each speck an irregular footprint.
 vec2 base=floor(point-.5);
 float nearest=5.;
 vec2 id=base;
 for(int i=0;i<4;++i) {
  vec2 q=base+vec2(i%2,i/2);
  vec2 offset=q+.5+(hash(q,91.+salt).xy-.5)*.9-point;
  float d=dot(offset,offset);
  if(d<nearest){nearest=d;id=q;}
 }
 return hash(id,salt);
}
vec3 ramp(float t) {
 vec4 prev=stops[0];
 for(int i=1;i<8;i++){
  if(i>=n)break;
  vec4 s=stops[i];
  if(t<s.w)return mix(prev.rgb,s.rgb,clamp((t-prev.w)/max(.00001,s.w-prev.w),0.,1.));
  prev=s;
 }
 return prev.rgb;
}
// All layers share this screen-space field, independent of time and grain.
float gradientPosition(vec2 p) {
 if(gradientShape==1) { // Ribbon
  float d=p.x+.16*sin(5.4*p.y+.6)+.045*cos(9.*p.y-3.*p.x)-.04;
  return 1.035-sqrt(d*d+.0005)*(1.85-.45*sin(5.6*p.y+.4)+.32*d);
 }
 if(gradientShape==2) { // Halo
  vec2 d=(p-vec2(.12,-.05))*vec2(1.42,2.04)+.045*sin(6.*p.yx);
  return 1.-length(d);
 }
 if(gradientShape==3) { // Pools
  vec2 a=p*5.2+vec2(.42,-.26)+.53*sin(4.6*p.yx);
  return .48+.46*sin(a.x)*sin(a.y)+.13*cos(6.*p.x+.7)-.10*sin(4.*p.y);
 }
 // Wave is also the original gradient for projects saved without a shape.
 return .5+1.02*p.x+.187*sin(4.28*p.y+1.41*p.x+.45)-.113*cos(6.6*p.x-3.*p.y+.54);
}
bool inside(vec2 uv) {
 return all(greaterThanEqual(uv,vec2(0))) && all(lessThanEqual(uv,vec2(1))) && texture(artwork,uv).a>.5;
}
void main(){
 vec2 uv=vec2(gl_FragCoord.x/size.x,1.-gl_FragCoord.y/size.y);
 vec2 aspect=vec2(size.x/size.y,1.);
 vec2 world=(uv-.5)*aspect;
 vec2 d=world-center;
 // Dither the mask lookup below grain scale. Even a large grain cannot
 // be sliced down a long straight edge which would give away a letter.
 if(!guide) {
  vec2 jitter=hash(floor(world*cells*2.),427.).xy-.5;
  d+=jitter*(.92*min(aspect.x,1.)/cells);
 }
 vec2 st=vec2(dot(d,spin),dot(d,vec2(-spin.y,spin.x)))/extent+.5;
 bool selected=layerPass>0;
 bool edge=false;
 if(selected) {
  bool inked=inside(st);
  if(guide){
    vec2 stepUV=1.6/(size.y*extent);
    edge=inside(st+vec2(stepUV.x,0))!=inked||inside(st-vec2(stepUV.x,0))!=inked||
         inside(st+vec2(0,stepUV.y))!=inked||inside(st-vec2(0,stepUV.y))!=inked;
  }
  if(!inked&&!edge)discard;
 }
 vec2 field=world/min(aspect.x,1.);
 vec2 offset=vec2(0.);
 float falloff=0.;
 for(int i=0;i<12;i++) {
  if(i>=waves)break;
  vec4 w=wave[i];
  vec2 delta=field-w.xy;
  float r=length(delta);
  float k=r-.21*w.z;
  float f=exp(-abs(k)*15.)*(1.-smoothstep(0.,1.1,w.z))*w.w;
  float pulse=sin(k*57.)*f;
  offset+=delta/(.033+r)*pulse*.019;
  falloff+=f;
 }
 field+=offset/(1.+.75*falloff);
 // The mask only changes which moving pattern is sampled, never the transfer function.
 field+=.019*sin(4.8*field.yx+field.xy*1.8)+.006*cos(field.xy*13.-field.yx*6.);
 vec3 noise=grain(field*cells-(selected?flowA:flowB),selected?103.:0.);
 vec2 q=uv-.5;
 vec2 p=vec2(dot(q,gradient),dot(q,vec2(-gradient.y,gradient.x)));
 vec3 ink=ramp(clamp(gradientPosition(p),0.,1.));
 if(noise.y<scatter) {
  for(int i=0;i<8;i++) {
   if(i>=n)break;
   if(noise.z<bucket[i].w){ink=bucket[i].rgb;break;}
  }
 }
 float lum=(noise.x-.5)*contrast;
 vec3 color=clamp(ink+lum,0.,1.);
 if(guide) {
   if(!selected)color*=.68;
   else if(layerPass==2)color=edge?vec3(1.):mix(color,vec3(1.),.38);
   else color=edge?vec3(.81,.86,.73):mix(color,vec3(1.),.12);
 }
 outColor=vec4(color,1);
}`;
export type { Art } from "./art";
export type Wave = { x: number; y: number; age: number; power: number };
export function bounds(p: Project, layer: Layer, ar: number, time: number) {
  const view = ratio(p),
    s = pose(layer, phaseFor(p, time)),
    width = Math.min(view, ar) * s.scale;
  return { width, height: width / ar, cx: s.x * view, cy: s.y, angle: s.angle };
}
export function artRatio(p: Layer, art: Mask) {
  return art ? art.width / art.height : aspectOf(p.kind);
}
export function flow(dir: number, cycles: number, phase: number) {
  const a = (dir * Math.PI) / 4;
  const travel = cycles * phase * 256;
  return [Math.round(Math.cos(a)) * travel, Math.round(Math.sin(a)) * travel];
}
export class Renderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private slots: {
    texture: WebGLTexture;
    surface: HTMLCanvasElement;
    kind: string;
    last: Mask;
    angle: number;
    beats: number;
  }[] = [];
  private probe = bitmap().getContext("2d", { willReadFrequently: true })!;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private loc = (key: string) =>
    this.uniforms[key] ??
    (this.uniforms[key] = this.gl.getUniformLocation(this.program, key));
  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
      depth: false,
    });
    if (!gl)
      throw Error(
        "Optix needs WebGL 2. Enable graphics acceleration or try a different browser.",
      );
    this.gl = gl;
    this.program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error("Grain shader: " + gl.getShaderInfoLog(shader));
      gl.attachShader(this.program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS))
      throw Error("Renderer: " + gl.getProgramInfoLog(this.program));
    gl.useProgram(this.program);
  }
  private slot(i: number) {
    if (this.slots[i]) return this.slots[i];
    const gl = this.gl,
      texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const slot = {
      texture,
      surface: bitmap(),
      kind: "",
      last: null as Mask,
      angle: NaN,
      beats: 0,
    };
    this.slots[i] = slot;
    return slot;
  }
  // Test the actual alpha under the pointer, including holes and moving masks.
  pick(p: Project, art: Art, time: number, x: number, y: number) {
    const ctx = this.probe;
    return p.layers.findIndex((l, i) => {
      const slot = this.slots[i];
      if (!slot || !l.visible) return false;
      const src = art[i] ?? slot.surface;
      const { angle, cx, cy, width, height } = bounds(
        p,
        l,
        artRatio(l, art[i]),
        time,
      );
      const dx = (x - 0.5) * ratio(p) - cx,
        dy = y - 0.5 - cy;
      const u = (Math.cos(angle) * dx + Math.sin(angle) * dy) / width + 0.5;
      const v = (-Math.sin(angle) * dx + Math.cos(angle) * dy) / height + 0.5;
      if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
      ctx.clearRect(0, 0, 1, 1);
      ctx.drawImage(
        src,
        Math.floor(u * src.width),
        Math.floor(v * src.height),
        1,
        1,
        0,
        0,
        1,
        1,
      );
      return ctx.getImageData(0, 0, 1, 1).data[3] > 127;
    });
  }
  render(
    p: Project,
    time: number,
    art: Art = [],
    guide = false,
    waves: Wave[] = [],
  ) {
    const gl = this.gl,
      u = this.loc,
      phase = phaseFor(p, time);
    const w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight;
    while (this.slots.length > p.layers.length) {
      const slot = this.slots.pop();
      if (slot) gl.deleteTexture(slot.texture);
    }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u("size"), w, h);
    gl.uniform1i(u("layerPass"), 0);
    gl.uniform2f(u("extent"), 1, 1);
    gl.uniform2fv(u("flowB"), flow(p.outsideDir, p.outside, phase));
    gl.uniform1f(u("cells"), 960 / p.grain);
    gl.uniform1f(u("scatter"), p.scatter / 100);
    gl.uniform1f(u("seed"), p.seed);
    gl.uniform1f(u("contrast"), p.contrast * 0.0068);
    gl.uniform1i(u("guide"), Number(guide));
    const theta = (p.palette.angle * Math.PI) / 180;
    gl.uniform2f(u("gradient"), Math.cos(theta), Math.sin(theta));
    gl.uniform1i(
      u("gradientShape"),
      gradientShapes.indexOf(p.palette.shape ?? "Wave"),
    );
    const stops = sorted(p.palette.stops);
    const total = stops.reduce((t, s) => t + s.weight, 0);
    let sum = 0;
    const rgb = (hex: string) =>
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    gl.uniform4fv(
      u("stops[0]"),
      stops.flatMap((s) => [...rgb(s.hex), s.at / 100]),
    );
    gl.uniform4fv(
      u("bucket[0]"),
      p.palette.stops.flatMap((s) => [
        ...rgb(s.hex),
        (sum += s.weight) / total,
      ]),
    );
    gl.uniform1i(u("n"), stops.length);
    gl.uniform1i(u("waves"), waves.length);
    if (waves.length)
      gl.uniform4fv(
        u("wave[0]"),
        waves.flatMap((w) => [w.x, w.y, w.age, (w.power * p.interaction) / 65]),
      );
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Draw back to front. Discarding transparent pixels lets a layer beneath
    // show through each letter hole, with its own flow and timing.
    gl.enable(gl.SCISSOR_TEST);
    for (let i = p.layers.length - 1; i >= 0; i--) {
      const l = p.layers[i];
      if (!l.visible) continue;
      const needsMask = l.kind === "upload" || l.kind === "type";
      const mask = needsMask ? (art[i] ?? null) : null;
      if (!mask && needsMask) continue;
      const slot = this.slot(i),
        ar = artRatio(l, mask);
      const { cx, cy, width, height, angle } = bounds(p, l, ar, time);
      const cos = Math.cos(angle),
        sin = Math.sin(angle);
      const pad = 3 + (h * p.grain) / 960;
      const rx = Math.ceil(
        ((Math.abs(cos) * width + Math.abs(sin) * height) * h) / 2 + pad,
      );
      const ry = Math.ceil(
        ((Math.abs(sin) * width + Math.abs(cos) * height) * h) / 2 + pad,
      );
      gl.scissor(
        Math.floor(w / 2 + cx * h) - rx,
        Math.floor(h / 2 - cy * h) - ry,
        rx * 2 + 1,
        ry * 2 + 1,
      );
      const a = l.animate && animated(l.kind) ? pose(l, phase).a : 0;
      gl.bindTexture(gl.TEXTURE_2D, slot.texture);
      if (
        slot.kind !== l.kind ||
        slot.angle !== a ||
        slot.last !== mask ||
        slot.beats !== l.beats
      ) {
        if (!mask) {
          if (
            slot.surface.width !== 768 ||
            slot.surface.height !== Math.round(768 / ar)
          ) {
            slot.surface.width = 768;
            slot.surface.height = Math.round(768 / ar);
          }
          drawArt(slot.surface.getContext("2d")!, l.kind, a, l.beats);
        }
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          mask ?? slot.surface,
        );
        slot.last = mask;
        slot.kind = l.kind;
        slot.angle = a;
        slot.beats = l.beats;
      }
      gl.uniform1i(u("layerPass"), i === p.selected ? 2 : 1);
      gl.uniform2f(u("center"), cx, cy);
      gl.uniform2f(u("extent"), width, height);
      gl.uniform2f(u("spin"), cos, sin);
      gl.uniform2fv(u("flowA"), flow(l.insideDir, l.inside, phase));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.SCISSOR_TEST);
  }
  dispose() {
    for (const slot of this.slots)
      if (slot) this.gl.deleteTexture(slot.texture);
    this.gl.deleteProgram(this.program);
  }
}
