import {
  Camera,
  Map,
  ViewAnnotation,
} from "@maplibre/maplibre-react-native";
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { buildings } from "../data/buildings";
import { Building } from "../types/building";

const OPEN_FREE_MAP_STYLE =
  "https://tiles.openfreemap.org/styles/liberty";

const TOWSON_CENTER: [number, number] = [
  -76.6107,
  39.3939,
];

export default function HomeScreen() {
  const [selectedBuilding, setSelectedBuilding] =
    useState<Building | null>(null);

  return (
    <View style={styles.container}>
      <Map
        mapStyle={OPEN_FREE_MAP_STYLE}
        style={styles.map}
      >
        <Camera
          initialViewState={{
            center: TOWSON_CENTER,
            zoom: 15.5,
          }}
        />

        {buildings.map((building) => (
          <ViewAnnotation
            id={building.id}
            key={building.id}
            lngLat={building.coordinate}
            anchor="bottom"
            selected={selectedBuilding?.id === building.id}
            onPress={() => {
              console.log(`${building.name} pressed`);
              setSelectedBuilding(building);
            }}
          >
            <View style={styles.marker}>
              <Text style={styles.markerText}>
                {building.abbreviation}
              </Text>

              <View style={styles.markerPoint} />
            </View>
          </ViewAnnotation>
        ))}
      </Map>

      {selectedBuilding && (
        <View style={styles.buildingCard}>
          <View style={styles.cardHeader}>
            <View style={styles.headingContainer}>
              <Text style={styles.buildingName}>
                {selectedBuilding.name}
              </Text>

              <Text style={styles.category}>
                {selectedBuilding.categories.join(" • ")}
              </Text>
            </View>

            <Pressable
              accessibilityLabel="Close building information"
              onPress={() => setSelectedBuilding(null)}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>

          <Text style={styles.description}>
            {selectedBuilding.description}
          </Text>

          <View
            style={[
              styles.accessibilityBox,
              !selectedBuilding.accessible &&
                styles.accessibilityUnavailableBox,
            ]}
          >
            <Text
              style={[
                styles.accessibilityText,
                !selectedBuilding.accessible &&
                  styles.accessibilityUnavailableText,
              ]}
            >
              {selectedBuilding.accessible
                ? "Accessible entrance information available"
                : "Accessibility information unavailable"}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              console.log(
                `Navigate to ${selectedBuilding.name}`
              );
            }}
            style={styles.navigateButton}
          >
            <Text style={styles.navigateText}>
              Navigate here
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  map: {
    flex: 1,
  },

  marker: {
    position: "relative",
    minWidth: 48,
    height: 48,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    borderRadius: 24,
    backgroundColor: "#FFB81C",
    elevation: 7,
  },

  markerText: {
    color: "#151F33",
    fontSize: 13,
    fontWeight: "900",
  },

  markerPoint: {
    position: "absolute",
    bottom: -7,
    width: 14,
    height: 14,
    backgroundColor: "#FFB81C",
    transform: [{ rotate: "45deg" }],
    zIndex: -1,
  },

  buildingCard: {
    position: "absolute",
    right: 14,
    bottom: 20,
    left: 14,
    padding: 20,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: -4,
    },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 12,
  },

  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  headingContainer: {
    flex: 1,
    paddingRight: 12,
  },

  buildingName: {
    color: "#151F33",
    fontSize: 21,
    fontWeight: "800",
  },

  category: {
    marginTop: 4,
    color: "#C88700",
    fontSize: 13,
    fontWeight: "700",
  },

  closeButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: "#EDF2F7",
  },

  closeText: {
    color: "#151F33",
    fontSize: 25,
    lineHeight: 27,
  },

  description: {
    marginTop: 14,
    color: "#4A5568",
    fontSize: 14,
    lineHeight: 21,
  },

  accessibilityBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#E8F5EE",
  },

  accessibilityText: {
    color: "#236B48",
    fontSize: 13,
    fontWeight: "600",
  },

  accessibilityUnavailableBox: {
    backgroundColor: "#FFF3E0",
  },

  accessibilityUnavailableText: {
    color: "#9A5A00",
  },

  navigateButton: {
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    borderRadius: 15,
    backgroundColor: "#FFB81C",
  },

  navigateText: {
    color: "#151F33",
    fontSize: 16,
    fontWeight: "800",
  },
});