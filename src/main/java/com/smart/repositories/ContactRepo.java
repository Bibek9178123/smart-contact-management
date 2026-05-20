package com.smart.repositories;

import com.smart.entities.Contact;
import com.smart.entities.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ContactRepo extends JpaRepository<Contact, Long> {

    // Fetch all contacts (both active and deleted) for a specific user
    java.util.List<Contact> findByUser(User user);

    // Fetch active contacts for a specific user with pagination
    Page<Contact> findByUserAndDeletedFalse(User user, Pageable pageable);

    // Fetch soft-deleted contacts for a specific user (Trash Bin)
    Page<Contact> findByUserAndDeletedTrue(User user, Pageable pageable);

    // Custom search query to search active contacts dynamically by category and/or keywords
    @Query("SELECT c FROM Contact c WHERE c.user = :user AND c.deleted = false AND (:category IS NULL OR c.category = :category) AND (" +
           "LOWER(c.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(c.nickname) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(c.email) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(c.phone) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(c.work) LIKE LOWER(CONCAT('%', :keyword, '%')))")
    Page<Contact> searchContacts(@Param("user") User user, 
                                 @Param("keyword") String keyword, 
                                 @Param("category") String category, 
                                 Pageable pageable);
}
