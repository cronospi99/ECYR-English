/* Every number that changes how the river FEELS. Metres, seconds, kilograms, radians. */

/** Fixed simulation step. The result never depends on the frame rate. */
export const STEP = 1 / 60;

export const TUNING = {
  /** Longest frame that is caught up with extra steps; anything longer just runs late. */
  maxFrame: 0.25,
  gravity: 9.81,

  raft: {
    mass: 700,
    /** Height of the raft's centre over the water when empty, and how much each person sinks it. */
    freeboard: 0.06,
    sink: 0.022,
    person: 75,
    /** Arcade: a person tilts the raft this many times more than in reality. */
    tilt: 1.7,
    /** 0 = bounces for ever, 1 = no bounce. */
    damping: 0.7,
    /** How firmly it follows its rail in the plane (1/s) and in yaw (1/s). */
    follow: 9,
    followYaw: 7,
    /** Lean when it speeds up or brakes, per m/s2, and its limit. */
    lean: 0.0045,
    leanMax: 0.1,
  },
  plank: {
    mass: 25,
    /** Buoyancy stiffness as a frequency (rad/s) and its damping ratio. */
    float: 10,
    damping: 0.45,
    freeboard: 0.02,
    /** How fast the water takes hold of a plank (1/s), and the top speed of a drifting one. */
    drag: 8,
    maxDrift: 8,
    /** Gentle turn towards its resting angle while it floats. */
    align: 14,
    spinDrag: 3.5,
  },
  rope: { mass: 1.5, waterDrag: 5, airDrag: 0.6 },
  sweep: {
    /** Speed of the strong current and how fast it takes the raft (1/s). */
    speed: 5.6,
    grab: 2.4,
    /** Spring and damper of the net, per kilogram of what hits it. */
    netSpring: 125,
    netDamping: 9,
  },
  /** Impacts reported per second, at most, and the shortest gap between two of the same kind. */
  impacts: { perSecond: 12, gap: 0.05 },
} as const;

/** Natural length of each event in seconds. Only the two film moments and the crossing, which is there to be watched, go over 1.2. */
export const DURATION = {
  bridgeFalls: 2.5, raftSwept: 2.5,
  untieRope: 1.2, planksDrift: 1.2, launchRaft: 0.6, cross: 6.4, tieRope: 1.1, untieGuide: 1.2, collectPlanks: 1.2,
  recoverRope: 1.0, fetchRaft: 1.2, reinforce: 1.1, untieRaft: 1.0,
} as const;
export type EventName = keyof typeof DURATION;
