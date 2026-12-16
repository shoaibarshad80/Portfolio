import * as THREE from "three";

/* Shared materials for the sleek silver android: created once, reused everywhere.
   Polished silver shell, graphite joints, green energy lines. */

/** HDR glow colour (>1) so bloom picks it up; clamps nicely without bloom. */
const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

export const M = {
  silver: new THREE.MeshPhysicalMaterial({ color: "#e8eeeb", roughness: 0.26, metalness: 0.88, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
  face: new THREE.MeshPhysicalMaterial({ color: "#c4ccc8", roughness: 0.2, metalness: 0.9, clearcoat: 1, clearcoatRoughness: 0.06 }),
  graphite: new THREE.MeshPhysicalMaterial({ color: "#2a302e", roughness: 0.3, metalness: 0.9, clearcoat: 0.5 }),
  joint: new THREE.MeshStandardMaterial({ color: "#141917", roughness: 0.22, metalness: 1 }),
  chrome: new THREE.MeshStandardMaterial({ color: "#c3ccc8", roughness: 0.08, metalness: 1 }),
  socket: new THREE.MeshPhysicalMaterial({ color: "#050807", roughness: 0.05, metalness: 0.6, clearcoat: 1 }),
  glow: new THREE.MeshBasicMaterial({ color: hdr("#4ade80", 2.2), toneMapped: false }),
  seam: new THREE.MeshBasicMaterial({ color: hdr("#22c55e", 1.6), toneMapped: false }),
  deskTop: new THREE.MeshPhysicalMaterial({ color: "#0d1210", roughness: 0.2, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.1 }),
  deskFrame: new THREE.MeshStandardMaterial({ color: "#1b2220", roughness: 0.3, metalness: 0.9 }),
  chair: new THREE.MeshStandardMaterial({ color: "#121715", roughness: 0.55, metalness: 0.4 }),
  wall: new THREE.MeshStandardMaterial({ color: "#0a100d", roughness: 0.85, metalness: 0.1 }),
  floor: new THREE.MeshStandardMaterial({ color: "#070b09", roughness: 0.32, metalness: 0.55 }),
  cable: new THREE.MeshStandardMaterial({ color: "#0b0f0d", roughness: 0.6, metalness: 0.2 }),
  pcb: new THREE.MeshStandardMaterial({ color: "#0b3a22", roughness: 0.5, metalness: 0.3 }),
  glowTeal: new THREE.MeshBasicMaterial({ color: hdr("#2dd4bf", 1.8), toneMapped: false }),
};

// Eyes / core get their own materials: they flare when the robot reacts
export const EYE_BASE = hdr("#4ade80", 2.4);
export const EYE_HOT = hdr("#eafff1", 3.2);
export const eyeMat = new THREE.MeshBasicMaterial({ color: EYE_BASE.clone(), toneMapped: false });
export const coreMat = new THREE.MeshBasicMaterial({ color: EYE_BASE.clone(), toneMapped: false });

// Keyboard keys: per-instance colour lights the pressed key
export const keyMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
export const KEY_BASE = new THREE.Color("#000000");
export const KEY_LIT = hdr("#4ade80", 2.2);
