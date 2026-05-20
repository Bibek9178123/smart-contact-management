package com.smart.services;

import com.smart.entities.User;
import com.smart.dto.SignupRequest;

public interface UserService {
    User registerUser(SignupRequest signupRequest);
    User getUserByEmail(String email);
}
