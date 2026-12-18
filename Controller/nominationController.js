const crypto = require('crypto');
const nominations = require('../Model/nominationModel');
const awards = require('../Model/awardModel');

/**
 * Generate a unique human-readable Nomination ID (e.g., OCAI-2026-A1B2C3).
 */
const generateUniqueNominationId = async () => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
    const candidate = `OCAI-2026-${randomPart}`;
    const exists = await nominations.exists({ nominationId: candidate });
    if (!exists) return candidate;
  }
  return `OCAI-2026-${Date.now().toString().slice(-6)}`;
};

/**
 * Submit a new award nomination with full backend business rule validation.
 */
exports.submitNominationController = async (req, res) => {
  try {
    const {
      nominationType,
      nomineeName,
      awardId,
      ageGroup,
      mobile,
      email,
      socialUrl,
      bio,
      guardianName,
      guardianContact,
      guardianRelation,
    } = req.body;

    // 1. Required fields check
    if (
      !nominationType ||
      !nomineeName?.trim() ||
      !awardId ||
      !ageGroup ||
      !mobile?.trim() ||
      !email?.trim() ||
      !socialUrl?.trim() ||
      !bio?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'All nomination fields are required.',
      });
    }

    // 2. Verify award category exists and is active
    const award = await awards.findById(awardId);
    if (!award || !award.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Selected award category is invalid or inactive.',
      });
    }

    // 3. Guardian info required when age group is 8-17
    if (ageGroup === '8-17') {
      if (!guardianName?.trim() || !guardianContact?.trim() || !guardianRelation?.trim()) {
        return res.status(400).json({
          success: false,
          message:
            'Parent or legal guardian name, contact, and relation are required for age group 8-17.',
        });
      }
    }

    // 4. Prevent duplicate nominations (same user in same category, or same nominee email in same category)
    const normalizedEmail = email.trim().toLowerCase();
    const duplicate = await nominations.findOne({
      awardId,
      $or: [{ userId: req.userId }, { email: normalizedEmail }],
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message:
          'Duplicate nomination detected. You or this nominee has already been nominated in this award category.',
      });
    }

    // 5. Enforce maximum of 2 distinct award categories per registered user
    const userDistinctAwards = await nominations.distinct('awardId', { userId: req.userId });
    if (userDistinctAwards.length >= 2) {
      return res.status(400).json({
        success: false,
        message: 'You can nominate in a maximum of 2 distinct award categories.',
      });
    }

    // 6. Generate unique Nomination ID automatically
    const nominationId = await generateUniqueNominationId();

    const newNomination = await nominations.create({
      nominationId,
      userId: req.userId,
      awardId,
      nominationType,
      nomineeName: nomineeName.trim(),
      ageGroup,
      mobile: mobile.trim(),
      email: normalizedEmail,
      socialUrl: socialUrl.trim(),
      bio: bio.trim(),
      guardianName: ageGroup === '8-17' ? guardianName.trim() : '',
      guardianContact: ageGroup === '8-17' ? guardianContact.trim() : '',
      guardianRelation: ageGroup === '8-17' ? guardianRelation.trim() : '',
    });

    const populated = await newNomination.populate('awardId', 'title categoryGroup');

    return res.status(201).json({
      success: true,
      message: 'Nomination submitted successfully.',
      nomination: populated,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstError = Object.values(error.errors)[0]?.message || 'Validation failed.';
      return res.status(400).json({ success: false, message: firstError });
    }
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate nomination for this award category.',
      });
    }
    console.error('Submit nomination error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while submitting nomination.',
    });
  }
};

/**
 * Fetch the authenticated user's submitted nominations with optional status filter & pagination.
 */
exports.getMyNominationsController = async (req, res) => {
  try {
    const { status = 'All', page = 1, limit = 10 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

    const query = { userId: req.userId };
    if (status && status !== 'All') {
      query.status = status;
    }

    const [items, total] = await Promise.all([
      nominations
        .find(query)
        .populate('awardId', 'title categoryGroup')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      nominations.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      nominations: items,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Get my nominations error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch your nominations.',
    });
  }
};
