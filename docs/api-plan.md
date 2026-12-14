
`api-plan.md`

```md
# ChatKori API Plan

## Authentication

- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`

## Users

- `GET /users`
- `GET /users/:id`
- `PATCH /users/:id`

## Conversations

- `GET /conversations`
- `POST /conversations`
- `GET /conversations/:id`
- `DELETE /conversations/:id`

## Messages

- `GET /messages`
- `POST /messages`
- `PATCH /messages/:id`
- `DELETE /messages/:id`

## Attachments

- `POST /attachments`
- `DELETE /attachments/:id`