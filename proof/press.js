// Prints the sheet. Four plates, each with its own screen angle and its own small mistake in position.
// The loupe runs the same print through a lens, so what it shows is the sheet and not an enlarged picture of it.
const V = `#version 300 es
void main(){ gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.); }`;
const F = `#version 300 es
precision highp float; precision highp sampler2DArray; out vec4 o;
uniform sampler2D uPhoto,uMask; uniform sampler2DArray uPics;
uniform vec2 uPage,uCan,uAt,uCut; uniform vec4 uBox,uBar; uniform vec2 uO[4]; uniform float uIn[4],uDpr,uPitch,uR,uMag,uK; uniform vec4 uReg;
const vec3 PAPER=vec3(.933,.945,.937); const vec3 INK[4]=vec3[4](vec3(.02,.63,.87),vec3(.90,.09,.50),vec3(1.,.89,.04),vec3(.11,.115,.125));
const float A[4]=float[4](.262,1.309,.03,.785);
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float part(vec3 c,int i){ float k=1.-max(c.r,max(c.g,c.b)); k=clamp(k*k*1.05,0.,.96); if(i==3) return k; return clamp((1.-c[i]-k*.92)/(1.-k*.92),0.,1.); }
vec3 lift(vec3 c){ return pow(c,vec3(.74)); }
float disc(vec2 p,float r,float w,float px){ return smoothstep(px,-px,abs(length(p)-r)-w); }
float bar(float a,float l,float b,float w,float px){ return smoothstep(px,-px,abs(b)-w)*step(abs(a),l); }
vec3 sheet(vec2 P,float px){
  float fine=smoothstep(.5,.12,px); vec2 wob=(vec2(n(P*5.),n(P*5.+40.))-.5)*.16*fine;
  vec3 c=PAPER*(1.-.035*fine*(n(P*vec2(3.,9.))+n(P*vec2(11.,2.5))-.8));
  float inBar=step(abs(P.y-uBar.z),40.);
  for(int i=0;i<4;i++){
    vec2 p=P-uO[i]+wob; if(p.x>uIn[i]*uPage.x*1.02) continue;
    float v=0.,pitch=uPitch; vec2 q=(p-uBox.xy)/uBox.zw;
    if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){ vec2 uv=uCut+q*vec2(uK,uK*uBox.w/uBox.z); v=part(lift(textureLod(uPhoto,uv,log2(max(1.,px*uK*1920./uBox.z))).rgb),i); }
    float nm=smoothstep(.5-min(.45,px),.5+min(.45,px),textureLod(uMask,p/uPage,0.).g); v=mix(v,(i==1||i==2)?1.:0.,nm);
    if(inBar>0.){ p=P-uO[i]*.07+wob*.4; // the bar is set finer and holds its place better than the picture
      float k=(p.x-uBar.x)/uBar.y,id=floor(k+.5); vec2 d=vec2((k-id)*uBar.y,p.y-uBar.z); vec2 s=vec2(uBar.w,uBar.w*.625);
      if(id>=0.&&id<7.&&abs(d.x)<s.x*.5&&abs(d.y)<s.y*.5){ v=part(textureLod(uPics,vec3(d/s+.5,id),log2(max(1.,px*1024./s.x))).rgb,i); pitch=.62; }
      float m=floor(k); d=vec2((k-m-.5)*uBar.y,p.y-uBar.z);
      if(m>=0.&&m<6.&&max(abs(d.x),abs(d.y))<uBar.w*.13){ int t=int(m); v=(t==i||(t==4&&(i==1||i==2))||(t==5&&(i==0||i==2)))?1.:0.; }
    }
    for(int g=0;g<2;g++){ vec2 r=p-(g==0?uReg.xy:uReg.zw); v=max(v,max(disc(r,5.5,.4,px*.6),max(bar(r.x,10.,r.y,.4,px*.6),bar(r.y,10.,r.x,.4,px*.6)))); }
    float a=A[i],s=sin(a),e=cos(a); vec2 u=mat2(e,s,-s,e)*p*6.28318/pitch; float t=.5+.25*(cos(u.x)+cos(u.y)),aa=clamp(px*1.6/pitch,.02,1.);
    float cov=smoothstep(-aa,aa,v*(1.+2.*aa)-aa-1.+t); cov=mix(cov,v,smoothstep(.3,.8,px/pitch));
    cov*=1.-.10*fine*n(P*14.+float(i)*9.); c*=mix(vec3(1.),INK[i],cov);
  }
  return c;
}
void main(){
  vec2 f=vec2(gl_FragCoord.x,uCan.y-gl_FragCoord.y)/uDpr;
  if(uR<=0.){ o=vec4(sheet(f,1./uDpr),1.); return; }
  vec2 q=f-uCan/uDpr*.5; float l=length(q),r=l/uR,px=1./uDpr,ring=uR*.115;
  if(r<1.){
    float bend=1.+.30*r*r*r*r; vec2 P=uAt+q/uMag*bend; float fp=px/uMag*bend; vec3 c=sheet(P,fp);
    if(any(lessThan(P,vec2(0.)))||any(greaterThan(P,uPage))) c=PAPER*.9;
    else { vec4 m=textureLod(uMask,P/uPage,0.); c=mix(c,INK[3],smoothstep(.36,.62,m.r)); c=mix(c,vec3(.12,.31,.78),smoothstep(.3,.6,m.b)*(.62+.38*smoothstep(.25,.6,n(P*7.)))); }
    c*=1.-.42*smoothstep(.72,1.,r); c*=1.-.25*smoothstep(uR-9.,uR,l)*smoothstep(0.,.5,-q.y/uR);
    vec2 w=q/uR-vec2(-.42,-.62); w=mat2(.83,-.56,.56,.83)*w; c+=.20*smoothstep(.03,-.03,max(abs(w.x)-.24,abs(w.y)-.07))*(1.-.5*r); c+=.10*smoothstep(.93,.985,r)*smoothstep(.2,1.,q.y/uR);
    o=vec4(c,1.); return; }
  float x=(l-uR)/ring; vec2 d=q/l;
  if(x<1.05){
    float ang=atan(d.y,d.x),up=dot(d,vec2(-.55,-.835)); float prof=x<.2?-1.+x*5.:(x>.84?(x-.84)*6.:0.);
    float lit=.5+.5*up*sign(prof+.0001)*min(1.,abs(prof)*1.4); vec3 c=vec3(.085,.09,.10)+.10*pow(max(0.,up),2.)+.05*pow(max(0.,-up),4.);
    if(x<.2) c=mix(vec3(.05),vec3(.62,.64,.66),pow(1.-lit,3.)); else if(x>.84) c=mix(vec3(.04),vec3(.42,.44,.47),pow(lit,4.));
    else { float kn=abs(fract(ang*150./6.28318)-.5)*2.; c*=mix(1.,.62+.6*kn,smoothstep(.40,.46,x)*smoothstep(.80,.74,x)); }
    float a=smoothstep(1.+px/ring,1.-px/ring,x); vec2 sq=q-vec2(uR*.05,uR*.10); o=vec4(c*a,a); if(a<1.){ float sh=.5; o=vec4(c*a+vec3(.05,.07,.10)*sh*(1.-a),a+sh*(1.-a)); } return; }
  float e=length(q-vec2(uR*.035,uR*.075))-uR-ring; float s=.55*exp(-max(e,0.)/(uR*.055)); s*=smoothstep(uR*1.33,uR*1.22,l); o=vec4(vec3(.05,.07,.10)*s,s);
}`;
export function press(canvas, art) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" }); if (!gl) return null;
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(pr, x); }
  gl.linkProgram(pr); gl.useProgram(pr); const U = (n) => gl.getUniformLocation(pr, n), at = {}; for (const n of ["uPhoto", "uMask", "uPics", "uPage", "uCan", "uAt", "uCut", "uBox", "uBar", "uO", "uIn", "uDpr", "uPitch", "uR", "uMag", "uK", "uReg"]) at[n] = U(n);
  const tex = (unit, kind, mips) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, gl.createTexture()); gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  tex(0, gl.TEXTURE_2D, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art.photo); gl.generateMipmap(gl.TEXTURE_2D);
  tex(1, gl.TEXTURE_2D_ARRAY, true); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1024, 640, 7, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); art.pics.forEach((c, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 1024, 640, 1, gl.RGBA, gl.UNSIGNED_BYTE, c)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  tex(2, gl.TEXTURE_2D, false); gl.uniform1i(at.uPhoto, 0); gl.uniform1i(at.uPics, 1); gl.uniform1i(at.uMask, 2); gl.bindVertexArray(gl.createVertexArray());
  return {
    mask(c) { gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); },
    draw(s, w, h, lens) {
      const W = Math.round(w * s.dpr), H = Math.round(h * s.dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H); gl.uniform2f(at.uCan, W, H); gl.uniform2f(at.uPage, s.w, s.h); gl.uniform1f(at.uDpr, s.dpr); gl.uniform1f(at.uPitch, s.pitch); gl.uniform4fv(at.uBox, s.box); gl.uniform4fv(at.uBar, s.bar); gl.uniform2fv(at.uCut, s.cut); gl.uniform1f(at.uK, s.k); gl.uniform4fv(at.uReg, s.reg); gl.uniform2fv(at.uO, s.off); gl.uniform1fv(at.uIn, s.laid);
      gl.uniform1f(at.uR, lens ? lens.r : 0); if (lens) { gl.uniform2f(at.uAt, lens.x, lens.y); gl.uniform1f(at.uMag, lens.mag); } gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
