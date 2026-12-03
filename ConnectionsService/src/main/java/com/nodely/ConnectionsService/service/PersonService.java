package com.nodely.ConnectionsService.service;

import com.nodely.ConnectionsService.repository.PersonRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
@RequiredArgsConstructor
public class PersonService {

    private final PersonRepository personRepository;

    /** Idempotent: replaying the same user_created event never creates duplicate Person nodes. */
    public void createPerson(Long userId, String name) {
        personRepository.upsertPerson(userId, name);
    }

}
