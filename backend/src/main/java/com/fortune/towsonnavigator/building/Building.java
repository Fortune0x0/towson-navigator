package com.fortune.towsonnavigator.building;

import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

@Entity
@Table(name = "buildings")
public class Building {

    @Id
    @Column(nullable = false, updatable = false)
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String abbreviation;

    @Column(nullable = false, length = 2000)
    private String description;

    @Column(nullable = false)
    private double longitude;

    @Column(nullable = false)
    private double latitude;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(
        name = "building_categories",
        joinColumns = @JoinColumn(name = "building_id")
    )
    @Column(name = "category", nullable = false)
    private List<String> categories = new ArrayList<>();

    @Column(nullable = false)
    private boolean accessible;

    public Building(
        String id,
        String name,
        String abbreviation,
        String description,
        double longitude,
        double latitude,
        List<String> categories,
        boolean accessible
    ) {
        this.id = id;
        this.name = name;
        this.abbreviation = abbreviation;
        this.description = description;
        this.longitude = longitude;
        this.latitude = latitude;
        this.categories = new ArrayList<>(categories);
        this.accessible = accessible;
    }

    protected Building() {
    }

    public String getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getAbbreviation() {
        return abbreviation;
    }

    public String getDescription() {
        return description;
    }

    public double getLongitude() {
        return longitude;
    }

    public double getLatitude() {
        return latitude;
    }

    public List<String> getCategories() {
        return categories;
    }

    public boolean isAccessible() {
        return accessible;
    }
}