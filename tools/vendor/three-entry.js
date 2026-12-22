// What the trial page uses of Three.js. `tools/vendor/three.sh` makes trial/vendor/three.js of it.
export {
  Bone, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, Matrix4, Mesh, NoToneMapping,
  Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, REVISION, Scene, ShadowMaterial, Skeleton, SkinnedMesh,
  SpotLight, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
