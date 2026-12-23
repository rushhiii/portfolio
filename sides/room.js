// Draws the tower: painted solids, one lamp, its soft shadow, and nothing in perspective,
// so a word seen square-on is exactly the letter it was cut from.
const LAMP = (() => { const v = [-.5, .56, .78], l = Math.hypot(...v); return v.map((c) => c / l); })();
const SIZE = 2048;

const PLACE = `
uniform vec3 uScale; uniform vec2 uRow; uniform vec2 uTilt; uniform float uX;
vec3 place(vec3 p){ float c=cos(uRow.x),s=sin(uRow.x); p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); return p; }
vec3 lean(vec3 p){ float c=cos(uTilt.y),s=sin(uTilt.y); return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c); }`;
const LIGHT = `
uniform mat3 uLight; uniform vec3 uFit;
vec3 toMap(vec3 w){ vec3 q=uLight*(w-vec3(uFit.x,0.,0.)); return vec3(q.xy/uFit.y,-q.z/uFit.z)*.5+.5; }`;

const SOLID_V = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aC;
${PLACE}
uniform vec2 uView; uniform float uFar; out vec3 vW; out vec3 vN; flat out int vC;
void main(){ vec3 p=place(aP/32.*uScale); p.y+=uRow.y; p=lean(p); p.x+=uX; vW=p; vN=lean(place(aN/uScale)); vC=int(aC+.5);
 gl_Position=vec4(p.xy/(uView*.5),-p.z/uFar,1.); }`;
const SHADOW_V = `#version 300 es
precision highp float; layout(location=0) in vec3 aP; ${PLACE} ${LIGHT}
void main(){ vec3 p=place(aP/32.*uScale); p.y+=uRow.y; p=lean(p); p.x+=uX; gl_Position=vec4(toMap(p)*2.-1.,1.); }`;
const SHADOW_F = `#version 300 es
precision mediump float; void main(){}`;
const SHADE = `
uniform highp sampler2DShadow uMap; uniform float uTap; ${LIGHT}
float grain(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float lit(vec3 w,float r,float bias){ vec3 m=toMap(w); if(any(lessThan(m.xy,vec2(0.)))||any(greaterThan(m,vec3(1.)))) return 1.;
 float a=grain(gl_FragCoord.xy)*6.2832,s=0.; const int N=16;
 for(int i=0;i<N;i++){ float k=sqrt((float(i)+.5)/float(N))*r/uFit.y*.5,t=a+float(i)*2.39996; s+=texture(uMap,vec3(m.xy+k*vec2(cos(t),sin(t)),m.z-bias/uFit.z*.5)); }
 return s/float(N); }
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); } vec3 out_(vec3 c){ return pow(c,vec3(1./2.2))+(grain(gl_FragCoord.xy+7.)-.5)/255.; }`;
const SOLID_F = `#version 300 es
precision highp float; in vec3 vW; in vec3 vN; flat in int vC; out vec4 o; uniform vec3 uPaint[4]; uniform vec3 uLamp; uniform float uGlow; uniform float uSoft; ${SHADE}
void main(){ vec3 n=normalize(vN); float d=max(dot(n,uLamp),0.); float s=d>0.?lit(vW+n*1.2,uSoft,1.2):0.;
 vec3 c=lin(uPaint[vC]); vec3 sky=mix(vec3(.86,.50,.36),vec3(.80,.62,.52),n.y*.5+.5);
 c*=sky+vec3(.40,.60,.72)*d*s; c+=lin(uPaint[vC])*uGlow*.22; o=vec4(out_(min(c,1.)),1.); }`;
const WALL_V = `#version 300 es
precision highp float; out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(v,.9999,1.); }`;
const WALL_F = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform vec2 uView; uniform float uBack; uniform vec3 uGround; uniform vec3 uShade; ${SHADE}
void main(){ float s=lit(vec3(v*uView*.5,-uBack),34.,2.); o=vec4(out_(mix(lin(uShade),lin(uGround),s)),1.); }`;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export async function load(name) {
  const r = await fetch(`/sides/shape/${name}.bin`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const buf = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true);
  return { ...JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), body: new Uint8Array(buf, 4 + n) };
}

export function room(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); }
    gl.linkProgram(p);
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(p, i); u[name.replace("[0]", "")] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const solid = program(SOLID_V, SOLID_F), shadow = program(SHADOW_V, SHADOW_F), wall = program(WALL_V, WALL_F);
  const map = gl.createTexture(), fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
  gl.drawBuffers([gl.NONE]);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);

  const right = [LAMP[2], 0, -LAMP[0]].map((c) => c / Math.hypot(LAMP[2], LAMP[0]));
  const up = [LAMP[1] * right[2] - LAMP[2] * right[1], LAMP[2] * right[0] - LAMP[0] * right[2], LAMP[0] * right[1] - LAMP[1] * right[0]];
  const basis = [0, 1, 2].flatMap((i) => [right[i], up[i], LAMP[i]]);

  const mesh = (verts, index) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 10, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 10, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 10, 9);
    return { vao, n: index.length };
  };
  const pole = (() => { // a unit rod: 9px across, one pixel tall, stretched to the window
    const v = [], ix = [], K = 20;
    for (let i = 0; i <= K; i++) for (const y of [0, 32]) { const a = i / K * Math.PI * 2; v.push([Math.cos(a) * 144, y, Math.sin(a) * 144, Math.cos(a) * 127, 0, Math.sin(a) * 127, 3]); }
    for (let i = 0; i < K; i++) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    const b = new DataView(new ArrayBuffer(v.length * 10));
    v.forEach((r, i) => { r.slice(0, 3).forEach((c, k) => b.setInt16(i * 10 + k * 2, c, true)); r.slice(3, 6).forEach((c, k) => b.setInt8(i * 10 + 6 + k, c)); b.setUint8(i * 10 + 9, r[6]); });
    return mesh(b.buffer, new Uint16Array(ix));
  })();

  let rows = [];
  return {
    gl,
    use(shape) {
      rows = shape.rows.map((r) => {
        const at = shape.body.byteOffset, wide = r.verts > 65535;
        return mesh(new Uint8Array(shape.body.buffer, at + r.v, r.verts * 10), wide ? new Uint32Array(shape.body.buffer.slice(at + r.i, at + r.i + r.index * 4)) : new Uint16Array(shape.body.buffer.slice(at + r.i, at + r.i + r.index * 2)));
      });
    },
    // s: { w, h, dpr, x, width, scale, stretch, yaw, pitch, soft, rows: [{ on, turn, y, glow }], paint, ground, shade }
    draw(s) {
      const W = Math.round(s.w * s.dpr), H = Math.round(s.h * s.dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const reach = Math.max(s.width * .86, s.h * .62), deep = s.width * 2.4 + s.h;
      const things = (u) => {
        gl.uniform2f(u.uTilt, 0, s.pitch); gl.uniform1f(u.uX, s.x);
        gl.uniform3f(u.uScale, s.scale, s.h * 2.4, s.scale); gl.uniform2f(u.uRow, 0, -s.h * 1.2);
        if (u.uGlow) gl.uniform1f(u.uGlow, 0);
        gl.bindVertexArray(pole.vao); gl.drawElements(gl.TRIANGLES, pole.n, gl.UNSIGNED_SHORT, 0);
        gl.uniform3f(u.uScale, s.scale, s.stretch, s.scale);
        s.rows.forEach((r, i) => {
          if (!r.on || Math.abs(r.y) > s.h) return;
          gl.uniform2f(u.uRow, -r.turn * Math.PI / 2 + s.yaw, r.y);
          if (u.uGlow) gl.uniform1f(u.uGlow, r.glow);
          gl.bindVertexArray(rows[i].vao); gl.drawElements(gl.TRIANGLES, rows[i].n, gl.UNSIGNED_SHORT, 0);
        });
      };
      const light = (u) => { gl.uniformMatrix3fv(u.uLight, false, basis); gl.uniform3f(u.uFit, s.x, reach, deep); };
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, SIZE, SIZE); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadow.p); light(shadow.u); gl.disable(gl.CULL_FACE); things(shadow.u); gl.enable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(solid.p); light(solid.u);
      gl.uniform2f(solid.u.uView, s.w, s.h); gl.uniform1f(solid.u.uFar, deep); gl.uniform3fv(solid.u.uLamp, LAMP); gl.uniform1f(solid.u.uSoft, s.soft);
      gl.uniform3fv(solid.u.uPaint, s.paint.flatMap(rgb));
      things(solid.u);
      gl.useProgram(wall.p); light(wall.u); gl.disable(gl.CULL_FACE);
      gl.uniform2f(wall.u.uView, s.w, s.h); gl.uniform1f(wall.u.uBack, s.width * .8); gl.uniform3fv(wall.u.uGround, rgb(s.ground)); gl.uniform3fv(wall.u.uShade, rgb(s.shade));
      gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); gl.enable(gl.CULL_FACE);
    },
  };
}
