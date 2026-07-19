import mongoose from 'mongoose';
import Lead from '../models/Lead.js';
import {
  successResponse,
  errorResponse,
  paginatedResponse
} from '../utils/apiResponse.js';

/**
 * Helper to check if a query parameter is a valid non-empty string.
 * Prevents issues with stringified 'null' and 'undefined' values from front-end.
 * 
 * @param {any} val - The parameter value to check.
 * @returns {Boolean} True if parameter is a valid non-empty query string.
 */
const isValidQueryParam = (val) => {
  return typeof val === 'string' && val.trim() !== '' && val !== 'undefined' && val !== 'null';
};

/**
 * Log utility for development environment.
 * 
 * @param {String} message - Message to log.
 */
const devLog = (message) => {
  if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
    console.log(`[LeadController] ${message}`);
  }
};

/**
 * Fetch a paginated, sorted, and dynamically filtered list of leads owned by the authenticated user.
 * 
 * @param {Object} req - Express request object.
 * @param {Object} req.query - Query parameters.
 * @param {String} [req.query.status] - Filter by lead status.
 * @param {String} [req.query.search] - Search query matching name, company, or email.
 * @param {String} [req.query.source] - Filter by acquisition source.
 * @param {String} [req.query.dateFrom] - Start date filter (inclusive).
 * @param {String} [req.query.dateTo] - End date filter (inclusive).
 * @param {Number|String} [req.query.page=1] - Page number for pagination.
 * @param {Number|String} [req.query.limit=20] - Number of records per page.
 * @param {String} [req.query.sortBy='createdAt'] - Field to sort by.
 * @param {String} [req.query.sortOrder='desc'] - Sort direction ('asc' or 'desc').
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 * @returns {Promise<void>} Sends paginated response of leads.
 */
export const getLeads = async (req, res, next) => {
  try {
    const {
      status,
      search,
      source,
      dateFrom,
      dateTo,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    devLog(`getLeads invoked by user ${req.user._id} with query ${JSON.stringify(req.query)}`);

    // 1. Build filter object with owner isolation enforced
    const filter = { owner: req.user._id };

    // 2. Add status filter if provided and not 'All'
    if (isValidQueryParam(status) && status !== 'All') {
      filter.status = status;
    }

    // 3. Add source filter if provided and not 'All'
    if (isValidQueryParam(source) && source !== 'All') {
      filter.source = source;
    }

    // 4. Add date filters if provided
    if (isValidQueryParam(dateFrom) || isValidQueryParam(dateTo)) {
      filter.createdAt = {};
      if (isValidQueryParam(dateFrom)) {
        const parsedFrom = new Date(dateFrom);
        if (!isNaN(parsedFrom.getTime())) {
          filter.createdAt.$gte = parsedFrom;
        }
      }
      if (isValidQueryParam(dateTo)) {
        const parsedTo = new Date(dateTo);
        if (!isNaN(parsedTo.getTime())) {
          filter.createdAt.$lte = parsedTo;
        }
      }
      // Clean up createdAt field if no valid dates were processed
      if (Object.keys(filter.createdAt).length === 0) {
        delete filter.createdAt;
      }
    }

    // 5. Add search filter if provided (matching name, company, or email via case-insensitive regex)
    if (isValidQueryParam(search)) {
      const escapedSearch = search.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { company: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } }
      ];
    }

    // 6. Parse pagination parameters safely
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    // 7. Build sort object
    const validSortFields = ['createdAt', 'name', 'company', 'email', 'status', 'source'];
    const finalSortBy = validSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const finalSortOrder = sortOrder === 'asc' ? 1 : -1;
    const sort = { [finalSortBy]: finalSortOrder };

    // 8. Execute find query and count total in parallel
    const [leads, total] = await Promise.all([
      Lead.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limitNum),
      Lead.countDocuments(filter)
    ]);

    devLog(`getLeads successful. Found ${leads.length} leads (Total: ${total})`);

    // 9. Return standard paginated response
    return paginatedResponse(res, leads, total, pageNum, limitNum);
  } catch (error) {
    devLog(`getLeads error: ${error.message}`);
    next(error);
  }
};

/**
 * Create a new lead owned by the authenticated user.
 * 
 * @param {Object} req - Express request object.
 * @param {Object} req.body - Lead detail fields (name, company, email, phone, status, source, notes).
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 * @returns {Promise<void>} Sends 201 response with the newly created lead.
 * @description Side Effects: Saves a new Lead document into the database.
 */
export const createLead = async (req, res, next) => {
  try {
    devLog(`createLead invoked by user ${req.user._id}`);

    // Create lead with destructured body parameters and owner id
    const lead = new Lead({
      ...req.body,
      owner: req.user._id
    });

    await lead.save();
    devLog(`createLead successful. Created lead ID: ${lead._id}`);

    return successResponse(res, lead, 'Lead created successfully', 201);
  } catch (error) {
    devLog(`createLead error: ${error.message}`);
    next(error);
  }
};

/**
 * Get a single lead by its ID (must belong to authenticated user).
 * 
 * @param {Object} req - Express request object.
 * @param {String} req.params.id - The ID of the lead.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 * @returns {Promise<void>} Sends 200 response with the lead details.
 * @description Side Effects: Performs a read query on the Lead database.
 */
export const getLeadById = async (req, res, next) => {
  try {
    devLog(`getLeadById invoked for ID ${req.params.id} by user ${req.user._id}`);

    const lead = await Lead.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!lead) {
      devLog(`getLeadById lead not found for ID ${req.params.id}`);
      return errorResponse(res, 'Lead not found', 404);
    }

    devLog(`getLeadById successful for ID ${req.params.id}`);
    return successResponse(res, lead, 'Lead retrieved successfully');
  } catch (error) {
    devLog(`getLeadById error: ${error.message}`);
    next(error);
  }
};

/**
 * Update a lead by ID (must belong to authenticated user, cannot change owner).
 * 
 * @param {Object} req - Express request object.
 * @param {String} req.params.id - The ID of the lead.
 * @param {Object} req.body - Lead detail fields to update.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 * @returns {Promise<void>} Sends 200 response with the updated lead.
 * @description Side Effects: Updates a Lead document in the database.
 */
export const updateLead = async (req, res, next) => {
  try {
    devLog(`updateLead invoked for ID ${req.params.id} by user ${req.user._id}`);

    // Prevent changing the owner field
    if (req.body.owner) {
      delete req.body.owner;
    }

    const updatedLead = await Lead.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      req.body,
      { new: true, runValidators: true }
    );

    if (!updatedLead) {
      devLog(`updateLead lead not found for ID ${req.params.id}`);
      return errorResponse(res, 'Lead not found', 404);
    }

    devLog(`updateLead successful for ID ${req.params.id}`);
    return successResponse(res, updatedLead, 'Lead updated successfully');
  } catch (error) {
    devLog(`updateLead error: ${error.message}`);
    next(error);
  }
};

/**
 * Update only the status of a lead by ID (must belong to authenticated user).
 * 
 * @param {Object} req - Express request object.
 * @param {String} req.params.id - The ID of the lead.
 * @param {Object} req.body - Object containing the new status.
 * @param {String} req.body.status - The new status of the lead.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 * @returns {Promise<void>} Sends 200 response with the updated lead.
 * @description Side Effects: Updates a Lead document's status in the database.
 */
export const updateLeadStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    devLog(`updateLeadStatus invoked for ID ${req.params.id} by user ${req.user._id} with status: ${status}`);

    const updatedLead = await Lead.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { status },
      { new: true, runValidators: true }
    );

    if (!updatedLead) {
      devLog(`updateLeadStatus lead not found for ID ${req.params.id}`);
      return errorResponse(res, 'Lead not found', 404);
    }

    devLog(`updateLeadStatus successful for ID ${req.params.id}`);
    return successResponse(res, updatedLead, 'Lead status updated successfully');
  } catch (error) {
    devLog(`updateLeadStatus error: ${error.message}`);
    next(error);
  }
};

/**
 * Delete a lead by ID (must belong to authenticated user).
 * 
 * @param {Object} req - Express request object.
 * @param {String} req.params.id - The ID of the lead.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 * @returns {Promise<void>} Sends 200 response with success message.
 * @description Side Effects: Deletes a Lead document from the database.
 */
export const deleteLead = async (req, res, next) => {
  try {
    devLog(`deleteLead invoked for ID ${req.params.id} by user ${req.user._id}`);

    const lead = await Lead.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!lead) {
      devLog(`deleteLead lead not found for ID ${req.params.id}`);
      return errorResponse(res, 'Lead not found', 404);
    }

    await lead.deleteOne();
    devLog(`deleteLead successful for ID ${req.params.id}`);

    return res.status(200).json({
      success: true,
      message: 'Lead deleted successfully'
    });
  } catch (error) {
    devLog(`deleteLead error: ${error.message}`);
    next(error);
  }
};

/**
 * Get advanced lead aggregation statistics (total count, status breakdown, conversion rate,
 * source breakdown, monthly counts, and month-over-month growth rate) in a single DB query.
 * 
 * @param {Object} req - Express request object.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 * @returns {Promise<void>} Sends 200 response with aggregated statistics object.
 */
export const getLeadStats = async (req, res, next) => {
  try {
    devLog(`getLeadStats invoked by user ${req.user._id}`);

    const ownerId = new mongoose.Types.ObjectId(req.user._id);

    // Calculate dates for current and previous calendar months
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const endOfThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    // Single database query using Lead.aggregate() with $facet
    const [aggResult] = await Lead.aggregate([
      {
        $match: { owner: ownerId }
      },
      {
        $facet: {
          total: [
            { $count: 'count' }
          ],
          statusGroups: [
            {
              $group: {
                _id: '$status',
                count: { $sum: 1 }
              }
            }
          ],
          sourceGroups: [
            {
              $group: {
                _id: '$source',
                count: { $sum: 1 }
              }
            }
          ],
          thisMonthCount: [
            {
              $match: {
                createdAt: { $gte: startOfThisMonth, $lte: endOfThisMonth }
              }
            },
            { $count: 'count' }
          ],
          lastMonthCount: [
            {
              $match: {
                createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth }
              }
            },
            { $count: 'count' }
          ]
        }
      }
    ]);

    const totalLeads = aggResult?.total[0]?.count || 0;
    const thisMonthLeads = aggResult?.thisMonthCount[0]?.count || 0;
    const lastMonthLeads = aggResult?.lastMonthCount[0]?.count || 0;

    // Initialize status breakdown with all CRM pipeline stages (defined in schema)
    const statusBreakdown = {
      'New': 0,
      'Contacted': 0,
      'Meeting Scheduled': 0,
      'Proposal Sent': 0,
      'Won': 0,
      'Lost': 0
    };

    aggResult?.statusGroups?.forEach(group => {
      if (group._id && group._id in statusBreakdown) {
        statusBreakdown[group._id] = group.count;
      }
    });

    // Initialize source breakdown with all enum acquisition channels
    const sourceBreakdown = {
      'Website': 0,
      'Referral': 0,
      'LinkedIn': 0,
      'Cold Call': 0,
      'Email Campaign': 0,
      'Other': 0
    };

    aggResult?.sourceGroups?.forEach(group => {
      if (group._id && group._id in sourceBreakdown) {
        sourceBreakdown[group._id] = group.count;
      }
    });

    // conversionRate = (won / total) * 100, rounded to 1 decimal place.
    // Handles division by zero edge case when totalLeads is 0.
    const wonLeads = statusBreakdown['Won'] || 0;
    const conversionRate = totalLeads > 0
      ? Math.round((wonLeads / totalLeads) * 100 * 10) / 10
      : 0.0;

    // growthRate = ((thisMonth - lastMonth) / lastMonth) * 100, rounded to 1 decimal place.
    // Handles division by zero edge case when lastMonthLeads is 0.
    let growthRate = 0.0;
    if (lastMonthLeads > 0) {
      growthRate = Math.round(((thisMonthLeads - lastMonthLeads) / lastMonthLeads) * 100 * 10) / 10;
    } else if (thisMonthLeads > 0) {
      growthRate = 100.0; // 100% growth if baseline was 0 and current month has leads
    }

    const stats = {
      totalLeads,
      statusBreakdown,
      conversionRate,
      sourceBreakdown,
      thisMonthLeads,
      lastMonthLeads,
      growthRate
    };

    devLog(`getLeadStats successful. Stats calculated: ${JSON.stringify(stats)}`);
    return successResponse(res, stats, 'Lead statistics retrieved successfully');
  } catch (error) {
    devLog(`getLeadStats error: ${error.message}`);
    next(error);
  }
};

/**
 * Get monthly aggregated lead statistics (totals, won, lost, and conversion rates) for the last 6 months.
 * Sorted chronologically from oldest to newest, handling zero-lead months.
 * 
 * @param {Object} req - Express request object.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 * @returns {Promise<void>} Sends 200 response with chronological monthly statistics array.
 */
export const getMonthlyStats = async (req, res, next) => {
  try {
    devLog(`getMonthlyStats invoked by user ${req.user._id}`);

    const ownerId = new mongoose.Types.ObjectId(req.user._id);

    // Calculate the start date (6 months ago, starting from the 1st day of that month)
    // Avoid the JavaScript date overflow rollover bug (e.g. July 31st to February 31st)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setDate(1); // Set to day 1 first
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5); // Subtract 5 months to span exactly 6 calendar months
    sixMonthsAgo.setHours(0, 0, 0, 0);

    // Group leads by year and month
    const monthlyGroups = await Lead.aggregate([
      {
        $match: {
          owner: ownerId,
          createdAt: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          total: { $sum: 1 },
          won: {
            $sum: { $cond: [{ $eq: ['$status', 'Won'] }, 1, 0] }
          },
          lost: {
            $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] }
          }
        }
      }
    ]);

    // Pre-populate the last 6 months in chronological order to guarantee zero-filling
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const results = [];
    
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      
      results.push({
        monthLabel: `${monthNames[d.getMonth()]} ${d.getFullYear()}`,
        year: d.getFullYear(),
        monthNum: d.getMonth() + 1, // 1-indexed to match MongoDB $month operator
        total: 0,
        won: 0,
        lost: 0
      });
    }

    // Map aggregated Mongoose data to our chronological results structure
    monthlyGroups.forEach(group => {
      const match = results.find(
        r => r.year === group._id.year && r.monthNum === group._id.month
      );
      if (match) {
        match.total = group.total;
        match.won = group.won;
        match.lost = group.lost;
      }
    });

    // Format the final array output to discard helper fields and calculate conversionRate
    const finalData = results.map(({ monthLabel, total, won, lost }) => {
      const conversionRate = total > 0
        ? Math.round((won / total) * 100 * 10) / 10
        : 0.0;
      return {
        month: monthLabel,
        total,
        won,
        lost,
        conversionRate
      };
    });

    devLog(`getMonthlyStats successful. Data: ${JSON.stringify(finalData)}`);
    return successResponse(res, finalData, 'Monthly statistics retrieved successfully');
  } catch (error) {
    devLog(`getMonthlyStats error: ${error.message}`);
    next(error);
  }
};

/**
 * Autocomplete quick search for leads matching a query string.
 * Limits fields to: _id, name, company, email, status.
 * Limits output to 5 items max for optimized performance.
 * 
 * @param {Object} req - Express request object.
 * @param {Object} req.query - Query parameters.
 * @param {String} [req.query.q] - Search query term.
 * @param {Number|String} [req.query.limit=5] - Maximum number of results to return.
 * @param {Object} res - Express response object.
 * @param {Function} next - Express next middleware.
 * @returns {Promise<void>} Sends 200 response with list of matching leads.
 */
export const searchLeads = async (req, res, next) => {
  try {
    const { q, limit = 5 } = req.query;
    devLog(`searchLeads invoked by user ${req.user._id} with query: "${q}"`);

    // If query parameter q is missing or empty, return empty list immediately to prevent overhead
    if (!isValidQueryParam(q)) {
      return successResponse(res, [], 'Search query not provided or empty');
    }

    const filter = { owner: req.user._id };

    // Escape regex special characters to prevent regex injection
    const escapedQ = q.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escapedQ, $options: 'i' } },
      { company: { $regex: escapedQ, $options: 'i' } },
      { email: { $regex: escapedQ, $options: 'i' } }
    ];

    const limitNum = parseInt(limit, 10) || 5;

    const leads = await Lead.find(filter)
      .select('_id name company email status')
      .limit(limitNum);

    devLog(`searchLeads successful. Found ${leads.length} leads.`);
    return successResponse(res, leads, 'Leads autocomplete search completed successfully');
  } catch (error) {
    devLog(`searchLeads error: ${error.message}`);
    next(error);
  }
};
