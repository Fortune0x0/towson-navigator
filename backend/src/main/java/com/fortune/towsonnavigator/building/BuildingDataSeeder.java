package com.fortune.towsonnavigator.building;

import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class BuildingDataSeeder {

    @Bean
    CommandLineRunner seedBuildings(BuildingRepository buildingRepository) {
        return args -> {
            if (buildingRepository.count() > 0) {
                return;
            }

            List<Building> buildings = List.of(
                new Building(
                    "cook-library",
                    "Albert S. Cook Library",
                    "CK",
                    "Towson University's main library, with study spaces, computers, research services, and academic resources.",
                    -76.6083,
                    39.3942,
                    List.of("Library", "Study"),
                    true
                ),
                new Building(
                    "university-union",
                    "University Union",
                    "UU",
                    "A central campus building containing dining, student organizations, meeting spaces, and student services.",
                    -76.6108,
                    39.3951,
                    List.of("Dining", "Student Services"),
                    true
                ),
                new Building(
                    "stephens-hall",
                    "Stephens Hall",
                    "ST",
                    "A historic academic building that houses Towson University's College of Business and Economics and Stephens Hall Theatre.",
                    -76.6067,
                    39.3917,
                    List.of("Academic", "Theatre"),
                    true
                ),
                new Building(
                    "science-complex",
                    "Science Complex",
                    "SC",
                    "Towson University's largest academic building, containing classrooms, teaching laboratories, research laboratories, and collaborative spaces.",
                    -76.6057,
                    39.3905,
                    List.of("Academic", "Science"),
                    true
                ),
                new Building(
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

            buildingRepository.saveAll(buildings);

            System.out.println(
                "Seeded " + buildings.size() + " Towson buildings into PostgreSQL."
            );
        };
    }
}