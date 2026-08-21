package com.fortune.towsonnavigator.building;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/buildings")
public class BuildingController {

    @GetMapping
    public List<BuildingResponse> getBuildings() {
        return List.of(
                new BuildingResponse(
                        "cook-library",
                        "Albert S. Cook Library",
                        "CK",
                        "Towson University's main library, with study spaces, computers, research services, and academic resources.",
                        -76.6083,
                        39.3942,
                        List.of("Library", "Study"),
                        true
                ),
                new BuildingResponse(
                        "university-union",
                        "University Union",
                        "UU",
                        "A central campus building containing dining, student organizations, meeting spaces, and student services.",
                        -76.6108,
                        39.3951,
                        List.of("Dining", "Student Services"),
                        true
                ),
                new BuildingResponse(
                        "stephens-hall",
                        "Stephens Hall",
                        "ST",
                        "A historic academic building that houses Towson University's College of Business and Economics and Stephens Hall Theatre.",
                        -76.6067,
                        39.3917,
                        List.of("Academic", "Theatre"),
                        true
                ),
                new BuildingResponse(
                        "science-complex",
                        "Science Complex",
                        "SC",
                        "Towson University's largest academic building, containing classrooms, teaching laboratories, research laboratories, and collaborative spaces.",
                        -76.6057,
                        39.3905,
                        List.of("Academic", "Science"),
                        true
                ),
                new BuildingResponse(
                        "west-village-commons",
                        "West Village Commons",
                        "WVC",
                        "A gathering place in West Village containing dining, student services, meeting spaces, and event facilities.",
                        -76.6161,
                        39.3966,
                        List.of("Dining", "Student Services"),
                        true
                )
        );
    }
}