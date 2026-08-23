package com.fortune.towsonnavigator.route;

import java.util.List;

public record RouteResponse(
    List<List<Double>> coordinates,
    double distanceMeters,
    double durationSeconds,
    List<RouteManeuverResponse> maneuvers
) {
}