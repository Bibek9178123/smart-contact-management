package com.smart.dto;

public class UserDto {
    private Long id;
    private String name;
    private String email;
    private String bio;
    private String profilePic;

    public UserDto() {
    }

    public UserDto(Long id, String name, String email, String bio, String profilePic) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.bio = bio;
        this.profilePic = profilePic;
    }

    // Getters and Setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getBio() {
        return bio;
    }

    public void setBio(String bio) {
        this.bio = bio;
    }

    public String getProfilePic() {
        return profilePic;
    }

    public void setProfilePic(String profilePic) {
        this.profilePic = profilePic;
    }
}
