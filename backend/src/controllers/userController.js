import UserRepository from '../repositories/UserRepository.js';
import User from '../models/User.js';
import { sendProfileUpdatedEmail, sendPasswordResetSuccessEmail } from '../services/emailService.js';
import { pushNotification } from '../services/notificationService.js';
import logger from '../config/logger.js';

// @desc    Get organization team users
// @route   GET /api/users
// @access  Private
export const getTeamUsers = async (req, res, next) => {
  const { page, limit, sort } = req.query;
  try {
    const filter = req.user.organization
      ? { organization: req.user.organization }
      : { _id: req.user._id };
    const results = await UserRepository.paginate(filter, { page, limit, sort });
    res.json({ success: true, ...results });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
export const updateProfile = async (req, res, next) => {
  const { name, username, phoneNumber, company, bio, removeProfileImage } = req.body;

  try {
    if (name !== undefined && !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Full name is required' });
    }

    const setUpdates = {};
    const unsetUpdates = {};

    if (name !== undefined) {
      setUpdates.name = String(name).trim();
    }

    if (username !== undefined) {
      const normalizedUsername = String(username).trim();
      if (normalizedUsername) {
        if (!/^[a-zA-Z0-9._-]{3,30}$/.test(normalizedUsername)) {
          return res.status(400).json({
            success: false,
            message: 'Username must be 3–30 characters (letters, numbers, ".", "_", "-")',
          });
        }
        const existingUser = await User.findOne({
          username: normalizedUsername,
          _id: { $ne: req.user._id },
        });
        if (existingUser) {
          return res.status(400).json({ success: false, message: 'Username is already taken' });
        }
        setUpdates.username = normalizedUsername;
      } else {
        unsetUpdates.username = 1;
      }
    }

    if (phoneNumber !== undefined) {
      setUpdates.phoneNumber = String(phoneNumber).trim();
    }
    if (company !== undefined) {
      setUpdates.company = String(company).trim();
    }
    if (bio !== undefined) {
      setUpdates.bio = String(bio).trim();
    }

    // If file is uploaded, set the profileImage path; if removal requested, clear it
    if (req.file) {
      setUpdates.profileImage = `/uploads/${req.file.filename}`;
    } else if (removeProfileImage === 'true' || removeProfileImage === true) {
      setUpdates.profileImage = '';
    }

    const updateQuery = {};
    if (Object.keys(setUpdates).length > 0) {
      updateQuery.$set = setUpdates;
    }
    if (Object.keys(unsetUpdates).length > 0) {
      updateQuery.$unset = unsetUpdates;
    }

    const updatedUser =
      Object.keys(updateQuery).length > 0
        ? await User.findByIdAndUpdate(req.user._id, updateQuery, {
            new: true,
            runValidators: true,
          }).populate('organization')
        : await User.findById(req.user._id).populate('organization');

    // Send profile updated email notification safely
    try {
      await sendProfileUpdatedEmail(updatedUser.email, updatedUser.name);
    } catch (emailErr) {
      logger.error(`[UserController] Profile updated email failed for ${updatedUser.email}: ${emailErr.message}`);
    }

    res.json({ success: true, data: updatedUser });
  } catch (error) {
    next(error);
  }
};

// @desc    Change user password
// @route   PUT /api/users/change-password
// @access  Private
export const changePassword = async (req, res, next) => {
  const { oldPassword, newPassword } = req.body;

  try {
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide old and new passwords' });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user || !(await user.matchPassword(oldPassword))) {
      return res.status(401).json({ success: false, message: 'Invalid current password' });
    }

    user.password = newPassword; // Hashed in pre-save hook
    await user.save();

    await pushNotification({
      userId: user._id,
      organizationId: user.organization,
      title: 'Password Changed',
      message: 'Your account password was updated successfully.',
      category: 'authentication',
      priority: 'HIGH'
    });

    // Send password changed confirmation email safely
    try {
      await sendPasswordResetSuccessEmail(user.email, user.name);
    } catch (emailErr) {
      logger.error(`[UserController] Password changed email failed for ${user.email}: ${emailErr.message}`);
    }

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a user (Soft Delete)
// @route   DELETE /api/users/:id
// @access  Private/Admin
export const deleteUser = async (req, res, next) => {
  try {
    if (!req.user.organization && String(req.params.id) !== String(req.user._id)) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = await UserRepository.findOne(
      req.user.organization
        ? { _id: req.params.id, organization: req.user.organization }
        : { _id: req.params.id }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await UserRepository.delete(user._id);
    res.json({ success: true, message: 'User soft-deleted successfully' });
  } catch (error) {
    next(error);
  }
};
