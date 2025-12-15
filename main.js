import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// シーン、カメラ、レンダラーの初期化
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0f0f0);

const camera = new THREE.PerspectiveCamera(
    50, // 人間の目に近い視野角（50度は標準レンズ相当で歪みが少ない）
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);
camera.position.set(0, 1.6, 5); // 室内の目の高さ160cm、少し後ろに配置

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('canvas-container').appendChild(renderer.domElement);

// OrbitControls（一人称視点風）
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(0, 1.6, 3 - 1); // カメラの少し前をターゲットに（カメラ位置に合わせて調整）
controls.minDistance = 0.1; // カメラがターゲットに極めて近い
controls.maxDistance = 0.1; // これにより一人称視点のようにカメラ位置中心で回転
controls.enablePan = true; // 右クリックでカメラ位置移動を有効化
controls.screenSpacePanning = true; // 画面空間でのパン移動
controls.panSpeed = 16.0; // パン速度調整
controls.update();

// WASD移動用の状態管理
const moveState = {
    forward: false,
    backward: false,
    left: false,
    right: false
};

const moveSpeed = 0.05; // 移動速度

// キーボードイベント
document.addEventListener('keydown', (event) => {
    switch(event.key.toLowerCase()) {
        case 'w':
            moveState.forward = true;
            break;
        case 's':
            moveState.backward = true;
            break;
        case 'a':
            moveState.left = true;
            break;
        case 'd':
            moveState.right = true;
            break;
    }
});

document.addEventListener('keyup', (event) => {
    switch(event.key.toLowerCase()) {
        case 'w':
            moveState.forward = false;
            break;
        case 's':
            moveState.backward = false;
            break;
        case 'a':
            moveState.left = false;
            break;
        case 'd':
            moveState.right = false;
            break;
    }
});

// WASD移動処理
function updateMovement() {
    const direction = new THREE.Vector3();
    const right = new THREE.Vector3();

    // カメラの前方向ベクトル（Y軸は無視して水平移動）
    camera.getWorldDirection(direction);
    direction.y = 0;
    direction.normalize();

    // 右方向ベクトル
    right.crossVectors(camera.up, direction).normalize();

    const movement = new THREE.Vector3();

    if (moveState.forward) movement.add(direction);
    if (moveState.backward) movement.sub(direction);
    if (moveState.left) movement.add(right);
    if (moveState.right) movement.sub(right);

    if (movement.length() > 0) {
        movement.normalize().multiplyScalar(moveSpeed);
        camera.position.add(movement);
        controls.target.add(movement);
    }
}

// 部屋のサイズ設定
const ROOM_WIDTH = 7;
const ROOM_DEPTH = 7;
const ROOM_HEIGHT = 2.6;

// ライティング（間接照明風 - 各本棚へのスポットライト）
// 環境光（全体的な明るさ）
const ambientLight = new THREE.AmbientLight(0xffffff, 0.1);
scene.add(ambientLight);

// スポットライト用の視覚表現を作成する関数
function createSpotlightVisual(position, targetPosition, ceilingHeight) {
    const mainGroup = new THREE.Group();
    mainGroup.position.copy(position);

    // 天井からの支柱（垂直部分、回転しない）
    const supportHeight = ceilingHeight - position.y;
    const supportGeometry = new THREE.CylinderGeometry(0.01, 0.01, supportHeight, 8);
    const supportMaterial = new THREE.MeshStandardMaterial({
        color: 0x333333,
        metalness: 0.8,
        roughness: 0.2
    });
    const support = new THREE.Mesh(supportGeometry, supportMaterial);
    support.position.y = supportHeight / 2;
    support.castShadow = true;
    mainGroup.add(support);

    // 照明器具グループ（支柱の先端で回転する）
    const lightGroup = new THREE.Group();
    const bodyHeight = 0.15;
    lightGroup.position.y = supportHeight - bodyHeight / 2 - 0.02; // 支柱の先端より少し下に配置

    // 照明本体（円筒）- 台形の頂点が回転軸になるように配置
    const bodyGeometry = new THREE.CylinderGeometry(0.06, 0.1, bodyHeight, 16);
    const bodyMaterial = new THREE.MeshStandardMaterial({
        color: 0x333333,
        metalness: 0.8,
        roughness: 0.2
    });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = -bodyHeight / 2; // 器具の頂点が原点になるように下げる
    lightGroup.add(body);

    // 発光部分
    const lightRingGeometry = new THREE.CylinderGeometry(0.09, 0.09, 0.02, 16);
    const lightRingMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffaa66,
        emissiveIntensity: 1.5
    });
    const lightRing = new THREE.Mesh(lightRingGeometry, lightRingMaterial);
    lightRing.position.y = -bodyHeight / 2 - 0.075;
    lightGroup.add(lightRing);

    // ターゲット方向を向くように回転
    const direction = new THREE.Vector3().subVectors(targetPosition, position).normalize();
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), direction);
    lightGroup.setRotationFromQuaternion(quaternion);

    mainGroup.add(lightGroup);
    return mainGroup;
}

// 奥の本棚へのスポットライト
const backLight = new THREE.SpotLight(0xffaa66, 4.5, 20, Math.PI / 5, 0.7, 1.5);
backLight.position.set(0, 2.45, -1.5); // 天井近くに配置
backLight.target.position.set(0, 1.2, -3.5); // 奥の本棚へ照らす
scene.add(backLight);
scene.add(backLight.target);
backLight.castShadow = true;
backLight.shadow.mapSize.width = 2048;
backLight.shadow.mapSize.height = 2048;
scene.add(createSpotlightVisual(backLight.position, backLight.target.position, ROOM_HEIGHT));

// 左の本棚へのスポットライト
const leftLight = new THREE.SpotLight(0xffaa66, 4.5, 20, Math.PI / 5, 0.7, 1.5);
leftLight.position.set(-1.5, 2.45, 0); // 天井近くに配置
leftLight.target.position.set(-3.5, 1.2, 0); // 左の本棚へ照らす
scene.add(leftLight);
scene.add(leftLight.target);
leftLight.castShadow = true;
leftLight.shadow.mapSize.width = 2048;
leftLight.shadow.mapSize.height = 2048;
scene.add(createSpotlightVisual(leftLight.position, leftLight.target.position, ROOM_HEIGHT));

// 右の本棚へのスポットライト
const rightLight = new THREE.SpotLight(0xffaa66, 4.5, 20, Math.PI / 5, 0.7, 1.5);
rightLight.position.set(1.5, 2.45, 0); // 天井近くに配置
rightLight.target.position.set(3.5, 1.2, 0); // 右の本棚へ照らす
scene.add(rightLight);
scene.add(rightLight.target);
rightLight.castShadow = true;
rightLight.shadow.mapSize.width = 2048;
rightLight.shadow.mapSize.height = 2048;
scene.add(createSpotlightVisual(rightLight.position, rightLight.target.position, ROOM_HEIGHT));

// 床の作成（木目調フローリング）
const floorGeometry = new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH);
const floorMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    roughness: 0.8,
    metalness: 0
});
const floor = new THREE.Mesh(floorGeometry, floorMaterial);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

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

// 手前の壁
const frontWall = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_HEIGHT),
    wallMaterial
);
frontWall.position.set(0, ROOM_HEIGHT / 2, ROOM_DEPTH / 2);
frontWall.rotation.y = Math.PI; // 180度回転
frontWall.receiveShadow = true;
scene.add(frontWall);

// テクスチャローダー（天井と本のテクスチャ用）
const textureLoader = new THREE.TextureLoader();

// 天井（反射を抑えて自然に）
const ceilingMaterial = new THREE.MeshStandardMaterial({
    color: 0xdddddd,
    roughness: 1.0,
    metalness: 0,
    side: THREE.DoubleSide
});

const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_DEPTH),
    ceilingMaterial
);
ceiling.rotation.x = Math.PI / 2; // 90度回転して水平に
ceiling.position.y = ROOM_HEIGHT; // 天井の高さ
scene.add(ceiling);

// 天井テクスチャ読み込み
textureLoader.load('textures/ceiling_color.jpg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3); // 天井全体に3x3でタイリング
    ceilingMaterial.map = texture;
    ceilingMaterial.needsUpdate = true;
    console.log('✓ ceiling_color.jpg を読み込みました');
});

textureLoader.load('textures/ceiling_normal.jpg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    ceilingMaterial.normalMap = texture;
    ceilingMaterial.normalScale.set(0.2, 0.2);
    ceilingMaterial.needsUpdate = true;
    console.log('✓ ceiling_normal.jpg を読み込みました');
});

textureLoader.load('textures/ceiling_roughness.jpg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    ceilingMaterial.roughnessMap = texture;
    ceilingMaterial.needsUpdate = true;
    console.log('✓ ceiling_roughness.jpg を読み込みました');
});

// フローリングテクスチャ読み込み
textureLoader.load('textures/Wood026_1K-JPG_Color.jpg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 4); // フローリング全体に4x4でタイリング
    floorMaterial.map = texture;
    floorMaterial.needsUpdate = true;
    console.log('✓ Wood026_1K-JPG_Color.jpg を読み込みました');
});

textureLoader.load('textures/Wood026_1K-JPG_NormalGL.jpg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 4);
    floorMaterial.normalMap = texture;
    floorMaterial.normalScale.set(0.5, 0.5);
    floorMaterial.needsUpdate = true;
    console.log('✓ Wood026_1K-JPG_NormalGL.jpg を読み込みました');
});

textureLoader.load('textures/Wood026_1K-JPG_Roughness.jpg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 4);
    floorMaterial.roughnessMap = texture;
    floorMaterial.needsUpdate = true;
    console.log('✓ Wood026_1K-JPG_Roughness.jpg を読み込みました');
});


// スケール参考用の家具配置
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

// 天井ライト（シンプルな円盤型）
const ceilingLightGroup = new THREE.Group();

// ベース部分
const baseGeometry = new THREE.CylinderGeometry(0.4, 0.4, 0.08, 32);
const baseMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0.1
});
const base = new THREE.Mesh(baseGeometry, baseMaterial);
base.castShadow = true;
ceilingLightGroup.add(base);

// 発光部分
const lightDiscGeometry = new THREE.CircleGeometry(0.35, 32);
const lightDiscMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffaa66,
    emissiveIntensity: 2.0
});
const lightDisc = new THREE.Mesh(lightDiscGeometry, lightDiscMaterial);
lightDisc.rotation.x = -Math.PI / 2;
lightDisc.position.y = -0.04;
ceilingLightGroup.add(lightDisc);

ceilingLightGroup.position.set(0, 2.56, 0);
scene.add(ceilingLightGroup);

// シーリングライトからの実際の光源
const ceilingPointLight = new THREE.PointLight(0xffaa66, 8.0, 15);
ceilingPointLight.position.set(0, 1.4, 0);
ceilingPointLight.castShadow = true;
scene.add(ceilingPointLight);

// ベッド（写実的なモデル）
loader.load(
    'models/bed.glb',
    (gltf) => {
        const bed = gltf.scene;
        bed.scale.set(1, 1, 1);
        bed.position.set(-1.5, 0, -1);
        bed.traverse((child) => {
            if (child.isMesh) {
                child.receiveShadow = true;
            }
        });
        scene.add(bed);
    },
    undefined,
    (error) => {
        console.error('ベッドの読み込みエラー:', error);
    }
);

// デスク（横120cm = 1.2m）
// 正面の本棚の前に配置
loader.load('models/office_desk___6mb.glb', (gltf) => {
    const desk = gltf.scene;
    desk.position.set(1.5, 0, -1.6); // 正面の本棚の前に移動
    desk.rotation.y = Math.PI; // 180度回転して引き出しをカメラ側に向ける
    desk.scale.set(0.4, 0.4, 0.4); // 横幅を120cmに調整
    desk.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    scene.add(desk);
});

// 椅子（デスクに合わせて配置）
loader.load('models/office_chair_modern.glb', (gltf) => {
    const chair = gltf.scene;
    chair.position.set(1.4, 0, -1.6); // デスクと同じZ位置
    chair.rotation.y = Math.PI;
    chair.scale.set(1, 1, 1);
    chair.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
    scene.add(chair);
});

// 90年代デスクトップPC（机の上に配置）
loader.load('models/pc-9801ux.glb', (gltf) => {
    const pc = gltf.scene;
    pc.position.set(1.4, 0.76, -2.3);
    pc.scale.set(0.006, 0.006, 0.006);

    scene.add(pc);
}, undefined, (error) => {
    console.error('PCの読み込みエラー:', error);
});

// ドア（目標サイズ: 2m×0.8m）
loader.load('models/door.glb', (gltf) => {
    const door = gltf.scene;
    door.position.set(1.5, 0, ROOM_DEPTH / 2 - 0.05); // 部屋拡張に合わせて調整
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
    human.position.set(-2.2, 0, -2.5); // 奥の壁の本棚の近く（左奥）
    human.rotation.y = Math.PI / 4; // 斜め前を向く
    human.scale.set(1, 1, 1);
    human.traverse((child) => {
        if (child.isMesh) {
            child.receiveShadow = true;
        }
    });
    scene.add(human);
});

// ========================================
// 本棚の実装
// ========================================

// 本棚のフレーム作成
function createBookshelf(width, height, depth, position) {
    const bookshelfGroup = new THREE.Group();

    // 本棚の背板
    const backPanel = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x8b4513 })
    );
    backPanel.position.z = -depth / 2;
    backPanel.receiveShadow = true;
    bookshelfGroup.add(backPanel);

    // 左の側板
    const leftSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, height, depth),
        new THREE.MeshStandardMaterial({ color: 0x654321 })
    );
    leftSide.position.x = -width / 2;
    leftSide.castShadow = true;
    bookshelfGroup.add(leftSide);

    // 右の側板
    const rightSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, height, depth),
        new THREE.MeshStandardMaterial({ color: 0x654321 })
    );
    rightSide.position.x = width / 2;
    rightSide.castShadow = true;
    bookshelfGroup.add(rightSide);

    // 棚板（8段）
    const shelfBoardMaterial = new THREE.MeshStandardMaterial({
        color: 0xb8b8b8, // 少し濃いグレーで床と差別化
        roughness: 0.8,
        metalness: 0
    });

    const shelfCount = 8;
    for (let i = 0; i <= shelfCount; i++) {
        const shelf = new THREE.Mesh(
            new THREE.BoxGeometry(width, 0.03, depth),
            shelfBoardMaterial
        );
        shelf.position.y = -height / 2 + (i * height / shelfCount);
        shelf.receiveShadow = true;
        bookshelfGroup.add(shelf);
    }

    // 棚板に木目テクスチャを適用（グローバルスコープに登録）
    if (!window.shelfBoardMaterials) {
        window.shelfBoardMaterials = [];
    }
    window.shelfBoardMaterials.push(shelfBoardMaterial);

    bookshelfGroup.position.copy(position);
    return bookshelfGroup;
}

// 本棚を3面の壁に配置（隅で重複しないように調整）
const backBookshelf = createBookshelf(
    6.4,  // 幅: 隅に0.3mずつスペース
    2.35, // 高さ: 天井ギリギリまで
    0.3,  // 奥行き
    new THREE.Vector3(0, 1.175, -3.35) // 奥の壁の手前に配置
);
scene.add(backBookshelf);

// 左の壁に本棚
const leftBookshelf = createBookshelf(
    6.4,  // 幅（奥行き方向）: 隅に0.3mずつスペース
    2.35, // 高さ
    0.3,  // 奥行き
    new THREE.Vector3(-3.35, 1.175, 0) // 左の壁の手前に配置
);
leftBookshelf.rotation.y = Math.PI / 2; // 90度回転
scene.add(leftBookshelf);

// 右の壁に本棚
const rightBookshelf = createBookshelf(
    6.4,  // 幅（奥行き方向）: 隅に0.3mずつスペース
    2.35, // 高さ
    0.3,  // 奥行き
    new THREE.Vector3(3.35, 1.175, 0) // 右の壁の手前に配置
);
rightBookshelf.rotation.y = -Math.PI / 2; // -90度回転
scene.add(rightBookshelf);

// 棚板用の木目テクスチャを読み込み（本棚作成後）
textureLoader.load('textures/Wood026_1K-JPG_Color.jpg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 1); // 横方向に2回、縦方向に1回繰り返し
    if (window.shelfBoardMaterials) {
        window.shelfBoardMaterials.forEach(material => {
            material.map = texture;
            material.needsUpdate = true;
        });
        console.log(`✓ 棚板に木目テクスチャを適用しました (${window.shelfBoardMaterials.length} materials)`);
    }
});

textureLoader.load('textures/Wood026_1K-JPG_NormalGL.jpg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 1);
    if (window.shelfBoardMaterials) {
        window.shelfBoardMaterials.forEach(material => {
            material.normalMap = texture;
            material.normalScale.set(0.3, 0.3);
            material.needsUpdate = true;
        });
    }
});

textureLoader.load('textures/Wood026_1K-JPG_Roughness.jpg', (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 1);
    if (window.shelfBoardMaterials) {
        window.shelfBoardMaterials.forEach(material => {
            material.roughnessMap = texture;
            material.needsUpdate = true;
        });
    }
});

// InstancedMeshで本を配置（上限なし、棚が満杯になるまで）
const MAX_INSTANCES = 15000; // InstancedMeshの最大インスタンス数
// 外部から指定可能（window.TARGET_BOOKSが設定されていればそれを使用、なければデフォルト5000）
const TARGET_BOOKS = window.TARGET_BOOKS || 5000; // 実際に配置する本の数（この数に達したら配置終了）

// タイトル候補リスト
const titleWords = [
    // 日本語タイトル
    '哲学入門', '心理学', '物理学', '数学概論', '化学', '生物学',
    '日本史', '世界史', '経済学', '経営学', '社会学', '人類学',
    '文学論', '詩集', '小説', '随筆', '評論', '美術史',
    'プログラミング', 'データ構造', 'アルゴリズム', 'AI入門',
    // 英語タイトル
    'Philosophy', 'Psychology', 'Physics', 'Mathematics', 'Chemistry',
    'History', 'Economics', 'Literature', 'Poetry', 'Novel',
    'Programming', 'Algorithms', 'Design', 'Architecture',
    'Science', 'Technology', 'Art', 'Music', 'Culture'
];

const authors = [
    '山田太郎', '佐藤花子', '田中一郎', '鈴木次郎', '高橋三郎',
    'J. Smith', 'A. Johnson', 'M. Brown', 'K. Lee', 'S. Chen'
];

// 文字列が主に英語かどうかを判定
function isEnglish(text) {
    const englishChars = text.match(/[A-Za-z]/g);
    return englishChars && englishChars.length > text.length / 2;
}

// 背表紙テクスチャを生成（縦書き/横書き90度回転）
function createBookSpineTexture(title, author, bgColor, thickness) {
    const canvas = document.createElement('canvas');
    // 厚みに応じてcanvas幅を調整（2cm→80px, 3cm→120px, 4cm→160px）
    canvas.width = Math.round(thickness * 4000); // 厚み(m) × 4000 = px
    canvas.height = 512; // 背表紙の高さ方向（縦長）
    const ctx = canvas.getContext('2d');

    const centerX = canvas.width / 2;

    // 背景色
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 3;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const isTitleEnglish = isEnglish(title);
    const isAuthorEnglish = isEnglish(author);

    // 本の厚みに応じてフォントサイズを調整（上限を設定）
    const titleFontSize = Math.min(Math.round(canvas.width * 0.4), 50); // 幅の40%、最大50px
    const authorFontSize = Math.min(Math.round(canvas.width * 0.2), 24); // 幅の20%、最大24px

    // タイトルを描画
    if (isTitleEnglish) {
        // 英語タイトル: 90度回転して横書き
        ctx.save();
        ctx.translate(centerX, 256); // キャンバス中央に移動
        ctx.rotate(-Math.PI / 2); // -90度回転
        ctx.font = `bold ${titleFontSize}px Arial, sans-serif`;
        // 黒い枠線
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.strokeText(title, 0, 0);
        // 白い塗り
        ctx.fillText(title, 0, 0);
        ctx.restore();
    } else {
        // 日本語タイトル: 縦書き（1文字ずつ縦に配置）
        ctx.font = `bold ${titleFontSize}px "Noto Sans JP", "Yu Gothic", sans-serif`;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        const titleChars = title.split('');
        const charSpacing = titleFontSize * 1.2;
        const startY = 100;
        titleChars.forEach((char, index) => {
            const y = startY + index * charSpacing;
            ctx.strokeText(char, centerX, y);
            ctx.fillText(char, centerX, y);
        });
    }

    // 著者名を描画
    if (isAuthorEnglish) {
        // 英語著者名: 90度回転して横書き
        ctx.save();
        ctx.translate(centerX, 420); // 下部に配置
        ctx.rotate(-Math.PI / 2);
        ctx.font = `${authorFontSize}px Arial, sans-serif`;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.strokeText(author, 0, 0);
        ctx.fillText(author, 0, 0);
        ctx.restore();
    } else {
        // 日本語著者名: 縦書き
        ctx.font = `${authorFontSize}px "Noto Sans JP", "Yu Gothic", sans-serif`;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        const authorChars = author.split('');
        const authorCharSpacing = authorFontSize * 1.2;
        const authorStartY = 420 - (authorChars.length - 1) * authorCharSpacing;
        authorChars.forEach((char, index) => {
            const y = authorStartY + index * authorCharSpacing;
            ctx.strokeText(char, centerX, y);
            ctx.fillText(char, centerX, y);
        });
    }

    // 装飾線
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(canvas.width * 0.15, 40);
    ctx.lineTo(canvas.width * 0.85, 40);
    ctx.moveTo(canvas.width * 0.15, 472);
    ctx.lineTo(canvas.width * 0.85, 472);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
}

// 50種類のタイトル+色+厚みの組み合わせを生成
const NUM_BOOK_TYPES = 50;
const bookVariations = [];

// 3種類の厚みパターン
const thicknessOptions = [0.02, 0.03, 0.04]; // 2cm, 3cm, 4cm

for (let i = 0; i < NUM_BOOK_TYPES; i++) {
    const title = titleWords[i % titleWords.length];
    const author = authors[i % authors.length];
    const bgColor = `hsl(${(i * 137) % 360}, ${40 + (i % 30)}%, ${25 + (i % 20)}%)`; // 色相を分散
    const thickness = thicknessOptions[i % thicknessOptions.length]; // 厚みをローテーション

    bookVariations.push({ title, author, bgColor, thickness });
}

// 各バリエーションごとにInstancedMeshを作成
const bookGeometry = new THREE.BoxGeometry(1, 1, 1);
const bookMeshes = [];
const BOOKS_PER_TYPE = Math.ceil(MAX_INSTANCES / NUM_BOOK_TYPES);

console.log(`Creating ${NUM_BOOK_TYPES} book variations...`);

for (let i = 0; i < NUM_BOOK_TYPES; i++) {
    const variation = bookVariations[i];
    const spineTexture = createBookSpineTexture(variation.title, variation.author, variation.bgColor, variation.thickness);

    // 背表紙用マテリアル（テクスチャあり）
    const spineMaterial = new THREE.MeshStandardMaterial({
        map: spineTexture,
        roughness: 0.8,
        metalness: 0.1
    });

    // 他の面用マテリアル（単色）
    const solidMaterial = new THREE.MeshStandardMaterial({
        color: variation.bgColor,
        roughness: 0.8,
        metalness: 0.1
    });

    // BoxGeometryの6面にマテリアルを割り当て
    // 順序: right(+X), left(-X), top(+Y), bottom(-Y), front(+Z), back(-Z)
    // 本の向き: X軸=厚み, Y軸=高さ, Z軸=奥行き
    // 背表紙 = +Z面（棚から見える面）
    const materials = [
        solidMaterial,  // right (+X) - 側面
        solidMaterial,  // left (-X) - 側面
        solidMaterial,  // top (+Y) - 天
        solidMaterial,  // bottom (-Y) - 地
        spineMaterial,  // front (+Z) - 背表紙（棚から見える）
        solidMaterial   // back (-Z) - 小口側（壁側）
    ];

    const mesh = new THREE.InstancedMesh(bookGeometry, materials, BOOKS_PER_TYPE);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.count = 0; // 使用中のインスタンス数を追跡
    scene.add(mesh);

    bookMeshes.push(mesh);
}

console.log(`✓ Created ${NUM_BOOK_TYPES} book types with ${BOOKS_PER_TYPE} instances each`);

// 天（本の上面）用のジオメトリとマテリアル
const pageTopGeometry = new THREE.BoxGeometry(0.94, 0.001, 0.94);
const pageTopMaterial = new THREE.MeshStandardMaterial({
    color: 0xf5ead8,
    roughness: 0.9,
    metalness: 0
});

const pageTopBooks = new THREE.InstancedMesh(pageTopGeometry, pageTopMaterial, MAX_INSTANCES);
pageTopBooks.castShadow = true;
pageTopBooks.receiveShadow = true;
scene.add(pageTopBooks);

// すべてのインスタンスを初期化
const tempDummy = new THREE.Object3D();
tempDummy.scale.set(0, 0, 0);
tempDummy.updateMatrix();

for (let i = 0; i < BOOKS_PER_TYPE; i++) {
    bookMeshes.forEach(mesh => {
        mesh.setMatrixAt(i, tempDummy.matrix);
    });
}

for (let i = 0; i < MAX_INSTANCES; i++) {
    pageTopBooks.setMatrixAt(i, tempDummy.matrix);
}

// 本棚の配置パラメータ
const shelfWidth = 6.4;
const shelfHeight = 2.35;
const shelfDepth = 0.3;

// 3面の本棚の位置情報
const bookshelves = [
    {
        name: '奥の壁',
        position: new THREE.Vector3(0, 1.175, -3.35),
        rotation: 0
    },
    {
        name: '左の壁',
        position: new THREE.Vector3(-3.35, 1.175, 0),
        rotation: Math.PI / 2
    },
    {
        name: '右の壁',
        position: new THREE.Vector3(3.35, 1.175, 0),
        rotation: -Math.PI / 2
    }
];

const shelfLevels = 8; // 6段 → 8段（高さを増やしたため）

const dummy = new THREE.Object3D();
const color = new THREE.Color();

// 本の色のベース配列（落ち着いた本らしい色）
const baseBookColors = [
    // 深い赤・えんじ・ワイン系（本によくある色）
    0x8b0000, 0x800020, 0xa0282d, 0x7c1c1c, 0x5d1a1a,
    // 深い青・紺・ネイビー系（専門書・ビジネス書に多い）
    0x1a2544, 0x1e3a5f, 0x2c5f8d, 0x003366, 0x191970,
    // 深い緑・オリーブ系（文学書・歴史書に多い）
    0x2d5016, 0x3d5941, 0x4a5d23, 0x2f4f2f, 0x556b2f,
    // 茶色・ダークブラウン系（学術書・古書に多い）
    0x654321, 0x5c4033, 0x704214, 0x8b4513, 0x6b4423,
    // グレー・チャコール系（実用書・技術書に多い）
    0x505050, 0x696969, 0x4a4a4a, 0x5a5a5a, 0x3c3c3c,
    // ベージュ・クリーム系（少数派だが本らしい）
    0xc2b280, 0xb8a681, 0xa89968, 0xd2b48c,
    // 控えめな紫・ボルドー系（芸術書・詩集に多い）
    0x4b0082, 0x663854, 0x724c6f, 0x5d3954,
    // 暗めのオレンジ・赤茶系（文庫本に多い）
    0xb7410e, 0xa0522d, 0x9b4f0f, 0x8b3a00,
    // 黒に近い色（辞書・専門書に多い）
    0x1c1c1c, 0x2a2a2a, 0x1a1a1a
];

// ランダムな色バリエーション生成（明度と彩度を調整）
function getRandomBookColor() {
    const baseColor = baseBookColors[Math.floor(Math.random() * baseBookColors.length)];
    const tempColor = new THREE.Color(baseColor);

    // HSLで明度と彩度にランダムなバリエーションを追加
    const hsl = {};
    tempColor.getHSL(hsl);

    // 明度を±15%調整
    hsl.l = Math.max(0.3, Math.min(0.8, hsl.l + (Math.random() - 0.5) * 0.3));
    // 彩度を±20%調整
    hsl.s = Math.max(0.2, Math.min(1.0, hsl.s + (Math.random() - 0.5) * 0.4));

    tempColor.setHSL(hsl.h, hsl.s, hsl.l);
    return tempColor;
}

// 配置した本の総数
let totalBooks = 0;

// 3面の本棚に本を配置
outerLoop:
for (let wallIndex = 0; wallIndex < bookshelves.length; wallIndex++) {
    const bookshelfInfo = bookshelves[wallIndex];

    // 各段ごとに本を配置
    for (let shelf = 0; shelf < shelfLevels; shelf++) {
        // 棚板の位置を計算
        const shelfY = -shelfHeight / 2 + (shelf * shelfHeight / shelfLevels);

        let currentX = -shelfWidth / 2 + 0.05; // 左端から開始

        // 棚の幅がいっぱいになるまで本を詰める
        while (true) {
            // 目標数に達したら配置終了
            if (totalBooks >= TARGET_BOOKS) {
                break outerLoop;
            }

            // ランダムに本のバリエーションを選択
            const randomBookIndex = Math.floor(Math.random() * NUM_BOOK_TYPES);
            const targetMesh = bookMeshes[randomBookIndex];
            const targetIndex = targetMesh.count++;

            // インスタンス数の上限チェック
            if (targetIndex >= BOOKS_PER_TYPE) {
                // このメッシュは満杯なので次の本へ
                targetMesh.count--;
                continue;
            }

            // 本のサイズ（厚みは選択されたタイプの固定値を使用）
            const bookThickness = bookVariations[randomBookIndex].thickness;
            const bookHeight = 0.150 + Math.random() * 0.070; // 15cm～22cm
            const bookDepth = 0.105 + Math.random() * 0.080; // 10.5cm～18.5cm

            // 次の本が棚に入るかチェック
            if (currentX + bookThickness > shelfWidth / 2 - 0.05) {
                break; // この段は満杯
            }

            // 本の位置（棚板の上に密集配置）
            const localX = currentX + bookThickness / 2;
            const localY = shelfY + 0.015 + bookHeight / 2; // 棚板の少し上
            const randomDepthOffset = Math.random() * 0.08; // 0～8cmランダムに手前に出す
            const localZ = -shelfDepth / 2 + bookDepth / 2 + 0.02 + randomDepthOffset; // 棚の奥側からランダムにずらす

            // 回転を考慮した位置計算
            const rotationAngle = bookshelfInfo.rotation;
            const rotatedX = localX * Math.cos(rotationAngle) - localZ * Math.sin(rotationAngle);
            const rotatedZ = localX * Math.sin(rotationAngle) + localZ * Math.cos(rotationAngle);

            dummy.position.set(
                bookshelfInfo.position.x + rotatedX,
                bookshelfInfo.position.y + localY,
                bookshelfInfo.position.z + rotatedZ
            );
            dummy.rotation.y = rotationAngle; // 本棚の向きに合わせて回転
            dummy.scale.set(bookThickness, bookHeight, bookDepth);
            dummy.updateMatrix();
            targetMesh.setMatrixAt(targetIndex, dummy.matrix);

            // 天（本の上面）を配置（totalBooksをインデックスとして使用）
            const pageTopDummy = new THREE.Object3D();
            pageTopDummy.position.set(
                bookshelfInfo.position.x + rotatedX,
                bookshelfInfo.position.y + localY + bookHeight / 2 + 0.001, // 本の上面より少しだけ上（Z-fighting回避）
                bookshelfInfo.position.z + rotatedZ
            );
            pageTopDummy.rotation.y = rotationAngle;
            pageTopDummy.scale.set(bookThickness * 0.94, 1, bookDepth * 0.94); // 本体より少し小さく
            pageTopDummy.updateMatrix();
            pageTopBooks.setMatrixAt(totalBooks, pageTopDummy.matrix);

            currentX += bookThickness; // 次の本の位置
            totalBooks++;
        }
    }

    console.log(`✓ ${bookshelfInfo.name}に配置完了`);
}

// 各InstancedMeshの未使用インスタンスを非表示
bookMeshes.forEach(mesh => {
    const usedCount = mesh.count;
    for (let i = usedCount; i < BOOKS_PER_TYPE; i++) {
        tempDummy.scale.set(0, 0, 0);
        tempDummy.updateMatrix();
        mesh.setMatrixAt(i, tempDummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
});

// 天の未使用インスタンスを非表示
for (let i = totalBooks; i < MAX_INSTANCES; i++) {
    tempDummy.scale.set(0, 0, 0);
    tempDummy.updateMatrix();
    pageTopBooks.setMatrixAt(i, tempDummy.matrix);
}
pageTopBooks.instanceMatrix.needsUpdate = true;

// 実際に配置された本の数を表示
console.log(`\n📚 配置された本の数: ${totalBooks}冊`);
console.log(`   各タイトルバリエーション: ${NUM_BOOK_TYPES}種類`);
console.log(`\n🏗️  3面の本棚（奥・左・右）× 8段 = 24セクション`);

// ウィンドウリサイズ対応
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// アニメーションループ
function animate() {
    requestAnimationFrame(animate);
    updateMovement(); // WASD移動処理
    controls.update();
    renderer.render(scene, camera);
}

animate();
