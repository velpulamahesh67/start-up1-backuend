import express from 'express';
import { body } from 'express-validator';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as leadController from '../controllers/leadController.js';

const router = express.Router();

// Apply protect middleware to ALL routes in this file
router.use(protect);

/**
 * Validation rules for creating and updating a lead.
 * Validates fields: name, company, email, status, and source.
 */
const leadValidation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2 })
    .withMessage('Name must be at least 2 characters'),
  body('company')
    .trim()
    .notEmpty()
    .withMessage('Company is required'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email'),
  body('status')
    .optional()
    .isIn(['New', 'Contacted', 'Meeting Scheduled', 'Proposal Sent', 'Won', 'Lost'])
    .withMessage('Status must be one of: New, Contacted, Meeting Scheduled, Proposal Sent, Won, Lost'),
  body('source')
    .optional()
    .isIn(['Website', 'Referral', 'LinkedIn', 'Cold Call', 'Email Campaign', 'Other'])
    .withMessage('Source must be one of: Website, Referral, LinkedIn, Cold Call, Email Campaign, Other')
];

/**
 * Validation rules for updating a lead's status.
 * Ensures only a valid status enum value can be provided.
 */
const statusValidation = [
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['New', 'Contacted', 'Meeting Scheduled', 'Proposal Sent', 'Won', 'Lost'])
    .withMessage('Status must be one of: New, Contacted, Meeting Scheduled, Proposal Sent, Won, Lost')
];

/**
 * Lead Route Definitions (8 Endpoints)
 * Defined in chronological order, with static paths positioned before dynamic parameters to avoid collisions.
 */

// Route 1: Get aggregated lead stats (dashboard totals)
router.get('/stats', leadController.getLeadStats);
router.get('/stats/summary', leadController.getLeadStats);

// Route 2: Get monthly lead stats for the last 6 months (analytics chart)
router.get('/monthly-stats', leadController.getMonthlyStats);
router.get('/stats/monthly', leadController.getMonthlyStats);

// Route 2.5: Search leads for autocomplete
router.get('/search', leadController.searchLeads);

// Route 3: Get all leads with filtering, search, pagination, and sorting
router.get('/', leadController.getLeads);

// Route 4: Create a new lead
router.post('/', validate(leadValidation), leadController.createLead);

// Route 5: Get a single lead by ID
router.get('/:id', leadController.getLeadById);

// Route 6: Update a lead by ID (excluding owner)
router.put('/:id', validate(leadValidation), leadController.updateLead);

// Route 7: Update lead status by ID
router.patch('/:id/status', validate(statusValidation), leadController.updateLeadStatus);

// Route 8: Delete a lead by ID
router.delete('/:id', leadController.deleteLead);

export default router;
