import type { WorkHeader } from "../types";

export const DEFAULT_WORK_HEADERS: WorkHeader[] = [
  {
    id: "hdr-engineering",
    name: "Engineering & Bugs",
    description: "Code changes, bug fixes, deployments, pull requests, technical debt, and infrastructure.",
    createdAt: 1,
  },
  {
    id: "hdr-clients",
    name: "Client & Stakeholder",
    description: "Follow-ups, proposals, meetings, status updates, reviews, and external communication.",
    createdAt: 2,
  },
  {
    id: "hdr-finance",
    name: "Finance & Admin",
    description: "Invoices, taxes, payroll, contracts, compliance filings, and vendor renewals.",
    createdAt: 3,
  },
  {
    id: "hdr-operations",
    name: "Operations & Supplies",
    description: "Equipment orders, office logistics, travel bookings, and recurring team processes.",
    createdAt: 4,
  },
  {
    id: "hdr-personal",
    name: "Personal & Errands",
    description: "Appointments, personal reminders, errands, and household tasks.",
    createdAt: 5,
  },
];

export const SAMPLE_WORK_BATCH = `Fix Safari OAuth redirect issue on staging before Friday
Send Q4 retainer invoice to Acme Corp
Order 4 replacement monitor arms for the design desk
Follow up with Sarah on the revised onboarding copy
Schedule annual dental checkup next week
Renew domain SSL certificate for billing portal`;
