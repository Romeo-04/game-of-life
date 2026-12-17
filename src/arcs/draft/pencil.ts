export const PENCIL = `
uniform float u_tone;
uniform float u_phone;

float grey(vec2 uv) {
  return dot(texture2D(u_img0, uv).rgb, vec3(0.299, 0.587, 0.114));
}

void main() {
  vec2 uv = cover(screen(), u_size0, vec2(0.58, mix(0.18, 0.0, u_phone)));
  vec2 pixel = 1.5 / u_size0;
  float value = grey(uv);
  float dx = grey(uv + vec2(pixel.x, 0.0)) - grey(uv - vec2(pixel.x, 0.0));
  float dy = grey(uv + vec2(0.0, pixel.y)) - grey(uv - vec2(0.0, pixel.y));
  float edge = smoothstep(0.025, 0.28, length(vec2(dx, dy)));
  float drawing = floor(u_time * 10.0);
  vec2 pos = gl_FragCoord.xy;
  float grain = hash(floor(pos) + mod(drawing, 7.0));
  float wobble = noise(pos * 0.025 + drawing * 0.17) * 2.2;
  float hatchA = step(0.68, fract((pos.x + pos.y * 1.6 + wobble) / 8.0));
  float hatchB = step(0.77, fract((pos.x - pos.y * 1.1 - wobble) / 11.0));
  float tone = floor(value * 5.0) / 5.0;
  float filled = smoothstep(0.0, 0.22, u_tone - (1.0 - tone) * 0.76);
  float pencil = edge * 0.63 + value * 0.10;
  float shade = value * (0.98 + grain * 0.22);
  shade -= (hatchA + hatchB * (1.0 - value)) * (1.0 - value) * 0.12;
  float light = mix(pencil, max(0.0, shade), filled);
  light += (grain - 0.5) * 0.035;
  vec3 colour = mix(vec3(0.055), vec3(0.90, 0.885, 0.86), clamp(light, 0.0, 1.0));
  gl_FragColor = vec4(colour, 1.0);
}
`;
