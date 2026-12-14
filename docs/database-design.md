# ChatKori Database Design

## Main Models

### User

- id
- username
- email
- password
- avatar
- bio
- isOnline
- lastSeen
- createdAt
- updatedAt

### Conversation

- id
- type
- name
- image
- createdAt

### Participant

Connects users to conversations.

- id
- conversationId
- userId
- role
- joinedAt

### Message

- id
- conversationId
- senderId
- content
- messageType
- createdAt
- updatedAt
- edited

### Attachment

- id
- messageId
- url
- fileName
- mimeType
- size

### Reaction

- id
- messageId
- userId
- emoji