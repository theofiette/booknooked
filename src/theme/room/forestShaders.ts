// What the graphics card runs for the forest room. Its light was computed in
// Blender: pictures of the room hold it, already developed like a photograph.
// They are laid on the shapes from where they were taken, so that the room
// seen from there is the picture itself; close to the shelves, the bookcase
// takes its own picture, painted on its shape and sharper.
import { FOREST_METRE } from './shelving'

/** A number written for the graphics card. In: the number. Out: the text. Effects: none. */
const n = (value: number) => value.toFixed(5)

/** The camera of the picture, in metres: how far, how high, and what it sees on each side at 1 metre. */
export const shot = {
  z: 4.9,
  y: 1.27,
  halfWidth: 18 / 33,
  halfHeight: 12 / 33,
  down: (0.045 * 36) / 33, // it sees more floor than ceiling
  wider: 1.2, // the pictures go past the edges, for windows of another shape
  taller: 1.12,
} as const

/** Place of a point of the room on the pictures, from 0 to 1. */
const SEEN = `
  vec2 seen(vec3 p){ vec2 t=vec2(p.x,p.y-${n(shot.y)})/(${n(shot.z)}-p.z);
    return vec2(t.x/${n(shot.halfWidth * shot.wider)},(t.y+${n(shot.down)})/${n(shot.halfHeight * shot.taller)})*.5+.5; }`

/**
 * \`p\`: the point in the room, in metres. \`u\`: its place on its own picture,
 * taken inside the shape (centroid): just past its edge is another board.
 */
export const forestVertex = `
  varying vec3 p; centroid varying vec2 u;
  void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xyz/${n(FOREST_METRE)}; u=uv; gl_Position=projectionMatrix*viewMatrix*w; }`

/** Floor, walls, ceiling, beam. */
export const shellDrawing = `
  varying vec3 p; uniform sampler2D room; ${SEEN}
  void main(){ gl_FragColor=vec4(texture2D(room,seen(p)).rgb,1.); }`

/** The forest behind the window. */
export const forestDrawing = `
  varying vec3 p; centroid varying vec2 u; uniform sampler2D room, own; uniform float close; ${SEEN}
  void main(){ gl_FragColor=vec4(mix(texture2D(room,seen(p)).rgb,texture2D(own,u).rgb,close),1.); }`

/** Furniture and small objects: a picture with nothing around them. \`part\`: the part of the whole view it covers. */
export const reliefDrawing = `
  varying vec3 p; uniform sampler2D own; uniform vec4 part; uniform float shown; ${SEEN}
  void main(){ vec2 s=(seen(p)-part.xy)/part.zw; vec4 c=texture2D(own,s); c.a*=shown*step(0.,s.x)*step(s.x,1.)*step(0.,s.y)*step(s.y,1.);
    if(c.a<.004) discard; gl_FragColor=c; }`

/**
 * What the books hide from the light of the room, inside the shelves.
 * `heights` holds the height of the books all along the four floors: as it is
 * (red), and softened (green).
 */
const SHELVES = `
  uniform sampler2D heights;
  float floorUnder(float y){ return clamp(floor((y-1.01)/.325),0.,3.); }
  /** Height of the books at a place, in metres, softened over some width. */
  float booksAt(float x,float row,float soft){ float v=(row+.5)/4.; float h=0.; for(int i=-2;i<=2;i++) h+=texture2D(heights,vec2((x+float(i)*soft*.5)/2.8+.5,v)).r; return h*.2*.3; }`

/** The bookcase, the window and the wall around them. */
export const caseDrawing = `
  varying vec3 p; centroid varying vec2 u; uniform sampler2D room, own; uniform float close; ${SEEN} ${SHELVES}
  float hidden(){
    float row=floorUnder(p.y), h=p.y-1.03-row*.325, x=abs(p.x), deep=.3-p.z;
    if(p.y<1.02||p.y>2.36||deep<.046||x>1.35||(x>.738&&x<.784)||(x<.76&&row<3.)) return 1.;
    float tall=texture2D(heights,vec2(p.x/2.8+.5,(row+.5)/4.)).g*.3; if(tall<.002) return 1.;
    float top=atan(max(.3-h,.002),deep), low=atan(-h,deep);
    float edge=h<tall?atan(tall-h,max(deep-.195,.012)):atan(tall-h,max(deep-.045,.012));
    return clamp((sin(top)-sin(min(edge,top)))/(sin(top)-sin(low)),0.,1.);
  }
  void main(){ vec3 c=mix(texture2D(room,seen(p)).rgb,texture2D(own,u).rgb,close); gl_FragColor=vec4(c*mix(.08,1.,pow(hidden(),.5)),1.); }`

/**
 * The light of the shelves on a book, for the materials of three.js:
 * \`shelves\` holds the light on the front (22 pixels high) and on the top (7)
 * of blocks of books that fill each of the nine shelves, 32 pixels apart.
 */
export const forestBookInputs = `
  varying vec3 vW, vO; uniform sampler2D shelfLight, grain; uniform float shelfPower, seed; uniform vec3 kind; ${SHELVES}
  vec3 lightAt(float u,float line){ vec3 c=texture2D(shelfLight,vec2(u,line/288.)).rgb; return c*c*shelfPower; }
  /** The grain of the binding: rubbed here, darker there. */
  float worn(){ vec2 at=(abs(vO.z)>.03?vO.zy:vO.xy)*kind.y+vec2(seed*.37,seed*.61); vec3 g=texture2D(grain,at).rgb; float v=kind.x<.5?g.r:kind.x<1.5?g.g:g.b;
    float broad=texture2D(grain,at*.23+.5).b; return mix(1.,v*2.,kind.z)*mix(.8,1.2,broad); }
  vec3 onBook(vec3 n){
    vec3 p=vW/${n(FOREST_METRE)}; float row=floorUnder(p.y), h=clamp(p.y-1.03-row*.325,0.,.3);
    bool over=row>2.&&p.x>-.74&&p.x<.74; float a=over?-.42:p.x<0.?-1.339:.786, wide=over?1.115:.553;
    float down=3.-row, k=over?1.:p.x<0.?(down<1.?0.:down*2.+1.):(down<1.?2.:down*2.+2.);
    float u=clamp((p.x-a)/wide,.01,.99), deep=clamp((.255-p.z)/.15,0.,1.);
    vec3 front=lightAt(u,k*32.+.5+min(h/.235,1.)*21.), top=lightAt(u,k*32.+24.5+deep*6.);
    float beside=booksAt(p.x+n.x*.012,row,.006), free=smoothstep(-.004,.02,h-beside);
    float out_=smoothstep(.262,.30,p.z);
    vec3 side=front*mix(mix(.05,.42,free)*(1.-.75*deep),.6,out_);
    front*=mix(.42,1.,smoothstep(-.012,.016,vO.z)); // the groove between two spines
    return front*1.06*pow(max(dot(n,vec3(-.215,0.,.977)),0.),2.6)+top*max(n.y,0.)+side*abs(n.x)*(1.-.5*max(n.z,0.))+front*max(-n.y,0.)*.15;
  }`
export const forestBookLight = `
  #include <lights_fragment_maps>
  { vec3 nW=inverseTransformDirection(geometryNormal,viewMatrix); irradiance=onBook(nW)*worn()*PI;
  #ifdef USE_ENVMAP
  radiance*=smoothstep(.12,.262,vW.z/${n(FOREST_METRE)});
  #endif
  }`

/** The film of the picture, as a cube of 32 x 32 x 32 colors laid flat. */
const FILM = `
  uniform sampler2D film;
  vec3 develop(vec3 l){ vec3 x=clamp((log2(max(l,0.)+.0009765625)+10.)/14.,0.,1.)*31.; float b=min(floor(x.b),30.);
    vec2 at=vec2(x.r+.5,x.g+.5); vec2 s=1./vec2(1024.,32.);
    return mix(texture2D(film,(at+vec2(b*32.,0.))*s).rgb,texture2D(film,(at+vec2(b*32.+32.,0.))*s).rgb,x.b-b); }`
export const forestBookEnd = {
  inputs: FILM,
  // Neither the tones nor the colors of three.js: the film gives both.
  drawing: 'gl_FragColor.rgb=develop(gl_FragColor.rgb);',
}

/** Glare: what is very bright spreads around, as in a lens. First what is bright, then each blur in one way. */
export const brightDrawing = `
  varying vec2 u; uniform sampler2D tDiffuse;
  void main(){ gl_FragColor=vec4(clamp((texture2D(tDiffuse,u).rgb-.745)*3.9,0.,1.),1.); }`
export const blurDrawing = `
  varying vec2 u; uniform sampler2D tDiffuse; uniform vec2 way; // one standard deviation
  void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-9;i<=9;i++){ float x=float(i)/3.; float k=exp(-.5*x*x); c+=texture2D(tDiffuse,u+way*x).rgb*k; w+=k; } gl_FragColor=vec4(c/w,1.); }`

/** Final image: glare, dark corners, a warm tint and a very light grain, as on the picture. */
export const forestFinish = `
  varying vec2 u; uniform sampler2D tDiffuse, small, middle, large; uniform float t; uniform vec2 size;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){ vec4 c=texture2D(tDiffuse,u);
    vec3 glare=(texture2D(small,u).rgb*.10+texture2D(middle,u).rgb*.10+texture2D(large,u).rgb*.13)*vec3(1.,.96,.88);
    vec2 e=(u-vec2(.5,.52))*size; float corner=1.-.4*clamp(e.x*e.x*1.1+e.y*e.y*1.2-.06,0.,1.);
    vec3 tint=vec3(1.,.992,.965)*corner, lift=vec3(4.,4.,3.2)/255.;
    float open=clamp((1.-min(c.a,1.))*4.,0.,1.)*(1.-glare.g)*corner; // through a hole: see coverHole
    vec3 seen=(1.-(1.-c.rgb)*(1.-glare))*tint+lift;
    float light=dot(seen,vec3(.3333)); seen+=(h(floor(u*size*2100.)+fract(t)*61.)-.5)*.013*(1.-abs(light-.45));
    gl_FragColor=vec4(max(seen,0.),1.-open); }`
