package com.smart.services.impl;

import com.smart.dto.ContactDto;
import com.smart.entities.Contact;
import com.smart.entities.ContactNote;
import com.smart.entities.User;
import com.smart.repositories.ContactRepo;
import com.smart.repositories.ContactNoteRepo;
import com.smart.services.ContactService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.Writer;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class ContactServiceImpl implements ContactService {

    @Autowired
    private ContactRepo contactRepo;

    @Autowired
    private ContactNoteRepo contactNoteRepo;

    @Override
    public Contact saveContact(ContactDto contactDto, User user) {
        Contact contact = new Contact();
        contact.setName(contactDto.getName());
        contact.setNickname(contactDto.getNickname());
        contact.setEmail(contactDto.getEmail());
        contact.setPhone(contactDto.getPhone());
        contact.setWork(contactDto.getWork());
        contact.setAddress(contactDto.getAddress());
        contact.setDescription(contactDto.getDescription());
        contact.setFavorite(contactDto.isFavorite());
        contact.setCategory(contactDto.getCategory());
        contact.setDeleted(false);
        
        if (contactDto.getAvatar() != null && !contactDto.getAvatar().isBlank()) {
            contact.setAvatar(contactDto.getAvatar());
        }
        
        contact.setUser(user);
        return contactRepo.save(contact);
    }

    @Override
    public Contact getContactByIdAndUser(Long id, User user) {
        Contact contact = contactRepo.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Contact not found with ID: " + id));

        if (!contact.getUser().getId().equals(user.getId())) {
            throw new SecurityException("Access Denied: You do not own this contact.");
        }

        return contact;
    }

    @Override
    public Page<Contact> getContactsByUser(User user, String category, int page, int size, String sortBy, String direction) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction.toUpperCase()), sortBy);
        Pageable pageable = PageRequest.of(page, size, sort);
        
        if (category == null || category.trim().isEmpty() || "ALL".equalsIgnoreCase(category)) {
            return contactRepo.findByUserAndDeletedFalse(user, pageable);
        } else {
            return contactRepo.searchContacts(user, "", category, pageable);
        }
    }

    @Override
    public Page<Contact> searchContactsByUser(User user, String keyword, String category, int page, int size, String sortBy, String direction) {
        Sort sort = Sort.by(Sort.Direction.fromString(direction.toUpperCase()), sortBy);
        Pageable pageable = PageRequest.of(page, size, sort);
        
        String cleanCategory = (category == null || category.trim().isEmpty() || "ALL".equalsIgnoreCase(category)) ? null : category;
        return contactRepo.searchContacts(user, keyword, cleanCategory, pageable);
    }

    @Override
    public Contact updateContact(Long id, ContactDto contactDto, User user) {
        Contact contact = getContactByIdAndUser(id, user);

        contact.setName(contactDto.getName());
        contact.setNickname(contactDto.getNickname());
        contact.setEmail(contactDto.getEmail());
        contact.setPhone(contactDto.getPhone());
        contact.setWork(contactDto.getWork());
        contact.setAddress(contactDto.getAddress());
        contact.setDescription(contactDto.getDescription());
        contact.setFavorite(contactDto.isFavorite());
        contact.setCategory(contactDto.getCategory());

        if (contactDto.getAvatar() != null && !contactDto.getAvatar().isBlank()) {
            contact.setAvatar(contactDto.getAvatar());
        }

        return contactRepo.save(contact);
    }

    @Override
    public void deleteContact(Long id, User user) {
        Contact contact = getContactByIdAndUser(id, user);
        contact.setDeleted(true); // Soft delete
        contactRepo.save(contact);
    }

    @Override
    public Contact toggleFavorite(Long id, User user) {
        Contact contact = getContactByIdAndUser(id, user);
        contact.setFavorite(!contact.isFavorite());
        return contactRepo.save(contact);
    }

    // Trash Bin / Soft Delete Operations
    @Override
    public Page<Contact> getTrashContactsByUser(User user, int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "id"));
        return contactRepo.findByUserAndDeletedTrue(user, pageable);
    }

    @Override
    public Contact restoreContact(Long id, User user) {
        Contact contact = getContactByIdAndUser(id, user);
        contact.setDeleted(false);
        return contactRepo.save(contact);
    }

    @Override
    public void deleteContactPermanently(Long id, User user) {
        Contact contact = getContactByIdAndUser(id, user);
        if (!contact.isDeleted()) {
            throw new IllegalArgumentException("Cannot permanently delete an active contact. Soft-delete first.");
        }
        contactRepo.delete(contact);
    }

    // Interaction Notes
    @Override
    public ContactNote addNoteToContact(Long contactId, String content, User user) {
        Contact contact = getContactByIdAndUser(contactId, user);
        ContactNote note = new ContactNote();
        note.setContent(content);
        note.setTimestamp(LocalDateTime.now());
        note.setContact(contact);
        return contactNoteRepo.save(note);
    }

    @Override
    public List<ContactNote> getNotesForContact(Long contactId, User user) {
        // Verify ownership first
        getContactByIdAndUser(contactId, user);
        return contactNoteRepo.findByContactIdOrderByTimestampDesc(contactId);
    }

    @Override
    public void deleteNoteFromContact(Long noteId, User user) {
        ContactNote note = contactNoteRepo.findById(noteId)
                .orElseThrow(() -> new IllegalArgumentException("Note not found with ID: " + noteId));
        
        // Verify ownership of the associated contact
        getContactByIdAndUser(note.getContact().getId(), user);
        contactNoteRepo.delete(note);
    }

    @Override
    public java.util.Map<String, Object> getContactAnalyticsByUser(User user) {
        java.util.List<Contact> contacts = contactRepo.findByUser(user);

        long total = contacts.size();
        long active = 0;
        long favorites = 0;
        long trash = 0;

        java.util.Map<String, Integer> categories = new java.util.HashMap<>();
        categories.put("WORK", 0);
        categories.put("PERSONAL", 0);
        categories.put("FAMILY", 0);
        categories.put("OTHER", 0);

        java.util.Map<String, Integer> professions = new java.util.HashMap<>();

        for (Contact c : contacts) {
            if (c.isDeleted()) {
                trash++;
            } else {
                active++;
                if (c.isFavorite()) {
                    favorites++;
                }
                String cat = c.getCategory() != null ? c.getCategory().toUpperCase() : "OTHER";
                categories.put(cat, categories.getOrDefault(cat, 0) + 1);

                String prof = c.getWork() != null && !c.getWork().trim().isEmpty() ? c.getWork().trim() : "Unspecified";
                professions.put(prof, professions.getOrDefault(prof, 0) + 1);
            }
        }

        java.util.Map<String, Object> response = new java.util.HashMap<>();
        response.put("total", total);
        response.put("active", active);
        response.put("favorites", favorites);
        response.put("trash", trash);
        response.put("categories", categories);
        response.put("professions", professions);

        return response;
    }

    // CSV Export
    @Override
    public void exportContactsToCsv(User user, Writer writer) throws IOException {
        // Fetch all active (non-deleted) contacts sorted by name
        Page<Contact> activeContactsPage = contactRepo.findByUserAndDeletedFalse(user, Pageable.unpaged());
        List<Contact> contacts = activeContactsPage.getContent();

        // Write CSV Header
        writer.write("Name,Nickname,Email,Phone,Profession,Category,Favorite,Address,Description\n");

        // Write Contact Rows
        for (Contact contact : contacts) {
            writer.write(String.format("%s,%s,%s,%s,%s,%s,%s,%s,%s\n",
                    escapeCsv(contact.getName()),
                    escapeCsv(contact.getNickname()),
                    escapeCsv(contact.getEmail()),
                    escapeCsv(contact.getPhone()),
                    escapeCsv(contact.getWork()),
                    escapeCsv(contact.getCategory()),
                    contact.isFavorite() ? "Yes" : "No",
                    escapeCsv(contact.getAddress()),
                    escapeCsv(contact.getDescription())
            ));
        }
        writer.flush();
    }

    private String escapeCsv(String value) {
        if (value == null) {
            return "";
        }
        String escaped = value.replace("\"", "\"\"");
        if (escaped.contains(",") || escaped.contains("\"") || escaped.contains("\n") || escaped.contains("\r")) {
            return "\"" + escaped + "\"";
        }
        return escaped;
    }
}
