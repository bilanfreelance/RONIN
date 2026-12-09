/* ==========================================================================
   RONIN — WebGL2 sakura petals
   Instanced quads, each petal tumbles in 3D, drifts with wind, reacts to the
   cursor (repel) and to scroll velocity. Shape & shading drawn in the shader.
   ========================================================================== */
(function () {
  'use strict';
  const canvas = document.querySelector('.petals');
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) { canvas.remove(); return; }

  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec2 a_corner;
  layout(location=1) in vec4 a_pos;   // x, y, depth, size jitter
  layout(location=2) in vec4 a_seed;  // phase, freq, spin, axis
  uniform float u_time, u_wind, u_scroll, u_dpr, u_scale;
  uniform vec2 u_res, u_mouse;
  out vec2 v_uv; out float v_shade; out float v_depth;
  mat3 rotAxis(vec3 a, float ang){ a=normalize(a); float s=sin(ang), c=cos(ang), oc=1.0-c;
    return mat3(oc*a.x*a.x+c, oc*a.x*a.y+a.z*s, oc*a.z*a.x-a.y*s,
                oc*a.x*a.y-a.z*s, oc*a.y*a.y+c, oc*a.y*a.z+a.x*s,
                oc*a.z*a.x+a.y*s, oc*a.y*a.z-a.x*s, oc*a.z*a.z+c); }
  void main(){
    float d = a_pos.z;                                  // 0 far .. 1 near
    float t = u_time;
    float speed = mix(0.028, 0.085, d) * (0.8 + a_seed.y * 0.4);
    float aspect = u_res.x / u_res.y;
    // vertical fall with wrap (scroll pushes petals along)
    float yy = fract(a_pos.y + t * speed + u_scroll * mix(0.25, 1.0, d));
    float y = 1.15 - yy * 2.3;
    // horizontal sway + wind, wrapped
    float sway = sin(t * (0.6 + a_seed.y) + a_seed.x * 6.283) * mix(0.04, 0.12, d)
               + sin(t * 0.37 + a_seed.x * 11.0) * 0.05;
    float x = a_pos.x + sway + u_wind * mix(0.35, 1.0, d) + t * 0.012;
    x = mod(x + 1.2, 2.4) - 1.2;
    // cursor repel (aspect-correct)
    vec2 p = vec2(x * aspect, y);
    vec2 m = vec2(u_mouse.x * aspect, u_mouse.y);
    vec2 dv = p - m; float dist = length(dv);
    float push = smoothstep(0.38, 0.0, dist) * 0.16 * d;
    p += normalize(dv + 1e-4) * push;
    x = p.x / aspect; y = p.y;
    // 3D tumble
    vec3 axis = normalize(vec3(sin(a_seed.w * 6.28), cos(a_seed.w * 4.1), 0.6 + a_seed.z));
    float ang = t * (0.8 + a_seed.z * 1.6) + a_seed.x * 10.0;
    mat3 R = rotAxis(axis, ang) * rotAxis(vec3(0.0, 0.0, 1.0), a_seed.x * 6.283);
    float size = mix(7.0, 22.0, d * d) * (0.75 + a_pos.w * 0.5) * u_scale * u_dpr;
    vec3 v = R * vec3(a_corner * vec2(0.68, 1.0) * size, 0.0);
    v.xy *= 1.0 / (1.0 + v.z * 0.004);
    vec3 n = R * vec3(0.0, 0.0, 1.0);
    v_shade = 0.55 + 0.45 * abs(n.z) + 0.15 * n.y;
    v_uv = a_corner; v_depth = d;
    gl_Position = vec4(x + v.x * 2.0 / u_res.x, y + v.y * 2.0 / u_res.y, 0.0, 1.0);
  }`;

  const FS = `#version 300 es
  precision highp float;
  in vec2 v_uv; in float v_shade; in float v_depth;
  uniform float u_alpha;
  out vec4 o;
  void main(){
    vec2 uv = v_uv;                         // -1..1
    float yn = uv.y * 0.5 + 0.5;            // 0 base .. 1 tip
    // teardrop petal: narrow base, wide rounded top
    float w = 0.92 * sqrt(max(0.0, 1.0 - uv.y * uv.y)) * (0.55 + 0.45 * yn);
    float soft = mix(0.05, 0.28, smoothstep(0.75, 1.0, v_depth)) + 0.04;
    float body = smoothstep(0.0, soft, w - abs(uv.x));
    // heart notch at the tip
    float notch = smoothstep(0.24 + soft * 0.5, 0.24 - soft * 0.2, length(vec2(uv.x * 1.3, uv.y - 1.02)));
    float a = body * (1.0 - notch);
    // colour: white heart → blush → deeper pink base, subtle vein
    vec3 white = vec3(1.0, 0.965, 0.97);
    vec3 blush = vec3(0.98, 0.78, 0.84);
    vec3 base  = vec3(0.86, 0.36, 0.48);
    vec3 col = mix(blush, white, smoothstep(0.15, 0.85, yn) * (1.0 - abs(uv.x) * 0.9));
    col = mix(base, col, smoothstep(0.0, 0.32, yn));
    col *= 1.0 - 0.07 * smoothstep(0.08, 0.0, abs(uv.x)) * smoothstep(0.9, 0.2, yn);
    col *= v_shade;
    float alpha = a * u_alpha * mix(0.55, 0.95, v_depth);
    o = vec4(col * alpha, alpha);
  }`;

  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  const prog = gl.createProgram();
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) { canvas.remove(); return; }
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);

  const isSmall = window.innerWidth < 768;
  const COUNT = isSmall ? 34 : 80;
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const pos = new Float32Array(COUNT * 4), seed = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    pos[i * 4] = Math.random() * 2.4 - 1.2;
    pos[i * 4 + 1] = Math.random();
    pos[i * 4 + 2] = Math.pow(Math.random(), 1.6);       // more far petals than near
    pos[i * 4 + 3] = Math.random();
    seed[i * 4] = Math.random(); seed[i * 4 + 1] = Math.random();
    seed[i * 4 + 2] = Math.random(); seed[i * 4 + 3] = Math.random();
  }
  // a couple of big hero petals close to camera
  for (let i = 0; i < 3; i++) pos[i * 4 + 2] = 0.92 + Math.random() * 0.08;
  const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
  const sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sb); gl.bufferData(gl.ARRAY_BUFFER, seed, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(2, 1);

  const U = {};
  ['u_time', 'u_wind', 'u_scroll', 'u_dpr', 'u_scale', 'u_res', 'u_mouse', 'u_alpha'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  resize(); window.addEventListener('resize', resize);

  // interaction state (main.js feeds scroll velocity through window.RONIN_PETALS)
  const state = { wind: 0, windV: 0, scroll: 0, mouse: [9, 9], tMouse: [9, 9], alpha: 0, targetAlpha: 1, lastX: null };
  window.addEventListener('pointermove', (e) => {
    const nx = e.clientX / W * 2 - 1, ny = -(e.clientY / H * 2 - 1);
    state.tMouse = [nx, ny];
    if (state.lastX !== null) state.windV += (e.clientX - state.lastX) / W * 0.6;
    state.lastX = e.clientX;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { state.tMouse = [9, 9]; state.lastX = null; });
  window.RONIN_PETALS = {
    scroll(v) { state.scroll += v * 0.00045; },
    show() { state.targetAlpha = 1; },
    dim(a) { state.targetAlpha = a; }
  };

  let visible = true;
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) { last = performance.now(); requestAnimationFrame(frame); } });
  let time = 0, last = performance.now();
  function frame(now) {
    if (!visible) return;
    const dt = Math.min((now - last) / 1000, 0.05); last = now; time += dt;
    state.windV *= 0.94; state.wind += state.windV * dt * 4;
    state.mouse[0] += (state.tMouse[0] - state.mouse[0]) * 0.12;
    state.mouse[1] += (state.tMouse[1] - state.mouse[1]) * 0.12;
    state.alpha += (state.targetAlpha - state.alpha) * 0.04;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.u_time, time); gl.uniform1f(U.u_wind, state.wind); gl.uniform1f(U.u_scroll, state.scroll);
    gl.uniform1f(U.u_dpr, dpr); gl.uniform1f(U.u_scale, Math.max(0.75, Math.min(1.35, W / 1440)));
    gl.uniform2f(U.u_res, canvas.width, canvas.height); gl.uniform2f(U.u_mouse, state.mouse[0], state.mouse[1]);
    gl.uniform1f(U.u_alpha, state.alpha);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, COUNT);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
