package com.fortune.towsonnavigator.route;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/routes")
public class RouteController {

    private final RouteService routeService;

    public RouteController(RouteService routeService) {
        this.routeService = routeService;
    }

    @GetMapping("/walking")
    public RouteResponse getWalkingRoute(
        @RequestParam double startLatitude,
        @RequestParam double startLongitude,
        @RequestParam double endLatitude,
        @RequestParam double endLongitude
    ) {
        validateLatitude(startLatitude, "startLatitude");
        validateLongitude(startLongitude, "startLongitude");
        validateLatitude(endLatitude, "endLatitude");
        validateLongitude(endLongitude, "endLongitude");

        return routeService.createWalkingRoute(
            startLatitude,
            startLongitude,
            endLatitude,
            endLongitude
        );
    }

    private void validateLatitude(double latitude, String parameterName) {
        if (latitude < -90.0 || latitude > 90.0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                parameterName + " must be between -90 and 90."
            );
        }
    }

    private void validateLongitude(double longitude, String parameterName) {
        if (longitude < -180.0 || longitude > 180.0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                parameterName + " must be between -180 and 180."
            );
        }
    }
}