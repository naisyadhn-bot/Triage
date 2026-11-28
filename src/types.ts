export type UserRole = 'requester' | 'staff' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  campus_id: string | null;
  specialization: string | null;
}

export type TicketPriority = 'Critical' | 'High' | 'Medium' | 'Low';
export type TicketStatus =
  | 'Open'
  | 'Triaged'
  | 'In Progress'
  | 'Waiting on User'
  | 'Resolved'
  | 'Closed';
export type SlaState = 'met' | 'on_track' | 'at_risk' | 'breached';

export interface Ticket {
  id: number;
  ticket_key: string;
  title: string;
  description: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  location: string | null;
  channel: string;
  asset_tag: string | null;
  service_id: number | null;
  service_name: string | null;
  requester_id: number;
  requester_name: string;
  requester_email: string;
  requester_department: string;
  assigned_to: number | null;
  assignee_name: string | null;
  assignee_email: string | null;
  sla_response_due: string;
  sla_resolution_due: string;
  first_response_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  csat_rating: number | null;
  csat_comment: string | null;
  created_at: string;
  updated_at: string;
  sla_status: SlaState;
}

export interface TicketComment {
  id: number;
  ticket_id: number;
  author_id: number;
  author_name: string;
  author_role: UserRole;
  author_specialization: string | null;
  body: string;
  is_internal: number;
  created_at: string;
}

export interface TicketHistoryItem {
  id: number;
  ticket_id: number;
  actor_id: number;
  actor_name: string;
  actor_role: UserRole;
  action: string;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

export interface RequesterStats {
  id: number;
  name: string;
  email: string;
  department: string;
  campus_id: string | null;
  phone: string | null;
  notes?: string | null;
  total_tickets: number;
  open_tickets: number;
  avg_csat: number | null;
}

export interface CrmRequester extends RequesterStats {
  resolved_tickets: number;
  last_ticket_activity: string | null;
  created_at: string;
}

export interface StaffMember {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  specialization: string | null;
  campus_id: string | null;
  total_assigned: number;
  active_workload: number;
  in_progress_count: number;
  resolved_count: number;
  urgent_count: number;
  avg_csat: number | null;
}

export interface CampusService {
  id: number;
  name: string;
  code: string;
  category: string;
  status: 'Operational' | 'Degraded' | 'Outage';
  uptime_percent: number;
  description: string;
  updated_at: string;
}

export interface Incident {
  id: number;
  service_id: number;
  service_name: string;
  service_code: string;
  title: string;
  severity: 'Minor' | 'Major' | 'Critical';
  status: 'Investigating' | 'Identified' | 'Monitoring' | 'Resolved';
  description: string;
  rca_summary: string | null;
  capa_action: string | null;
  stakeholder_update: string | null;
  reporter_name: string | null;
  started_at: string;
  resolved_at: string | null;
}

export interface KbArticle {
  id: number;
  title: string;
  category: string;
  summary: string;
  content: string;
  views: number;
  helpful_count: number;
  author_name: string | null;
  updated_at: string;
}

export interface CannedResponse {
  id: number;
  title: string;
  category: string;
  body: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  ticket_id: number | null;
  title: string;
  message: string;
  type: string;
  is_read: number;
  created_at: string;
}

export interface AnalyticsOverview {
  kpis: {
    totalTickets: number;
    unresolvedTickets: number;
    unassignedTickets: number;
    resolvedTickets: number;
    breachedCount: number;
    atRiskCount: number;
    slaComplianceRate: number;
    avgResolutionHours: number;
    firstResponseAvgHours: number;
    avgCsat: number | null;
    csatResponses: number;
  };
  byStatus: { label: string; count: number }[];
  byPriority: { label: string; count: number }[];
  byCategory: { label: string; count: number }[];
  staffWorkload: {
    id: number;
    name: string;
    specialization: string | null;
    open_assigned: number;
    resolved_assigned: number;
    total_assigned: number;
  }[];
  serviceStats: {
    total_services: number;
    operational_count: number;
    impacted_count: number;
  };
  csatDistribution: { rating: number; count: number }[];
  slaPolicies: { priority: string; response_hours: number; resolution_hours: number }[];
  recentActivity: {
    id: number;
    ticket_id: number;
    ticket_key: string;
    ticket_title: string;
    action: string;
    old_value: string | null;
    new_value: string | null;
    created_at: string;
    actor_name: string;
  }[];
  dailyTrend: { day: string; created: number; resolved: number }[];
}

export interface HealthStatus {
  status: 'ok' | 'degraded' | 'error';
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    connected: boolean;
    engine: string;
    latencyMs: number;
    ticketCount: number;
    usersCount?: number;
    incidentsCount?: number;
    kbCount?: number;
  };
  memory: {
    rssMb: number;
    heapUsedMb: number;
  };
  servicesSummary: { status: string; count: number }[];
}

