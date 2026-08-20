export type Coordinate = [
  longitude: number,
  latitude: number
];

export interface Building {
  id: string;
  name: string;
  abbreviation: string;
  description: string;
  coordinate: Coordinate;
  categories: string[];
  accessible: boolean;
}