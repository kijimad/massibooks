# 3Dモデルダウンロードガイド

## ダウンロード済み

### 家具モデル (Kenney Furniture Kit - CC0)
以下のモデルは **Kenney Furniture Kit (CC0)** から既にダウンロード済みです：
- `bed.glb` - ダブルベッド (23KB)
- `desk.glb` - デスク (15KB)
- `chair.glb` - デスクチェア (39KB)
- `door.glb` - ドア (15KB)

ライセンス: CC0（クレジット表記不要、商用利用可能）
出典: https://kenney.nl/assets/furniture-kit

### 人間モデル (Khronos glTF Sample Models)
- `human.glb` - CesiumMan (480KB)

ライセンス: Apache 2.0 / CC BY 4.0（商用利用可能）
出典: https://github.com/KhronosGroup/glTF-Sample-Models

---

## 参考: モデルダウンロード手順 (既にダウンロード済み)

### 1. ベッド (bed.glb)
- **サイズ目安**: 2m×1m
- **推奨サイト**:
  - Sketchfab: https://sketchfab.com/3d-models/bed-low-poly-d8b3b9f8c5f04d4a9c7e3b9f8c5f04d4
  - Poly Haven: https://polyhaven.com/models で "bed" を検索
  - Free3D: https://free3d.com/3d-models/bed

### 2. デスク (desk.glb)
- **サイズ目安**: 0.8m×0.6m
- **推奨サイト**:
  - Sketchfab: https://sketchfab.com/tags/desk で "free downloadable" フィルター
  - CGTrader: https://www.cgtrader.com/free-3d-models/furniture/table/desk

### 3. 椅子 (chair.glb)
- **サイズ目安**: 0.4m×0.4m
- **推奨サイト**:
  - Sketchfab: https://sketchfab.com/tags/chair
  - Poly Haven: https://polyhaven.com/models

### 4. ドア (door.glb)
- **サイズ目安**: 2m×0.8m
- **推奨サイト**:
  - Sketchfab: https://sketchfab.com/tags/door
  - Free3D: https://free3d.com/3d-models/door

### 5. 人間のシルエット (human.glb)
- **サイズ目安**: 身長1.7m
- **推奨サイト**:
  - Mixamo: https://www.mixamo.com/ (Tポーズモデル)
  - Sketchfab: https://sketchfab.com/tags/human で "T-pose" 検索

## スケール調整

モデルのサイズが合わない場合は、`main.js`の各ローダーで`scale.set()`を調整：
```javascript
bed.scale.set(0.5, 0.5, 0.5); // 50%に縮小
```
