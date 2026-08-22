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

    private static final String VALHALLA_ROUTE_URL =
        "https://valhalla1.openstreetmap.de/route";

    private final RestClient restClient = RestClient.builder().build();

    public RouteResponse calculateWalkingRoute(
        double startLatitude,
        double startLongitude,
        double endLatitude,
        double endLongitude
    ) {
        Map<String, Object> requestBody = Map.of(
            "locations", List.of(
                Map.of(
                    "lat", startLatitude,
                    "lon", startLongitude,
                    "type", "break"
                ),
                Map.of(
                    "lat", endLatitude,
                    "lon", endLongitude,
                    "type", "break"
                )
            ),
            "costing", "pedestrian",
            "format", "osrm",
            "shape_format", "geojson",
            "units", "kilometers",
            "language", "en-US"
        );

        try {
            JsonNode response = restClient
                .post()
                .uri(VALHALLA_ROUTE_URL)
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Client-Id", "towson-navigator-development")
                .header("User-Agent", "Towson-Navigator-Development")
                .body(requestBody)
                .retrieve()
                .body(JsonNode.class);

            return convertResponse(response);
        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new ResponseStatusException(
                BAD_GATEWAY,
                "The walking-route service is currently unavailable.",
                exception
            );
        }
    }

    private RouteResponse convertResponse(JsonNode response) {
        if (
            response == null
                || !response.has("routes")
                || response.path("routes").isEmpty()
        ) {
            throw new ResponseStatusException(
                BAD_GATEWAY,
                "The routing service did not return a route."
            );
        }

        JsonNode route = response.path("routes").get(0);
        JsonNode coordinateNodes = route.path("geometry").path("coordinates");

        if (!coordinateNodes.isArray() || coordinateNodes.isEmpty()) {
            throw new ResponseStatusException(
                BAD_GATEWAY,
                "The routing service returned an invalid route."
            );
        }

        List<List<Double>> coordinates = new ArrayList<>();

        for (JsonNode coordinateNode : coordinateNodes) {
            if (!coordinateNode.isArray() || coordinateNode.size() < 2) {
                continue;
            }

            double longitude = coordinateNode.get(0).asDouble();
            double latitude = coordinateNode.get(1).asDouble();

            coordinates.add(List.of(longitude, latitude));
        }

        if (coordinates.isEmpty()) {
            throw new ResponseStatusException(
                BAD_GATEWAY,
                "The routing service returned no route coordinates."
            );
        }

        double distanceMeters = route.path("distance").asDouble();
        double durationSeconds = route.path("duration").asDouble();

        return new RouteResponse(
            coordinates,
            distanceMeters,
            durationSeconds
        );
    }
}