// The type ball: nickel, lit by a window above and the blue paper it is about to hit.
const V = `#version 300 es
precision highp float; layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in float c;
uniform mat3 uR; uniform float uS; out vec3 vN; out vec3 vP; flat out float vC;
void main(){ vec3 q=uR*(p*${(32767 / 16000).toFixed(6)}); vN=uR*n; vP=q; vC=c; gl_Position=vec4(q.xy*uS,-q.z*.4,1.); }`;
const F = `#version 300 es
precision highp float; in vec3 vN; in vec3 vP; flat in float vC; out vec4 o;
float box(vec2 p,vec2 c,vec2 s,float e){ vec2 d=abs(p-c)-s; return smoothstep(e,-e,max(d.x,d.y)); }
vec3 room(vec3 r){ float y=r.y; vec3 c=mix(vec3(.10,.15,.22),vec3(.42,.60,.74),smoothstep(-1.,-.12,y));
 c=mix(c,vec3(.07,.09,.13),smoothstep(-.16,-.02,y)); c=mix(c,mix(vec3(.80,.89,.95),vec3(.30,.42,.53),smoothstep(.05,1.,y)),smoothstep(.0,.13,y));
 vec2 w=r.xy/max(.25,1.+r.z)*1.; c+=vec3(1.,.98,.94)*.95*(box(w,vec2(-.47,.50),vec2(.15,.17),.025)+.8*box(w,vec2(-.14,.53),vec2(.12,.17),.025));
 c+=vec3(.55,.75,.9)*.35*box(w,vec2(.72,-.1),vec2(.05,.5),.05); return c; }
void main(){ vec3 n=normalize(vN); vec3 r=reflect(vec3(0.,0.,-1.),n); vec3 c;
 if(vC>.5&&vC<1.5){ float d=max(dot(n,normalize(vec3(-.4,.7,.6))),0.); c=vec3(.055,.058,.08)+.11*d+.5*pow(max(dot(r,normalize(vec3(-.4,.7,.6))),0.),24.); }
 else { c=room(r); float f=pow(1.-max(n.z,0.),3.); c=mix(c,vec3(.66,.82,.93),f*.5);
  if(vC<.5){ c*=.66; } else { float rise=smoothstep(.985,1.07,length(vP)); c=c*mix(.42,1.08,rise)+.05*rise; } }
 o=vec4(pow(clamp(c,0.,1.),vec3(.86)),1.); }`;
const SV = `#version 300 es
precision highp float; out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(v,.999,1.); }`;
const SF = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform vec4 uD; void main(){ float d=length((v-uD.xy)/uD.z); float a=uD.w*smoothstep(1.26,.42,d); o=vec4(vec3(.09,.2,.32)*a,a); }`;

export async function shape(name) {
  const r = await fetch(`/ball/shape/${name}.bin`); if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), n = new DataView(b).getUint32(0, true);
  return { ...JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, at: 4 + n };
}
export function metal(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const make = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); return p; };
  const ball = make(V, F), dark = make(SV, SF), uR = gl.getUniformLocation(ball, "uR"), uS = gl.getUniformLocation(ball, "uS"), uD = gl.getUniformLocation(dark, "uD");
  gl.enable(gl.DEPTH_TEST);
  return {
    ready() { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); },
    mesh(s) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(s.b, s.at + s.v, s.verts * 10), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(s.b, s.at + s.i, s.index * 4), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 10, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 10, 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 10, 9);
      return { vao, n: s.index };
    },
    // yaw then tilt, radians; lift: how far off the paper; size: radius as a share of half the canvas
    draw(m, { yaw, tilt, roll = 0, lift = 0, size = .6 }, px) {
      if (canvas.width !== px) canvas.width = canvas.height = px;
      gl.viewport(0, 0, px, px); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(dark); gl.depthMask(false); gl.uniform4f(uD, .05 + lift * .12, -.07 - lift * .2, size * (1 + lift * .12), .62 - lift * .2); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
      const [a, b, c, s, e, f] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tilt), Math.sin(tilt), Math.cos(roll), Math.sin(roll)];
      const R = [[a, 0, b], [s * b, c, -s * a], [-c * b, s, c * a]], Z = [R[0].map((v, i) => e * v - f * R[1][i]), R[0].map((v, i) => f * v + e * R[1][i]), R[2]];
      gl.useProgram(ball); gl.uniformMatrix3fv(uR, false, [0, 1, 2].flatMap((i) => Z.map((row) => row[i]))); gl.uniform1f(uS, size);
      gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
    },
  };
}
