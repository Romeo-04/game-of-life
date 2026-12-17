import { art } from '../contract';

export const asset = (name: string) => art(`edge/${name}.webp`);

/** The picture with fire that moves. Only its blue parts burn. His blue eyes at `face` stay still. */
export const BLAZE = `
vec3 burn(sampler2D img, vec2 t, vec3 face) {
  vec3 c = texture2D(img, t).rgb;
  vec2 lick = vec2(noise(t * vec2(22.0, 13.0) + vec2(u_time * 1.4, u_time * 3.0)) - 0.5, noise(t * vec2(17.0, 21.0) + vec2(4.0, u_time * 4.2)) - 0.25) * vec2(0.03, 0.055);
  vec3 m = texture2D(img, t + lick).rgb;
  float wild = smoothstep(face.z * 0.8, face.z, length(t - face.xy));
  float here = smoothstep(0.14, 0.42, c.b - c.r), there = smoothstep(0.16, 0.42, m.b - m.r);
  there *= wild;
  vec3 fire = mix(c, m, here * wild * 0.75);
  fire = max(fire, m * there * 0.92);
  return fire + vec3(0.02, 0.10, 0.2) * there * (0.5 + 0.5 * sin(u_time * 5.0 + t.x * 20.0));
}
/* Flat tones, like drawn fire. h is the distance above the edge, along is the place on the edge. */
vec4 fire(float h, float along, float power) {
  if (h < 0.0 || power <= 0.0) return vec4(0.0);
  float n = noise(vec2(along * 7.0 - h * 2.0, h * 5.0 - u_time * 4.4)) * 0.65 + noise(vec2(along * 17.0, h * 11.0 - u_time * 7.0)) * 0.35;
  float heat = n * 1.25 - h / power;
  vec3 col = vec3(0.04, 0.33, 0.78) * smoothstep(0.10, 0.14, heat) + vec3(0.08, 0.36, 0.2) * smoothstep(0.30, 0.34, heat) + vec3(0.68, 0.26, 0.02) * smoothstep(0.52, 0.56, heat);
  return vec4(col, smoothstep(0.10, 0.14, heat));
}`;

export const SCENE = `${BLAZE}
uniform vec2 u_look, u_aim, u_focus;
uniform float u_zoom, u_side, u_phone, u_flash;
vec2 view(vec2 uv) {
  float ratio = u_res.x / u_res.y;
  vec2 d = (uv - u_aim) * vec2(ratio, 1.0) / u_zoom;
  return cover(d / vec2(ratio, 1.0) + u_look, u_size0, u_focus);
}
/* The picture with a dark side for the words. */
vec3 stagePicture(vec2 uv) {
  vec3 col = burn(u_img0, view(uv), vec3(0.43, 0.21, 0.1));
  float dark = mix(smoothstep(0.62, 0.12, uv.x + (uv.y - 0.5) * 0.16), smoothstep(0.42, 0.64, uv.y), u_phone);
  col = mix(col, vec3(0.012, 0.018, 0.034), dark * u_side * 0.95);
  return col + vec3(0.75, 0.92, 1.0) * u_flash;
}`;
