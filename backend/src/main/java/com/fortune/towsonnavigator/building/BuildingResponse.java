package com.fortune.towsonnavigator.building;

import java.util.List;

public record BuildingResponse(
        String id,
        String name,
        String abbreviation,
        String description,
        double longitude,
        double latitude,
        List<String> categories,
        boolean accessible
) {
}