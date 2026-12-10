import BaseRepository from './BaseRepository.js';
import User from '../models/User.js';

class UserRepository extends BaseRepository {
  constructor() {
    super(User);
  }

  /**
   * Find a user by email, optionally including the password and populating references
   * 
   * @param {string} email User email address
   * @param {boolean} includePassword If true, selects the password field
   * @param {string} populate Optional Mongoose populate path
   */
  async findByEmail(email, includePassword = false, populate = '') {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    let query = this.model.findOne({ email: normalizedEmail });
    if (includePassword) {
      query = query.select('+password');
    }
    if (populate) {
      query = query.populate(populate);
    }
    return query.exec();
  }
}

export default new UserRepository();
