import type { Coordinate } from "./building";

export interface RouteManeuver {
  type: number;
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  beginShapeIndex: number;
  endShapeIndex: number;
}

export interface WalkingRoute {
  coordinates: Coordinate[];
  distanceMeters: number;
  durationSeconds: number;
  maneuvers: RouteManeuver[];
}