import { art } from '../contract';

export const asset = (name: string) => art(`colour/${name}.webp`);

/** Paper, pigment and one picture that is painted on the paper. */
export const PAINT = `
const vec3 CREAM = vec3(0.980, 0.953, 0.890);
const vec3 COBALT = vec3(0.082, 0.300, 0.720);
const vec3 ROSE = vec3(0.850, 0.180, 0.400);
const vec3 SUN = vec3(0.985, 0.700, 0.170);
float grain(vec2 uv) { return noise(uv * u_res / 1.7) * 0.6 + noise(uv * u_res / 4.0 + 9.0) * 0.4; }
/* k is 0..1 in a box with the given shape. The picture covers the box. */
vec2 fit(vec2 k, float shape, vec2 size, vec2 focus) {
  float art = size.x / size.y;
  vec2 span = vec2(min(1.0, shape / art), min(1.0, art / shape));
  return k * span + (1.0 - span) * focus;
}
vec3 drawing(vec3 c) { return mix(vec3(0.07, 0.08, 0.13), CREAM, smoothstep(0.1, 0.86, dot(c, vec3(0.3, 0.59, 0.11)))); }
/* A layer of wet pigment. d is above 0 where it is. It is darkest where it dries, at the edge. */
void wash(inout vec4 base, vec3 colour, float d, float n) {
  float a = smoothstep(0.0, 0.008, d) * (0.62 + 0.3 * n + 0.36 * exp(-max(d, 0.0) / 0.012));
  a = min(a, 1.0);
  base = vec4(colour * (0.86 + 0.28 * n) * a + base.rgb * (1.0 - a), a + base.a * (1.0 - a));
}`;

export const PICTURE = `${PAINT}
uniform vec2 u_from, u_to, u_look, u_aim, u_focus;
uniform float u_full, u_zoom, u_roll, u_cut, u_rays, u_light;
/* With u_full the picture fills the screen. Without it the picture stops on the paper with a wet edge. */
vec3 painting(vec2 uv, float n, float f) {
  float ratio = u_res.x / u_res.y;
  vec2 from = mix(u_from, vec2(0.0), u_full), box = mix(u_to, vec2(1.0), u_full) - from;
  vec2 d = (uv - from - box * u_aim) * vec2(ratio, 1.0);
  float c = cos(u_roll), s = sin(u_roll);
  d = mat2(c, s, -s, c) * d / u_zoom;
  vec2 t = fit(d / vec2(ratio, 1.0) / box + u_look, box.x * ratio / box.y, u_size0, u_focus);
  vec3 col = texture2D(u_img0, 1.0 - abs(1.0 - mod(t, 2.0))).rgb;
  if (u_rays > 0.0) {
    vec2 g = (uv - vec2(u_cut * 0.6 + 0.05, -0.12)) * vec2(ratio, 1.0);
    float a = atan(g.y, g.x);
    float ray = noise(vec2(a * 9.0 + u_time * 0.22, 2.0)) * noise(vec2(a * 23.0 - u_time * 0.15, 7.0));
    col += vec3(1.0, 0.86, 0.5) * smoothstep(0.22, 0.6, ray) * exp(-length(g) * 0.75) * u_rays;
  }
  if (u_full < 0.5) {
    float left = u_cut > 0.001 ? (uv.x - u_cut) * ratio : 9.0;
    float low = u_to.y < 0.999 ? u_to.y - uv.y : 9.0;
    float m = min(left, low) + (n - 0.5) * 0.42 + (f - 0.5) * 0.12 - 0.03;
    vec3 dry = mix(CREAM, vec3(0.80, 0.88, 0.97), smoothstep(-0.2, 0.02, m + (f - 0.5) * 0.3) * 0.7);
    dry = mix(dry, vec3(0.99, 0.86, 0.80), smoothstep(-0.08, 0.02, m + (n - 0.5) * 0.4) * 0.4);
    col = mix(dry, col, smoothstep(0.0, 0.016, m));
    col *= 1.0 - 0.34 * exp(-abs(m - 0.004) / 0.006);
  }
  col *= 0.95 + 0.08 * grain(uv);
  return mix(col, vec3(1.0, 0.988, 0.94), u_light);
}`;

/** `u_look` is the point of the picture that stays at `u_aim` when the camera turns or goes near. */
interface Place { u_from: [number, number]; u_to: [number, number]; u_focus: [number, number]; u_look: [number, number]; u_aim: [number, number]; u_cut: number }
/** Where the painting is on the paper: left of it, or on a phone below it, there is room for words. */
export function place(width: number, cut = 0.37): Place {
  return width < 700
    ? { u_from: [0, 0], u_to: [1, 0.52], u_focus: [0.74, 0], u_look: [0.5, 0.3], u_aim: [0.5, 0.3], u_cut: 0 }
    : { u_from: [0.14, 0], u_to: [1, 0.96], u_focus: [0.5, 0], u_look: [0.6, 0.3], u_aim: [0.6, 0.3], u_cut: cut };
}
