package com.fortune.towsonnavigator.building;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BuildingRepository extends JpaRepository<Building, String> {

    List<Building> findAllByOrderByNameAsc();
}