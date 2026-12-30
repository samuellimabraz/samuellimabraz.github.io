/** The surface in 3D, with the examples as dots. It can be turned to any side, moved and zoomed, and it only draws when something changes */
import {
  AmbientLight, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, InstancedMesh, LineBasicMaterial, LineLoop, LineSegments,
  Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Scene, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { colorOf, toneOfNeuron, toneOfSurface } from './colors';
import { GRID, GRID_POINTS, type Examples } from './session';

const HEIGHT = 0.34;
const LIMIT = 2.6;
const HOME = new Vector3(1.95, 1.7, 2.6);
/** the angle, in radians, that shows the whole square from side to side */
const ACROSS = 0.86;
/** a little below the sheet, so the square on the floor is also seen */
const CENTER = new Vector3(0, -0.2, 0);
const FLOOR = -1.05;

export interface Shown {
  values: Float32Array;
  /** set when the surface is the answer of one neuron */
  activation?: string;
}

const clamp = (v: number) => Math.max(-LIMIT, Math.min(LIMIT, v || 0));
const heightOf = (value: number, activation?: string) => {
  if (!activation) return clamp(value) * HEIGHT;
  if (activation === 'sigmoid') return (value - 0.5) * 1.1;
  return clamp(value) * (activation === 'tanh' ? 0.55 : 0.32);
};

export class SurfaceView {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(36, 1, 0.1, 30);
  private controls: OrbitControls;
  private surface = new BufferGeometry();
  private lines = new BufferGeometry();
  private examples: InstancedMesh[] = [];
  private target: Shown | null = null;
  private current = new Float32Array(GRID_POINTS.length);
  private frame = 0;
  private visible = true;
  /** the zoom is moving to this distance */
  private distance: number | null = null;

  constructor(private canvas: HTMLCanvasElement, private still: () => boolean) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));

    this.camera.position.copy(HOME);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.copy(CENTER);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.minDistance = 1.3;
    this.controls.maxDistance = 7;
    this.controls.zoomToCursor = true;
    this.controls.maxTargetRadius = 1.4;
    this.controls.enableZoom = false;
    canvas.style.touchAction = 'pan-y';
    this.controls.addEventListener('change', () => this.draw());
    this.controls.addEventListener('start', () => (this.distance = null));

    const sun = new DirectionalLight('#fff', 1.5);
    sun.position.set(1.5, 4, 2.5);
    this.scene.add(new AmbientLight('#fff', 2.1), sun);
    this.buildSurface();
    this.buildFloor();
  }

  private buildSurface() {
    const positions = new Float32Array(GRID_POINTS.flatMap(([x, y]) => [x, 0, -y]));
    this.surface.setAttribute('position', new BufferAttribute(positions, 3));
    this.surface.setAttribute('color', new BufferAttribute(new Float32Array(positions.length), 3));
    const faces: number[] = [];
    const edges: number[] = [];
    for (let i = 0; i < GRID; i++)
      for (let j = 0; j < GRID; j++) {
        const a = i * GRID + j;
        if (i < GRID - 1 && j < GRID - 1) faces.push(a, a + 1, a + GRID + 1, a, a + GRID + 1, a + GRID);
        if (i % 3 === 0 && j < GRID - 1) edges.push(a, a + 1);
        if (j % 3 === 0 && i < GRID - 1) edges.push(a, a + GRID);
      }
    this.surface.setIndex(faces);
    this.lines.setAttribute('position', this.surface.getAttribute('position'));
    this.lines.setIndex(edges);
    const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    this.scene.add(new Mesh(this.surface, material), new LineSegments(this.lines, new LineBasicMaterial({ color: '#08141e', transparent: true, opacity: 0.38 })));
  }

  private buildFloor() {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new Vector3(x, FLOOR, z));
    this.scene.add(new LineLoop(new BufferGeometry().setFromPoints(corners), new LineBasicMaterial({ color: '#6f8798' })));
  }

  setExamples({ train, test }: Examples) {
    for (const old of this.examples) {
      this.scene.remove(old);
      old.geometry.dispose();
      (old.material as MeshBasicMaterial).dispose();
      old.dispose();
    }
    const place = new Matrix4();
    const color = new Color();
    this.examples = [train, test].map((list, isTest) => {
      const count = list.length / 3;
      const dots = new InstancedMesh(new SphereGeometry(isTest ? 0.021 : 0.018, 10, 8), new MeshBasicMaterial(), count);
      for (let i = 0; i < count; i++) {
        const [x, y, height] = list.subarray(i * 3, i * 3 + 3);
        dots.setMatrixAt(i, place.makeTranslation(x, heightOf(height), -y));
        const [r, g, b] = isTest ? [255, 255, 255] : colorOf(toneOfSurface(height)).map((c) => c * 0.82);
        dots.setColorAt(i, color.setRGB(r / 255, g / 255, b / 255, SRGBColorSpace));
      }
      this.scene.add(dots);
      return dots;
    });
    this.draw();
  }

  show(shown: Shown) {
    const jump = !this.target || this.still();
    this.target = shown;
    for (const dots of this.examples) dots.visible = !shown.activation;
    if (jump) this.current.set(shown.values);
    this.updateSurface();
    this.draw();
  }

  private updateSurface() {
    const { activation } = this.target!;
    const positions = this.surface.getAttribute('position') as BufferAttribute;
    const colors = this.surface.getAttribute('color') as BufferAttribute;
    const color = new Color();
    this.current.forEach((value, k) => {
      positions.setY(k, heightOf(value, activation));
      const [r, g, b] = colorOf(activation ? toneOfNeuron(value, activation) : toneOfSurface(value));
      color.setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
      colors.setXYZ(k, color.r, color.g, color.b);
    });
    positions.needsUpdate = colors.needsUpdate = true;
    this.surface.computeVertexNormals();
    this.surface.computeBoundingSphere();
    this.lines.boundingSphere = this.surface.boundingSphere;
  }

  /** moves the sheet a part of the way to its new shape. True while there is more to go */
  private approach() {
    if (!this.target) return false;
    let gap = 0;
    const { values } = this.target;
    for (let k = 0; k < this.current.length; k++) {
      const d = clamp(values[k]) - this.current[k];
      this.current[k] += d * 0.3;
      gap = Math.max(gap, Math.abs(d));
    }
    if (gap < 0.004) return false;
    this.updateSurface();
    return true;
  }

  private draw() {
    if (!this.visible) return;
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      let more = this.approach();
      if (this.distance !== null) {
        const from = this.camera.position.distanceTo(this.controls.target);
        const next = this.still() ? this.distance : from + (this.distance - from) * 0.25;
        this.camera.position.sub(this.controls.target).setLength(next).add(this.controls.target);
        if (Math.abs(next - this.distance) < 0.01) this.distance = null;
        more = true;
      }
      more = this.controls.update() || more;
      this.renderer.render(this.scene, this.camera);
      if (more) this.draw();
    });
  }

  setVisible(visible: boolean) {
    // the network may have learned while the view was off screen, so it opens on the last shape
    if (visible && !this.visible && this.target) {
      this.current.set(this.target.values.map(clamp));
      this.updateSurface();
    }
    this.visible = visible;
    if (visible) this.draw();
  }

  resize(width: number, height: number) {
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // the lens is measured from top to bottom, so a narrow canvas needs a wider one to show the same square
    this.camera.fov = Math.max(36, (2 * Math.atan(Math.tan(ACROSS / 2) / this.camera.aspect) * 180) / Math.PI);
    this.camera.updateProjectionMatrix();
    this.draw();
  }

  /** the wheel and the fingers only control the view after a click, so they never hold the page */
  setHeld(held: boolean) {
    this.controls.enableZoom = held;
    this.canvas.style.touchAction = held ? 'none' : 'pan-y';
  }

  zoom(factor: number) {
    const now = this.distance ?? this.camera.position.distanceTo(this.controls.target);
    this.distance = Math.max(this.controls.minDistance, Math.min(this.controls.maxDistance, now * factor));
    this.draw();
  }

  /** turns the view, in radians */
  turn(sideways: number, up: number) {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const radius = offset.length();
    const around = Math.atan2(offset.x, offset.z) + sideways;
    const down = Math.max(0.01, Math.min(Math.PI - 0.01, Math.acos(offset.y / radius) - up));
    this.camera.position.set(Math.sin(down) * Math.sin(around), Math.cos(down), Math.sin(down) * Math.cos(around)).multiplyScalar(radius).add(this.controls.target);
    this.draw();
  }

  private lookFrom(position: Vector3) {
    this.distance = null;
    this.controls.target.copy(CENTER);
    this.camera.position.copy(position);
    this.draw();
  }

  fromAbove() {
    this.lookFrom(new Vector3(0, 3.5, 0.001));
  }

  reset() {
    this.lookFrom(HOME);
  }

  /** where the camera is, for the tests */
  get viewpoint() {
    return this.camera.position.toArray().map((v) => Number(v.toFixed(3)));
  }
}
