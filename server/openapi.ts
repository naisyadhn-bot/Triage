export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'TRIAGE — President University IT Helpdesk CRM & Support Ticketing API',
    version: '2.0.0',
    description:
      'REST API for TRIAGE (President University IT Helpdesk CRM and Support Ticketing System). Includes JWT authentication, ticketing lifecycle, bulk triage, SLA tracking, CSAT feedback, CRM requester & staff workload views, campus service monitoring, incident RCA/CAPA response, and health checks.',
  },
  servers: [{ url: '/', description: 'Current host' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/api/health': {
      get: {
        tags: ['Monitoring'],
        summary: 'System & database health check',
        security: [],
        responses: {
          '200': { description: 'Service and SQLite health status JSON' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate user and obtain JWT token',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'siti.habil@president.ac.id' },
                  password: { type: 'string', example: 'Admin123!' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'JWT token and user profile' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new requester account',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Andi Wijaya' },
                  email: { type: 'string', example: 'andi@student.president.ac.id' },
                  password: { type: 'string', example: 'Student123!' },
                  department: { type: 'string', example: 'Information Systems' },
                  campus_id: { type: 'string', example: '2026010999' },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Account created' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        responses: { '200': { description: 'Current user details' } },
      },
    },
    '/api/tickets': {
      get: {
        tags: ['Tickets'],
        summary: 'List tickets (scoped by role, supports filtering & search)',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'priority', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'assigned_to', in: 'query', schema: { type: 'string' } },
          { name: 'sla_status', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'List of tickets with SLA status' } },
      },
      post: {
        tags: ['Tickets'],
        summary: 'Create a new support ticket (auto-generates ticket key and SLA deadlines)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'description', 'category'],
                properties: {
                  title: { type: 'string', example: 'Wi-Fi drops in Room B-302' },
                  description: { type: 'string', example: 'Signal disconnects every 10 minutes.' },
                  category: { type: 'string', example: 'Network & Wi-Fi' },
                  priority: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
                  location: { type: 'string', example: 'Building B - Room 302' },
                  service_id: { type: 'integer', example: 1 },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Ticket created' } },
      },
    },
    '/api/tickets/{id}': {
      get: {
        tags: ['Tickets'],
        summary: 'Get ticket detail, comments, audit history, and requester CRM summary',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Ticket detail payload' } },
      },
      patch: {
        tags: ['Tickets'],
        summary: 'Update ticket status, priority, category, or assignee (Staff/Admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  status: { type: 'string' },
                  priority: { type: 'string' },
                  assigned_to: { type: 'integer', nullable: true },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Updated ticket' } },
      },
    },
    '/api/tickets/{id}/comments': {
      post: {
        tags: ['Tickets'],
        summary: 'Add public reply or internal staff note to a ticket',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['body'],
                properties: {
                  body: { type: 'string' },
                  is_internal: { type: 'boolean', default: false },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Comment added' } },
      },
    },
    '/api/tickets/{id}/csat': {
      post: {
        tags: ['Tickets'],
        summary: 'Submit CSAT rating (1-5) on Resolved/Closed ticket',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['rating'],
                properties: {
                  rating: { type: 'integer', minimum: 1, maximum: 5 },
                  comment: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'CSAT recorded' } },
      },
    },
    '/api/tickets/track': {
      get: {
        tags: ['Tickets'],
        summary: 'Public quick ticket lookup by Ticket ID and requester email',
        security: [],
        parameters: [
          { name: 'key', in: 'query', required: true, schema: { type: 'string', example: 'TKT-2026-0001' } },
          { name: 'email', in: 'query', required: true, schema: { type: 'string', example: 'raisha.aindy@student.president.ac.id' } },
        ],
        responses: {
          '200': { description: 'Sanitized public ticket status and reply timeline' },
          '404': { description: 'Ticket not found' },
        },
      },
    },
    '/api/tickets/{id}/confirm': {
      post: {
        tags: ['Tickets'],
        summary: 'Requester confirms resolution and closes Resolved ticket',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Ticket closed' } },
      },
    },
    '/api/tickets/{id}/reopen': {
      post: {
        tags: ['Tickets'],
        summary: 'Reopen a Resolved or Closed ticket with optional reason',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { reason: { type: 'string' } },
              },
            },
          },
        },
        responses: { '200': { description: 'Ticket reopened' } },
      },
    },
    '/api/tickets/bulk': {
      post: {
        tags: ['Tickets'],
        summary: 'Bulk update status, priority, or assignee for multiple tickets (Staff/Admin)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['ticketIds'],
                properties: {
                  ticketIds: { type: 'array', items: { type: 'integer' } },
                  status: { type: 'string' },
                  priority: { type: 'string' },
                  assigned_to: { type: 'integer', nullable: true },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Updated ticket count' } },
      },
    },
    '/api/tickets/export/csv': {
      get: {
        tags: ['Tickets'],
        summary: 'Export tickets to CSV (Staff/Admin)',
        responses: { '200': { description: 'CSV file download' } },
      },
    },
    '/api/crm/requesters': {
      get: {
        tags: ['CRM'],
        summary: 'List requester CRM directory with ticket counts & CSAT (Staff/Admin)',
        responses: { '200': { description: 'Requesters list' } },
      },
      post: {
        tags: ['CRM'],
        summary: 'Add a new campus requester contact to CRM (Staff/Admin)',
        responses: { '201': { description: 'Requester created' } },
      },
    },
    '/api/crm/requesters/{id}': {
      get: {
        tags: ['CRM'],
        summary: 'Get requester CRM profile and ticket history (Staff/Admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Requester profile' } },
      },
      patch: {
        tags: ['CRM'],
        summary: 'Update requester contact details and CRM notes (Staff/Admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Requester updated' } },
      },
    },
    '/api/crm/staff': {
      get: {
        tags: ['CRM'],
        summary: 'List IT staff agents and current workload metrics (Staff/Admin)',
        responses: { '200': { description: 'Staff workload list' } },
      },
    },
    '/api/analytics/overview': {
      get: {
        tags: ['Analytics'],
        summary: 'Executive KPIs, SLA compliance, CSAT distribution, SLA policies, and audit feed (Staff/Admin)',
        responses: { '200': { description: 'Analytics overview payload' } },
      },
    },
    '/api/services': {
      get: {
        tags: ['Services & Incidents'],
        summary: 'List campus IT services and incident log',
        security: [],
        responses: { '200': { description: 'Services and incidents' } },
      },
    },
    '/api/services/{id}/incidents': {
      post: {
        tags: ['Services & Incidents'],
        summary: 'Trigger or report a simulated service incident (Staff/Admin)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '201': { description: 'Incident created' } },
      },
    },
    '/api/services/incidents/{incidentId}/status': {
      patch: {
        tags: ['Services & Incidents'],
        summary: 'Transition incident lifecycle status (Investigating -> Identified -> Monitoring -> Resolved)',
        parameters: [
          { name: 'incidentId', in: 'path', required: true, schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'Incident updated' } },
      },
    },
    '/api/services/incidents/{incidentId}/resolve': {
      patch: {
        tags: ['Services & Incidents'],
        summary: 'Resolve an active incident with RCA, CAPA, and Stakeholder update (Staff/Admin)',
        parameters: [
          { name: 'incidentId', in: 'path', required: true, schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'Incident resolved' } },
      },
    },
    '/api/kb': {
      get: {
        tags: ['Knowledge Base'],
        summary: 'Search and browse published Knowledge Base articles',
        security: [],
        responses: { '200': { description: 'List of KB articles' } },
      },
      post: {
        tags: ['Knowledge Base'],
        summary: 'Publish a new Knowledge Base guide (Staff/Admin)',
        responses: { '201': { description: 'Article published' } },
      },
    },
    '/api/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'Get in-app notification feed for current user',
        responses: { '200': { description: 'Notifications list' } },
      },
    },
  },
};

