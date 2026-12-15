import mongoose from 'mongoose';

export const USER_ROLES = ['client', 'freelancer'];
export const EXPERIENCE_LEVELS = ['entry', 'intermediate', 'expert'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      required: true,
      enum: USER_ROLES,
      immutable: true,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 1200,
      default: '',
    },
    location: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    skills: {
      type: [String],
      default: [],
    },
    experienceLevel: {
      type: String,
      enum: [...EXPERIENCE_LEVELS, ''],
      default: '',
    },
    portfolioLinks: {
      type: [String],
      default: [],
    },
    displayHourlyRateMinor: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || (Number.isSafeInteger(v) && v >= 100 && v <= 100_000_000),
        message: 'Display hourly rate must be null or an integer in paise between ₹1 and ₹10,00,000.',
      },
    },
    demoKey: {
      type: String,
      sparse: true,
      unique: true,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    bio: this.bio,
    location: this.location,
    skills: this.skills,
    experienceLevel: this.experienceLevel,
    portfolioLinks: this.portfolioLinks,
    displayHourlyRateMinor: this.displayHourlyRateMinor,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

userSchema.methods.toPublicSummary = function toPublicSummary() {
  return {
    id: this._id.toString(),
    name: this.name,
    role: this.role,
    bio: this.bio,
    location: this.location,
    skills: this.skills,
    experienceLevel: this.experienceLevel,
    portfolioLinks: this.portfolioLinks,
    displayHourlyRateMinor: this.displayHourlyRateMinor,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
