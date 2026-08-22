import { Coordinate } from './building';

export interface WalkingRoute {
  coordinates: Coordinate[];
  distanceMeters: number;
  durationSeconds: number;
}