/* The ways a load takes when it leaves the tower: out to sea, or home to the city. */
import * as THREE from 'three';

const curve = (list: readonly (readonly [number, number, number])[], t = 0.5) => new THREE.CatmullRomCurve3(list.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', t);
/** Through the outer gate and away to the right, in sight all the time. Heights are those of the middle of the gate. */
export const AWAY = curve([[0, 2.5, 0], [1.1, 2.45, -1.1], [2.78, 2.35, -2.98], [4.7, 2.4, -4.0], [8.2, 2.75, -3.4], [12.5, 3.1, -2.1], [17, 3.5, -1.3], [24, 3.9, -0.8]]);
/** On the rails, through the inner gate to the hall. */
export const HOME = curve([[0, 0, 0], [-1.1, 0, -1.15], [-2.78, 0, -2.98], [-4.3, 0, -4.0], [-6.2, 0, -4.15], [-8.8, 0, -3.5], [-10.6, 0, -3.0]]);
