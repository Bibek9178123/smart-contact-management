package com.smart.services;

import com.smart.dto.ContactDto;
import com.smart.entities.Contact;
import com.smart.entities.User;
import org.springframework.data.domain.Page;

public interface ContactService {
    Contact saveContact(ContactDto contactDto, User user);
    Contact getContactByIdAndUser(Long id, User user);
    Page<Contact> getContactsByUser(User user, String category, int page, int size, String sortBy, String direction);
    Page<Contact> searchContactsByUser(User user, String keyword, String category, int page, int size, String sortBy, String direction);
    Contact updateContact(Long id, ContactDto contactDto, User user);
    void deleteContact(Long id, User user); // Soft delete
    Contact toggleFavorite(Long id, User user);

    // Trash Bin / Soft Delete Operations
    Page<Contact> getTrashContactsByUser(User user, int page, int size);
    Contact restoreContact(Long id, User user);
    void deleteContactPermanently(Long id, User user);

    // Interaction Notes
    com.smart.entities.ContactNote addNoteToContact(Long contactId, String content, User user);
    java.util.List<com.smart.entities.ContactNote> getNotesForContact(Long contactId, User user);
    void deleteNoteFromContact(Long noteId, User user);

    // Aggregate user analytics
    java.util.Map<String, Object> getContactAnalyticsByUser(User user);

    // CSV Export
    void exportContactsToCsv(User user, java.io.Writer writer) throws java.io.IOException;
}
