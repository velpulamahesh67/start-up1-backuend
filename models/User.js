import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

/**
 * Mongoose schema defining the User model structure, validation, and options.
 * Represents system users (both standard users and administrators).
 */
export const userSchema = new mongoose.Schema(
  {
    /**
     * The full name of the user.
     * Trimmed, required, and must be between 2 and 50 characters.
     * @type {String}
     */
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters']
    },
    /**
     * The unique email address of the user.
     * Trimmed, lowercase, required, and validated using a regular expression.
     * @type {String}
     */
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: function (v) {
          // Standard RFC 5322 compliant regex for email validation
          return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v);
        },
        message: props => `${props.value} is not a valid email address`
      }
    },
    /**
     * The user's secure hashed password.
     * Required and must be at least 6 characters in plain text prior to hashing.
     * @type {String}
     */
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters']
    },
    /**
     * The role of the user defining system access levels.
     * Can either be 'admin' or 'user'. Defaults to 'user'.
     * @type {String}
     */
    role: {
      type: String,
      enum: {
        values: ['admin', 'user'],
        message: 'Role must be either admin or user'
      },
      default: 'user'
    },
    /**
     * Flag indicating whether the user account is active.
     * Defaults to true.
     * @type {Boolean}
     */
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    // Automatically creates and updates `createdAt` and `updatedAt` timestamps
    timestamps: true
  }
);

/**
 * Pre-save middleware to hash the password before saving it to the database.
 * Only hashes the password if it has been modified or is newly created.
 */
userSchema.pre('save', async function () {
  // If the password field is not modified, skip hashing
  if (!this.isModified('password')) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

/**
 * Instance method to compare a candidate plain text password with the hashed password.
 * 
 * @param {String} candidatePassword - The plain text password to compare.
 * @returns {Promise<Boolean>} Resolves to true if passwords match, false otherwise.
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

/**
 * Overrides the default toJSON method to exclude sensitive password data
 * from the JSON output returned in API responses.
 * 
 * @returns {Object} The serialized user object without the password field.
 */
userSchema.methods.toJSON = function () {
  const userObject = this.toObject();
  delete userObject.password;
  return userObject;
};

// Compile and export the User model
const User = mongoose.model('User', userSchema);
export default User;
