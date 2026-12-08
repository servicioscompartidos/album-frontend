/**
 * Shader del fondo del registro: humo que deriva con el viento y ondula con el puntero, solo en el
 * cielo de la foto (máscara). Copiado de `album-backend/docs/design/registro/registro-uno.html`.
 * Los colores son `vec3` del GLSL (no hay hex sueltos).
 */

/** Hasta 768 px de ancho se usa la foto de 1280 px; en el resto, la de 1920 (igual que `bg-registro-hero`). */
export const HERO_SMALL_SCREEN_QUERY = '(max-width: 768px)';
export const HERO_SRC = '/images/registro/hero-estacion.jpg';
export const HERO_SMALL_SRC = '/images/registro/hero-estacion-1280.jpg';

export const SKY_VERTEX_SHADER = `
attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;

export const SKY_FRAGMENT_SHADER = `
precision mediump float;
uniform sampler2D u_img;
uniform sampler2D u_mask;
uniform vec2  u_res;
uniform vec2  u_imgRes;
uniform float u_time;
uniform vec2  u_mouse;   // 0..1, origen arriba-izquierda

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
  return v;
}

void main() {
  // background-size: cover -> coordenadas de la imagen (0,0 arriba-izquierda)
  vec2 frag = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  float scale = max(u_res.x / u_imgRes.x, u_res.y / u_imgRes.y);
  // recorte alineado al 25% horizontal para conservar el cielo de la izquierda
  vec2 align = vec2(0.25, 0.5);
  vec2 uv = (frag - align * (u_res - u_imgRes * scale)) / (u_imgRes * scale);

  float m = texture2D(u_mask, uv).r;          // 1 = cielo/nubes, 0 = gasolinera
  float t = u_time;

  // Distorsión ondulante aplicada a las nubes
  vec2 c = (uv - 0.5) * 2.0;
  vec2 ripple = 2.0 * u_mouse - 1.0;
  vec2 d = c;
  for (float i = 1.0; i < 6.0; i++) {
    d.x += 0.5 / i * cos(i * 2.0 * d.y + t * 0.25 + ripple.x * 1.2);
    d.y += 0.5 / i * cos(i * 2.0 * d.x + t * 0.25 + ripple.y * 1.2);
  }
  vec2 flow = vec2(fbm(uv * 4.0 + vec2(t * 0.04, 0.0)),
                   fbm(uv * 4.0 + vec2(5.2, t * 0.03))) - 0.5;
  vec2 warp = (flow * 0.025 + (d - c) * 0.004) * m;

  vec3 base = texture2D(u_img, uv + warp).rgb;

  // Capa de humo/nubes que deriva con el viento
  vec2 q = uv * vec2(3.0, 5.0) + vec2(t * 0.035, 0.0);
  float w = fbm(q + fbm(q + vec2(t * 0.02, -t * 0.01)) * 1.5);
  float smoke = smoothstep(0.45, 0.85, w);
  float glow = smoothstep(0.9, 0.2, abs(sin(d.x + d.y + t * 0.3)));

  // Las nubes ya claras de la foto se iluminan más
  float lum = dot(base, vec3(0.299, 0.587, 0.114));
  vec3 tint = vec3(0.80, 0.86, 1.0);
  vec3 col = base;
  col += tint * smoke * (0.22 + lum * 0.35) * m;
  col += vec3(0.30, 0.45, 0.95) * glow * 0.06 * m;

  gl_FragColor = vec4(col, 1.0);
}
`;

/** Tamaño de la foto original, en el que están dibujados los polígonos del cielo. */
const MASK_BASE_WIDTH = 1920;
const MASK_BASE_HEIGHT = 804;

/** Zonas de cielo de la foto (px de la imagen de 1920 × 804). */
const SKY_ZONES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // cielo a la izquierda, sobre el techo y los árboles
  [
    [0, 0],
    [840, 0],
    [600, 95],
    [380, 185],
    [290, 215],
    [220, 205],
    [140, 195],
    [60, 170],
    [0, 160],
  ],
  // cielo arriba a la derecha, junto a la esquina del techo
  [
    [1760, 0],
    [1920, 0],
    [1920, 110],
    [1870, 118],
    [1820, 75],
  ],
];

/**
 * Máscara del cielo (blanco = cielo) del tamaño dado. Se dibuja chica (un cuarto de la foto):
 * el filtrado lineal de la textura suaviza los bordes aunque el navegador no soporte
 * `ctx.filter`, y ocupa menos memoria en teléfonos viejos.
 */
export function buildSkyMask(width: number, height: number): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const sx = canvas.width / MASK_BASE_WIDTH;
  const sy = canvas.height / MASK_BASE_HEIGHT;
  // Los colores de la máscara son datos (canal rojo = cielo), no estilos de la interfaz.
  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.filter = `blur(${Math.max(1, Math.round(18 * sx))}px)`;
  ctx.fillStyle = 'white';
  for (const zone of SKY_ZONES) {
    ctx.beginPath();
    zone.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x * sx, y * sy);
      else ctx.lineTo(x * sx, y * sy);
    });
    ctx.closePath();
    ctx.fill();
  }
  return canvas;
}
