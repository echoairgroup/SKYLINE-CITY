import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { MAP_SIZE, TILE_SIZE, tileKey, type CityState, type ToolType } from '../game/types';

type Props = {
  city: CityState;
  tool: ToolType;
  selectedCell: { x: number; z: number } | null;
  onTileAction: (x: number, z: number) => void;
};

export default function CityScene({ city, tool, selectedCell, onTileAction }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef(onTileAction);
  const toolRef = useRef(tool);
  const cityRef = useRef(city);
  const selectedRef = useRef(selectedCell);
  useEffect(() => { actionRef.current = onTileAction; }, [onTileAction]);
  useEffect(() => { toolRef.current = tool; }, [tool]);
  useEffect(() => { cityRef.current = city; selectedRef.current = selectedCell; drawScene(); });

  const drawRef = useRef<(() => void) | null>(null);
  const drawScene = () => { drawRef.current?.(); };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#17251e');
    scene.fog = new THREE.Fog('#17251e', 58, 110);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.className = 'city-canvas';
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D city map. Click or drag to build. Drag with the right mouse button to rotate the view.');
    host.appendChild(renderer.domElement);

    const camera = new THREE.OrthographicCamera(-28, 28, 28, -28, 0.1, 180);
    let angle = Math.PI * 0.25;
    let distance = 48;
    let zoom = 1;
    const target = new THREE.Vector3(0, 0, 0);
    const updateCamera = () => {
      const height = distance * Math.sin(0.82);
      camera.position.set(target.x + Math.cos(angle) * distance, height, target.z + Math.sin(angle) * distance);
      camera.lookAt(target);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    };
    updateCamera();

    scene.add(new THREE.HemisphereLight('#e5f3d9', '#405246', 2.1));
    const sun = new THREE.DirectionalLight('#fff0d6', 3.2);
    sun.position.set(-24, 42, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -34;
    sun.shadow.camera.right = 34;
    sun.shadow.camera.top = 34;
    sun.shadow.camera.bottom = -34;
    scene.add(sun);
    const fill = new THREE.DirectionalLight('#8ad7d0', 0.85);
    fill.position.set(26, 18, -22);
    scene.add(fill);

    const cityRoot = new THREE.Group();
    scene.add(cityRoot);
    const groundGeometry = new THREE.BoxGeometry(TILE_SIZE * 0.97, 0.12, TILE_SIZE * 0.97);
    const groundMaterial = new THREE.MeshStandardMaterial({ color: '#728d62', roughness: 0.95 });
    const total = MAP_SIZE * MAP_SIZE;
    const ground = new THREE.InstancedMesh(groundGeometry, groundMaterial, total);
    ground.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let instanceTiles: { x: number; z: number }[] = [];
    for (let z = 0; z < MAP_SIZE; z += 1) {
      for (let x = 0; x < MAP_SIZE; x += 1) {
        const index = z * MAP_SIZE + x;
        dummy.position.set((x - MAP_SIZE / 2) * TILE_SIZE, -0.08, (z - MAP_SIZE / 2) * TILE_SIZE);
        dummy.updateMatrix();
        ground.setMatrixAt(index, dummy.matrix);
        ground.setColorAt(index, new THREE.Color(((x + z) % 2 === 0) ? '#82966d' : '#788f64'));
        instanceTiles[index] = { x, z };
      }
    }
    ground.instanceMatrix.needsUpdate = true;
    if (ground.instanceColor) ground.instanceColor.needsUpdate = true;
    cityRoot.add(ground);

    const border = new THREE.Mesh(
      new THREE.BoxGeometry(MAP_SIZE * TILE_SIZE + 0.7, 0.35, MAP_SIZE * TILE_SIZE + 0.7),
      new THREE.MeshStandardMaterial({ color: '#26392c', roughness: 1 }),
    );
    border.position.y = -0.32;
    border.receiveShadow = true;
    cityRoot.add(border);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDown = false;
    let cameraDrag = false;
    let pointerMoved = false;
    let lastCell = '';
    let startX = 0;
    let startY = 0;

    const getCell = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObject(ground, false)[0];
      if (!hit || hit.instanceId === undefined) return null;
      return instanceTiles[hit.instanceId] ?? null;
    };
    const activate = (event: PointerEvent) => {
      const cell = getCell(event);
      if (!cell) return;
      const key = tileKey(cell.x, cell.z);
      if (key === lastCell) return;
      lastCell = key;
      actionRef.current(cell.x, cell.z);
    };
    const onPointerDown = (event: PointerEvent) => {
      pointerDown = true;
      pointerMoved = false;
      cameraDrag = event.button === 1 || event.button === 2 || event.shiftKey;
      lastCell = '';
      startX = event.clientX;
      startY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
      if (!cameraDrag && event.button === 0) activate(event);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!pointerDown) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) pointerMoved = true;
      if (cameraDrag) {
        angle += dx * 0.006;
        target.x -= dy * 0.012 * Math.sin(angle);
        target.z += dy * 0.012 * Math.cos(angle);
        startX = event.clientX;
        startY = event.clientY;
        updateCamera();
      } else if (toolRef.current !== 'select' && event.buttons === 1) {
        activate(event);
      }
    };
    const onPointerUp = (event: PointerEvent) => {
      pointerDown = false;
      if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
      if (!pointerMoved && cameraDrag && event.button === 0) activate(event);
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoom = THREE.MathUtils.clamp(zoom * (event.deltaY < 0 ? 1.1 : 0.91), 0.55, 2.5);
      updateCamera();
    };
    const onContext = (event: Event) => event.preventDefault();
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'q') { angle -= 0.14; updateCamera(); }
      if (event.key.toLowerCase() === 'e') { angle += 0.14; updateCamera(); }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', onContext);
    window.addEventListener('keydown', onKey);

    const material = (color: string, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
    const makeBuilding = (x: number, z: number, kind: string, level: number) => {
      const group = new THREE.Group();
      const colors: Record<string, string> = { residential: '#d8a66e', commercial: '#5eafc4', industrial: '#b7bd83' };
      const mainColor = colors[kind] ?? '#d8a66e';
      const seed = (x * 17 + z * 31 + level * 13) % 4;
      const floors = Math.min(7, 2 + level + seed);
      const width = TILE_SIZE * (0.53 + (seed % 2) * 0.08);
      const depth = TILE_SIZE * (0.5 + (seed % 3) * 0.04);
      const height = floors * 0.38;
      const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material(mainColor));
      body.position.y = height / 2 + 0.02;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 1.07, 0.12, depth * 1.07), material(kind === 'industrial' ? '#47534a' : '#3a5148'));
      roof.position.y = height + 0.08;
      roof.castShadow = true;
      group.add(roof);
      const windowMat = material(kind === 'residential' ? '#e8d8a0' : '#c6e7dc', 0.45);
      for (let floor = 0; floor < floors; floor += 1) {
        for (let side = -1; side <= 1; side += 1) {
          const window = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.025), windowMat);
          window.position.set(side * width * 0.27, 0.22 + floor * 0.38, depth / 2 + 0.014);
          group.add(window);
        }
      }
      const base = new THREE.Mesh(new THREE.BoxGeometry(width * 1.13, 0.08, depth * 1.13), material('#52634a'));
      base.position.y = 0.02;
      group.add(base);
      group.position.set((x - MAP_SIZE / 2) * TILE_SIZE, 0, (z - MAP_SIZE / 2) * TILE_SIZE);
      return group;
    };

    const makeRoad = (x: number, z: number) => {
      const group = new THREE.Group();
      const roadMat = material('#434d4c', 0.98);
      const road = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.99, 0.08, TILE_SIZE * 0.99), roadMat);
      road.position.y = 0.02;
      road.receiveShadow = true;
      group.add(road);
      const markingMat = material('#d8d1a2', 0.8);
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, TILE_SIZE * 0.46), markingMat);
      marker.position.y = 0.068;
      marker.position.x = TILE_SIZE * 0.36;
      group.add(marker);
      const edgeMat = material('#68736b');
      const edge = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.08, 0.02, TILE_SIZE * 0.99), edgeMat);
      edge.position.set(-TILE_SIZE * 0.43, 0.07, 0);
      group.add(edge);
      group.position.set((x - MAP_SIZE / 2) * TILE_SIZE, 0, (z - MAP_SIZE / 2) * TILE_SIZE);
      return group;
    };

    const makeService = (x: number, z: number, type: string) => {
      const group = new THREE.Group();
      const isPark = type === 'park';
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, isPark ? 0.25 : 0.72, 0.9), material(isPark ? '#6d9954' : type === 'school' ? '#e3b75b' : '#74b8b2'));
      box.position.y = isPark ? 0.13 : 0.38;
      box.castShadow = true;
      group.add(box);
      if (isPark) {
        for (let i = 0; i < 3; i += 1) {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.35, 6), material('#634b34'));
          trunk.position.set((i - 1) * 0.27, 0.42, 0);
          group.add(trunk);
          const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), material('#b4d86c'));
          crown.position.set((i - 1) * 0.27, 0.68, 0);
          crown.castShadow = true;
          group.add(crown);
        }
      } else {
        const roof = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.98), material('#f0d7a1'));
        roof.position.y = 0.8;
        group.add(roof);
      }
      group.position.set((x - MAP_SIZE / 2) * TILE_SIZE, 0, (z - MAP_SIZE / 2) * TILE_SIZE);
      return group;
    };

    const draw = () => {
      while (cityRoot.children.length > 2) {
        const child = cityRoot.children[2];
        child.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((entry) => entry.dispose());
          }
        });
        cityRoot.remove(child);
      }
      const state = cityRef.current;
      const selected = selectedRef.current;
      for (const [key, tile] of Object.entries(state.tiles)) {
        const parts = key.split(',').map(Number);
        const x = parts[0];
        const z = parts[1];
        if (tile.zone && !tile.building) {
          const color = tile.zone === 'residential' ? '#a7c477' : tile.zone === 'commercial' ? '#77b9c9' : '#c1b878';
          const plot = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.82, 0.035, TILE_SIZE * 0.82), material(color));
          plot.position.set((x - MAP_SIZE / 2) * TILE_SIZE, 0, (z - MAP_SIZE / 2) * TILE_SIZE);
          cityRoot.add(plot);
        }
        if (tile.road) cityRoot.add(makeRoad(x, z));
        if (tile.building) cityRoot.add(makeBuilding(x, z, tile.building.kind, tile.building.level));
        if (tile.service) cityRoot.add(makeService(x, z, tile.service));
      }
      if (selected) {
        const outline = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.95, 0.025, TILE_SIZE * 0.95), new THREE.MeshBasicMaterial({ color: '#d8ff72', wireframe: true }));
        outline.position.set((selected.x - MAP_SIZE / 2) * TILE_SIZE, 0.1, (selected.z - MAP_SIZE / 2) * TILE_SIZE);
        cityRoot.add(outline);
      }
    };
    drawRef.current = draw;

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      const aspect = width / height;
      const view = 27;
      camera.left = -view * aspect;
      camera.right = view * aspect;
      camera.top = view;
      camera.bottom = -view;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    draw();

    let frame = 0;
    let disposed = false;
    const animate = () => {
      if (disposed) return;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onContext);
      drawRef.current = null;
      renderer.dispose();
      renderer.domElement.remove();
      groundGeometry.dispose();
      groundMaterial.dispose();
    };
  }, []);

  return <div className="city-scene" ref={hostRef} />;
}
