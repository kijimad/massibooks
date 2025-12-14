import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// シーン、カメラ、レンダラーの初期化
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0f0f0);

const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);
camera.position.set(3, 2, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('canvas-container').appendChild(renderer.domElement);

// OrbitControls（カメラ操作）
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;

// ライティング
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(5, 10, 5);
directionalLight.castShadow = true;
directionalLight.shadow.camera.left = -10;
directionalLight.shadow.camera.right = 10;
directionalLight.shadow.camera.top = 10;
directionalLight.shadow.camera.bottom = -10;
scene.add(directionalLight);

// 部屋のサイズ設定
const ROOM_WIDTH = 6;
const ROOM_DEPTH = 6;
const ROOM_HEIGHT = 2.4;

// 床の作成
const floorGeometry = new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH);
const floorMaterial = new THREE.MeshStandardMaterial({
    color: 0xcccccc,
    side: THREE.DoubleSide
});
const floor = new THREE.Mesh(floorGeometry, floorMaterial);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// グリッドヘルパー（1m間隔）
const gridHelper = new THREE.GridHelper(ROOM_WIDTH, ROOM_WIDTH, 0x888888, 0xaaaaaa);
gridHelper.position.y = 0.01; // 床の少し上に配置
scene.add(gridHelper);

// 壁の作成（3面）
const wallMaterial = new THREE.MeshStandardMaterial({
    color: 0xeeeeee,
    side: THREE.DoubleSide
});

// 奥の壁
const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_HEIGHT),
    wallMaterial
);
backWall.position.set(0, ROOM_HEIGHT / 2, -ROOM_DEPTH / 2);
backWall.receiveShadow = true;
scene.add(backWall);

// 左の壁
const leftWall = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_DEPTH, ROOM_HEIGHT),
    wallMaterial
);
leftWall.position.set(-ROOM_WIDTH / 2, ROOM_HEIGHT / 2, 0);
leftWall.rotation.y = Math.PI / 2;
leftWall.receiveShadow = true;
scene.add(leftWall);

// 右の壁
const rightWall = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_DEPTH, ROOM_HEIGHT),
    wallMaterial
);
rightWall.position.set(ROOM_WIDTH / 2, ROOM_HEIGHT / 2, 0);
rightWall.rotation.y = -Math.PI / 2;
rightWall.receiveShadow = true;
scene.add(rightWall);

// スケール参考用の家具配置（GLTFモデル使用）
const loader = new GLTFLoader();

// ベッド（シングルサイズ: 2m×0.9m）
// 壁の位置: 左X=-3, 奥Z=-3
loader.load('models/bed.glb', (gltf) => {
    const bed = gltf.scene;
    bed.position.set(-1.2, 0, -1.2); // 壁から1.5m以上離す
    bed.scale.set(2, 2, 1.3); // 幅を縮小してシングルベッドサイズに
    bed.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    scene.add(bed);
});

// デスク（横120cm = 1.2m）
// 壁の位置: 右X=+3
loader.load('models/desk.glb', (gltf) => {
    const desk = gltf.scene;
    desk.position.set(1.0, 0, 0); // 壁から2m離す（安全マージン）
    desk.scale.set(2.5, 2, 2); // 横幅を120cmに調整
    desk.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    scene.add(desk);
});

// 椅子（デスクに合わせて配置）
loader.load('models/chair.glb', (gltf) => {
    const chair = gltf.scene;
    chair.position.set(2.2, 0, 0.2); // 右下（+X, +Z）にスライド
    chair.rotation.y = Math.PI; // デスクの方向を向くように180度回転
    chair.scale.set(2, 2, 2);
    chair.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    scene.add(chair);
});

// ドア（目標サイズ: 2m×0.8m）
loader.load('models/door.glb', (gltf) => {
    const door = gltf.scene;
    door.position.set(1, 0, ROOM_DEPTH / 2 - 0.05);
    door.scale.set(2, 2, 2); // Kenneyモデルは小さいので2倍に拡大
    door.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    scene.add(door);
});

// 人間のシルエット（目標サイズ: 身長1.7m）
loader.load('models/human.glb', (gltf) => {
    const human = gltf.scene;
    human.position.set(0, 0, 2);
    human.scale.set(0.85, 0.85, 0.85); // CesiumManは約2m なので0.85倍で1.7mに
    human.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    scene.add(human);
});

// ウィンドウリサイズ対応
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// アニメーションループ
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

animate();
