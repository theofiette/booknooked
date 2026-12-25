// Drawings computed by the graphics card for the 3D room (GLSL): painted
// light, frost, flames, embers, candles and the final image.
import places from './places.json'

/** Light strips hidden under the front edge of the shelves. */
const stripZ = places.case.d - 0.04

/** Soft random clouds. */
const NOISE = `
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
`

/** Replaces the light of the room by the two light maps made in Blender. */
export const paintedLightInputs =
  '#include <common>\nuniform sampler2D fireMap; uniform float fireI; uniform float restI; uniform vec3 keyDir;'
export const paintedLight = `
  vec3 bakeRest = pow(texture2D(lightMap, vLightMapUv).rgb, vec3(3.)) * ${places.range.rest.toFixed(4)} * restI;
  vec3 bakeFire = pow(texture2D(fireMap, vLightMapUv).rgb, vec3(3.)) * ${places.range.fire.toFixed(4)} * fireI;
  // The maps ignore the small bumps: they are given back here, as if the light came from the room.
  vec3 key = normalize((viewMatrix * vec4(keyDir, 0.)).xyz);
  float bump = clamp(1. + 1.25 * (dot(geometryNormal, key) - dot(nonPerturbedNormal, key)), .35, 1.8);
  vec3 bake = (bakeRest + bakeFire) * bump;
  irradiance += bake * PI;
  float open = clamp(dot(bake, vec3(.33)) * 5., 0., 1.); // no reflection in dark corners
  #ifdef USE_ENVMAP
  radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * open;
  #endif
`

/** Light of the strips under the shelves, for each point of a book. */
export const shelfLight = `
  float roof=${places.case.bottom.toFixed(3)}+ceil((vW.y-${places.case.bottom.toFixed(3)})/${places.case.row.toFixed(3)})*${places.case.row.toFixed(3)}-.045;
  vec3 toStrip=vec3(0.,roof-vW.y,max(${(stripZ + 0.05).toFixed(3)}-vW.z,.05)); float far=length(toStrip); toStrip/=far;
  vec3 nW=inverseTransformDirection(geometryNormal,viewMatrix);
  irradiance*=.7;
  irradiance+=vec3(1.,.66,.36)*(max(dot(nW,toStrip),0.)+.10)*.5/(far+.06);
  #ifdef USE_ENVMAP
  radiance*=smoothstep(-.1,.45,vW.z)*.9;
  #endif
`

/**
 * A hole for a real cover, which is shown behind the drawing: the light on
 * this point of the book is kept in the transparency, for the final image.
 */
export const coverHole =
  '#include <dithering_fragment>\n gl_FragColor=vec4(0.,0.,0.,1.-clamp(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))*.25,.004,1.));'

/** The same hole, but only between the gilded letters of a spine. */
export const spineHole = `
  #include <dithering_fragment>
  float ink=clamp(texture2D(metalnessMap,vMetalnessMapUv).b*2.,0.,1.);
  float lit=clamp(gl_FragColor.r/max(diffuse.r,.01)*.25,.004,1.);
  gl_FragColor=vec4(gl_FragColor.rgb*ink,1.-(1.-ink)*lit);
`

/** A flat drawing; `u` goes from 0 to 1 across it. */
export const flatVertex =
  'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'

/** Frost gathered in the corners of the panes. */
export const frostVertex =
  'varying vec2 p; void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
export const frostDrawing = `
  varying vec2 p; float h(vec2 v){return fract(sin(dot(v,vec2(41.3,289.1)))*43758.5);} float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){ float x=${places.window.x.toFixed(3)}; vec2 q=vec2(abs(abs(p.x-x)-.39)/.39, 0.); float yb=p.y<${(places.window.sill + 0.83).toFixed(3)}?(p.y-${places.window.sill.toFixed(3)})/.83:p.y<${places.window.ys.toFixed(3)}?(p.y-${(places.window.sill + 0.83).toFixed(3)})/.82:.6; q.y=abs(yb*2.-1.);
  float e=max(q.x,q.y); float c=pow(q.x,4.)*pow(q.y,3.)+pow(e,14.)*.5; float f=n(p*60.)*.5+n(p*140.)*.35+n(p*300.)*.3; float a=smoothstep(.25,1.1,c*1.6+f*.35-.12)*(.35+.5*f);
  gl_FragColor=vec4(vec3(.42,.5,.68)*(.5+.5*f),a*.75); }
`

/** Flame of a candle, always facing us. */
export const candleVertex = `
  varying vec2 u; varying float o; void main(){u=uv; vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); o=c.x*7.; gl_Position=projectionMatrix*(c+vec4(position.xy,0.,0.));}
`
export const candleDrawing = `
  varying vec2 u; varying float o; uniform float t; void main(){ vec2 p=u*2.-1.; p.x+=sin(t*3.+o+p.y*2.)*.1*(p.y+1.)*.5; float y=(p.y+1.)*.5; float w=.62*sqrt(max(y,0.))*pow(max(1.-y,0.),.75)*1.7; float d=smoothstep(w,w*.35,abs(p.x)*1.6); vec3 c=mix(vec3(1.,.36,.06),vec3(1.,.82,.45),d); c=mix(vec3(.15,.25,.9),c,smoothstep(.02,.3,y)); gl_FragColor=vec4(c*d*3.2,d); }
`

/** A tongue of fire. */
export const flameDrawing = `
  varying vec2 u; uniform float t,o,gain;
  ${NOISE}
  void main(){
  float y=u.y, x=(u.x-.5)*2.;
  float drift=fbm(vec2(x*1.4+o,y*1.5-t*1.15))-.47; x+=drift*(.25+1.25*y);
  float lick=fbm(vec2(x*2.3+o*2.,t*.55));                       // height of each tongue
  float top=(.35+1.05*lick)*(1.-pow(abs(x),2.2));
  float detail=fbm(vec2(x*5.5+o,y*3.2-t*2.4));
  float d=1.-y/max(top,.02); d+= (detail-.5)*1.15*(.35+y); d*=smoothstep(1.,.62,abs(x))*smoothstep(0.,.07,y);
  d=clamp(d,0.,1.); float heat=pow(d,1.25);
  vec3 c=vec3(1.,.13,.012)*smoothstep(.02,.35,heat)+vec3(1.,.42,.05)*smoothstep(.22,.7,heat)*1.3+vec3(1.,.72,.3)*smoothstep(.6,1.,heat)*1.1;
  c*=mix(.8,1.,smoothstep(.0,.5,y));
  gl_FragColor=vec4(c*gain*1.9,1.); }
`

/** Embers under the logs. */
export const emberDrawing = `
  varying vec2 u; uniform float t;
  ${NOISE}
  void main(){ vec2 p=u*vec2(17.,8.); float c=n(p)*n(p*2.3+3.); float g=smoothstep(.16,.5,c)*(.6+.5*n(p*.6+t*.7)); vec2 e=abs(u-.5)*2.; g*=smoothstep(1.,.5,max(e.x,e.y)); gl_FragColor=vec4(vec3(1.,.2,.025)*g*3.,1.);}
`

/** Final image: film-like tones, dark corners, a very light grain. */
export const finishVertex = 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}'
export const finishDrawing = `
  varying vec2 u; uniform sampler2D tDiffuse; uniform float t; uniform float shade;
  #include <tonemapping_pars_fragment>
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  vec3 film(vec3 l){ vec3 c=max(AgXToneMapping(l),0.); c=pow(c,vec3(1.42/2.2))*1.06; return mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.16); }
  void main(){ vec4 seen=texture2D(tDiffuse,u); vec3 c=film(seen.rgb);
  vec2 e=u-.5; float corner=1.-shade*pow(min(dot(e,e)*1.7,1.),1.4); c=c*corner+(h(u*917.+fract(t))-.5)*.014;
  // Through a hole (see coverHole), the picture behind gets the light that a white cover would have.
  float light=(1.-min(seen.a,1.))*4.; float open=light>0.?clamp(film(vec3(light)).g*corner,0.,1.):0.;
  gl_FragColor=vec4(max(c,0.),1.-open); }
`
