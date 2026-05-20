package com.smart.controllers;

import com.smart.dto.ContactDto;
import com.smart.dto.MessageResponse;
import com.smart.entities.Contact;
import com.smart.entities.ContactNote;
import com.smart.entities.User;
import com.smart.services.ContactService;
import com.smart.services.UserService;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/contacts")
public class ContactController {

    @Autowired
    private ContactService contactService;

    @Autowired
    private UserService userService;

    private User getAuthenticatedUser(UserDetails userDetails) {
        return userService.getUserByEmail(userDetails.getUsername());
    }

    @PostMapping
    public ResponseEntity<Contact> createContact(
            @Valid @RequestBody ContactDto contactDto,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        Contact savedContact = contactService.saveContact(contactDto, user);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedContact);
    }

    @GetMapping
    public ResponseEntity<Page<Contact>> getContacts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "name") String sortBy,
            @RequestParam(defaultValue = "asc") String direction,
            @RequestParam(required = false) String category,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        Page<Contact> contacts = contactService.getContactsByUser(user, category, page, size, sortBy, direction);
        return ResponseEntity.ok(contacts);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Contact> getContactById(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        Contact contact = contactService.getContactByIdAndUser(id, user);
        return ResponseEntity.ok(contact);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Contact> updateContact(
            @PathVariable Long id,
            @Valid @RequestBody ContactDto contactDto,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        Contact updatedContact = contactService.updateContact(id, contactDto, user);
        return ResponseEntity.ok(updatedContact);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<MessageResponse> deleteContact(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        contactService.deleteContact(id, user);
        return ResponseEntity.ok(new MessageResponse("Contact moved to Trash Bin!", true));
    }

    @PatchMapping("/{id}/favorite")
    public ResponseEntity<Contact> toggleFavorite(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        Contact updatedContact = contactService.toggleFavorite(id, user);
        return ResponseEntity.ok(updatedContact);
    }

    @GetMapping("/search")
    public ResponseEntity<Page<Contact>> searchContacts(
            @RequestParam String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "name") String sortBy,
            @RequestParam(defaultValue = "asc") String direction,
            @RequestParam(required = false) String category,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        Page<Contact> contacts = contactService.searchContactsByUser(user, query, category, page, size, sortBy, direction);
        return ResponseEntity.ok(contacts);
    }

    // --- Trash Bin Endpoints ---

    @GetMapping("/trash")
    public ResponseEntity<Page<Contact>> getTrashContacts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        Page<Contact> trashContacts = contactService.getTrashContactsByUser(user, page, size);
        return ResponseEntity.ok(trashContacts);
    }

    @PutMapping("/{id}/restore")
    public ResponseEntity<Contact> restoreContact(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        Contact restoredContact = contactService.restoreContact(id, user);
        return ResponseEntity.ok(restoredContact);
    }

    @DeleteMapping("/{id}/permanent")
    public ResponseEntity<MessageResponse> deleteContactPermanently(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        contactService.deleteContactPermanently(id, user);
        return ResponseEntity.ok(new MessageResponse("Contact permanently deleted!", true));
    }

    // --- Notes Endpoints ---

    @PostMapping("/{id}/notes")
    public ResponseEntity<ContactNote> addNote(
            @PathVariable Long id,
            @RequestBody Map<String, String> payload,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        String content = payload.get("content");
        if (content == null || content.trim().isEmpty()) {
            throw new IllegalArgumentException("Note content cannot be empty.");
        }
        ContactNote savedNote = contactService.addNoteToContact(id, content, user);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedNote);
    }

    @GetMapping("/{id}/notes")
    public ResponseEntity<List<ContactNote>> getNotes(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        List<ContactNote> notes = contactService.getNotesForContact(id, user);
        return ResponseEntity.ok(notes);
    }

    @DeleteMapping("/notes/{noteId}")
    public ResponseEntity<MessageResponse> deleteNote(
            @PathVariable Long noteId,
            @AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        contactService.deleteNoteFromContact(noteId, user);
        return ResponseEntity.ok(new MessageResponse("Note deleted successfully!", true));
    }

    // --- CSV Export Endpoint ---

    @GetMapping("/export/csv")
    public void exportContacts(
            HttpServletResponse response,
            @AuthenticationPrincipal UserDetails userDetails) throws IOException {
        User user = getAuthenticatedUser(userDetails);
        
        response.setContentType("text/csv");
        response.setHeader("Content-Disposition", "attachment; filename=\"contacts_export.csv\"");
        
        contactService.exportContactsToCsv(user, response.getWriter());
    }
}
