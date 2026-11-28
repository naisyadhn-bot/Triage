import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '../utils/crypto.js';

export function seedDatabase(db: DatabaseSync): void {
  // Default SLA policies
  const insertSla = db.prepare(`
    INSERT OR IGNORE INTO sla_policies (priority, response_hours, resolution_hours)
    VALUES (?, ?, ?)
  `);
  insertSla.run('Critical', 1, 4);
  insertSla.run('High', 2, 12);
  insertSla.run('Medium', 4, 24);
  insertSla.run('Low', 8, 48);

  // Initial IT operations & support staff accounts
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, department, campus_id, phone, specialization)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminPass = hashPassword('Admin123!');
  const staffPass = hashPassword('Staff123!');

  const adminId = Number(
    insertUser.run(
      'Siti Muriah Fajriani Habil',
      'siti.habil@president.ac.id',
      adminPass,
      'admin',
      'Information Systems (President University)',
      '012202500051',
      '+62 811-2200-101',
      'IT Operations Admin • Escalation & SLA Governance'
    ).lastInsertRowid
  );

  const naisyaId = Number(
    insertUser.run(
      'Naisya Dheni Dinata',
      'naisya.dinata@president.ac.id',
      staffPass,
      'staff',
      'Information Systems (President University)',
      '012202500057',
      '+62 811-2200-102',
      'IT Support Specialist • eCampus, PUIS & PresUniv Account'
    ).lastInsertRowid
  );

  // Core campus IT services
  const insertService = db.prepare(`
    INSERT INTO campus_services (name, code, category, status, uptime_percent, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertService.run(
    'PresUniv Campus Wi-Fi',
    'SVC-WIFI',
    'Network & Wi-Fi',
    'Operational',
    99.9,
    'Campus-wide wireless network covering official SSIDs: PresUniv Class, PresUniv Student, PresUniv Staff, and PresUniv Library.'
  );

  insertService.run(
    'PUIS (President University Information System)',
    'SVC-PUIS',
    'LMS & Portal',
    'Operational',
    99.9,
    'Course registration (KRS), class schedules, attendance recap, and tuition billing portal.'
  );

  insertService.run(
    'eCampus (LMS)',
    'SVC-ECAMPUS',
    'LMS & Portal',
    'Operational',
    99.9,
    'Moodle-based course materials, quiz submissions, forums, and assignment uploads.'
  );

  insertService.run(
    'PresUniv Account (PUIS & eCampus)',
    'SVC-SSO',
    'Account & SSO',
    'Operational',
    99.9,
    'Student & staff credentials, password reset, and account access for PUIS and eCampus.'
  );

  insertService.run(
    'Classrooms, Labs & Lecture Theatres',
    'SVC-LAB',
    'Hardware & Lab',
    'Operational',
    99.9,
    'Workstations, projectors, smartboards, and print stations across Building A, Building B, Building C, and Theatre 1 - 3.'
  );

  // Standard canned responses
  const insertCanned = db.prepare(`
    INSERT INTO canned_responses (title, category, body, created_by)
    VALUES (?, ?, ?, ?)
  `);
  insertCanned.run(
    'PresUniv Wi-Fi Password Reset',
    'Network & Wi-Fi',
    'After changing your PresUniv Account password, please click "Forget This Network" on PresUniv Student / PresUniv Class / PresUniv Library, reconnect using your full @student.president.ac.id or @president.ac.id email, and accept the campus RADIUS certificate.',
    naisyaId
  );
  insertCanned.run(
    'PUIS / eCampus Password Reset Verification',
    'Account & SSO',
    'Your PresUniv Account password for PUIS and eCampus has been reset. Please sign in with your temporary password and update it immediately.',
    naisyaId
  );
  insertCanned.run(
    'eCampus Cache & Browser Troubleshooting',
    'LMS & Portal',
    'Please clear your browser cookies/cache for ecampus.president.ac.id or try an Incognito window. If the file is over 10MB, compress it or split into parts before re-uploading.',
    naisyaId
  );
  insertCanned.run(
    'Classroom AV Technician Dispatched',
    'Hardware & Lab',
    'An IT technician has been dispatched to your classroom / lecture theatre and will arrive within 10 minutes. Please keep the podium cabinet unlocked if possible.',
    naisyaId
  );
  insertCanned.run(
    'Ticket Resolved — Request CSAT Feedback',
    'General',
    'We are glad this issue has been resolved! We have marked this ticket as Resolved. Please take a moment to rate your support experience using the 1–5 star survey on your ticket page.',
    adminId
  );

  // Self-service knowledge base articles
  const insertKb = db.prepare(`
    INSERT INTO kb_articles (title, category, summary, content, views, helpful_count, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertKb.run(
    'How to Submit & Track a Campus IT Ticket',
    'General',
    'Quick 4-step guide for President University students and lecturers to report IT issues and track resolution.',
    '1. Check Service Status: Visit the Campus Service Status page first to see if eCampus, PUIS, or PresUniv Wi-Fi is currently experiencing scheduled maintenance or an active notice.\n2. Submit Ticket: Click "Submit Ticket", choose a matching category (or Quick Issue Template), include your building/room (e.g., B.308 Classroom, Theatre 1, Adam Kurniawan Library), and describe the issue.\n3. Track Progress: Follow live status updates (Open -> Triaged -> In Progress -> Resolved) in "My Tickets" or via the public Ticket Tracker using your Ticket ID and PresUniv email.\n4. Rate Resolution: Once IT Support marks your ticket as Resolved, confirm the fix and submit a 1–5 star satisfaction rating to help us improve campus IT services.',
    520,
    114,
    adminId
  );
  insertKb.run(
    'How to Connect to PresUniv Campus Wi-Fi (Class, Student, Staff & Library)',
    'Network & Wi-Fi',
    'Step-by-step setup guide for PresUniv Class, PresUniv Student, PresUniv Staff, and PresUniv Library SSIDs.',
    '1. Open Wi-Fi settings and select the appropriate SSID (PresUniv Student, PresUniv Class, PresUniv Staff, or PresUniv Library).\n2. Enter your full PresUniv email (e.g. name@student.president.ac.id or name@president.ac.id) as the username.\n3. Enter your PresUniv Account password.\n4. If prompted to trust the campus RADIUS certificate, click Trust / Connect.\n\nTroubleshooting: If you recently changed your password, click "Forget Network" first before reconnecting.',
    412,
    89,
    naisyaId
  );
  insertKb.run(
    'Resetting Your PresUniv Account Password (PUIS & eCampus)',
    'Account & SSO',
    'What to do when you forget your password or get locked out of PUIS and eCampus.',
    'If you forgot your PresUniv Account password or are locked out of PUIS / eCampus, submit a ticket under Account & SSO with your Student/Staff ID number so IT Support can issue a credential reset.',
    289,
    64,
    naisyaId
  );
  insertKb.run(
    'Fixing eCampus (LMS) Assignment Upload Timeouts',
    'LMS & Portal',
    'Recommended file sizes, supported browsers, and steps if your eCampus submission hangs.',
    '• Maximum single file size: 20 MB (PDF/DOCX/ZIP).\n• Use Chrome or Edge (latest version) and disable aggressive ad-blockers on eCampus.\n• Always check the Campus Service Status page before deadline hours if uploads appear slow.',
    198,
    47,
    naisyaId
  );
  insertKb.run(
    'Classroom & Lecture Theatre Projector / HDMI Troubleshooting Checklist',
    'Hardware & Lab',
    'Quick 60-second check for A.215, B.308, Building C Classrooms, and Theatre 1 - 3 before calling AV support.',
    '1. Verify the wall/podium power switch is ON.\n2. Press "Source" or "Input" on the projector remote and cycle to HDMI-1 or HDMI-2.\n3. On Windows laptops press Win+P and choose "Duplicate" or "Extend".\n4. If still blank, open a Critical ticket with your Room Code (e.g. B.308 Classroom or Theatre 1) for immediate dispatch.',
    156,
    41,
    naisyaId
  );
  insertKb.run(
    'Accessing PUIS (President University Information System) Off-Campus',
    'LMS & Portal',
    'Tips for smooth KRS registration, attendance recap, and tuition portal access.',
    'Access PUIS using your @student.president.ac.id or @president.ac.id credentials. If you encounter an HTTP 500 or session timeout, clear browser cookies for PUIS or open an Incognito window.',
    234,
    53,
    naisyaId
  );
}
