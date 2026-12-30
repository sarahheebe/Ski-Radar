// The few WebGL 2 pieces the mountain needs, and the matrix arithmetic behind the camera.
export function openGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL 2');
  gl.getExtension('EXT_color_buffer_float'); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); return gl;
}
/** A clear sheet on top of the mountain, for the names. It always has the full sharpness of the screen, however sharp the mountain itself is drawn. */
export function openSheet(canvas) {
  const sheet = document.createElement('canvas'); sheet.setAttribute('aria-hidden', 'true'); sheet.style.pointerEvents = 'none'; canvas.after(sheet); const gl = sheet.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, depth: false, stencil: false }); if (!gl) throw new Error('no second WebGL 2'); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); return gl;
}

/** Compiles a pair of shaders. `set(values)` hands over every uniform the program uses, textures included. */
export function program(gl, vs, fs, name = '') {
  const p = gl.createProgram(), part = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\n' + src); gl.compileShader(s); gl.attachShader(p, s); return s; }, a = part(gl.VERTEX_SHADER, vs), b = part(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p);
  let ready = null;
  const link = () => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`shader ${name}: ${gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p)}`);
    gl.deleteShader(a); gl.deleteShader(b); gl.useProgram(p); const u = []; let unit = 0; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0;
    for (let i = 0; i < n; i++) { const { name: q, type } = gl.getActiveUniform(p, i), at = gl.getUniformLocation(p, q), tex = type === gl.SAMPLER_2D; if (tex) gl.uniform1i(at, unit); u.push({ q, type, at, unit: tex ? unit++ : -1 }); } return u;
  };
  return {
    set(...from) {
      ready ??= link(); gl.useProgram(p);
      for (const { q, type, at, unit } of ready) {
        let v; for (const f of from) if (f[q] !== undefined) { v = f[q]; break; } if (v === undefined) throw new Error(`${name}: ${q} not given`);
        if (unit >= 0) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); } else if (type === gl.FLOAT) gl.uniform1f(at, v); else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, v); else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, v); else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, v); else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(at, false, v); else gl.uniform1i(at, v);
      }
    },
  };
}

/** A texture from numbers or a canvas. `kind`: r8, rgba8, r32f, rgba32f, r16f. */
export function texture(gl, kind, w, h, data, { smooth = true, mips = false, aniso = 0, repeat = false } = {}) {
  const [int, fmt, type] = { r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], r32f: [gl.R32F, gl.RED, gl.FLOAT], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT], r16f: [gl.R16F, gl.RED, gl.FLOAT] }[kind], t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  if (data && data.getContext) gl.texImage2D(gl.TEXTURE_2D, 0, int, fmt, type, data); else gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, data);
  const s = smooth ? gl.LINEAR : gl.NEAREST, r = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r);
  if (mips && data) gl.generateMipmap(gl.TEXTURE_2D); if (aniso) { const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); } return t;
}
/** A picture that can be drawn into. */
export function target(gl, w, h, o = {}) { const t = texture(gl, 'rgba8', w, h, null, o), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, w, h, begin() { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); }, end() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (o.mips) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); } } }; }

/** Buffers tied to numbered attributes: [location, size, data, {each, type, whole}]. `each` = 1 means one value per copy. */
export function shape(gl, attrs, index = null) {
  const v = gl.createVertexArray(), out = { v, b: {} }; gl.bindVertexArray(v);
  for (const [at, size, data, o = {}] of attrs) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, o.live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, o.type ?? gl.FLOAT, false, 0, 0); if (o.each) gl.vertexAttribDivisor(at, o.each); out.b[at] = b; }
  if (index) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); out.n = index.length; out.type = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; out.size = index.BYTES_PER_ELEMENT; } gl.bindVertexArray(null); return out;
}

// ---- 4 x 4 matrices, stored column by column
export function multiply(a, b, o = new Float32Array(16)) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[4 * c + r] = a[r] * b[4 * c] + a[4 + r] * b[4 * c + 1] + a[8 + r] * b[4 * c + 2] + a[12 + r] * b[4 * c + 3]; return o; }
/** Perspective, shifted sideways by (sx, sy) half-windows so the panels do not cover what is being looked at. */
export function perspective(fov, aspect, near, far, sx = 0, sy = 0) { const f = 1 / Math.tan(fov / 2); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]); }
export function lookAt(e, t) { let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2]; const l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l; let xx = zz, xz = -zx; const m = Math.hypot(xx, xz) || 1; xx /= m; xz /= m; const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx; return new Float32Array([xx, yx, zx, 0, 0, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]); }
