// WebGL2 underlay with a 2D canvas fallback. Never reports WebGL2 when the 2D
// fallback is drawing. Intensity is a real u_intensity uniform; the FPS cap is
// a real cap on the animation frame rate.
import vertSrc from './underlay.vert.glsl?raw';
import fragSrc from './underlay.frag.glsl?raw';

export const FPS_CAP_RANGE = { min: 15, max: 60 };
export const INTENSITY_RANGE = { min: 0, max: 100 };

export function createUnderlay(canvas, options = {}) {
  const state = {
    mode: 'pending', // 'webgl2' | '2d' | 'unsupported'
    intensity: 60,
    fpsCap: 30,
    timer: null,
    raf: null,
    running: false
  };

  function setIntensity(value) {
    const v = Math.max(INTENSITY_RANGE.min, Math.min(INTENSITY_RANGE.max, Math.round(value)));
    state.intensity = v;
    return v;
  }

  function setFpsCap(value) {
    const v = Math.max(FPS_CAP_RANGE.min, Math.min(FPS_CAP_RANGE.max, Math.round(value)));
    state.fpsCap = v;
    return v;
  }

  function sizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || canvas.width || 1;
    const h = canvas.clientHeight || canvas.height || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    return { w: canvas.width, h: canvas.height };
  }

  function initWebGL() {
    let gl;
    try {
      gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    } catch (e) {
      return null;
    }
    if (!gl) return null;
    const vsSrc = vertSrc;
    const fsSrc = fragSrc;
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, vsSrc);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) return null;
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSrc);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) return null;
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const uniforms = {
      u_time: gl.getUniformLocation(program, 'u_time'),
      u_intensity: gl.getUniformLocation(program, 'u_intensity')
    };
    return { gl, program, uniforms };
  }

  function startWebGL() {
    const ctx = initWebGL();
    if (!ctx) return false;
    state.mode = 'webgl2';
    state.gl = ctx;
    let last = 0;
    const frame = (now) => {
      if (!state.running) return;
      const interval = 1000 / state.fpsCap;
      if (now - last >= interval) {
        last = now;
        drawWebGLFrame(now / 1000);
      }
      state.raf = requestAnimationFrame(frame);
    };
    state.running = true;
    state.raf = requestAnimationFrame(frame);
    return true;
  }

  function drawWebGLFrame(time) {
    const { gl, uniforms } = state.gl;
    state.currentTime = time;
    const { w, h } = sizeCanvas();
    gl.viewport(0, 0, w, h);
    gl.useProgram(state.gl.program);
    gl.uniform1f(uniforms.u_time, time);
    gl.uniform1f(uniforms.u_intensity, state.intensity / 100);
    gl.drawArrays(gl.TRIANGLES, 0, 4);
  }

  function start2D() {
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return false;
    state.mode = '2d';
    let last = 0;
    const frame = (now) => {
      if (!state.running) return;
      const interval = 1000 / state.fpsCap;
      if (now - last >= interval) {
        last = now;
        draw2DFrame(now / 1000);
      }
      state.raf = requestAnimationFrame(frame);
    };
    state.running = true;
    state.raf = requestAnimationFrame(frame);
    return true;
  }

  function draw2DFrame(time) {
    const canvasEl = canvas;
    const ctx2d = canvasEl.getContext('2d');
    const dpr = 1;
    sizeCanvas();
    const w = canvasEl.width;
    const h = canvasEl.height;
    const bg = ctx2d.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#0d1420');
    bg.addColorStop(1, '#111a2c');
    ctx2d.fillStyle = bg;
    ctx2d.fillRect(0, 0, w, h);
    ctx2d.save();
    ctx2d.globalAlpha = 0.22 * (state.intensity / 100) + 0.08;
    const step = Math.max(14, Math.round(w / 48));
    for (let x = -step; x < w + step; x += step) {
      ctx2d.beginPath();
      for (let y = 0; y <= h; y += 18) {
        const wob = Math.sin(y * 0.014 + x * 0.011 + time * 0.5) * step * 0.45;
        const px = x + wob;
        if (y === 0) ctx2d.moveTo(px, y);
        else ctx2d.lineTo(px, y);
      }
      ctx2d.strokeStyle = 'rgba(120, 160, 220, 0.55)';
      ctx2d.lineWidth = 1.5;
      ctx2d.stroke();
    }
    ctx2d.restore();
    state.currentTime = time;
  }

  function start() {
    if (state.running) return state.mode;
    if (startWebGL()) return state.mode;
    if (start2D()) return state.mode;
    state.mode = 'unsupported';
    return state.mode;
  }

  function stop() {
    state.running = false;
    if (state.raf !== null) cancelAnimationFrame(state.raf);
    state.raf = null;
  }

  function resize() {
    if (state.mode === 'webgl2') drawWebGLFrame(state.currentTime || 0);
    else if (state.mode === '2d') draw2DFrame(state.currentTime || 0);
  }

  function mode() {
    return state.mode;
  }

  return { start, stop, resize, setIntensity, setFpsCap, mode, state };
}
