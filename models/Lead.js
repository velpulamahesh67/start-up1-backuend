import mongoose from 'mongoose';

/**
 * Mongoose schema defining the Lead model structure, validations, indexes, and virtual fields.
 * Represents a business lead generated from various sources and owned by a User.
 */
export const leadSchema = new mongoose.Schema(
  {
    /**
     * The full name of the lead contact.
     * Trimmed, required, and must be between 2 and 100 characters.
     * @type {String}
     */
    name: {
      type: String,
      required: [true, 'Lead name is required'],
      trim: true,
      minlength: [2, 'Lead name must be at least 2 characters'],
      maxlength: [100, 'Lead name cannot exceed 100 characters']
    },
    /**
     * The company or organization name the lead represents.
     * Trimmed and required.
     * @type {String}
     */
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true
    },
    /**
     * The contact email address of the lead.
     * Trimmed, required, and validated using a regular expression.
     * @type {String}
     */
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      validate: {
        validator: function (v) {
          return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v);
        },
        message: props => `${props.value} is not a valid email address`
      }
    },
    /**
     * Optional phone number of the lead.
     * Trimmed.
     * @type {String}
     */
    phone: {
      type: String,
      trim: true
    },
    /**
     * The current status of the lead in the sales CRM pipeline.
     * Must be one of the specified pipeline stages. Defaults to 'New'.
     * @type {String}
     */
    status: {
      type: String,
      enum: {
        values: ['New', 'Contacted', 'Meeting Scheduled', 'Proposal Sent', 'Won', 'Lost'],
        message: 'Status must be one of: New, Contacted, Meeting Scheduled, Proposal Sent, Won, Lost'
      },
      default: 'New'
    },
    /**
     * The marketing or outreach channel source from which the lead was acquired.
     * Must be one of the specified acquisition channels. Defaults to 'Website'.
     * @type {String}
     */
    source: {
      type: String,
      enum: {
        values: ['Website', 'Referral', 'LinkedIn', 'Cold Call', 'Email Campaign', 'Other'],
        message: 'Source must be one of: Website, Referral, LinkedIn, Cold Call, Email Campaign, Other'
      },
      default: 'Website'
    },
    /**
     * Optional details or interaction history logs with the lead.
     * Maximum length is 1000 characters.
     * @type {String}
     */
    notes: {
      type: String,
      maxlength: [1000, 'Notes cannot exceed 1000 characters']
    },
    /**
     * Reference to the User (CRM Agent/Account Executive) who owns/created the lead.
     * Required field.
     * @type {mongoose.Schema.Types.ObjectId}
     */
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Lead owner is required']
    }
  },
  {
    // Automatically creates and updates `createdAt` and `updatedAt` timestamps
    timestamps: true,
    // Ensure virtuals are included in JSON and Object outputs
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Indexes for query optimization
// Compound index on (owner, status) for fast filtered pipelines of leads per user
leadSchema.index({ owner: 1, status: 1 });

// Compound indexes for optimized sorting, filtering, and autocomplete search per user
leadSchema.index({ owner: 1, createdAt: -1 });
leadSchema.index({ owner: 1, source: 1 });
leadSchema.index({ owner: 1, name: 1 });
leadSchema.index({ owner: 1, company: 1 });
leadSchema.index({ owner: 1, email: 1 });

// Optimized compound indexes for filtering by status/source and sorting/paging by createdAt
leadSchema.index({ owner: 1, status: 1, createdAt: -1 });
leadSchema.index({ owner: 1, source: 1, createdAt: -1 });

// Single index on email for quick searching and lookup
leadSchema.index({ email: 1 });

/**
 * Virtual field: age
 * Computes the number of days since the lead was created.
 * Useful for analytics dashboard metrics (e.g. lead aging, cycle times).
 * 
 * @name age
 * @type {Number}
 */
leadSchema.virtual('age').get(function () {
  if (!this.createdAt) {
    return 0;
  }
  const differenceInMilliseconds = Date.now() - this.createdAt.getTime();
  // Convert milliseconds to days (1 day = 24h * 60m * 60s * 1000ms)
  return Math.floor(differenceInMilliseconds / (1000 * 60 * 60 * 24));
});

// Compile and export the Lead model
const Lead = mongoose.model('Lead', leadSchema);
export default Lead;
export { Lead };
