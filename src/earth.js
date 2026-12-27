// Draws Earth behind the station, at its true size and turned to where the station is right now.
// It has its own canvas under the station's: the ground never stops moving, and redrawing only this
// simple layer keeps the graphics card quiet while the detailed station stays as it is.
import * as THREE from 'three';
import { stationAt, sunAt, bodyAxes, earthTurn } from './orbit.js';

const RADIUS = 6371; // km

const vertexShader = `
  uniform mat4 unproject; uniform mat3 toEarth;
  varying vec3 ray;
  void main() {
    vec4 far = unproject * vec4(position.xy, 1.0, 1.0);
    ray = toEarth * (far.xyz / far.w);
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;
const fragmentShader = `
  uniform sampler2D ground; uniform vec3 station; uniform vec3 sun;
  varying vec3 ray;
  const float PI = 3.141592653589793;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 d = normalize(ray);
    float toward = -dot(station, d);              // distance to the closest point of this line of sight
    vec3 closest = station + d * toward;
    float miss = length(closest) - 1.0;           // how far that point is above the ground
    vec3 color = vec3(0.027, 0.035, 0.047);       // the page's own dark background

    // A thin glow of air along the edge
    float dayEdge = smoothstep(-0.12, 0.2, dot(normalize(closest), sun));
    if (toward > 0.0) color += vec3(0.30, 0.55, 1.0) * exp(-max(miss, 0.0) * ${RADIUS}.0 / 14.0) * mix(0.10, 0.75, dayEdge);

    float inside = 1.0 - dot(closest, closest);
    vec3 p = station + d * (toward - sqrt(max(inside, 0.0)));
    float onMap = atan(p.z, 0.99330562 * length(p.xy)); // maps use the latitude of the slightly flattened Earth
    vec2 uv = vec2(atan(p.y, p.x) / (2.0 * PI) + 0.5, 0.5 - onMap / PI);
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5); // no seam in the Pacific, where the map's ends meet
    vec3 land = textureGrad(ground, uv, dx, dy).rgb;
    float light = smoothstep(-0.12, 0.2, dot(p, sun));
    float slant = 1.0 - max(dot(p, -d), 0.0);
    land = pow(land, vec3(0.68)) * vec3(0.92, 0.95, 1.0) + vec3(0.02, 0.09, 0.19); // seen through blue air
    land *= mix(vec3(0.30, 0.34, 0.44), vec3(1.0), light);                          // night is dimmed, not black
    vec3 air = vec3(0.42, 0.62, 0.88) * mix(0.16, 1.0, light);
    land = mix(land, air, 0.85 * pow(slant, 6.0));

    float edge = max(fwidth(miss), 1e-7);
    color = toward > 0.0 ? mix(color, land, 1.0 - smoothstep(-edge, 0.0, miss)) : color;
    gl_FragColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0); // a little noise hides colour steps
  }`;

export function createEarth(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'low-power', depth: false, stencil: false });
  renderer.setPixelRatio(1); // the ground is soft anyway
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the picture's colours go straight to the screen
  const uniforms = {
    ground: { value: null }, station: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3() },
    unproject: { value: new THREE.Matrix4() }, toEarth: { value: new THREE.Matrix3() },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false });
  const triangle = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(triangle, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene().add(mesh), flat = new THREE.Camera();
  const looking = new THREE.Matrix4();
  let picture = null, lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; });

  return {
    get ready() { return !!picture && !lost; },
    // Phones get the smaller picture: the large one needs a lot of graphics memory.
    async load() {
      const small = innerWidth <= 760 || renderer.capabilities.maxTextureSize < 8192;
      const reply = await fetch(`${import.meta.env.BASE_URL}earth/earth-${small ? '4k' : '8k'}.jpg`);
      if (!reply.ok) throw new Error(`the picture answered ${reply.status}`);
      const asIs = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
      const image = await createImageBitmap(await reply.blob(), asIs);
      const { width, height } = image;
      const texture = new THREE.DataTexture(null, width, height);
      texture.wrapS = THREE.RepeatWrapping;
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      texture.generateMipmaps = true;
      texture.needsUpdate = true;
      renderer.initTexture(texture);
      // Sent to the graphics card in strips, with pauses, so the page doesn't freeze.
      const strip = 256;
      for (let y = 0; y < height; y += strip) {
        const part = new THREE.Texture(await createImageBitmap(image, 0, y, width, strip, asIs));
        part.flipY = false; // the shader reads the picture top down
        texture.generateMipmaps = y + strip >= height; // the smaller copies are made once, at the end
        renderer.copyTextureToTexture(new THREE.Vector2(0, y), part, texture);
        part.image.close();
        await new Promise((resolve) => { setTimeout(resolve, 16); });
      }
      image.close();
      uniforms.ground.value = picture = texture;
    },
    resize(width, height) { renderer.setSize(width, height, false); },
    draw(orbit, time, camera) {
      if (!this.ready) return;
      const { up, distance } = stationAt(orbit, time), turn = earthTurn(time);
      const spin = ([x, y, z]) => new THREE.Vector3(x * Math.cos(turn) + y * Math.sin(turn), y * Math.cos(turn) - x * Math.sin(turn), z);
      const [x, y, z] = bodyAxes(orbit, time).map(spin); // forward, starboard and down for the station
      uniforms.toEarth.value.set(x.x, -z.x, y.x, x.y, -z.y, y.y, x.z, -z.z, y.z);
      uniforms.station.value.copy(spin(up)).multiplyScalar(distance / RADIUS);
      uniforms.sun.value.copy(spin(sunAt(time)));
      // Same view as the station's camera, but only its direction: 100 metres is nothing next to Earth.
      looking.makeRotationFromQuaternion(camera.quaternion);
      uniforms.unproject.value.multiplyMatrices(looking, camera.projectionMatrixInverse);
      renderer.render(scene, flat);
    },
    clear() { renderer.setClearColor(0x07090c, 1); renderer.clear(); },
  };
}
