package com.smart.repositories;

import com.smart.entities.ContactNote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ContactNoteRepo extends JpaRepository<ContactNote, Long> {
    List<ContactNote> findByContactIdOrderByTimestampDesc(Long contactId);
}
