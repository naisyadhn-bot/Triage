# TRIAGE Database Design — President University IT Helpdesk & Support Portal

## 1. Summary and Objectives
TRIAGE uses a normalized relational **SQLite** database (`node:sqlite`) designed to eliminate lost IT support requests by tracking every ticket from creation through SLA monitoring, staff assignment, internal/external communication, audit logging, CRM requester history, service health, and post-resolution CSAT feedback.

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ tickets : "submits (requester_id)"
    users ||--o{ tickets : "handles (assigned_to)"
    users ||--o{ ticket_comments : "writes"
    users ||--o{ ticket_history : "performs"
    users ||--o{ notifications : "receives"
    campus_services ||--o{ tickets : "impacts (service_id)"
    campus_services ||--o{ incidents : "experiences"
    sla_policies ||--o{ tickets : "governs (priority)"
    tickets ||--o{ ticket_comments : "contains"
    tickets ||--o{ ticket_history : "logs"
    tickets ||--o{ notifications : "triggers"
```

## 3. Table List & Data Dictionary

| Table | Purpose | Primary Key | Key Relationships |
| --- | --- | --- | --- |
| `users` | Requesters (students/lecturers/staff), IT agents, admins, and CRM notes | `id` | Referenced by `tickets`, `ticket_comments`, `ticket_history`, `notifications` |
| `sla_policies` | Response & resolution hour targets per priority level | `priority` | Referenced logically by `tickets.priority` |
| `tickets` | Core support ticket records, intake `channel`, `asset_tag`, SLA timestamps, and CSAT ratings | `id` | FK to `users` (`requester_id`, `assigned_to`), `campus_services` (`service_id`) |
| `ticket_comments` | Public replies and internal staff-only troubleshooting notes | `id` | FK to `tickets.id`, `users.id` |
| `ticket_history` | Immutable audit trail of status, priority, and assignee changes | `id` | FK to `tickets.id`, `users.id` |
| `campus_services` | Campus IT systems (`Operational`, `Degraded`, `Outage`) | `id` | Referenced by `tickets` and `incidents` |
| `incidents` | Service outage/degradation records, RCA summaries, CAPA actions, and stakeholder updates | `id` | FK to `campus_services.id`, `users.id` |
| `kb_articles` | Self-service Knowledge Base troubleshooting articles | `id` | FK to `users.id` |
| `canned_responses` | Reusable quick-reply templates for IT staff | `id` | FK to `users.id` |
| `notifications` | In-app notification feed for replies, assignments, and SLA alerts | `id` | FK to `users.id`, `tickets.id` |

## 4. Design Explanation
- **Separation of Public vs Internal Communication**: `ticket_comments.is_internal` ensures internal IT diagnostics are never exposed to requesters at the API level.
- **Automated SLA Governance**: On ticket creation, `sla_policies` calculates `sla_response_due` and `sla_resolution_due` timestamps so dashboards can flag `at_risk` or `breached` tickets in real time.
- **Auditability**: Every change to `status`, `priority`, `assigned_to`, or `csat_rating` writes a row to `ticket_history`.

