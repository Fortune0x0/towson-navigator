package com.fortune.towsonnavigator.route;

public record RouteManeuverResponse(
    int type,
    String instruction,
    double distanceMeters,
    double durationSeconds,
    int beginShapeIndex,
    int endShapeIndex
) {
}