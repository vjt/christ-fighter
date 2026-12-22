// What the bodies in 3D use of Three.js (src/render/figures/solid/). `tools/vendor/three.sh` makes src/vendor/three.js of it.
export {
  Bone, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NoToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, REVISION, Scene, ShadowMaterial, Skeleton, SkinnedMesh,
  SpotLight, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer,
} from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
