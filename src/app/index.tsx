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

const OPEN_FREE_MAP_STYLE =
  "https://tiles.openfreemap.org/styles/liberty";

const TOWSON_CENTER: [number, number] = [
  -76.6107,
  39.3939,
];

const COOK_LIBRARY: [number, number] = [
  -76.6083,
  39.3942,
];

export default function HomeScreen() {
  const [showCookLibrary, setShowCookLibrary] =
    useState(false);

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

      <ViewAnnotation
  id="cook-library"
  lngLat={COOK_LIBRARY}
  anchor="bottom"
  selected={showCookLibrary}
  onPress={() => {
    console.log("Cook Library pressed");
    setShowCookLibrary(true);
  }}
>
  <View style={styles.marker}>
    <Text style={styles.markerText}>CK</Text>
    <View style={styles.markerPoint} />
  </View>
</ViewAnnotation>
      </Map>

      {showCookLibrary && (
        <View style={styles.buildingCard}>
          <View style={styles.cardHeader}>
            <View style={styles.headingContainer}>
              <Text style={styles.buildingName}>
                Albert S. Cook Library
              </Text>

              <Text style={styles.category}>
                Library • Study
              </Text>
            </View>

            <Pressable
              accessibilityLabel="Close building information"
              onPress={() => setShowCookLibrary(false)}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>

          <Text style={styles.description}>
            Towson University&apos;s main library, with
            study spaces, computers, research services,
            and academic resources.
          </Text>

          <View style={styles.accessibilityBox}>
            <Text style={styles.accessibilityText}>
              Accessible entrance information available
            </Text>
          </View>

          <Pressable
            onPress={() =>
              console.log("Navigate to Cook Library")
            }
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
    elevation: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  headingContainer: {
    flex: 1,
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