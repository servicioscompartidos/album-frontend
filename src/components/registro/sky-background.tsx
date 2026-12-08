import { useEffect, useRef, type RefObject } from 'react';

import {
  buildSkyMask,
  HERO_SMALL_SCREEN_QUERY,
  HERO_SMALL_SRC,
  HERO_SRC,
  SKY_FRAGMENT_SHADER,
  SKY_VERTEX_SHADER,
} from '@/components/registro/sky-shader';

/** Posición del puntero en la ventana, de 0 a 1 (origen arriba a la izquierda). */
interface PointerPosition {
  x: number;
  y: number;
}

const CENTER: PointerPosition = { x: 0.5, y: 0.5 };
/** Tope de densidad de píxeles: 1.5 en general y 1 en pantallas táctiles (teléfonos viejos). */
const MAX_DPR = 1.5;
const MAX_DPR_TOUCH = 1;

function matches(query: string): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}

/** El humo animado solo corre con WebGL y sin `prefers-reduced-motion: reduce`. */
function canAnimateSky(): boolean {
  return (
    typeof window.WebGLRenderingContext !== 'undefined' &&
    !matches('(prefers-reduced-motion: reduce)')
  );
}

/**
 * Fondo del registro: la foto de la estación UNO (`bg-registro-hero`, siempre visible como
 * respaldo), encima el canvas WebGL con nubes animadas solo en el cielo y el oscurecido en
 * degradado para que la tarjeta se lea. Sin WebGL (o con WebGL solo por software), con movimiento
 * reducido o si el shader no compila, queda solo la foto.
 */
export function SkyBackground() {
  const layerRef = useRef<HTMLDivElement>(null);
  // El puntero vive en un ref: moverlo no vuelve a renderizar ni recrea el contexto WebGL.
  const pointerRef = useRef<PointerPosition>({ ...CENTER });

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || !canAnimateSky()) return;
    return startSky(layer, pointerRef);
  }, []);

  return (
    <div
      aria-hidden="true"
      data-testid="sky-background"
      className="pointer-events-none fixed inset-x-0 top-(--env-banner-h) bottom-0 -z-10 overflow-hidden bg-noche"
    >
      <div ref={layerRef} className="anim-bg absolute inset-0 bg-registro-hero" />
      <div className="absolute inset-0 bg-linear-to-b from-noche/10 via-noche/20 to-noche/60" />
    </div>
  );
}

/**
 * WebGL por software (SwiftShader, llvmpipe, el driver básico de Windows): no todos los
 * navegadores lo marcan con `failIfMajorPerformanceCaveat` y el shader ahí anda a pocos cuadros
 * por segundo comiéndose la CPU, así que se deja la foto.
 */
function isSoftwareRenderer(gl: WebGLRenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  return (
    typeof renderer === 'string' &&
    /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer)
  );
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function createSkyProgram(gl: WebGLRenderingContext) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, SKY_VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, SKY_FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  // Ya enlazados, los shaders sueltos no hacen falta.
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

function createTexture(gl: WebGLRenderingContext, unit: number, source: TexImageSource) {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  return texture;
}

/**
 * Crea el canvas, el contexto y el bucle de dibujo. El canvas se crea acá (no en el JSX) para que
 * cada montaje tenga su propio contexto: al desmontar se libera con `WEBGL_lose_context` y un
 * canvas con el contexto perdido no se puede volver a usar (pasa con el doble montaje de StrictMode).
 * Devuelve la limpieza: cancela el `requestAnimationFrame`, quita los listeners y libera el contexto.
 */
function startSky(layer: HTMLElement, pointerRef: RefObject<PointerPosition>): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'absolute inset-0 size-full opacity-0 transition-opacity duration-700';
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
    // Sin GPU (WebGL por software, como en teléfonos con la GPU bloqueada) el shader se come la
    // CPU: el navegador no da el contexto y queda la foto.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return () => {};

  const releaseContext = () => gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (isSoftwareRenderer(gl)) {
    releaseContext();
    return () => {};
  }
  const program = createSkyProgram(gl);
  if (!program) {
    // El shader no compiló: queda la foto.
    releaseContext();
    return () => {};
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(program, 'u_res');
  const uImgRes = gl.getUniformLocation(program, 'u_imgRes');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uMouse = gl.getUniformLocation(program, 'u_mouse');
  const textures: Array<WebGLTexture | null> = [];

  const dprCap = matches('(pointer: coarse)') ? MAX_DPR_TOUCH : MAX_DPR;
  const mouse: PointerPosition = { ...CENTER };
  let frame = 0;
  let ready = false;
  let disposed = false;
  let elapsed = 0;
  let last = 0;

  const render = (now: number) => {
    // Con la pestaña en pausa el tiempo no salta: cada cuadro suma como mucho 100 ms.
    elapsed += Math.min(Math.max(now - last, 0), 100) / 1000;
    last = now;

    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);

    // Puntero suavizado.
    const target = pointerRef.current;
    mouse.x += (target.x - mouse.x) * 0.05;
    mouse.y += (target.y - mouse.y) * 0.05;

    gl.uniform2f(uRes, width, height);
    gl.uniform1f(uTime, elapsed);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // El primer cuadro ya tiene la foto: recién ahí el canvas aparece encima del respaldo.
    canvas.style.opacity = '1';
    frame = requestAnimationFrame(render);
  };

  const play = () => {
    if (disposed || !ready || frame || document.visibilityState === 'hidden') return;
    last = performance.now();
    frame = requestAnimationFrame(render);
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const setTarget = (clientX: number, clientY: number) => {
    pointerRef.current = {
      x: clientX / Math.max(window.innerWidth, 1),
      y: clientY / Math.max(window.innerHeight, 1),
    };
  };
  // En toda la ventana (la tarjeta está encima del canvas), con ratón y con toque.
  const onPointer = (event: PointerEvent) => setTarget(event.clientX, event.clientY);
  const onTouch = (event: TouchEvent) => {
    const touch = event.touches[0];
    if (touch) setTarget(touch.clientX, touch.clientY);
  };
  const onLeave = () => {
    pointerRef.current = { ...CENTER };
  };
  const onVisibility = () => (document.visibilityState === 'hidden' ? pause() : play());
  const onContextLost = () => {
    // El sistema reclamó la GPU: se deja la foto.
    pause();
    ready = false;
    canvas.remove();
  };

  const listenerOptions: AddEventListenerOptions = { passive: true };
  window.addEventListener('pointermove', onPointer, listenerOptions);
  window.addEventListener('pointerdown', onPointer, listenerOptions);
  window.addEventListener('touchmove', onTouch, listenerOptions);
  document.documentElement.addEventListener('mouseleave', onLeave);
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost);

  // La textura es la misma foto que se está mostrando de fondo (ya en la caché del navegador).
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => {
    if (disposed) return;
    const mask = buildSkyMask(image.naturalWidth / 4, image.naturalHeight / 4);
    if (!mask) return;
    textures.push(createTexture(gl, 0, image), createTexture(gl, 1, mask));
    gl.uniform1i(gl.getUniformLocation(program, 'u_img'), 0);
    gl.uniform1i(gl.getUniformLocation(program, 'u_mask'), 1);
    gl.uniform2f(uImgRes, image.naturalWidth, image.naturalHeight);
    layer.appendChild(canvas);
    ready = true;
    play();
  };
  image.src = matches(HERO_SMALL_SCREEN_QUERY) ? HERO_SMALL_SRC : HERO_SRC;

  return () => {
    disposed = true;
    pause();
    image.onload = null;
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('pointerdown', onPointer);
    window.removeEventListener('touchmove', onTouch);
    document.documentElement.removeEventListener('mouseleave', onLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    textures.forEach((texture) => gl.deleteTexture(texture));
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    releaseContext();
    canvas.remove();
  };
}
