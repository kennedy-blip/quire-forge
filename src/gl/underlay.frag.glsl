precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform float u_intensity;

float fibre(vec2 p, float scale) {
  return sin(p.x * scale + u_time * 0.4 + sin(p.y * scale * 0.7 - u_time * 0.22) * 1.7);
}

void main() {
  vec2 p = (v_uv - 0.5) * vec2(960.0, 540.0);
  float a = fibre(p, 0.018);
  float b = fibre(p + vec2(240.0, -120.0), 0.031);
  float c = fibre(p + vec2(-160.0, 200.0), 0.005);
  float field = (a * 0.5 + 0.5) * 0.55 + (b * 0.5 + 0.5) * 0.25 + (c * 0.5 + 0.5) * 0.2;
  float vignette = 1.0 - length(v_uv - 0.5) * 1.1;
  vec3 deep = vec3(0.043, 0.055, 0.078);
  vec3 tint = vec3(0.16, 0.24, 0.38);
  vec3 col = mix(deep, tint, field * vignette) * (0.35 + 0.65 * u_intensity);
  gl_FragColor = vec4(col, 1.0);
}
