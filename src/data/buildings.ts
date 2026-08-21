import { Platform } from "react-native";

import {
  Building,
  Coordinate,
} from "../types/building";

interface BuildingApiResponse {
  id: string;
  name: string;
  abbreviation: string;
  description: string;
  longitude: number;
  latitude: number;
  categories: string[];
  accessible: boolean;
}

const API_HOST =
  Platform.OS === "android"
    ? "http://10.0.2.2:8080"
    : "http://localhost:8080";

const BUILDINGS_URL = `${API_HOST}/api/buildings`;

export async function fetchBuildings(): Promise<
  Building[]
> {
  const response = await fetch(BUILDINGS_URL);

  if (!response.ok) {
    throw new Error(
      `Building request failed with status ${response.status}`
    );
  }

  const apiBuildings =
    (await response.json()) as BuildingApiResponse[];

  return apiBuildings.map((building) => {
    const coordinate: Coordinate = [
      building.longitude,
      building.latitude,
    ];

    return {
      id: building.id,
      name: building.name,
      abbreviation: building.abbreviation,
      description: building.description,
      coordinate,
      categories: building.categories,
      accessible: building.accessible,
    };
  });
}