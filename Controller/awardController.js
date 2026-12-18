const awards = require('../Model/awardModel');

/**
 * Fetch active award categories for customers with server-side search, filter, and pagination.
 */
exports.getAwardsController = async (req, res) => {
  try {
    const { search = '', categoryGroup = '', page = 1, limit = 10 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

    const query = { isActive: true };

    if (categoryGroup && categoryGroup !== 'All') {
      query.categoryGroup = categoryGroup;
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { title: regex },
        { description: regex },
        { eligibilityCriteria: regex },
      ];
    }

    const [items, total, groups] = await Promise.all([
      awards
        .find(query)
        .sort({ createdAt: 1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      awards.countDocuments(query),
      awards.distinct('categoryGroup', { isActive: true }),
    ]);

    return res.status(200).json({
      success: true,
      awards: items,
      categoryGroups: groups,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Get awards error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch award categories.',
    });
  }
};

/**
 * Fetch all award categories (active and inactive) for admin management.
 */
exports.getAdminAwardsController = async (req, res) => {
  try {
    const { search = '', status = 'all', page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));

    const query = {};
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ title: regex }, { description: regex }, { categoryGroup: regex }];
    }

    const [items, total] = await Promise.all([
      awards
        .find(query)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      awards.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      awards: items,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Get admin awards error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch awards for admin.',
    });
  }
};

/**
 * Create a new award category (admin only).
 */
exports.createAwardController = async (req, res) => {
  try {
    const { title, description, eligibilityCriteria, categoryGroup, isActive } = req.body;

    if (!title?.trim() || !description?.trim() || !eligibilityCriteria?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Title, description, and eligibility criteria are required.',
      });
    }

    const existing = await awards.findOne({ title: new RegExp(`^${title.trim()}$`, 'i') });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An award category with this title already exists.',
      });
    }

    const award = await awards.create({
      title: title.trim(),
      description: description.trim(),
      eligibilityCriteria: eligibilityCriteria.trim(),
      categoryGroup: categoryGroup?.trim() || 'General',
      isActive: typeof isActive === 'boolean' ? isActive : true,
    });

    return res.status(201).json({
      success: true,
      message: 'Award category created successfully.',
      award,
    });
  } catch (error) {
    console.error('Create award error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create award category.',
    });
  }
};

/**
 * Update an existing award category or toggle its active status (admin only).
 */
exports.updateAwardController = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, eligibilityCriteria, categoryGroup, isActive } = req.body;

    const award = await awards.findById(id);
    if (!award) {
      return res.status(404).json({
        success: false,
        message: 'Award category not found.',
      });
    }

    if (title !== undefined) award.title = title.trim();
    if (description !== undefined) award.description = description.trim();
    if (eligibilityCriteria !== undefined) award.eligibilityCriteria = eligibilityCriteria.trim();
    if (categoryGroup !== undefined) award.categoryGroup = categoryGroup.trim() || 'General';
    if (typeof isActive === 'boolean') award.isActive = isActive;

    await award.save();

    return res.status(200).json({
      success: true,
      message: 'Award category updated successfully.',
      award,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Another award category already uses this title.',
      });
    }
    console.error('Update award error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update award category.',
    });
  }
};
