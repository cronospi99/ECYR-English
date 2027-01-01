/* The ways a load takes when it leaves the tower: out to sea, or home to the city. */
import * as THREE from 'three';

const curve = (list: readonly (readonly [number, number, number])[], t = 0.5) => new THREE.CatmullRomCurve3(list.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', t);
/** Through the outer gate and away to the right, in sight all the time. Heights are those of the middle of the gate. */
export const AWAY = curve([[0, 2.5, 0], [1.1, 2.45, -1.1], [2.78, 2.35, -2.98], [4.7, 2.4, -4.0], [8.2, 2.75, -3.4], [12.5, 3.1, -2.1], [17, 3.5, -1.3], [24, 3.9, -0.8]]);
/** Crates: under the head of the gate one behind the other, then up to the net. `to` = place of each one there. */
export const towed = (from: THREE.Vector3, to: THREE.Vector3) => new THREE.CatmullRomCurve3([from, new THREE.Vector3(1.5, 3.9, -1.55), new THREE.Vector3(2.78, 3.45, -2.98), new THREE.Vector3(4.6, 3.75, -3.9), new THREE.Vector3((4.6 + to.x) / 2 + 0.6, 4.7, (to.z - 3.9) / 2 - 0.3), to], false, 'catmullrom', 0.5);
/** Without a net: the same way out and on with the current, up and far to the right. */
export const swept = (from: THREE.Vector3, k: number) => new THREE.CatmullRomCurve3([from, new THREE.Vector3(1.5, 3.9, -1.55), new THREE.Vector3(2.78, 3.45, -2.98), new THREE.Vector3(4.8, 3.8, -3.9), new THREE.Vector3(8.2 + (k % 3) * 0.5, 4.5 + (k % 2) * 0.4, -3.2 + (k % 3) * 0.5), new THREE.Vector3(12.5 + (k % 2) * 0.8, 4.9 - (k % 3) * 0.35, -2.4 + (k % 2) * 1.2), new THREE.Vector3(18 + (k % 3), 5.1, -1.6 + (k % 2)), new THREE.Vector3(26, 5.1, -1)], false, 'catmullrom', 0.5);
/** With too little air: out of the gate and down to the sand, bow first. */
export const SUNK = curve([[0, 2.5, 0], [1.1, 2.45, -1.1], [2.78, 2.35, -2.98], [4.7, 2.35, -4.0], [6.9, 2.1, -3.7], [8.9, 1.45, -3.0], [10.1, 1.25, -2.6]]);
/** On the rails, through the inner gate to the hall. */
export const HOME = curve([[0, 0, 0], [-1.1, 0, -1.15], [-2.78, 0, -2.98], [-4.3, 0, -4.0], [-6.2, 0, -4.15], [-8.8, 0, -3.6], [-11.3, 0, -2.9]]);
