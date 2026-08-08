package com.example.demo.Model;

import com.fasterxml.jackson.annotation.JsonTypeId;
//import jakarta.persistence.
import jakarta.persistence.Id;
import jakarta.persistence.*;

@Entity

public class User {
@Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
private String username;


}
