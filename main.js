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
                child.castShadow = true;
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
    pc.position.set(1.4, 0.8, -2.3);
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
            child.castShadow = true;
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
    const shelfCount = 8;
    for (let i = 0; i <= shelfCount; i++) {
        const shelf = new THREE.Mesh(
            new THREE.BoxGeometry(width, 0.03, depth),
            new THREE.MeshStandardMaterial({ color: 0x654321 })
        );
        shelf.position.y = -height / 2 + (i * height / shelfCount);
        shelf.receiveShadow = true;
        bookshelfGroup.add(shelf);
    }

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

// InstancedMeshで本を配置（上限なし、棚が満杯になるまで）
const MAX_INSTANCES = 15000; // InstancedMeshの最大インスタンス数

// 本のジオメトリタイプ作成（より本らしい形状）
function createBookGeometry(type) {
    if (type === 'hardcover') {
        // ハードカバー: しっかりとした箱型 + 背表紙の凹み
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const positions = geometry.attributes.position;

        // 背表紙側（X軸マイナス側）を少し凹ませる
        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const z = positions.getZ(i);
            if (x < -0.3) { // 背表紙側
                positions.setZ(i, z * 0.95); // 奥行きを5%縮小
            }
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.computeVertexNormals();
        return geometry;

    } else if (type === 'technical') {
        // 技術書: しっかりした角ばった形状
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        return geometry;

    } else if (type === 'softcover') {
        // ソフトカバー: 少し丸みのある形状
        const geometry = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
        const positions = geometry.attributes.position;

        // 上下の角を少し丸める（柔らかい印象）
        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            const z = positions.getZ(i);

            // 角を少し内側に
            if (Math.abs(y) > 0.4 && Math.abs(z) > 0.4) {
                positions.setZ(i, z * 0.95);
            }
            if (Math.abs(x) > 0.4 && Math.abs(y) > 0.4) {
                positions.setY(i, y * 0.98);
            }
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.computeVertexNormals();
        return geometry;

    } else {
        // 文庫本: 標準的な箱型
        return new THREE.BoxGeometry(1, 1, 1);
    }
}

// 本のタイプ別マテリアル
const hardcoverMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.7,
    metalness: 0.1
});

const technicalMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0
});

const softcoverMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    metalness: 0
});

const pocketMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.95,
    metalness: 0
});

// カラーテクスチャ読み込み（全マテリアルに適用）
const materials = [hardcoverMaterial, technicalMaterial, softcoverMaterial, pocketMaterial];
textureLoader.load(
    'textures/book_color.jpg',
    (texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        materials.forEach(mat => {
            mat.map = texture;
            mat.needsUpdate = true;
        });
        console.log('✓ book_color.jpg を読み込みました');
    },
    undefined,
    (error) => {
        console.log('テクスチャなし - 色のみで表示');
    }
);

// ノーマルマップ読み込み（質感向上）
textureLoader.load(
    'textures/book_normal.jpg',
    (texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        materials.forEach(mat => {
            mat.normalMap = texture;
            mat.normalScale.set(0.5, 0.5);
            mat.needsUpdate = true;
        });
        console.log('✓ book_normal.jpg を読み込みました');
    },
    undefined,
    (error) => {
        console.log('ノーマルマップなし');
    }
);

// ラフネスマップ読み込み（光沢のバリエーション）
textureLoader.load(
    'textures/book_roughness.jpg',
    (texture) => {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        materials.forEach(mat => {
            mat.roughnessMap = texture;
            mat.needsUpdate = true;
        });
        console.log('✓ book_roughness.jpg を読み込みました');
    },
    undefined,
    (error) => {
        console.log('ラフネスマップなし');
    }
);

// 本のタイプ別にInstancedMesh作成
const hardcoverGeometry = createBookGeometry('hardcover');
const technicalGeometry = createBookGeometry('technical');
const softcoverGeometry = createBookGeometry('softcover');
const pocketGeometry = createBookGeometry('pocket');

const hardcoverBooks = new THREE.InstancedMesh(hardcoverGeometry, hardcoverMaterial, MAX_INSTANCES);
hardcoverBooks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_INSTANCES * 3), 3);
hardcoverBooks.castShadow = true;
hardcoverBooks.receiveShadow = true;

const technicalBooks = new THREE.InstancedMesh(technicalGeometry, technicalMaterial, MAX_INSTANCES);
technicalBooks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_INSTANCES * 3), 3);
technicalBooks.castShadow = true;
technicalBooks.receiveShadow = true;

const softcoverBooks = new THREE.InstancedMesh(softcoverGeometry, softcoverMaterial, MAX_INSTANCES);
softcoverBooks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_INSTANCES * 3), 3);
softcoverBooks.castShadow = true;
softcoverBooks.receiveShadow = true;

const pocketBooks = new THREE.InstancedMesh(pocketGeometry, pocketMaterial, MAX_INSTANCES);
pocketBooks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_INSTANCES * 3), 3);
pocketBooks.castShadow = true;
pocketBooks.receiveShadow = true;

// すべてのインスタンスを初期化（デフォルト位置の黒いオブジェクトを防ぐ）
const tempDummy = new THREE.Object3D();
tempDummy.scale.set(0, 0, 0);
tempDummy.updateMatrix();
for (let i = 0; i < MAX_INSTANCES; i++) {
    hardcoverBooks.setMatrixAt(i, tempDummy.matrix);
    technicalBooks.setMatrixAt(i, tempDummy.matrix);
    softcoverBooks.setMatrixAt(i, tempDummy.matrix);
    pocketBooks.setMatrixAt(i, tempDummy.matrix);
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

// 本の色のバリエーション（明るめに調整）
const bookColors = [
    0xcd5c5c, 0xf08080, 0xff6347, // 赤系（明るめ）
    0x90ee90, 0x98fb98, 0x8fbc8f, // 緑系（明るめ）
    0x87ceeb, 0x6495ed, 0x4682b4, // 青系（明るめ）
    0xdda0dd, 0xee82ee, 0xba55d3, // 紫系（明るめ）
    0xffa07a, 0xf4a460, 0xdaa520, // オレンジ系（明るめ）
    0xd2b48c, 0xbc8f8f, 0xcd853f, // 茶系（明るめ）
    0xa9a9a9, 0xb0c4de, 0x9999cc  // グレー系（明るめ）
];

// 本タイプごとのカウンター
let hardcoverIndex = 0;
let technicalIndex = 0;
let softcoverIndex = 0;
let pocketIndex = 0;
let totalBooks = 0;

// 3面の本棚に本を配置
bookshelves.forEach((bookshelfInfo, wallIndex) => {
    // 各段ごとに本を配置
    for (let shelf = 0; shelf < shelfLevels; shelf++) {
        // 棚板の位置を計算
        const shelfY = -shelfHeight / 2 + (shelf * shelfHeight / shelfLevels);

        let currentX = -shelfWidth / 2 + 0.05; // 左端から開始

        // 棚の幅がいっぱいになるまで本を詰める
        while (true) {
            // 本のタイプをランダムに決定
            const rand = Math.random();
            let bookType, targetMesh, targetIndex;

            if (rand < 0.3) {
                // 30% ハードカバー
                bookType = 'hardcover';
                targetMesh = hardcoverBooks;
                targetIndex = hardcoverIndex++;
            } else if (rand < 0.7) {
                // 40% 技術書
                bookType = 'technical';
                targetMesh = technicalBooks;
                targetIndex = technicalIndex++;
            } else if (rand < 0.85) {
                // 15% ソフトカバー
                bookType = 'softcover';
                targetMesh = softcoverBooks;
                targetIndex = softcoverIndex++;
            } else {
                // 15% 文庫本
                bookType = 'pocket';
                targetMesh = pocketBooks;
                targetIndex = pocketIndex++;
            }

            // 本のサイズ（タイプ別）
            let bookThickness, bookHeight, bookDepth;

            if (bookType === 'hardcover') {
                // ハードカバー: しっかりした大きめの本
                bookThickness = 0.025 + Math.random() * 0.020; // 2.5cm～4.5cm
                bookHeight = 0.240 + Math.random() * 0.040; // 24cm～28cm
                bookDepth = 0.170 + Math.random() * 0.030; // 17cm～20cm
            } else if (bookType === 'technical') {
                // 技術書サイズ（232mm × 185mm）
                bookThickness = 0.020 + Math.random() * 0.015; // 2cm～3.5cm
                bookHeight = 0.232; // 23.2cm
                bookDepth = 0.185; // 18.5cm
            } else if (bookType === 'softcover') {
                // ソフトカバー: 中型
                bookThickness = 0.015 + Math.random() * 0.015; // 1.5cm～3cm
                bookHeight = 0.210 + Math.random() * 0.030; // 21cm～24cm
                bookDepth = 0.148; // 14.8cm（A6判）
            } else {
                // 文庫本サイズ
                bookThickness = 0.012 + Math.random() * 0.018; // 1.2cm～3cm
                bookHeight = 0.148; // 14.8cm（文庫本）
                bookDepth = 0.105; // 10.5cm
            }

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

            // ランダムな色を設定
            const randomColor = bookColors[Math.floor(Math.random() * bookColors.length)];
            color.setHex(randomColor);
            targetMesh.setColorAt(targetIndex, color);

            currentX += bookThickness; // 次の本の位置
            totalBooks++;
        }
    }

    console.log(`✓ ${bookshelfInfo.name}に配置完了`);
});

// 各タイプの未使用インスタンスを非表示
function hideUnusedInstances(mesh, usedCount) {
    for (let i = usedCount; i < MAX_INSTANCES; i++) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
}

hideUnusedInstances(hardcoverBooks, hardcoverIndex);
hideUnusedInstances(technicalBooks, technicalIndex);
hideUnusedInstances(softcoverBooks, softcoverIndex);
hideUnusedInstances(pocketBooks, pocketIndex);

hardcoverBooks.instanceMatrix.needsUpdate = true;
hardcoverBooks.instanceColor.needsUpdate = true;
technicalBooks.instanceMatrix.needsUpdate = true;
technicalBooks.instanceColor.needsUpdate = true;
softcoverBooks.instanceMatrix.needsUpdate = true;
softcoverBooks.instanceColor.needsUpdate = true;
pocketBooks.instanceMatrix.needsUpdate = true;
pocketBooks.instanceColor.needsUpdate = true;

// 実際に配置された本の数を表示
console.log(`\n📚 配置された本の数: ${totalBooks}冊`);
console.log(`  - ハードカバー: ${hardcoverIndex}冊`);
console.log(`  - 技術書: ${technicalIndex}冊`);
console.log(`  - ソフトカバー: ${softcoverIndex}冊`);
console.log(`  - 文庫本: ${pocketIndex}冊`);
console.log(`\n🏗️  3面の本棚（奥・左・右）× 8段 = 24セクション`);

scene.add(hardcoverBooks);
scene.add(technicalBooks);
scene.add(softcoverBooks);
scene.add(pocketBooks);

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
