import {
  Camera,
  Map,
  ViewAnnotation,
  type CameraRef,
} from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { fetchBuildings } from "../data/buildings";
import {
  Building,
  Coordinate,
} from "../types/building";

const OPEN_FREE_MAP_STYLE =
  "https://tiles.openfreemap.org/styles/liberty";

const TOWSON_CENTER: Coordinate = [
  -76.6107,
  39.3939,
];

export default function HomeScreen() {
  const cameraRef = useRef<CameraRef>(null);

  const [buildings, setBuildings] = useState<
    Building[]
  >([]);

  const [selectedBuilding, setSelectedBuilding] =
    useState<Building | null>(null);

  const [searchQuery, setSearchQuery] = useState("");

  const [userCoordinate, setUserCoordinate] =
    useState<Coordinate | null>(null);

  const [isLocating, setIsLocating] =
    useState(false);

  const [isLoadingBuildings, setIsLoadingBuildings] =
    useState(true);

  const [buildingError, setBuildingError] = useState<
    string | null
  >(null);

  const loadBuildings = useCallback(async () => {
    try {
      setIsLoadingBuildings(true);
      setBuildingError(null);

      const loadedBuildings = await fetchBuildings();

      setBuildings(loadedBuildings);
    } catch (error) {
      console.error("Unable to load buildings:", error);

      setBuildingError(
        "The campus buildings could not be loaded. Make sure the backend is running."
      );
    } finally {
      setIsLoadingBuildings(false);
    }
  }, []);

  useEffect(() => {
    void loadBuildings();
  }, [loadBuildings]);

  const filteredBuildings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return [];
    }

    return buildings.filter((building) => {
      const nameMatches = building.name
        .toLowerCase()
        .includes(query);

      const abbreviationMatches = building.abbreviation
        .toLowerCase()
        .includes(query);

      const categoryMatches = building.categories.some(
        (category) =>
          category.toLowerCase().includes(query)
      );

      return (
        nameMatches ||
        abbreviationMatches ||
        categoryMatches
      );
    });
  }, [buildings, searchQuery]);

  function selectBuilding(building: Building) {
    setSelectedBuilding(building);
    setSearchQuery("");

    cameraRef.current?.easeTo({
      center: building.coordinate,
      zoom: 17,
      duration: 900,
    });
  }

  function clearSearch() {
    setSearchQuery("");
  }

  async function moveToUserLocation() {
    try {
      setIsLocating(true);

      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        Alert.alert(
          "Location permission required",
          "Allow location access to display your position on the campus map."
        );

        return;
      }

      const location =
        await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

      const coordinate: Coordinate = [
        location.coords.longitude,
        location.coords.latitude,
      ];

      setUserCoordinate(coordinate);
      setSelectedBuilding(null);
      setSearchQuery("");

      cameraRef.current?.easeTo({
        center: coordinate,
        zoom: 17,
        duration: 900,
      });
    } catch (error) {
      console.error(
        "Unable to determine location:",
        error
      );

      Alert.alert(
        "Unable to find your location",
        "Make sure location services are enabled and try again."
      );
    } finally {
      setIsLocating(false);
    }
  }

  return (
    <View style={styles.container}>
      <Map
        mapStyle={OPEN_FREE_MAP_STYLE}
        style={styles.map}
      >
        <Camera
          ref={cameraRef}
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
            onPress={() => selectBuilding(building)}
          >
            <View
              style={[
                styles.marker,
                selectedBuilding?.id === building.id &&
                  styles.selectedMarker,
              ]}
            >
              <Text
                style={[
                  styles.markerText,
                  selectedBuilding?.id === building.id &&
                    styles.selectedMarkerText,
                ]}
              >
                {building.abbreviation}
              </Text>

              <View
                style={[
                  styles.markerPoint,
                  selectedBuilding?.id === building.id &&
                    styles.selectedMarkerPoint,
                ]}
              />
            </View>
          </ViewAnnotation>
        ))}

        {userCoordinate && (
          <ViewAnnotation
            id="current-user-location"
            lngLat={userCoordinate}
            anchor="center"
          >
            <View style={styles.userLocationOuter}>
              <View style={styles.userLocationInner} />
            </View>
          </ViewAnnotation>
        )}
      </Map>

      <SafeAreaView
        pointerEvents="box-none"
        style={styles.overlay}
      >
        <View style={styles.searchContainer}>
          <Text style={styles.screenTitle}>
            Explore Towson
          </Text>

          <View style={styles.searchInputContainer}>
            <Text style={styles.searchIcon}>⌕</Text>

            <TextInput
              accessibilityLabel="Search campus buildings"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isLoadingBuildings}
              onChangeText={setSearchQuery}
              placeholder={
                isLoadingBuildings
                  ? "Loading campus buildings..."
                  : "Search buildings or services"
              }
              placeholderTextColor="#718096"
              returnKeyType="search"
              style={styles.searchInput}
              value={searchQuery}
            />

            {searchQuery.length > 0 && (
              <Pressable
                accessibilityLabel="Clear search"
                onPress={clearSearch}
                style={styles.clearSearchButton}
              >
                <Text style={styles.clearSearchText}>
                  ×
                </Text>
              </Pressable>
            )}

            {isLoadingBuildings && (
              <ActivityIndicator
                color="#C88700"
                size="small"
              />
            )}
          </View>

          {buildingError && (
            <View style={styles.errorContainer}>
              <View style={styles.errorInformation}>
                <Text style={styles.errorTitle}>
                  Buildings unavailable
                </Text>

                <Text style={styles.errorText}>
                  {buildingError}
                </Text>
              </View>

              <Pressable
                accessibilityLabel="Retry loading buildings"
                onPress={() => {
                  void loadBuildings();
                }}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>
                  Retry
                </Text>
              </Pressable>
            </View>
          )}

          {searchQuery.trim().length > 0 &&
            !buildingError && (
              <View style={styles.searchResults}>
                {filteredBuildings.map((building) => (
                  <Pressable
                    key={building.id}
                    onPress={() =>
                      selectBuilding(building)
                    }
                    style={({ pressed }) => [
                      styles.searchResult,
                      pressed &&
                        styles.pressedSearchResult,
                    ]}
                  >
                    <View style={styles.resultBadge}>
                      <Text
                        style={styles.resultBadgeText}
                      >
                        {building.abbreviation}
                      </Text>
                    </View>

                    <View
                      style={styles.resultInformation}
                    >
                      <Text style={styles.resultName}>
                        {building.name}
                      </Text>

                      <Text
                        style={styles.resultCategories}
                      >
                        {building.categories.join(" • ")}
                      </Text>
                    </View>
                  </Pressable>
                ))}

                {filteredBuildings.length === 0 && (
                  <View
                    style={styles.noResultsContainer}
                  >
                    <Text style={styles.noResultsTitle}>
                      No buildings found
                    </Text>

                    <Text style={styles.noResultsText}>
                      Try a building name,
                      abbreviation, or category.
                    </Text>
                  </View>
                )}
              </View>
            )}
        </View>
      </SafeAreaView>

      <Pressable
        accessibilityLabel="Move map to my location"
        disabled={isLocating}
        onPress={moveToUserLocation}
        style={({ pressed }) => [
          styles.locationButton,
          pressed && styles.pressedLocationButton,
          isLocating && styles.disabledLocationButton,
        ]}
      >
        {isLocating ? (
          <ActivityIndicator
            color="#151F33"
            size="small"
          />
        ) : (
          <Text style={styles.locationButtonText}>
            ◎
          </Text>
        )}
      </Pressable>

      {selectedBuilding && (
        <View style={styles.buildingCard}>
          <View style={styles.cardHandle} />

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
            style={({ pressed }) => [
              styles.navigateButton,
              pressed && styles.pressedNavigateButton,
            ]}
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

  overlay: {
    ...StyleSheet.absoluteFill,
  },

  searchContainer: {
    marginHorizontal: 16,
    marginTop: 8,
  },

  screenTitle: {
    marginBottom: 10,
    color: "#151F33",
    fontSize: 28,
    fontWeight: "800",
  },

  searchInputContainer: {
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 6,
  },

  searchIcon: {
    marginRight: 9,
    color: "#4A5568",
    fontSize: 24,
    fontWeight: "600",
  },

  searchInput: {
    flex: 1,
    height: "100%",
    color: "#151F33",
    fontSize: 16,
  },

  clearSearchButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: "#EDF2F7",
  },

  clearSearchText: {
    color: "#4A5568",
    fontSize: 23,
    lineHeight: 25,
  },

  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#FFF3E0",
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
  },

  errorInformation: {
    flex: 1,
    paddingRight: 10,
  },

  errorTitle: {
    color: "#8A4B00",
    fontSize: 14,
    fontWeight: "800",
  },

  errorText: {
    marginTop: 3,
    color: "#9A5A00",
    fontSize: 12,
    lineHeight: 17,
  },

  retryButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: "#FFB81C",
  },

  retryButtonText: {
    color: "#151F33",
    fontSize: 13,
    fontWeight: "800",
  },

  searchResults: {
    maxHeight: 300,
    marginTop: 8,
    padding: 8,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 6,
  },

  searchResult: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 13,
  },

  pressedSearchResult: {
    backgroundColor: "#F7FAFC",
  },

  resultBadge: {
    minWidth: 44,
    height: 44,
    paddingHorizontal: 7,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "#FFF1CC",
  },

  resultBadgeText: {
    color: "#151F33",
    fontSize: 12,
    fontWeight: "900",
  },

  resultInformation: {
    flex: 1,
    marginLeft: 12,
  },

  resultName: {
    color: "#151F33",
    fontSize: 15,
    fontWeight: "700",
  },

  resultCategories: {
    marginTop: 3,
    color: "#718096",
    fontSize: 13,
  },

  noResultsContainer: {
    padding: 18,
    alignItems: "center",
  },

  noResultsTitle: {
    color: "#151F33",
    fontSize: 15,
    fontWeight: "700",
  },

  noResultsText: {
    marginTop: 5,
    color: "#718096",
    fontSize: 13,
    textAlign: "center",
  },

  locationButton: {
    position: "absolute",
    top: 175,
    right: 16,
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 7,
  },

  pressedLocationButton: {
    backgroundColor: "#F7FAFC",
  },

  disabledLocationButton: {
    opacity: 0.7,
  },

  locationButtonText: {
    color: "#151F33",
    fontSize: 31,
    fontWeight: "700",
    lineHeight: 33,
  },

  userLocationOuter: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "rgba(32, 138, 239, 0.25)",
  },

  userLocationInner: {
    width: 16,
    height: 16,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    borderRadius: 8,
    backgroundColor: "#208AEF",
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

  selectedMarker: {
    backgroundColor: "#151F33",
    transform: [{ scale: 1.12 }],
  },

  markerText: {
    color: "#151F33",
    fontSize: 13,
    fontWeight: "900",
  },

  selectedMarkerText: {
    color: "#FFFFFF",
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

  selectedMarkerPoint: {
    backgroundColor: "#151F33",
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

  cardHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    marginBottom: 16,
    borderRadius: 3,
    backgroundColor: "#CBD5E0",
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

  pressedNavigateButton: {
    backgroundColor: "#E5A400",
  },

  navigateText: {
    color: "#151F33",
    fontSize: 16,
    fontWeight: "800",
  },
});