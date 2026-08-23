package com.fortune.towsonnavigator.route;

import static org.springframework.http.HttpStatus.BAD_GATEWAY;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import tools.jackson.databind.JsonNode;

@Service
public class RouteService {

    private record DecodedValue(long value, int nextIndex) {
    }

    private static final String VALHALLA_ROUTE_URL =
        "https://valhalla1.openstreetmap.de/route";

    private final RestClient restClient;

    public RouteService() {
        this.restClient = RestClient.builder().build();
    }

    public RouteResponse createWalkingRoute(
        double startLatitude,
        double startLongitude,
        double endLatitude,
        double endLongitude
    ) {
        Map<String, Object> requestBody = Map.of(
            "locations",
            List.of(
                Map.of(
                    "lat", startLatitude,
                    "lon", startLongitude
                ),
                Map.of(
                    "lat", endLatitude,
                    "lon", endLongitude
                )
            ),
            "costing", "pedestrian",
            "units", "kilometers",
            "language", "en-US",
            "directions_type", "instructions"
        );

        try {
            JsonNode response = restClient
                .post()
                .uri(VALHALLA_ROUTE_URL)
                .contentType(MediaType.APPLICATION_JSON)
                .header("User-Agent", "TowsonNavigator/1.0")
                .header("X-Client-Id", "towson-navigator-development")
                .body(requestBody)
                .retrieve()
                .body(JsonNode.class);

            if (response == null) {
                throw new ResponseStatusException(
                    BAD_GATEWAY,
                    "The routing service returned an empty response."
                );
            }

            return parseRouteResponse(response);
        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new ResponseStatusException(
                BAD_GATEWAY,
                "Unable to calculate the walking route.",
                exception
            );
        }
    }

    private RouteResponse parseRouteResponse(JsonNode response) {
        JsonNode trip = response.path("trip");
        JsonNode legs = trip.path("legs");

        if (!legs.isArray() || legs.isEmpty()) {
            throw new ResponseStatusException(
                BAD_GATEWAY,
                "The routing service did not return a walking route."
            );
        }

        List<List<Double>> coordinates = new ArrayList<>();
        List<RouteManeuverResponse> maneuvers = new ArrayList<>();

        int shapeIndexOffset = 0;

        for (JsonNode leg : legs) {
            String encodedShape = leg.path("shape").asText();

            if (encodedShape.isBlank()) {
                continue;
            }

            List<List<Double>> legCoordinates = decodePolyline6(encodedShape);

            if (!coordinates.isEmpty() && !legCoordinates.isEmpty()) {
                legCoordinates.remove(0);
            }

            coordinates.addAll(legCoordinates);

            JsonNode legManeuvers = leg.path("maneuvers");

            if (legManeuvers.isArray()) {
                for (JsonNode maneuver : legManeuvers) {
                    double distanceMeters =
                        maneuver.path("length").asDouble() * 1000.0;

                    double durationSeconds =
                        maneuver.path("time").asDouble();

                    int beginShapeIndex =
                        maneuver.path("begin_shape_index").asInt()
                            + shapeIndexOffset;

                    int endShapeIndex =
                        maneuver.path("end_shape_index").asInt()
                            + shapeIndexOffset;

                    maneuvers.add(
                        new RouteManeuverResponse(
                            maneuver.path("type").asInt(),
                            maneuver.path("instruction").asText(),
                            distanceMeters,
                            durationSeconds,
                            beginShapeIndex,
                            endShapeIndex
                        )
                    );
                }
            }

            shapeIndexOffset = Math.max(0, coordinates.size() - 1);
        }

        JsonNode summary = trip.path("summary");

        double distanceMeters =
            summary.path("length").asDouble() * 1000.0;

        double durationSeconds =
            summary.path("time").asDouble();

        if (coordinates.size() < 2) {
            throw new ResponseStatusException(
                BAD_GATEWAY,
                "The walking route did not contain enough coordinates."
            );
        }

        return new RouteResponse(
            coordinates,
            distanceMeters,
            durationSeconds,
            maneuvers
        );
    }

    private List<List<Double>> decodePolyline6(String encodedPolyline) {
        List<List<Double>> coordinates = new ArrayList<>();

        int index = 0;
        long latitude = 0;
        long longitude = 0;

        while (index < encodedPolyline.length()) {
            DecodedValue latitudeValue =
                decodeNextValue(encodedPolyline, index);

            index = latitudeValue.nextIndex();
            latitude += latitudeValue.value();

            DecodedValue longitudeValue =
                decodeNextValue(encodedPolyline, index);

            index = longitudeValue.nextIndex();
            longitude += longitudeValue.value();

            coordinates.add(
                new ArrayList<>(
                    List.of(
                        longitude / 1_000_000.0,
                        latitude / 1_000_000.0
                    )
                )
            );
        }

        return coordinates;
    }

    private DecodedValue decodeNextValue(
        String encodedPolyline,
        int startingIndex
    ) {
        long result = 0;
        int shift = 0;
        int index = startingIndex;
        int currentByte;

        do {
            if (index >= encodedPolyline.length()) {
                throw new ResponseStatusException(
                    BAD_GATEWAY,
                    "The routing service returned an invalid route shape."
                );
            }

            currentByte = encodedPolyline.charAt(index++) - 63;
            result |= (long) (currentByte & 0x1F) << shift;
            shift += 5;
        } while (currentByte >= 0x20);

        long decodedValue =
            (result & 1) != 0
                ? ~(result >> 1)
                : result >> 1;

        return new DecodedValue(decodedValue, index);
    }
}