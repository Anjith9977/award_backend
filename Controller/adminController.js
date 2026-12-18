const users = require('../Model/userModel');
const nominations = require('../Model/nominationModel');

/**
 * Fetch admin dashboard summary metrics.
 */
exports.getDashboardStatsController = async (req, res) => {
  try {
    const [
      totalUsers,
      totalNominations,
      pendingNominations,
      acceptedNominations,
      rejectedNominations,
    ] = await Promise.all([
      users.countDocuments({ role: 'user' }),
      nominations.countDocuments(),
      nominations.countDocuments({ status: 'Pending' }),
      nominations.countDocuments({ status: 'Accepted' }),
      nominations.countDocuments({ status: 'Rejected' }),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalNominations,
        pendingNominations,
        acceptedNominations,
        rejectedNominations,
      },
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard statistics.',
    });
  }
};

/**
 * Fetch all nominations with server-side search, filtering, and pagination.
 */
exports.getAllNominationsController = async (req, res) => {
  try {
    const { search = '', status = 'All', awardId = 'All', page = 1, limit = 10 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

    const query = {};

    if (status && status !== 'All') {
      query.status = status;
    }

    if (awardId && awardId !== 'All') {
      query.awardId = awardId;
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { nominationId: regex },
        { nomineeName: regex },
        { email: regex },
        { mobile: regex },
      ];
    }

    const [items, total] = await Promise.all([
      nominations
        .find(query)
        .populate('userId', 'name email')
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
    console.error('Admin get nominations error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch nominations.',
    });
  }
};

/**
 * Update a nomination's status (Pending, Accepted, Rejected) and admin remarks.
 */
exports.updateNominationStatusController = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminRemarks = '' } = req.body;

    if (!['Pending', 'Accepted', 'Rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be Pending, Accepted, or Rejected.',
      });
    }

    const nomination = await nominations.findById(id);
    if (!nomination) {
      return res.status(404).json({
        success: false,
        message: 'Nomination record not found.',
      });
    }

    nomination.status = status;
    nomination.adminRemarks = adminRemarks.trim();
    await nomination.save();

    const populated = await nomination.populate([
      { path: 'userId', select: 'name email' },
      { path: 'awardId', select: 'title categoryGroup' },
    ]);

    return res.status(200).json({
      success: true,
      message: `Nomination marked as ${status}.`,
      nomination: populated,
    });
  } catch (error) {
    console.error('Update nomination status error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update nomination status.',
    });
  }
};

/**
 * Fetch registered users with server-side search, pagination, and nomination counts.
 */
exports.getAllUsersController = async (req, res) => {
  try {
    const { search = '', page = 1, limit = 10 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

    const query = { role: 'user' };
    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: regex }, { email: regex }];
    }

    const [userList, total] = await Promise.all([
      users
        .find(query)
        .select('-password')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      users.countDocuments(query),
    ]);

    const userIds = userList.map((u) => u._id);
    const counts = await nominations.aggregate([
      { $match: { userId: { $in: userIds } } },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
    const usersWithCounts = userList.map((u) => ({
      ...u,
      id: u._id,
      nominationCount: countMap.get(u._id.toString()) || 0,
    }));

    return res.status(200).json({
      success: true,
      users: usersWithCounts,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Admin get users error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch registered users.',
    });
  }
};

/**
 * Fetch a single user's details and all their associated nominations.
 */
exports.getUserDetailsController = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await users.findById(id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const userNominations = await nominations
      .find({ userId: id })
      .populate('awardId', 'title categoryGroup')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
      nominations: userNominations,
    });
  } catch (error) {
    console.error('Admin get user detail error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch user details.',
    });
  }
};
