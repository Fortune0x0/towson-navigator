import { Platform } from 'react-native';

import type { Coordinate } from '../types/building';
import type { WalkingRoute } from '../types/route';

const API_BASE_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:8080'
    : 'http://localhost:8080';

interface WalkingRouteApiResponse {
  coordinates: number[][];
  distanceMeters: number;
  durationSeconds: number;
}

export async function fetchWalkingRoute(
  startCoordinate: Coordinate,
  endCoordinate: Coordinate
): Promise<WalkingRoute> {
  const [startLongitude, startLatitude] =
    startCoordinate;

  const [endLongitude, endLatitude] =
    endCoordinate;

  const url =
    `${API_BASE_URL}/api/routes/walking` +
    `?startLatitude=${startLatitude}` +
    `&startLongitude=${startLongitude}` +
    `&endLatitude=${endLatitude}` +
    `&endLongitude=${endLongitude}`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Unable to calculate walking route. Status: ${response.status}`
    );
  }

  const data: WalkingRouteApiResponse =
    await response.json();

  const coordinates: Coordinate[] =
    data.coordinates.map((coordinate) => {
      if (coordinate.length < 2) {
        throw new Error(
          'The routing API returned an invalid coordinate.'
        );
      }

      return [
        coordinate[0],
        coordinate[1],
      ];
    });

  if (coordinates.length === 0) {
    throw new Error(
      'The routing API returned an empty route.'
    );
  }

  return {
    coordinates,
    distanceMeters: data.distanceMeters,
    durationSeconds: data.durationSeconds,
  };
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
  const totalMinutes = Math.max(
    1,
    Math.ceil(durationSeconds / 60)
  );

  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;

  if (remainingMinutes === 0) {
    return `${hours} hr`;
  }

  return `${hours} hr ${remainingMinutes} min`;
}