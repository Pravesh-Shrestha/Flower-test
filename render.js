// Small WebGL2 renderer: smooth lit triangles, with petal bending done on the GPU.

import { KEY_LIGHT, RIM_LIGHT } from "./geometry.js";
import { CURVE_STEPS, computeCurves } from "./flowers.js";

const LEVELS = 33; // precomputed bloom amounts, blended in the shader

const CAMERA = `
uniform mat3 uRot, uModel;
uniform vec3 uOrigin, uShift;
uniform vec2 uPan, uCenter, uView;
uniform float uCamZ, uScale;
out vec3 vPos, vNormal, vColor;
out float vVein, vHeight;

void place(vec3 local, vec3 normal) {
  vec3 world = uModel * local + uOrigin + uShift;
  vec3 p = uRot * world;
  vPos = p;
  vHeight = world.y;
  vNormal = uRot * (uModel * normal);
  float d = uCamZ - p.z;
  vec2 screen = uCenter + uScale * vec2(p.x - uPan.x, uPan.y - p.y) / d;
  vec2 ndc = vec2(screen.x / uView.x * 2.0 - 1.0, 1.0 - screen.y / uView.y * 2.0);
  // near plane 2, far plane 40
  gl_Position = vec4(ndc * d, (42.0 * d - 160.0) / 38.0, d);
}
`;

const SOLID_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
${CAMERA}
void main() {
  vColor = aColor;
  vVein = 0.0;
  place(aPos, aNormal);
}`;

const PETAL_VS = `#version 300 es
layout(location = 0) in vec4 aShape;   // ring, s, cos, sin
layout(location = 1) in vec4 aBend;    // across, lift, tiltV, tiltS
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aVein;
uniform sampler2D uCurves;
uniform float uBloom;
${CAMERA}
vec4 curveAt(int row, int step) {
  return texelFetch(uCurves, ivec2(step, row), 0);
}

void main() {
  float level = clamp(uBloom, 0.0, 1.0) * ${LEVELS - 1}.0;
  int lo = int(floor(level));
  int hi = min(lo + 1, ${LEVELS - 1});
  float x = clamp(aShape.y, 0.0, 1.0) * ${CURVE_STEPS}.0;
  int a = int(floor(x));
  int b = min(a + 1, ${CURVE_STEPS});
  int ring = int(aShape.x) * ${LEVELS};
  vec4 curve = mix(
    mix(curveAt(ring + lo, a), curveAt(ring + lo, b), fract(x)),
    mix(curveAt(ring + hi, a), curveAt(ring + hi, b), fract(x)),
    fract(level));
  float sn = curve.x, cs = curve.y;
  float radial = curve.z - aBend.y * cs;
  float across = aBend.x * (0.55 + 0.45 * uBloom);
  float c = aShape.z, s = aShape.w;
  vec3 local = vec3(radial * c - across * s, curve.w + aBend.y * sn, radial * s + across * c);
  float nr = aBend.w * sn - cs;
  vec3 normal = normalize(vec3(nr * c - aBend.z * s, sn + aBend.w * cs, nr * s + aBend.z * c));
  vColor = aColor;
  vVein = aVein;
  place(local, normal);
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vPos, vNormal, vColor;
in float vVein, vHeight;
uniform vec3 uKey, uRim;
uniform float uCamZ, uBoost, uReveal, uShine, uVeins;
out vec4 outColor;

void main() {
  if (vHeight > uReveal) discard;
  vec3 view = normalize(vec3(0.0, 0.0, uCamZ) - vPos);
  vec3 n = normalize(vNormal);
  float facing = dot(n, view);
  if (facing < 0.0) { n = -n; facing = -facing; }
  float diffuse = max((dot(n, uKey) + 0.45) / 1.45, 0.0);
  float rim = max(dot(n, uRim), 0.0) * (1.0 - facing);
  float spec = pow(max(dot(n, normalize(uKey + view)), 0.0), 30.0) * uShine;
  vec3 base = vColor;
  if (uVeins > 0.0) {
    float stripe = 0.5 + 0.5 * cos(vVein * 26.0);
    float soft = 1.0 - smoothstep(0.15, 0.5, fwidth(vVein) * 26.0 / 6.283);
    base *= 1.0 - uVeins * pow(stripe, 4.0) * soft;
  }
  vec3 color = base * (0.5 + 0.68 * diffuse + 0.35 * rim) * uBoost + spec;
  outColor = vec4(color, 1.0);
}`;

function compile(gl, vsSource, fsSource) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vsSource], [gl.FRAGMENT_SHADER, fsSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    this.solid = compile(gl, SOLID_VS, FS);
    this.petal = compile(gl, PETAL_VS, FS);
    this.buffers = new WeakMap();
    this.curves = new Map();
    gl.enable(gl.DEPTH_TEST);
  }

  upload(mesh, stride, attributes) {
    let entry = this.buffers.get(mesh);
    if (entry) return entry;
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vertices = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    let offset = 0;
    attributes.forEach((size, location) => {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
      offset += size;
    });
    const indices = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    entry = { vao, count: mesh.index.length, vertices, indices };
    this.buffers.set(mesh, entry);
    return entry;
  }

  // Free a mesh that will not be drawn again.
  release(mesh) {
    const entry = this.buffers.get(mesh);
    if (!entry) return;
    this.gl.deleteVertexArray(entry.vao);
    this.gl.deleteBuffer(entry.vertices);
    this.gl.deleteBuffer(entry.indices);
    this.buffers.delete(mesh);
  }

  curveTexture(species) {
    let texture = this.curves.get(species.id);
    if (texture) return texture;
    const gl = this.gl;
    const width = CURVE_STEPS + 1;
    const rings = species.rings.length;
    const data = new Float32Array(width * LEVELS * rings * 4);
    for (let level = 0; level < LEVELS; level++) {
      const one = new Float32Array(width * rings * 4);
      computeCurves(species, level / (LEVELS - 1), one, 0);
      for (let ring = 0; ring < rings; ring++) {
        data.set(one.subarray(ring * width * 4, (ring + 1) * width * 4), (ring * LEVELS + level) * width * 4);
      }
    }
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, LEVELS * rings, 0, gl.RGBA, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.curves.set(species.id, texture);
    return texture;
  }

  // Clear the frame and give both programs the camera.
  begin(camera) {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const { program, uniforms: u } of [this.solid, this.petal]) {
      gl.useProgram(program);
      gl.uniformMatrix3fv(u.uRot, false, camera.rot);
      gl.uniform2f(u.uPan, camera.panX, camera.panY);
      gl.uniform2f(u.uCenter, camera.cx, camera.cy);
      gl.uniform2f(u.uView, camera.width, camera.height);
      gl.uniform1f(u.uScale, camera.scale);
      gl.uniform1f(u.uCamZ, camera.camZ);
      gl.uniform3fv(u.uKey, KEY_LIGHT);
      gl.uniform3fv(u.uRim, RIM_LIGHT);
    }
  }

  common(u, { model, origin, shift = [0, 0, 0], boost = 1, reveal = 100, shine = 0.14, veins = 0 }) {
    const gl = this.gl;
    gl.uniformMatrix3fv(u.uModel, false, model);
    gl.uniform3fv(u.uOrigin, origin);
    gl.uniform3fv(u.uShift, shift);
    gl.uniform1f(u.uBoost, boost);
    gl.uniform1f(u.uReveal, reveal);
    gl.uniform1f(u.uShine, shine);
    gl.uniform1f(u.uVeins, veins);
  }

  drawSolid(mesh, options) {
    if (!mesh.index.length) return;
    const gl = this.gl;
    const { vao, count } = this.upload(mesh, 10, [3, 3, 3]);
    gl.useProgram(this.solid.program);
    this.common(this.solid.uniforms, options);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
  }

  drawPetals(mesh, species, bloom, options) {
    const gl = this.gl;
    const texture = this.curveTexture(species);
    const { vao, count } = this.upload(mesh, 12, [4, 4, 3, 1]);
    gl.useProgram(this.petal.program);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1f(this.petal.uniforms.uBloom, bloom);
    this.common(this.petal.uniforms, options);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
  }
}
