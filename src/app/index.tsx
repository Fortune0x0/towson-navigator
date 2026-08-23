import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  ViewAnnotation,
  type CameraRef,
} from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import * as Speech from "expo-speech";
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
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { fetchBuildings } from "../data/buildings";
import {
  fetchWalkingRoute,
  formatWalkingDistance,
  formatWalkingDuration,
} from "../data/routes";
import type {
  Building,
  Coordinate,
} from "../types/building";
import type { WalkingRoute } from "../types/route";

const OPEN_FREE_MAP_STYLE =
  "https://tiles.openfreemap.org/styles/liberty";

const TOWSON_CENTER: Coordinate = [
  -76.6107,
  39.3939,
];

const ARRIVAL_DISTANCE_METERS = 15;
const OFF_ROUTE_DISTANCE_METERS = 35;
const REROUTE_COOLDOWN_MILLISECONDS = 15_000;

export default function HomeScreen() {
  const cameraRef = useRef<CameraRef>(null);
  const locationSubscriptionRef =
    useRef<Location.LocationSubscription | null>(null);
  const headingSubscriptionRef =
    useRef<Location.LocationSubscription | null>(null);
  const headingRef = useRef(0);
  const currentCoordinateRef = useRef<Coordinate | null>(
    null
  );
  const walkingRouteRef = useRef<WalkingRoute | null>(null);
  const routeDestinationRef = useRef<Building | null>(null);
  const isReroutingRef = useRef(false);
  const lastRerouteTimeRef = useRef(0);
  const hasArrivedRef = useRef(false);
  const voiceGuidanceEnabledRef = useRef(true);
  const lastSpokenManeuverKeyRef = useRef<
    string | null
  >(null);

  const [buildings, setBuildings] = useState<Building[]>(
    []
  );

  const [selectedBuilding, setSelectedBuilding] =
    useState<Building | null>(null);

  const [routeDestination, setRouteDestination] =
    useState<Building | null>(null);

  const [walkingRoute, setWalkingRoute] =
    useState<WalkingRoute | null>(null);

  const [searchQuery, setSearchQuery] = useState("");

  const [userCoordinate, setUserCoordinate] =
    useState<Coordinate | null>(null);

  const [isLocating, setIsLocating] = useState(false);
  const [isRouting, setIsRouting] = useState(false);
  const [showDirections, setShowDirections] =
    useState(false);
  const [isGuidanceActive, setIsGuidanceActive] =
    useState(false);
  const [activeManeuverIndex, setActiveManeuverIndex] =
    useState(0);
  const [distanceToManeuver, setDistanceToManeuver] =
    useState(0);
  const [isRerouting, setIsRerouting] = useState(false);
  const [voiceGuidanceEnabled, setVoiceGuidanceEnabled] =
    useState(true);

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

  useEffect(() => {
    return () => {
      locationSubscriptionRef.current?.remove();
      headingSubscriptionRef.current?.remove();
      void Speech.stop();
    };
  }, []);

  useEffect(() => {
    walkingRouteRef.current = walkingRoute;
  }, [walkingRoute]);

  useEffect(() => {
    routeDestinationRef.current = routeDestination;
  }, [routeDestination]);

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

  const routeShape = useMemo(() => {
    if (!walkingRoute) {
      return null;
    }

    return {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates: walkingRoute.coordinates,
      },
    };
  }, [walkingRoute]);

  const activeManeuver =
    walkingRoute?.maneuvers[activeManeuverIndex] ?? null;

  useEffect(() => {
    if (
      !isGuidanceActive ||
      !voiceGuidanceEnabled ||
      !activeManeuver ||
      isRerouting
    ) {
      return;
    }

    const maneuverKey = `${activeManeuver.beginShapeIndex}-${activeManeuver.endShapeIndex}-${activeManeuver.instruction}`;

    if (
      lastSpokenManeuverKeyRef.current === maneuverKey
    ) {
      return;
    }

    lastSpokenManeuverKeyRef.current = maneuverKey;
    speakInstruction(activeManeuver.instruction);
  }, [
    activeManeuver,
    isGuidanceActive,
    isRerouting,
    voiceGuidanceEnabled,
  ]);

  function selectBuilding(building: Building) {
    stopGuidance();
    setWalkingRoute(null);
    setRouteDestination(null);
    setShowDirections(false);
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

  async function requestCurrentCoordinate(): Promise<
    Coordinate | null
  > {
    const permission =
      await Location.requestForegroundPermissionsAsync();

    if (permission.status !== "granted") {
      Alert.alert(
        "Location permission required",
        "Allow location access to display your position and calculate a walking route."
      );

      return null;
    }

    const location =
      await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

    return [
      location.coords.longitude,
      location.coords.latitude,
    ];
  }

  async function moveToUserLocation() {
    try {
      setIsLocating(true);

      const coordinate =
        await requestCurrentCoordinate();

      if (!coordinate) {
        return;
      }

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

  function fitCameraToRoute(
  coordinates: Coordinate[]
) {
  if (coordinates.length === 0) {
    return;
  }

  let minimumLongitude = coordinates[0][0];
  let maximumLongitude = coordinates[0][0];
  let minimumLatitude = coordinates[0][1];
  let maximumLatitude = coordinates[0][1];

  for (const [longitude, latitude] of coordinates) {
    minimumLongitude = Math.min(
      minimumLongitude,
      longitude
    );

    maximumLongitude = Math.max(
      maximumLongitude,
      longitude
    );

    minimumLatitude = Math.min(
      minimumLatitude,
      latitude
    );

    maximumLatitude = Math.max(
      maximumLatitude,
      latitude
    );
  }

  setTimeout(() => {
    cameraRef.current?.fitBounds(
      [
        minimumLongitude,
        minimumLatitude,
        maximumLongitude,
        maximumLatitude,
      ],
      {
        padding: {
          top: 130,
          right: 45,
          bottom: 230,
          left: 45,
        },
        duration: 900,
      }
    );
  }, 100);
}

  async function startWalkingRoute() {
    if (!selectedBuilding) {
      return;
    }

    const destination = selectedBuilding;

    try {
      setIsRouting(true);

      let startCoordinate = userCoordinate;

      if (!startCoordinate) {
        startCoordinate =
          await requestCurrentCoordinate();

        if (!startCoordinate) {
          return;
        }

        setUserCoordinate(startCoordinate);
      }

      const route = await fetchWalkingRoute(
        startCoordinate,
        destination.coordinate
      );

      setWalkingRoute(route);
      setRouteDestination(destination);
      setShowDirections(false);
      setSelectedBuilding(null);
      setSearchQuery("");

      fitCameraToRoute(route.coordinates);
    } catch (error) {
      console.error(
        "Unable to calculate walking route:",
        error
      );

      Alert.alert(
        "Unable to calculate route",
        "Make sure the backend is running and that your device has an internet connection."
      );
    } finally {
      setIsRouting(false);
    }
  }

  function cancelWalkingRoute() {
    stopGuidance();
    setWalkingRoute(null);
    setRouteDestination(null);
    setShowDirections(false);

    if (userCoordinate) {
      cameraRef.current?.easeTo({
        center: userCoordinate,
        zoom: 16,
        duration: 700,
      });
    }
  }

  function stopGuidance() {
    locationSubscriptionRef.current?.remove();
    headingSubscriptionRef.current?.remove();
    locationSubscriptionRef.current = null;
    headingSubscriptionRef.current = null;
    setIsGuidanceActive(false);
    setActiveManeuverIndex(0);
    setDistanceToManeuver(0);
    setIsRerouting(false);
    isReroutingRef.current = false;
    lastSpokenManeuverKeyRef.current = null;
    void Speech.stop();
  }

  function toggleVoiceGuidance() {
    const nextValue = !voiceGuidanceEnabled;

    voiceGuidanceEnabledRef.current = nextValue;
    setVoiceGuidanceEnabled(nextValue);
    lastSpokenManeuverKeyRef.current = null;

    if (!nextValue) {
      void Speech.stop();
    }
  }

  function updateGuidanceProgress(
    coordinate: Coordinate,
    route: WalkingRoute
  ) {
    const closestRouteIndex = findClosestRouteIndex(
      coordinate,
      route.coordinates
    );

    const nextManeuverIndex = route.maneuvers.findIndex(
      (maneuver) =>
        closestRouteIndex <= maneuver.endShapeIndex
    );

    const resolvedManeuverIndex =
      nextManeuverIndex >= 0
        ? nextManeuverIndex
        : Math.max(0, route.maneuvers.length - 1);

    setActiveManeuverIndex(resolvedManeuverIndex);

    const maneuver =
      route.maneuvers[resolvedManeuverIndex];

    if (!maneuver) {
      setDistanceToManeuver(0);
      return;
    }

    setDistanceToManeuver(
      calculateRemainingRouteDistance(
        coordinate,
        closestRouteIndex,
        maneuver.endShapeIndex,
        route.coordinates
      )
    );
  }

  async function handleGuidanceLocation(
    coordinate: Coordinate
  ) {
    setUserCoordinate(coordinate);
    currentCoordinateRef.current = coordinate;

    const route = walkingRouteRef.current;
    const destination = routeDestinationRef.current;

    if (!route || !destination) {
      return;
    }

    const destinationDistance =
      distanceBetweenCoordinates(
        coordinate,
        destination.coordinate
      );

    if (
      destinationDistance <= ARRIVAL_DISTANCE_METERS &&
      !hasArrivedRef.current
    ) {
      hasArrivedRef.current = true;
      const shouldAnnounceArrival =
        voiceGuidanceEnabledRef.current;
      stopGuidance();

      if (shouldAnnounceArrival) {
        speakInstruction(
          `You have arrived at ${destination.name}.`
        );
      }

      Alert.alert(
        "You have arrived",
        `You have reached ${destination.name}.`
      );
      return;
    }

    updateGuidanceProgress(coordinate, route);

    cameraRef.current?.easeTo({
      center: coordinate,
      zoom: 18,
      bearing: headingRef.current,
      duration: 850,
    });

    const closestRouteIndex = findClosestRouteIndex(
      coordinate,
      route.coordinates
    );
    const distanceFromRoute = distanceBetweenCoordinates(
      coordinate,
      route.coordinates[closestRouteIndex]
    );
    const currentTime = Date.now();
    const cooldownHasPassed =
      currentTime - lastRerouteTimeRef.current >=
      REROUTE_COOLDOWN_MILLISECONDS;

    if (
      distanceFromRoute <= OFF_ROUTE_DISTANCE_METERS ||
      !cooldownHasPassed ||
      isReroutingRef.current
    ) {
      return;
    }

    try {
      isReroutingRef.current = true;
      lastRerouteTimeRef.current = currentTime;
      setIsRerouting(true);

      if (voiceGuidanceEnabledRef.current) {
        speakInstruction(
          "You are off route. Recalculating."
        );
      }

      const replacementRoute = await fetchWalkingRoute(
        coordinate,
        destination.coordinate
      );

      walkingRouteRef.current = replacementRoute;
      setWalkingRoute(replacementRoute);
      updateGuidanceProgress(
        coordinate,
        replacementRoute
      );
    } catch (error) {
      console.error("Unable to recalculate route:", error);
    } finally {
      isReroutingRef.current = false;
      setIsRerouting(false);
    }
  }

  async function startGuidance() {
    if (!walkingRoute || !routeDestination) {
      return;
    }

    try {
      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        Alert.alert(
          "Location permission required",
          "Allow location access to begin live walking guidance."
        );
        return;
      }

      locationSubscriptionRef.current?.remove();
      headingSubscriptionRef.current?.remove();

      const initialCoordinate =
        await requestCurrentCoordinate();

      if (!initialCoordinate) {
        return;
      }

      setUserCoordinate(initialCoordinate);
      currentCoordinateRef.current = initialCoordinate;
      hasArrivedRef.current = false;
      updateGuidanceProgress(
        initialCoordinate,
        walkingRoute
      );
      setIsGuidanceActive(true);
      setShowDirections(false);
      lastSpokenManeuverKeyRef.current = null;

      cameraRef.current?.easeTo({
        center: initialCoordinate,
        zoom: 18,
        duration: 700,
      });

      headingSubscriptionRef.current =
        await Location.watchHeadingAsync((heading) => {
          const nextHeading =
            heading.trueHeading >= 0
              ? heading.trueHeading
              : heading.magHeading;

          headingRef.current = nextHeading;

          if (currentCoordinateRef.current) {
            cameraRef.current?.easeTo({
              center: currentCoordinateRef.current,
              zoom: 18,
              bearing: nextHeading,
              duration: 300,
            });
          }
        });

      locationSubscriptionRef.current =
        await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 1000,
            distanceInterval: 1,
          },
          (location) => {
            const coordinate: Coordinate = [
              location.coords.longitude,
              location.coords.latitude,
            ];

            void handleGuidanceLocation(coordinate);
          }
        );
    } catch (error) {
      console.error("Unable to start guidance:", error);
      stopGuidance();

      Alert.alert(
        "Unable to start guidance",
        "Make sure location and compass services are available, then try again."
      );
    }
  }

  function getManeuverSymbol(type: number) {
    if ([2, 9, 21].includes(type)) {
      return "↗";
    }

    if ([3, 16, 22].includes(type)) {
      return "↖";
    }

    if ([10, 11, 18].includes(type)) {
      return "→";
    }

    if ([14, 15, 19].includes(type)) {
      return "←";
    }

    if ([12, 13].includes(type)) {
      return "↶";
    }

    if ([4, 5, 6].includes(type)) {
      return "●";
    }

    if (type === 40) {
      return "⇵";
    }

    if (type === 41) {
      return "↕";
    }

    return "↑";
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

        {routeShape && (
          <GeoJSONSource
            id="walking-route-source"
            data={routeShape}
          >
            <Layer
              id="walking-route-outline"
              type="line"
              style={{
                lineColor: "#FFFFFF",
                lineOpacity: 0.95,
                lineWidth: 9,
              }}
            />

            <Layer
              id="walking-route-line"
              type="line"
              style={{
                lineColor: "#208AEF",
                lineOpacity: 1,
                lineWidth: 5,
              }}
            />
          </GeoJSONSource>
        )}

        {buildings.map((building) => {
          const isHighlighted =
            selectedBuilding?.id === building.id ||
            routeDestination?.id === building.id;

          return (
            <ViewAnnotation
              id={building.id}
              key={building.id}
              lngLat={building.coordinate}
              anchor="bottom"
              selected={isHighlighted}
              onPress={() => selectBuilding(building)}
            >
              <View
                style={[
                  styles.marker,
                  isHighlighted &&
                    styles.selectedMarker,
                ]}
              >
                <Text
                  style={[
                    styles.markerText,
                    isHighlighted &&
                      styles.selectedMarkerText,
                  ]}
                >
                  {building.abbreviation}
                </Text>

                <View
                  style={[
                    styles.markerPoint,
                    isHighlighted &&
                      styles.selectedMarkerPoint,
                  ]}
                />
              </View>
            </ViewAnnotation>
          );
        })}

        {userCoordinate && (
          <ViewAnnotation
            id={
              isGuidanceActive
                ? "guidance-user-location"
                : "current-user-location"
            }
            key={
              isGuidanceActive
                ? "guidance-user-location"
                : "current-user-location"
            }
            lngLat={userCoordinate}
            anchor="center"
          >
            {isGuidanceActive ? (
              <View style={styles.guidanceArrowOuter}>
                <Text
                  style={styles.guidanceArrow}
                >
                  ▲
                </Text>
              </View>
            ) : (
              <View style={styles.userLocationOuter}>
                <View style={styles.userLocationInner} />
              </View>
            )}
          </ViewAnnotation>
        )}
      </Map>

      <SafeAreaView
        pointerEvents="box-none"
        style={styles.overlay}
      >
        {isGuidanceActive && activeManeuver && (
          <View style={styles.guidanceBanner}>
            <View style={styles.guidanceBannerIcon}>
              <Text style={styles.guidanceBannerIconText}>
                {getManeuverSymbol(activeManeuver.type)}
              </Text>
            </View>

            <View style={styles.guidanceBannerInformation}>
              <Text style={styles.guidanceDistance}>
                {isRerouting
                  ? "RECALCULATING"
                  : formatWalkingDistance(
                      distanceToManeuver
                    )}
              </Text>

              <Text
                numberOfLines={2}
                style={styles.guidanceInstruction}
              >
                {isRerouting
                  ? "Finding a new walking route…"
                  : activeManeuver.instruction}
              </Text>
            </View>

            <Pressable
              accessibilityLabel={
                voiceGuidanceEnabled
                  ? "Mute spoken directions"
                  : "Enable spoken directions"
              }
              onPress={toggleVoiceGuidance}
              style={({ pressed }) => [
                styles.voiceGuidanceButton,
                pressed &&
                  styles.pressedVoiceGuidanceButton,
              ]}
            >
              <Text style={styles.voiceGuidanceButtonText}>
                {voiceGuidanceEnabled ? "🔊" : "🔇"}
              </Text>
            </Pressable>
          </View>
        )}

        <View
          style={[
            styles.searchContainer,
            isGuidanceActive && styles.hidden,
          ]}
        >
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
        disabled={isLocating || isRouting}
        onPress={() => {
          void moveToUserLocation();
        }}
        style={({ pressed }) => [
          styles.locationButton,
          pressed && styles.pressedLocationButton,
          (isLocating || isRouting) &&
            styles.disabledLocationButton,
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
              disabled={isRouting}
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
            accessibilityLabel={`Navigate to ${selectedBuilding.name}`}
            disabled={isRouting}
            onPress={() => {
              void startWalkingRoute();
            }}
            style={({ pressed }) => [
              styles.navigateButton,
              pressed && styles.pressedNavigateButton,
              isRouting && styles.disabledNavigateButton,
            ]}
          >
            {isRouting ? (
              <View style={styles.routingButtonContent}>
                <ActivityIndicator
                  color="#151F33"
                  size="small"
                />

                <Text style={styles.navigateText}>
                  Calculating route...
                </Text>
              </View>
            ) : (
              <Text style={styles.navigateText}>
                Navigate here
              </Text>
            )}
          </Pressable>
        </View>
      )}

      {walkingRoute && routeDestination && (
        <View style={styles.routeCard}>
          <View style={styles.cardHandle} />

          <View style={styles.cardHeader}>
            <View style={styles.headingContainer}>
              <Text style={styles.routeEyebrow}>
                WALKING ROUTE
              </Text>

              <Text style={styles.buildingName}>
                {routeDestination.name}
              </Text>
            </View>

            <Pressable
              accessibilityLabel="Cancel walking route"
              onPress={cancelWalkingRoute}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>

          <View style={styles.routeInformation}>
            <View style={styles.routeStat}>
              <Text style={styles.routeStatValue}>
                {formatWalkingDuration(
                  walkingRoute.durationSeconds
                )}
              </Text>

              <Text style={styles.routeStatLabel}>
                Estimated time
              </Text>
            </View>

            <View style={styles.routeDivider} />

            <View style={styles.routeStat}>
              <Text style={styles.routeStatValue}>
                {formatWalkingDistance(
                  walkingRoute.distanceMeters
                )}
              </Text>

              <Text style={styles.routeStatLabel}>
                Walking distance
              </Text>
            </View>
          </View>

          <Text style={styles.routeMessage}>
            {isGuidanceActive
              ? "Live guidance is following your location."
              : `Follow the blue walking route to ${routeDestination.abbreviation}.`}
          </Text>

          <Pressable
            accessibilityLabel={
              isGuidanceActive
                ? "Stop live guidance"
                : "Start live guidance"
            }
            onPress={() => {
              if (isGuidanceActive) {
                stopGuidance();
              } else {
                void startGuidance();
              }
            }}
            style={({ pressed }) => [
              styles.guidanceButton,
              isGuidanceActive &&
                styles.stopGuidanceButton,
              pressed && styles.pressedGuidanceButton,
            ]}
          >
            <Text
              style={[
                styles.guidanceButtonText,
                isGuidanceActive &&
                  styles.stopGuidanceButtonText,
              ]}
            >
              {isGuidanceActive
                ? "Stop live guidance"
                : "Start live guidance"}
            </Text>
          </Pressable>

          <Pressable
            accessibilityLabel="View turn-by-turn directions"
            onPress={() => setShowDirections(true)}
            style={({ pressed }) => [
              styles.viewDirectionsButton,
              pressed &&
                styles.pressedViewDirectionsButton,
            ]}
          >
            <Text style={styles.viewDirectionsText}>
              View directions
            </Text>
          </Pressable>

          <Pressable
            accessibilityLabel="End walking route"
            onPress={cancelWalkingRoute}
            style={({ pressed }) => [
              styles.endRouteButton,
              pressed && styles.pressedEndRouteButton,
            ]}
          >
            <Text style={styles.endRouteText}>
              End route
            </Text>
          </Pressable>
        </View>
      )}

      <Modal
        animationType="slide"
        onRequestClose={() => setShowDirections(false)}
        transparent
        visible={
          showDirections &&
          walkingRoute !== null &&
          routeDestination !== null
        }
      >
        <View style={styles.directionsBackdrop}>
          <Pressable
            accessibilityLabel="Close turn-by-turn directions"
            onPress={() => setShowDirections(false)}
            style={styles.directionsBackdropPressable}
          />

          <SafeAreaView style={styles.directionsSheet}>
            <View style={styles.cardHandle} />

            <View style={styles.directionsHeader}>
              <View style={styles.headingContainer}>
                <Text style={styles.routeEyebrow}>
                  TURN-BY-TURN
                </Text>

                <Text style={styles.directionsTitle}>
                  {routeDestination?.name}
                </Text>

                {walkingRoute && (
                  <Text style={styles.directionsSummary}>
                    {formatWalkingDuration(
                      walkingRoute.durationSeconds
                    )}
                    {" • "}
                    {formatWalkingDistance(
                      walkingRoute.distanceMeters
                    )}
                  </Text>
                )}
              </View>

              <Pressable
                accessibilityLabel="Close directions"
                onPress={() => setShowDirections(false)}
                style={styles.closeButton}
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={
                styles.directionsListContent
              }
              showsVerticalScrollIndicator={false}
              style={styles.directionsList}
            >
              {walkingRoute?.maneuvers.map(
                (maneuver, index) => (
                  <View
                    key={`${maneuver.beginShapeIndex}-${index}`}
                    style={styles.directionRow}
                  >
                    <View style={styles.directionTimeline}>
                      <View style={styles.directionIcon}>
                        <Text style={styles.directionIconText}>
                          {getManeuverSymbol(maneuver.type)}
                        </Text>
                      </View>

                      {index <
                        walkingRoute.maneuvers.length - 1 && (
                        <View
                          style={styles.directionConnector}
                        />
                      )}
                    </View>

                    <View style={styles.directionInformation}>
                      <Text style={styles.directionInstruction}>
                        {maneuver.instruction}
                      </Text>

                      <Text style={styles.directionDistance}>
                        {formatWalkingDistance(
                          maneuver.distanceMeters
                        )}
                      </Text>
                    </View>
                  </View>
                )
              )}

              {walkingRoute?.maneuvers.length === 0 && (
                <Text style={styles.noDirectionsText}>
                  No turn-by-turn instructions were returned
                  for this route.
                </Text>
              )}
            </ScrollView>

            <Pressable
              accessibilityLabel="Close directions and return to map"
              onPress={() => setShowDirections(false)}
              style={({ pressed }) => [
                styles.returnToMapButton,
                pressed && styles.pressedNavigateButton,
              ]}
            >
              <Text style={styles.returnToMapText}>
                Return to map
              </Text>
            </Pressable>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

function speakInstruction(instruction: string) {
  void Speech.stop().then(() => {
    Speech.speak(instruction, {
      language: "en-US",
      pitch: 1,
      rate: 0.92,
      volume: 1,
    });
  });
}

function findClosestRouteIndex(
  coordinate: Coordinate,
  routeCoordinates: Coordinate[]
) {
  let closestIndex = 0;
  let closestDistance = Number.POSITIVE_INFINITY;

  routeCoordinates.forEach((routeCoordinate, index) => {
    const distance = distanceBetweenCoordinates(
      coordinate,
      routeCoordinate
    );

    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = index;
    }
  });

  return closestIndex;
}

function calculateRemainingRouteDistance(
  userCoordinate: Coordinate,
  closestRouteIndex: number,
  endShapeIndex: number,
  routeCoordinates: Coordinate[]
) {
  const safeEndIndex = Math.min(
    Math.max(endShapeIndex, closestRouteIndex),
    routeCoordinates.length - 1
  );

  let distance = distanceBetweenCoordinates(
    userCoordinate,
    routeCoordinates[closestRouteIndex]
  );

  for (
    let index = closestRouteIndex;
    index < safeEndIndex;
    index += 1
  ) {
    distance += distanceBetweenCoordinates(
      routeCoordinates[index],
      routeCoordinates[index + 1]
    );
  }

  return distance;
}

function distanceBetweenCoordinates(
  first: Coordinate,
  second: Coordinate
) {
  const earthRadiusMeters = 6_371_000;
  const latitude1 = degreesToRadians(first[1]);
  const latitude2 = degreesToRadians(second[1]);
  const latitudeDifference = degreesToRadians(
    second[1] - first[1]
  );
  const longitudeDifference = degreesToRadians(
    second[0] - first[0]
  );

  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(latitude1) *
      Math.cos(latitude2) *
      Math.sin(longitudeDifference / 2) ** 2;

  return (
    2 *
    earthRadiusMeters *
    Math.atan2(
      Math.sqrt(haversine),
      Math.sqrt(1 - haversine)
    )
  );
}

function degreesToRadians(degrees: number) {
  return (degrees * Math.PI) / 180;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  map: {
    flex: 1,
  },

  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },

  hidden: {
    display: "none",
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

  guidanceArrowOuter: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: "#FFFFFF",
    borderRadius: 22,
    backgroundColor: "#208AEF",
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.22,
    shadowRadius: 5,
    elevation: 9,
  },

  guidanceArrow: {
    color: "#FFFFFF",
    fontSize: 25,
    lineHeight: 27,
  },

  guidanceBanner: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 14,
    marginTop: 8,
    padding: 14,
    borderRadius: 20,
    backgroundColor: "#151F33",
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 10,
  },

  guidanceBannerIcon: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: "#FFB81C",
  },

  guidanceBannerIconText: {
    color: "#151F33",
    fontSize: 31,
    fontWeight: "900",
  },

  guidanceBannerInformation: {
    flex: 1,
    marginLeft: 14,
  },

  guidanceDistance: {
    color: "#FFB81C",
    fontSize: 14,
    fontWeight: "900",
  },

  guidanceInstruction: {
    marginTop: 3,
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
    lineHeight: 22,
  },

  voiceGuidanceButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },

  pressedVoiceGuidanceButton: {
    backgroundColor: "rgba(255, 255, 255, 0.22)",
  },

  voiceGuidanceButtonText: {
    fontSize: 20,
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

  routeCard: {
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

  disabledNavigateButton: {
    opacity: 0.65,
  },

  routingButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  navigateText: {
    color: "#151F33",
    fontSize: 16,
    fontWeight: "800",
  },

  routeEyebrow: {
    marginBottom: 5,
    color: "#208AEF",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
  },

  routeInformation: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 18,
    padding: 14,
    borderRadius: 15,
    backgroundColor: "#EDF6FF",
  },

  routeStat: {
    flex: 1,
    alignItems: "center",
  },

  routeStatValue: {
    color: "#151F33",
    fontSize: 20,
    fontWeight: "900",
  },

  routeStatLabel: {
    marginTop: 3,
    color: "#4A5568",
    fontSize: 12,
  },

  routeDivider: {
    width: 1,
    height: 38,
    backgroundColor: "#B8D8F5",
  },

  routeMessage: {
    marginTop: 14,
    color: "#4A5568",
    fontSize: 14,
    lineHeight: 20,
  },

  guidanceButton: {
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 15,
    borderRadius: 14,
    backgroundColor: "#208AEF",
  },

  stopGuidanceButton: {
    borderWidth: 1,
    borderColor: "#CBD5E0",
    backgroundColor: "#FFFFFF",
  },

  pressedGuidanceButton: {
    opacity: 0.78,
  },

  guidanceButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },

  stopGuidanceButtonText: {
    color: "#151F33",
  },

  viewDirectionsButton: {
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 15,
    borderRadius: 14,
    backgroundColor: "#FFB81C",
  },

  pressedViewDirectionsButton: {
    backgroundColor: "#E5A400",
  },

  viewDirectionsText: {
    color: "#151F33",
    fontSize: 15,
    fontWeight: "800",
  },

  endRouteButton: {
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 15,
    borderWidth: 1,
    borderColor: "#CBD5E0",
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
  },

  pressedEndRouteButton: {
    backgroundColor: "#F7FAFC",
  },

  endRouteText: {
    color: "#151F33",
    fontSize: 15,
    fontWeight: "800",
  },

  directionsBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(21, 31, 51, 0.38)",
  },

  directionsBackdropPressable: {
    flex: 1,
  },

  directionsSheet: {
    height: "78%",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: "#FFFFFF",
  },

  directionsHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },

  directionsTitle: {
    color: "#151F33",
    fontSize: 22,
    fontWeight: "800",
  },

  directionsSummary: {
    marginTop: 5,
    color: "#4A5568",
    fontSize: 14,
    fontWeight: "600",
  },

  directionsList: {
    flex: 1,
  },

  directionsListContent: {
    paddingTop: 8,
    paddingBottom: 18,
  },

  directionRow: {
    minHeight: 76,
    flexDirection: "row",
  },

  directionTimeline: {
    width: 50,
    alignItems: "center",
  },

  directionIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21,
    backgroundColor: "#EDF6FF",
  },

  directionIconText: {
    color: "#1675CC",
    fontSize: 24,
    fontWeight: "900",
  },

  directionConnector: {
    width: 3,
    flex: 1,
    backgroundColor: "#D7E9FA",
  },

  directionInformation: {
    flex: 1,
    paddingLeft: 12,
    paddingRight: 5,
    paddingBottom: 18,
  },

  directionInstruction: {
    color: "#151F33",
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 21,
  },

  directionDistance: {
    marginTop: 5,
    color: "#718096",
    fontSize: 13,
    fontWeight: "600",
  },

  noDirectionsText: {
    paddingVertical: 30,
    color: "#718096",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },

  returnToMapButton: {
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "#FFB81C",
  },

  returnToMapText: {
    color: "#151F33",
    fontSize: 16,
    fontWeight: "800",
  },
});