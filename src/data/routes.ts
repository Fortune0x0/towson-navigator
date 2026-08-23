import { Platform } from "react-native";

import type { Coordinate } from "../types/building";
import type {
  RouteManeuver,
  WalkingRoute,
} from "../types/route";

const API_BASE_URL =
  Platform.OS === "android"
    ? "http://10.0.2.2:8080"
    : "http://localhost:8080";

interface WalkingRouteApiResponse {
  coordinates: number[][];
  distanceMeters: number;
  durationSeconds: number;
  maneuvers?: RouteManeuver[];
}

export async function fetchWalkingRoute(
  startCoordinate: Coordinate,
  endCoordinate: Coordinate
): Promise<WalkingRoute> {
  const [startLongitude, startLatitude] =
    startCoordinate;

  const [endLongitude, endLatitude] = endCoordinate;

  const query = new URLSearchParams({
    startLatitude: String(startLatitude),
    startLongitude: String(startLongitude),
    endLatitude: String(endLatitude),
    endLongitude: String(endLongitude),
  });

  const response = await fetch(
    `${API_BASE_URL}/api/routes/walking?${query.toString()}`
  );

  if (!response.ok) {
    throw new Error(
      `Walking route request failed with status ${response.status}.`
    );
  }

  const route =
    (await response.json()) as WalkingRouteApiResponse;

  if (
    !Array.isArray(route.coordinates) ||
    route.coordinates.length < 2 ||
    !Number.isFinite(route.distanceMeters) ||
    !Number.isFinite(route.durationSeconds)
  ) {
    throw new Error(
      "The backend returned an invalid walking route."
    );
  }

  const coordinates: Coordinate[] =
    route.coordinates.map((coordinate) => {
      if (
        !Array.isArray(coordinate) ||
        coordinate.length < 2 ||
        !Number.isFinite(coordinate[0]) ||
        !Number.isFinite(coordinate[1])
      ) {
        throw new Error(
          "The route contains an invalid coordinate."
        );
      }

      return [coordinate[0], coordinate[1]];
    });

  const maneuvers = Array.isArray(route.maneuvers)
    ? route.maneuvers.filter(isValidManeuver)
    : [];

  return {
    coordinates,
    distanceMeters: route.distanceMeters,
    durationSeconds: route.durationSeconds,
    maneuvers,
  };
}

function isValidManeuver(
  maneuver: RouteManeuver
): boolean {
  return (
    maneuver !== null &&
    typeof maneuver === "object" &&
    Number.isFinite(maneuver.type) &&
    typeof maneuver.instruction === "string" &&
    Number.isFinite(maneuver.distanceMeters) &&
    Number.isFinite(maneuver.durationSeconds) &&
    Number.isFinite(maneuver.beginShapeIndex) &&
    Number.isFinite(maneuver.endShapeIndex)
  );
}

export function formatWalkingDistance(
  distanceMeters: number
): string {
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }

  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export function formatWalkingDuration(
  durationSeconds: number
): string {
  const minutes = Math.max(
    1,
    Math.round(durationSeconds / 60)
  );

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0) {
    return `${hours} hr`;
  }

  return `${hours} hr ${remainingMinutes} min`;
}